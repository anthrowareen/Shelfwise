import { sql as q, type SQL } from 'drizzle-orm'
import { drizzle as postgres } from 'drizzle-orm/node-postgres'
import { drizzle as embedded } from 'drizzle-orm/pglite'
import { PGlite } from '@electric-sql/pglite'
import pg from 'pg'
import { readFile } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'

export type Row = Record<string, any>
export type Actor = { id: number; role: 'admin' | 'manager' | 'cashier' }
export function fail(status: number, code: string, message: string, fields?: Row[]): never {
  throw new Fault(status, code, message, fields)
}
export class Fault extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public fields?: Row[],
  ) {
    super(message)
  }
}
export function guard(
  ok: unknown,
  code = 'INVALID_STATE',
  message = 'Refresh the record and check its current state.',
  status = 409,
): asserts ok {
  if (!ok) fail(status, code, message)
}
export const missing = () => fail(404, 'NOT_FOUND', 'The requested record was not found.')
export function allowed(ok: unknown, code = 'FORBIDDEN') {
  guard(ok, code, 'You cannot perform this action.', 403)
}
export function checkVersion(actual: number, expected: number) {
  guard(actual === expected, 'VERSION_CONFLICT', 'Refresh before making changes.')
}
export const camel = (s: string) => s.replace(/_([a-z])/g, (_, c) => c.toUpperCase())
export const snake = (s: string) => s.replace(/[A-Z]/g, (c) => '_' + c.toLowerCase())
export const name = q.identifier
const assignments = (data: Row) => Object.entries(data).filter(([, v]) => v !== undefined)
export const setFields = (data: Row) =>
  q.join(
    assignments(data).map(([k, v]) => q`${name(snake(k))}=${v}`),
    q`, `,
  )
export const json = (value: unknown) => q`${JSON.stringify(value)}::jsonb`
export const fmt = (col: string) =>
  q`to_char(${q.raw(col)} at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`
export const paused = q`exists(select from count_sessions where started_at is not null and released_at is null and state not in ('completed','cancelled'))`
export class Db {
  actor: Actor = { id: 0, role: 'cashier' }
  constructor(private run: (s: SQL) => Promise<{ rows: Row[] }>) {}
  async rows(s: SQL): Promise<Row[]> {
    const r = await this.run(s)
    return r.rows.map((row) =>
      Object.fromEntries(
        Object.entries(row).map(([k, v]) => [
          camel(k),
          v instanceof Date
            ? v.toISOString()
            : typeof v === 'string' && k.endsWith('_at') && /^\d{4}-\d\d-\d\d /.test(v)
              ? v.replace(' ', 'T').replace(/\+00(:00)?$/, 'Z')
              : typeof v === 'bigint'
                ? String(v)
                : v,
        ]),
      ),
    )
  }
  async find(s: SQL): Promise<Row | undefined> {
    return (await this.rows(s))[0]
  }
  async one(s: SQL): Promise<Row> {
    return (await this.find(s)) ?? missing()
  }
  async insert(table: string, data: Row) {
    const kv = assignments(data)
    return this.one(
      q`insert into ${name(table)} (${q.join(
        kv.map(([k]) => name(snake(k))),
        q`,`,
      )}) values (${q.join(
        kv.map(([, v]) => q`${v}`),
        q`,`,
      )}) returning *`,
    )
  }
  async record(kind: string, reference = kind.toUpperCase() + '-' + randomUUID()) {
    return (await this.insert('business_records', { kind, reference, createdBy: this.actor.id }))
      .id as number
  }
  async bump(id: number) {
    await this.rows(q`update business_records set version=version+1 where id=${id}`)
  }
  async unpaused() {
    guard(
      !(await this.one(q`select ${paused} as paused`)).paused,
      'TRADING_PAUSED',
      'Trading is paused for counting.',
    )
  }
  async audit(
    action: string,
    target: string,
    key: unknown,
    reason?: string,
    before?: Row,
    after?: Row,
  ) {
    await this.insert('audit_events', {
      action,
      actorId: this.actor.id,
      roleAtAction: this.actor.role,
      targetType: target,
      targetKey: String(key),
      reason,
      beforeState: before ? json(before) : undefined,
      afterState: after ? json(after) : undefined,
    })
  }
  async notice(
    category: string,
    args: Row,
    who: 'admin' | 'team' | number = 'team',
    recordId?: number,
  ) {
    const n = await this.insert('notifications', {
      category,
      eventKey: randomUUID(),
      messageKey: category,
      arguments: json(args),
      recordId,
    })
    await this.rows(q`insert into notification_recipients(notification_id,employee_id)
  select ${n.id},employee_id from staff_accounts where status='active' and ${typeof who === 'number' ? q`employee_id=${who}` : who === 'team' ? q`role in ('admin','manager')` : q`role='admin'`}`)
  }
  async propose(recordId: number, action: string, reason: string, snapshot: Row) {
    const { version } = await this.one(q`select version from business_records where id=${recordId}`)
    const r = await this.insert('approval_requests', {
      recordId,
      recordVersion: version,
      action,
      reason,
      snapshot: json(snapshot),
      requestedBy: this.actor.id,
    })
    await this.notice('approval.pending', { approvalId: r.id, action }, 'admin', recordId)
    return r.id
  }
  async decide(recordId: number, b: Row, action: 'approve' | 'reject' | 'withdraw') {
    const req = await this.one(
      q`select a.*,r.version from approval_requests a join business_records r on a.record_id=r.id where a.id=${b.approvalId} and a.record_id=${recordId} for update`,
    )
    guard(
      req.state === 'pending' &&
        req.recordVersion === b.expectedVersion &&
        req.version === b.expectedVersion,
      'STALE_APPROVAL',
      'This proposal is no longer current.',
    )
    if (action === 'withdraw') {
      allowed(req.requestedBy === this.actor.id)
      await this.rows(q`update approval_requests set state='withdrawn' where id=${req.id}`)
      return
    }
    allowed(this.actor.role === 'admin')
    await this.insert('review_decisions', {
      requestId: req.id,
      reviewerId: this.actor.id,
      outcome: action === 'approve' ? 'approved' : 'rejected',
      reason: b.reason,
    })
    await this.notice('approval.' + action, { approvalId: req.id }, req.requestedBy, recordId)
    if (action === 'approve')
      return (
        await this.insert('executions', {
          requestId: req.id,
          performedBy: this.actor.id,
          executionKey: 'review-' + req.id,
        })
      ).id
  }
  async stockState(id: number) {
    return (
      await this.find(
        q`select case when e.status='active' then s.stock_status end as level from inventory_summary s join book_editions e on e.id=s.edition_id where e.id=${id}`,
      )
    )?.level
  }
  async warn(id: number, before: string | undefined) {
    const after = await this.stockState(id)
    if (after && after !== 'in_stock' && before !== after)
      await this.notice('inventory.' + after, { bookId: id })
  }
}
export async function migration() {
  const files = ['001_inventory.sql', '002_auth.sql']
  return (
    await Promise.all(
      files.map((file) => readFile(new URL('../migrations/' + file, import.meta.url), 'utf8')),
    )
  ).join('\n')
}
export async function connect(url?: string) {
  const pool = url ? new pg.Pool({ connectionString: url }) : null
  const lite = pool ? null : new PGlite()
  if (lite) await lite.exec(await migration())
  const db = pool ? postgres(pool) : embedded(lite!)
  return {
    async transact<T>(fn: (c: Db) => Promise<T>): Promise<T> {
      return db.transaction(async (tx) => {
        await tx.execute(q`set local search_path=shelfwise,pg_catalog`)
        await tx.execute(q`set local time zone 'UTC'`)
        return fn(new Db(async (s) => (await tx.execute(s)) as { rows: Row[] }))
      })
    },
    async close() {
      if (pool) await pool.end()
      if (lite) await lite.close()
    },
  }
}
export type Database = Awaited<ReturnType<typeof connect>>

import { z } from 'zod'
import { sql as q, type SQL } from 'drizzle-orm'
import * as s from './schemas.js'
import { Db, guard, type Row, type Actor } from './db.js'
export { s, z, q, SQL }
export * from './db.js'
export const team: Actor['role'][] = ['admin', 'manager'],
  admin: Actor['role'][] = ['admin'],
  staff: Actor['role'][] = [...team, 'cashier']
export const { id, qty, text, time, note, reason, object: obj, expectedVersion } = s
export const decision = { expectedVersion, approvalId: id, reason }
export const actions = ['approve', 'reject', 'withdraw'] as const
export const stringQty = z.string().regex(/^(0|[1-9][0-9]*)$/)
export const usd = z.string().regex(/^(0|[1-9][0-9]{0,13})\.[0-9]{2}$/)
export const search = text.max(160).optional(),
  range = { from: time.optional(), to: time.optional() }
export const many = (v: z.ZodType) => z.array(v).min(1).max(100).optional()
export const list = (columns: string, filter: z.ZodRawShape = {}) => ({
  ...s.pageQuery,
  ...filter,
  sortBy: z.enum(columns.split(' ')).optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
})
export const match = (col: SQL, v: any): SQL =>
  v === undefined
    ? q`true`
    : Array.isArray(v)
      ? q`${col} in (${q.join(
          v.map((x) => q`${x}`),
          q`,`,
        )})`
      : q`${col}=${v}`
export const interval = (col: SQL, f: Row) =>
  q`${f.from ? q`${col}>=${f.from}` : q`true`} and ${f.to ? q`${col}<${f.to}` : q`true`}`
export const contains = (col: SQL, value?: string) =>
  value ? q`strpos(lower(${col}),lower(${value}::text))>0` : q`true`
export async function paginate(
  db: Db,
  f: Row,
  query: SQL,
  sorts: Record<string, SQL>,
  fallback: SQL,
  tie: SQL,
) {
  const { page = 1, pageSize = 25, sortBy, sortOrder = 'asc' } = f
  const order = sortBy
    ? q`${sorts[sortBy]} ${sortOrder === 'desc' ? q`desc` : q`asc`} nulls last`
    : fallback
  const { totalItems } = await db.one(q`select count(*)::text total_items from (${query}) items`)
  return {
    items: await db.rows(
      q`${query} order by ${order},${tie} limit ${pageSize} offset ${(page - 1) * pageSize}`,
    ),
    page,
    pageSize,
    totalItems,
  }
}
export const page = (item: z.ZodType) =>
  obj({ items: z.array(item), page: id, pageSize: id, totalItems: stringQty })
export class Download {
  constructor(
    public bytes: Buffer,
    public mime: string,
    public filename: string,
  ) {}
}
export const excel = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
export type Handler = (
  db: Db,
  params: Record<string, number>,
  body: Row,
  filters: Row,
  file?: Express.Multer.File,
) => Promise<any>
type Options = {
  roles?: Actor['role'][]
  body?: z.ZodType
  query?: z.ZodRawShape
  created?: boolean
  access?: string
  upload?: boolean
  binary?: string
  location?: string
}
export const routes: Array<
  Options & {
    method: 'get' | 'put' | 'patch' | 'post'
    path: string
    op: string
    perm: string
    output: z.ZodType
    handle: Handler
    params: z.ZodObject
    filters: z.ZodObject
    roles: Actor['role'][]
  }
> = []
export function route(
  method: (typeof routes)[number]['method'],
  path: string,
  op: string,
  perm: string,
  output: z.ZodType,
  handle: Handler,
  o: Options = {},
) {
  const params = obj(Object.fromEntries([...path.matchAll(/:(\w+)/g)].map((m) => [m[1], id])))
  const filters = obj(o.query ?? {})
  routes.push({
    ...o,
    method,
    path,
    op,
    perm,
    output,
    handle,
    params,
    filters,
    roles: o.roles ?? team,
  })
}
export function decode(shape: z.ZodObject, raw: Row) {
  const out: Row = {}
  function scalar(schema: z.ZodType, v: any): any {
    if (schema instanceof z.ZodOptional) return scalar(schema.unwrap() as z.ZodType, v)
    if (schema instanceof z.ZodArray)
      return (Array.isArray(v) ? v : [v]).map((x) => scalar(schema.element as z.ZodType, x))
    if (typeof v !== 'string') return v
    if (schema instanceof z.ZodNumber && /^(0|[1-9]\d*)$/.test(v)) return Number(v)
    if (schema instanceof z.ZodBoolean && ['true', 'false'].includes(v)) return v === 'true'
    return v.normalize('NFC').trim().replace(/\s+/g, ' ')
  }
  for (const [k, v] of Object.entries(raw)) {
    guard(Object.hasOwn(shape.shape, k), 'INVALID_PARAMETER', 'Unsupported parameter.', 400)
    out[k] = scalar(shape.shape[k], v)
  }
  const result = shape.safeParse(out)
  guard(result.success, 'INVALID_PARAMETER', 'Check query and path values.', 400)
  const data = result.data as Row
  for (const [a, b] of [
    ['from', 'to'],
    ['lastCountFrom', 'lastCountTo'],
  ])
    guard(
      !data[a] || !data[b] || Date.parse(data[a]) < Date.parse(data[b]),
      'INVALID_PARAMETER',
      'Invalid time range.',
      400,
    )
  guard(!data.sortOrder || data.sortBy, 'INVALID_PARAMETER', 'Choose a sort field.', 400)
  return data
}
route(
  'get',
  '/health',
  'getHealth',
  'public',
  obj({ status: z.literal('ok') }),
  async (db) => db.one(q`select 'ok' as status`),
  { roles: [] },
)

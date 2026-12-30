import {
  s,
  q,
  z,
  Db,
  type Row,
  route,
  obj,
  id,
  text,
  note,
  reason,
  expectedVersion,
  admin,
  team,
  actions,
  decision,
  range,
  many,
  stringQty,
  match,
  interval,
  paginate,
  page,
  list,
  allowed,
  guard,
  checkVersion,
  missing,
} from '../routes.js'
import { C, count, updateCount } from './counts.js'
const results = q`select l.id line_id,l.edition_id book_id,l.book_code,l.title,l.snapshot_at,l.expected_qty,l.held_qty,r.first_qty::text first_qty,r.first_difference::text first_difference,r.verified_qty::text verified_qty,r.verified_difference::text verified_difference,d.id discrepancy_id,coalesce(d.state,'matched') state from count_lines l join count_results r on r.line_id=l.id left join discrepancies d on d.line_id=l.id`
async function readable(db: Db, k: number) {
  const c = await count(db, k)
  guard(
    !c.openPassId && ['submitted', 'review', 'pending', 'completed'].includes(c.state),
    'BLIND_PASS',
    'Comparisons are unavailable during entry.',
  )
  return c
}
route(
  'get',
  C + '/results',
  'listCountResults',
  'stock-counts:read-results',
  page(s.comparison),
  async (db, p, b, f) => {
    await readable(db, p.countId)
    return paginate(
      db,
      f,
      q`${results} where l.session_id=${p.countId} and (${!f.differencesOnly} or r.first_difference<>0)`,
      { lineId: q`l.id` },
      q`l.id`,
      q`l.id`,
    )
  },
  { query: list('lineId', { differencesOnly: z.boolean().optional() }) },
)
async function inspect(db: Db, k: number): Promise<Row & { observations: Row[] }> {
  const d = await db.one(
    q`select d.id discrepancy_id,d.verified_entry_id,d.resolution,r.version,l.session_id count_id from discrepancies d join count_lines l on d.line_id=l.id join business_records r on d.record_id=r.id where d.id=${k}`,
  )
  await readable(db, d.countId)
  const result = await db.one(q`${results} where d.id=${k}`)
  const observations = await db.rows(
    q`select e.id entry_id,e.pass_id,p.pass_no,e.revision,e.physical_qty::text physical_qty,p.submitted_at from latest_count_entries e join count_passes p on p.id=e.pass_id where e.line_id=${result.lineId} and p.submitted_at is not null order by p.pass_no`,
  )
  const investigations = await db.rows(
    q`select id investigation_id,finding,notes,actor_id,recorded_at,correction_id from investigations where discrepancy_id=${k} order by id`,
  )
  const adjustmentIds = (
    await db.rows(
      q`select id from inventory_cases where discrepancy_id=${k} and (${db.actor.role === 'admin'} or reported_by=${db.actor.id})`,
    )
  ).map((r) => r.id)
  return { ...d, result, observations, investigations, adjustmentIds }
}
const D = '/discrepancies/:discrepancyId'
route('get', D, 'getDiscrepancy', 'stock-counts:read-results', s.discrepancy, async (db, p) =>
  inspect(db, p.discrepancyId),
)
async function resolve(db: Db, k: number, reason: string) {
  await db.rows(
    q`update discrepancies set state='resolved',resolved_at=clock_timestamp(),resolved_by=${db.actor.id},resolution=${reason} where id=${k}`,
  )
  await db.rows(
    q`update sale_restrictions set lifted_at=clock_timestamp(),lifted_by=${db.actor.id} where discrepancy_id=${k} and lifted_at is null`,
  )
}
route(
  'post',
  D + '/investigations',
  'recordInvestigation',
  'stock-counts:investigate',
  s.discrepancy,
  async (db, { discrepancyId: k }, b) => {
    const d = await inspect(db, k)
    checkVersion(d.version, b.expectedVersion)
    guard(d.result.state === 'investigating', 'RECOUNT_REQUIRED')
    const e = d.observations.find((x) => x.entryId === b.verifiedEntryId && x.passNo > 1)
    guard(e, 'INVALID_OBSERVATION', 'Select a submitted recount.', 422)
    const diff = Number(e.physicalQty) - d.result.expectedQty
    const source = await db.one(
      q`update discrepancies set verified_entry_id=${e.entryId} where id=${k} returning record_id`,
    )
    const editionId = d.result.bookId
    if (b.correctionId) {
      allowed(db.actor.role === 'admin')
      const movement = await db.one(
        q`select m.* from stock_movements m join count_lines l on l.id=${d.result.lineId} where m.id=${b.correctionId} and m.edition_id=l.edition_id and m.balance_version>l.balance_version and not exists(select from investigations where correction_id=m.id)`,
      )
      guard(movement.delta === diff && b.finding === 'source_error', 'UNRECONCILED_MOVEMENT')
      await resolve(db, k, 'Existing source movement ' + b.correctionId)
    } else if (diff < 0)
      await db.rows(
        q`insert into sale_restrictions(edition_id,discrepancy_id) values(${editionId},${k}) on conflict(discrepancy_id) do nothing`,
      )
    await db.insert('investigations', {
      recordId: source.recordId,
      editionId,
      discrepancyId: k,
      actorId: db.actor.id,
      finding: b.finding,
      notes: b.notes,
      correctionId: b.correctionId,
    })
    await db.bump(source.recordId)
    await db.notice('count.investigation', { discrepancyId: k }, 'admin', source.recordId)
    return inspect(db, k)
  },
  {
    body: obj({
      expectedVersion,
      verifiedEntryId: id,
      finding: s.finding,
      notes: note,
      correctionId: id.optional(),
    }),
  },
)
const A = '/stock-adjustments'
const changes = (
  db: Db,
) => q`select c.id adjustment_id,a.id approval_id,a.record_version version,l.session_id count_id,d.id discrepancy_id,c.edition_id book_id,c.delta,c.reason,a.requested_by,a.submitted_at,a.state,v.reviewer_id decided_by,v.decided_at,v.reason decision_reason,x.executed_at,m.id movement_id
 from inventory_cases c join approval_requests a on a.record_id=c.record_id join discrepancies d on d.id=c.discrepancy_id join count_lines l on l.id=d.line_id left join review_decisions v on v.request_id=a.id left join executions x on x.request_id=a.id left join stock_movements m on m.case_id=c.id where (${db.actor.role === 'admin'} or a.requested_by=${db.actor.id})`
const change = (db: Db, k: number) => db.one(q`${changes(db)} and c.id=${k}`)
const access = 'Admin or original requester.'
route(
  'get',
  A,
  'listAdjustments',
  'stock-adjustments:read',
  page(s.adjustment),
  async (db, p, b, f) =>
    paginate(
      db,
      f,
      q`${changes(db)} and ${match(q`l.session_id`, f.countId)} and ${match(q`a.requested_by`, f.requestedBy)} and ${match(q`a.state`, f.state)} and ${interval(q`a.submitted_at`, f)}`,
      { adjustmentId: q`c.id`, submittedAt: q`a.submitted_at`, decidedAt: q`v.decided_at` },
      q`c.id desc`,
      q`c.id desc`,
    ),
  {
    access,
    query: list('adjustmentId submittedAt decidedAt', {
      ...range,
      state: many(s.reviewState),
      countId: id.optional(),
      requestedBy: id.optional(),
    }),
  },
)
route(
  'get',
  A + '/:id',
  'getAdjustment',
  'stock-adjustments:read',
  s.adjustment,
  async (db, p) => change(db, p.id),
  { access },
)
route(
  'post',
  D + '/adjustments',
  'requestAdjustment',
  'stock-adjustments:request',
  s.adjustment,
  async (db, { discrepancyId: k }, b) => {
    const d = await inspect(db, k)
    checkVersion(d.version, b.expectedVersion)
    guard(
      d.investigations.at(-1)?.finding !== 'source_error',
      'SOURCE_CORRECTION_REQUIRED',
      'Reconcile the original operation before proposing an adjustment.',
    )
    guard(
      d.result.state === 'investigating' && d.verifiedEntryId && d.investigations.length,
      'INVESTIGATION_REQUIRED',
    )
    const delta = Number(d.result.verifiedDifference)
    guard(delta && Math.abs(delta) <= 2147483647, 'INVALID_QUANTITY')
    const editionId = d.result.bookId
    const bal = await db.one(
      q`select average_cost,version::text version from stock_balances where id=${editionId}`,
    )
    const recordId = await db.record('adjustment')
    const lost = d.investigations.at(-1)?.finding === 'missing' && delta < 0
    const c = await db.insert('inventory_cases', {
      editionId,
      recordId,
      delta,
      kind: lost ? 'loss' : 'adjustment',
      unitCost: bal.averageCost,
      reason: b.reason,
      description: b.reason,
      reportedBy: db.actor.id,
      occurredAt: d.result.snapshotAt,
      state: 'pending',
      discrepancyId: k,
    })
    for (const fileId of b.evidenceFileIds ?? []) {
      await db.one(q`select id from file_assets where id=${fileId} and uploaded_by=${db.actor.id}`)
      await db.insert('attachments', {
        recordId,
        fileId,
        linkedBy: db.actor.id,
        purpose: 'evidence',
      })
    }
    await db.propose(recordId, 'adjustment', b.reason, {
      delta,
      editionId,
      entryId: d.verifiedEntryId,
      version: bal.version,
    })
    const source = await db.one(
      q`update discrepancies set state='pending' where id=${k} returning record_id`,
    )
    await db.bump(source.recordId)
    await updateCount(db, d.countId, { state: 'pending' })
    return change(db, c.id)
  },
  {
    created: true,
    body: obj({ expectedVersion, reason, evidenceFileIds: z.array(id).max(10).optional() }),
  },
)
const impact = (db: Db, k: number) =>
  db.one(
    q`select c.id adjustment_id,r.version,b.version::text balance_version,c.unit_cost::text unit_cost_usd,c.delta,round(c.unit_cost*c.delta,2)::text estimated_impact_usd from inventory_cases c join stock_balances b on b.id=c.edition_id join business_records r on r.id=c.record_id where c.id=${k} and c.discrepancy_id is not null`,
  )
route(
  'get',
  A + '/:id/impact',
  'getAdjustmentImpact',
  'stock-adjustments:read-impact',
  obj({
    adjustmentId: id,
    version: id,
    balanceVersion: stringQty,
    unitCostUsd: s.cost,
    delta: s.int32,
    estimatedImpactUsd: text,
  }),
  async (db, p) => impact(db, p.id),
  { roles: admin },
)
for (const action of actions)
  route(
    'post',
    A + '/:id/' + action,
    action + 'Adjustment',
    'stock-adjustments:' + action,
    s.adjustment,
    async (db, p, b) => {
      const v = await change(db, p.id)
      guard(v.state === 'pending' && v.approvalId === b.approvalId, 'STALE_APPROVAL')
      const c = await db.one(q`select * from inventory_cases where id=${p.id}`)
      const executionId = await db.decide(c.recordId, b, action)
      if (action === 'approve') {
        await db.unpaused()
        const { balanceVersion, unitCostUsd } = await impact(db, p.id)
        const d = await inspect(db, v.discrepancyId)
        guard(
          d.result.state === 'pending' &&
            Number(d.result.verifiedDifference) === v.delta &&
            balanceVersion === b.reviewedBalanceVersion,
          'STALE_APPROVAL',
        )
        const later = await db.rows(
          q`select m.id from stock_movements m join count_lines l on m.edition_id=l.edition_id where l.id=${d.result.lineId} and m.balance_version>l.balance_version order by m.id`,
        )
        guard(
          JSON.stringify(later.map((r) => r.id)) === JSON.stringify(b.reconciledMovementIds ?? []),
          'UNRECONCILED_MOVEMENT',
          'Review all subsequent movement IDs in ascending order.',
        )
        guard(
          later.length === 0 || b.confirmUnrelatedActivity === true,
          'UNRECONCILED_MOVEMENT',
          'Confirm these reviewed movements do not already explain this variance.',
        )
        if (v.delta > 0)
          guard(
            b.confirmedUnitCostUsd === unitCostUsd,
            'COST_CONFIRMATION_REQUIRED',
            'Confirm the reviewed unit cost.',
            422,
          )
        const old = await db.stockState(v.bookId)
        await db.rows(
          q`update inventory_cases set state='approved',authorized_by=${db.actor.id} where id=${p.id}`,
        )
        await db.insert('stock_movements', { caseId: p.id, executionId, actorId: db.actor.id })
        await db.warn(v.bookId, old)
        await resolve(db, v.discrepancyId, b.reason)
      } else {
        await db.rows(
          q`update inventory_cases set state=${action === 'reject' ? 'rejected' : 'withdrawn'} where id=${p.id}`,
        )
        await db.rows(q`update discrepancies set state='investigating' where id=${v.discrepancyId}`)
      }
      await db.rows(
        q`update business_records set version=version+1 where id=(select record_id from discrepancies where id=${v.discrepancyId})`,
      )
      if (
        !(await db.find(
          q`select from discrepancies d join count_lines l on l.id=d.line_id where l.session_id=${v.countId} and d.state='pending'`,
        ))
      )
        await updateCount(db, v.countId, { state: 'review' })
      return change(db, p.id)
    },
    {
      roles: action === 'withdraw' ? team : admin,
      body:
        action === 'approve'
          ? obj({
              ...decision,
              reviewedBalanceVersion: stringQty,
              confirmedUnitCostUsd: s.cost.optional(),
              reconciledMovementIds: z.array(id).optional(),
              confirmUnrelatedActivity: z.boolean().optional(),
            })
          : obj(decision),
      access: action === 'withdraw' ? 'Original requester only.' : 'Admin review required.',
    },
  )

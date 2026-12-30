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
  admin,
  team,
  actions,
  decision,
  range,
  many,
  time,
  stringQty,
  match,
  interval,
  paginate,
  page,
  list,
  guard,
} from '../routes.js'
const kinds = z.enum(['damage', 'loss', 'restoration', 'recovery', 'correction', 'adjustment'])
const shape = obj({
  caseId: id,
  bookId: id,
  kind: kinds,
  delta: s.int32,
  incidentId: id.nullable(),
  originalCaseId: id.nullable(),
  discrepancyId: id.nullable(),
  sourceReceiptLineId: id.nullable(),
  reason: text,
  description: text,
  discoveryLocation: text.nullable(),
  itemCondition: text.nullable(),
  reportedBy: id,
  occurredAt: time,
  reportedAt: time,
  state: text,
  version: id,
  approvalId: id.nullable(),
  holdState: text.nullable(),
  movementId: id.nullable(),
})
const select = q`select c.id case_id,c.edition_id book_id,c.kind,c.delta,c.incident_id,c.original_case_id,c.discrepancy_id,c.source_receipt_line_id,c.reason,c.description,c.discovery_location,c.item_condition,c.reported_by,c.occurred_at,c.reported_at,c.state,r.version,a.id approval_id,h.state hold_state,m.id movement_id from inventory_cases c join business_records r on r.id=c.record_id left join approval_requests a on a.record_id=c.record_id left join stock_holds h on h.case_id=c.id left join stock_movements m on m.case_id=c.id`
const visible = (db: Db) =>
  q`(c.discrepancy_id is null or c.reported_by=${db.actor.id} or ${db.actor.role === 'admin'})`
const get = (db: Db, k: number) => db.one(q`${select} where c.id=${k} and ${visible(db)}`)
const base = '/inventory-cases'
route(
  'get',
  base,
  'listCases',
  'damage:read',
  page(shape),
  async (db, p, b, f) =>
    paginate(
      db,
      f,
      q`${select} where ${visible(db)} and ${match(q`c.edition_id`, f.bookId)} and ${match(q`c.kind`, f.kind)} and ${match(q`c.state`, f.state)} and ${interval(q`c.reported_at`, f)}`,
      { caseId: q`c.id`, reportedAt: q`c.reported_at` },
      q`c.id desc`,
      q`c.id desc`,
    ),
  {
    query: list('caseId reportedAt', {
      ...range,
      kind: many(kinds),
      bookId: id.optional(),
      state: many(z.enum(['pending', 'posted', 'rejected', 'withdrawn'])),
    }),
  },
)
route('get', base + '/:id', 'getCase', 'damage:read', shape, async (db, p) => get(db, p.id))
const common = {
  reason,
  description: note,
  occurredAt: time,
  evidenceFileIds: z.array(id).max(10).optional(),
  delayReason: note.optional(),
}
const report = { ...common, bookId: id, quantity: id }
const recovery = {
  ...common,
  originalCaseId: id,
  quantity: id,
  discoveryLocation: text,
  itemCondition: z.enum(['resellable', 'damaged']),
}
const inputs = {
  damage: obj({ ...report, incidentId: id.optional(), sourceReceiptLineId: id.optional() }),
  loss: obj(report),
  recovery: obj(recovery),
  restoration: obj({ ...common, originalCaseId: id, quantity: id }),
  correction: obj({ ...common, originalMovementId: id, delta: s.int32 }),
}
const paths = {
  damage: '/damage-reports',
  loss: '/loss-reports',
  recovery: '/recoveries',
  restoration: '/restorations',
  correction: '/stock-corrections',
}
const perms = {
  damage: 'damage:report',
  loss: 'loss:report',
  recovery: 'recovery:request',
  restoration: 'recovery:request',
  correction: 'stock-adjustments:request',
}
async function postCase(db: Db, c: Row, executionId?: number, correctsId?: number) {
  const before = await db.stockState(c.editionId)
  await db.rows(
    q`update inventory_cases set state='approved',authorized_by=${db.actor.id} where id=${c.id} and state='pending'`,
  )
  await db.insert('stock_movements', {
    caseId: c.id,
    actorId: db.actor.id,
    executionId,
    correctsId,
  })
  if (c.kind === 'restoration')
    await db.insert('damage_dispositions', {
      caseId: c.originalCaseId,
      action: 'restored',
      quantity: c.delta,
      reason: c.reason,
      actorId: db.actor.id,
    })
  await db.warn(c.editionId, before)
}
for (const kind of Object.keys(inputs) as (keyof typeof inputs)[]) {
  route(
    'post',
    paths[kind],
    'report' + kind[0].toUpperCase() + kind.slice(1),
    perms[kind],
    shape,
    async (db, p, b) => {
      await db.unpaused()
      const { future, late } = await db.one(
        q`select ${b.occurredAt}::timestamptz>clock_timestamp() future,(${b.occurredAt}::timestamptz at time zone 'Asia/Phnom_Penh')::date<(now() at time zone 'Asia/Phnom_Penh')::date late`,
      )
      guard(!future, 'FUTURE_OCCURRENCE', 'Occurrence is in the future.', 422)
      guard(!late || b.delayReason, 'DELAY_REASON_REQUIRED', 'Explain delayed entry.', 422)
      let editionId = b.bookId,
        incidentId = b.incidentId
      if (b.originalCaseId) {
        const original = await db.one(
          q`select * from inventory_cases where id=${b.originalCaseId} and state='posted' and kind=${kind === 'recovery' ? 'loss' : 'damage'}`,
        )
        editionId = original.editionId
        guard(b.quantity <= -original.delta, 'EXCESS_RECOVERY')
      }
      if (kind === 'correction') {
        const orig = await db.one(q`select * from stock_movements where id=${b.originalMovementId}`)
        guard(
          Math.sign(orig.delta) === -Math.sign(b.delta) &&
            Math.abs(b.delta) <= Math.abs(orig.delta),
          'INVALID_CORRECTION',
        )
        editionId = orig.editionId
      }
      const bal = await db.one(
        q`select b.* from stock_balances b join book_editions e on e.id=b.id where b.id=${editionId} and e.status<>'archived'`,
      )
      const delta = b.delta ?? (b.originalCaseId ? b.quantity : -b.quantity)
      guard(delta !== 0 && bal.freeQty + delta >= 0, 'INSUFFICIENT_STOCK')
      if (kind === 'damage') {
        if (b.sourceReceiptLineId)
          await db.one(
            q`select from receipt_lines r join order_lines l on l.id=r.order_line_id where r.id=${b.sourceReceiptLineId} and l.edition_id=${editionId} and r.accepted>=${b.quantity}`,
          )
        if (incidentId) await db.one(q`select from damage_incidents where id=${incidentId}`)
        else {
          const same = await db.find(
            q`select id from damage_incidents where lower(description)=lower(${b.description}) and (occurred_at at time zone 'Asia/Phnom_Penh')::date=(${b.occurredAt}::timestamptz at time zone 'Asia/Phnom_Penh')::date order by id limit 1`,
          )
          incidentId =
            same?.id ??
            (
              await db.insert('damage_incidents', {
                recordId: await db.record('incident'),
                description: b.description,
                occurredAt: b.occurredAt,
              })
            ).id
        }
      }
      const before = await db.stockState(editionId)
      const recordId = await db.record(kind)
      const c = await db.insert('inventory_cases', {
        recordId,
        editionId,
        kind,
        delta,
        unitCost: bal.averageCost,
        incidentId,
        originalCaseId: b.originalCaseId,
        sourceReceiptLineId: b.sourceReceiptLineId,
        reason: b.reason,
        description: b.description,
        discoveryLocation: b.discoveryLocation,
        itemCondition: b.itemCondition,
        reportedBy: db.actor.id,
        occurredAt: b.occurredAt,
        state: 'pending',
      })
      for (const fileId of b.evidenceFileIds ?? []) {
        await db.one(q`select from file_assets where uploaded_by=${db.actor.id} and id=${fileId}`)
        await db.insert('attachments', {
          recordId,
          fileId,
          purpose: 'evidence',
          linkedBy: db.actor.id,
        })
      }
      const limited =
        kind === 'damage' &&
        db.actor.role === 'manager' &&
        !late &&
        (
          await db.one(
            q`select sum(-delta)<=5 and sum(-delta*unit_cost)<=50 eligible from inventory_cases where incident_id=${incidentId} and state in ('pending','approved','posted')`,
          )
        ).eligible
      if (limited) await postCase(db, c)
      else await db.propose(recordId, kind, b.reason, { ...b, editionId, delta })
      if (kind === 'damage') await db.notice('damage.reported', { caseId: c.id }, 'admin', recordId)
      await db.warn(editionId, before)
      return get(db, c.id)
    },
    {
      body: inputs[kind],
      created: true,
      access:
        kind === 'damage'
          ? 'Independent Manager posting at most 5 copies AND USD 50 per known incident. Other reports need Admin.'
          : 'Requires Admin authorization before posting.',
    },
  )
}
route(
  'get',
  base + '/:id/impact',
  'caseImpact',
  'damage:read-financial-impact',
  obj({ caseId: id, balanceVersion: stringQty, unitCostUsd: s.cost, impactUsd: text }),
  async (db, p) =>
    db.one(
      q`select c.id case_id,b.version::text balance_version,coalesce(m.unit_cost,c.unit_cost)::text unit_cost_usd,round(c.delta*coalesce(m.unit_cost,c.unit_cost),2)::text impact_usd from inventory_cases c join stock_balances b on b.id=c.edition_id left join stock_movements m on m.case_id=c.original_case_id where c.id=${p.id}`,
    ),
  { roles: admin },
)
for (const action of actions)
  route(
    'post',
    base + '/:id/' + action,
    action + 'Case',
    'inventory-cases:' + action,
    shape,
    async (db, p, b) => {
      const c = await db.one(
        q`select c.*,a.snapshot from inventory_cases c join approval_requests a on a.record_id=c.record_id where c.id=${p.id} and c.discrepancy_id is null and a.id=${b.approvalId}`,
      )
      guard(c.state === 'pending', 'STALE_APPROVAL')
      const executionId = await db.decide(c.recordId, b, action)
      if (action === 'approve') {
        await db.unpaused()
        const bal = await db.one(
          q`select version::text version,average_cost from stock_balances where id=${c.editionId}`,
        )
        guard(bal.version === b.reviewedBalanceVersion, 'STALE_APPROVAL')
        if (c.kind === 'correction') {
          const remaining = await db.one(
            q`select abs(o.delta::bigint)-coalesce((select sum(abs(m.delta::bigint)) from stock_movements m where m.corrects_id=o.id),0) n from stock_movements o where o.id=${c.snapshot.originalMovementId}`,
          )
          guard(Number(remaining.n) >= Math.abs(c.delta), 'INVALID_CORRECTION')
        }
        if (c.kind === 'restoration')
          guard(
            await db.find(
              q`select from inventory_cases o where o.id=${c.originalCaseId} and -o.delta>=${c.delta}+(select coalesce(sum(quantity),0) from damage_dispositions where case_id=o.id and action in ('restored','returned','written_off'))`,
            ),
            'EXCESS_RECOVERY',
          )
        if (c.kind === 'recovery' && c.itemCondition === 'damaged') {
          const orig = await db.one(
            q`select -delta as total from inventory_cases where id=${c.originalCaseId}`,
          )
          const used = await db.one(
            q`select coalesce(sum(delta),0) n from inventory_cases where original_case_id=${c.originalCaseId} and state in ('posted','approved')`,
          )
          guard(+used.n + c.delta <= orig.total, 'EXCESS_RECOVERY')
          await db.rows(
            q`update inventory_cases set state='approved',authorized_by=${db.actor.id} where id=${c.id}`,
          )
          await db.insert('damage_dispositions', {
            caseId: c.id,
            action: 'segregated',
            quantity: c.delta,
            reason: b.reason,
            actorId: db.actor.id,
          })
        } else {
          if (c.kind === 'recovery')
            guard(
              await db.find(
                q`select from inventory_cases o where o.id=${c.originalCaseId} and -o.delta>=${c.delta}+(select coalesce(sum(delta),0) from inventory_cases where original_case_id=o.id and state in ('approved','posted'))`,
              ),
              'EXCESS_RECOVERY',
            )
          await postCase(db, c, executionId, c.snapshot.originalMovementId)
        }
      } else
        await db.rows(
          q`update inventory_cases set state=${action === 'reject' ? 'rejected' : 'withdrawn'} where id=${p.id}`,
        )
      return get(db, c.id)
    },
    {
      body:
        action === 'approve'
          ? obj({ ...decision, reviewedBalanceVersion: stringQty })
          : obj(decision),
      roles: action === 'withdraw' ? team : admin,
    },
  )
route(
  'post',
  base + '/:id/dispositions',
  'handleDamage',
  'damage:clear-hold',
  shape,
  async (db, p, b) => {
    await db.unpaused()
    const c = await db.one(q`select * from inventory_cases where id=${p.id} and kind='damage'`)
    guard(b.quantity <= -c.delta, 'INVALID_QUANTITY')
    if (b.action === 'cleared') {
      guard(
        ['withdrawn', 'rejected'].includes(c.state) &&
          b.quantity === -c.delta &&
          (await db.find(
            q`select from damage_dispositions where case_id=${c.id} and action='inspected' and quantity=${b.quantity}`,
          )),
        'INSPECTION_REQUIRED',
      )
    }
    if (b.action === 'written_off')
      guard(
        c.state === 'posted' &&
          (await db.find(
            q`select 1 where ${-c.delta}::int>=${b.quantity}::int+(select coalesce(sum(quantity),0) from damage_dispositions where case_id=${c.id} and action in ('returned','restored','written_off'))`,
          )),
        'ALREADY_DISPOSED',
      )
    await db.insert('damage_dispositions', { ...b, caseId: c.id, actorId: db.actor.id })
    if (b.action === 'cleared') {
      const prior = await db.stockState(c.editionId)
      await db.one(
        q`update stock_holds set state='released',ended_at=clock_timestamp(),ended_by=${db.actor.id} where case_id=${c.id} and state='active' returning id`,
      )
      await db.warn(c.editionId, prior)
    }
    return get(db, c.id)
  },
  {
    roles: admin,
    body: obj({
      action: z.enum(['inspected', 'cleared', 'written_off', 'segregated']),
      quantity: id,
      reason,
    }),
  },
)
route(
  'get',
  base + '/:id/dispositions',
  'listDispositions',
  'damage:read',
  page(obj({ id, action: text, quantity: id, reason: text, actorId: id, recordedAt: time })),
  async (db, p, b, f) => {
    await get(db, p.id)
    return paginate(
      db,
      f,
      q`select id,action,quantity,reason,actor_id,recorded_at from damage_dispositions where case_id=${p.id}`,
      { recordedAt: q`recorded_at` },
      q`recorded_at desc`,
      q`id desc`,
    )
  },
  { query: list('recordedAt') },
)

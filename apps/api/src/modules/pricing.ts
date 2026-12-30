import {
  s,
  q,
  z,
  Db,
  route,
  obj,
  id,
  text,
  reason,
  admin,
  team,
  actions,
  decision,
  usd,
  many,
  time,
  stringQty,
  match,
  paginate,
  page,
  list,
  guard,
} from '../routes.js'
import { Decimal } from 'decimal.js'
const shape = obj({
  changeId: id,
  bookId: id,
  version: id,
  approvalId: id,
  currentPriceUsd: usd.nullable(),
  proposedUsd: usd,
  reason: text,
  state: z.enum(['pending', 'rejected', 'withdrawn', 'applied']),
  requestedBy: id,
  lastInvoiceCostUsd: s.cost.nullable(),
  invoiceDate: z.iso.date().nullable(),
})
const visible = (db: Db) =>
  q`select c.id change_id,c.edition_id book_id,a.record_version version,a.id approval_id,a.snapshot->>'previousPrice' current_price_usd,c.proposed_usd,c.reason,c.state,a.requested_by,last.unit_cost last_invoice_cost_usd,last.invoice_date from price_changes c join approval_requests a on a.record_id=c.record_id left join lateral(select r.unit_cost,i.invoice_date::text invoice_date from receipt_lines r join order_lines l on l.id=r.order_line_id join goods_receipts g on g.id=r.receipt_id join supplier_invoices i on i.id=g.invoice_id where l.edition_id=c.edition_id and r.accepted>0 order by g.received_at desc limit 1) last on true where (${db.actor.role === 'admin'} or a.requested_by=${db.actor.id})`
const change = (db: Db, k: number) => db.one(q`${visible(db)} and c.id=${k}`)
export async function applyPrice(db: Db, k: number, recordId: number, price: string) {
  await db.rows(
    q`update selling_prices set ended_at=clock_timestamp() where edition_id=${k} and ended_at is null`,
  )
  return db.insert('selling_prices', {
    editionId: k,
    sourceId: recordId,
    priceUsd: price,
    approvedBy: db.actor.id,
  })
}
route(
  'get',
  '/books/:bookId/prices',
  'getPriceHistory',
  'prices:read-history',
  page(
    obj({
      priceId: id,
      priceUsd: usd,
      effectiveAt: time,
      endedAt: time.nullable(),
      approvedBy: id,
    }),
  ),
  async (db, p, b, f) =>
    paginate(
      db,
      f,
      q`select id price_id,price_usd,effective_at,ended_at,approved_by from selling_prices where edition_id=${p.bookId}`,
      { effectiveAt: q`effective_at` },
      q`effective_at desc`,
      q`id desc`,
    ),
  { query: list('effectiveAt') },
)
route(
  'post',
  '/books/:bookId/price-changes',
  'proposePrice',
  'prices:request',
  shape,
  async (db, p, b) => {
    const cur = await db.one(
      q`select sp.id,sp.price_usd,e.status from book_editions e left join selling_prices sp on sp.edition_id=e.id and sp.ended_at is null where e.id=${p.bookId}`,
    )
    guard(cur.status !== 'archived', 'BOOK_ARCHIVED')
    guard(cur.id === b.expectedPriceId, 'STALE_APPROVAL')
    guard(
      new Decimal(b.proposedUsd).gt(0),
      'INVALID_PRICE',
      'Provide a positive selling price.',
      422,
    )
    guard(
      !(await db.find(
        q`select from price_changes where edition_id=${p.bookId} and state='pending'`,
      )),
      'PRICE_CHANGE_PENDING',
    )
    const recordId = await db.record('price')
    const c = await db.insert('price_changes', {
      recordId,
      editionId: p.bookId,
      proposedUsd: b.proposedUsd,
      reason: b.reason,
      state: 'pending',
    })
    await db.propose(recordId, 'price', b.reason, { ...b, previousPrice: cur.priceUsd })
    return change(db, c.id)
  },
  { created: true, body: obj({ expectedPriceId: id.nullable(), proposedUsd: usd, reason }) },
)
route(
  'get',
  '/price-changes',
  'listPriceChanges',
  'prices:request',
  page(shape),
  async (db, p, b, f) =>
    paginate(
      db,
      f,
      q`${visible(db)} and ${match(q`c.state`, f.state)}`,
      { changeId: q`c.id` },
      q`c.id desc`,
      q`c.id desc`,
    ),
  {
    query: list('changeId', { state: many(shape.shape.state) }),
    access: 'Manager sees own proposals.',
  },
)
route(
  'get',
  '/price-changes/:id',
  'getPriceChange',
  'prices:request',
  shape,
  async (db, p) => change(db, p.id),
  { access: 'Manager sees own proposals.' },
)
const impact = (db: Db, k: number) =>
  db.one(
    q`select c.id change_id,b.version::text balance_version,case when b.version>0 then b.average_cost end average_cost_usd,case when b.version>0 then round(100*(c.proposed_usd-b.average_cost)/c.proposed_usd,2)::text end margin_pct from price_changes c join stock_balances b on b.id=c.edition_id where c.id=${k}`,
  )
route(
  'get',
  '/price-changes/:id/impact',
  'getPriceImpact',
  'prices:read-margin',
  obj({
    changeId: id,
    balanceVersion: stringQty,
    averageCostUsd: s.cost.nullable(),
    marginPct: text.nullable(),
  }),
  async (db, p) => impact(db, p.id),
  { roles: admin },
)
for (const action of actions)
  route(
    'post',
    '/price-changes/:id/' + action,
    action + 'Price',
    'prices:' + action,
    shape,
    async (db, p, b) => {
      const c = await db.one(
        q`select c.*,a.snapshot from price_changes c join approval_requests a on a.record_id=c.record_id where c.id=${p.id}`,
      )
      await db.decide(c.recordId, b, action)
      if (action === 'approve') {
        const review = await impact(db, p.id)
        const old = await db.find(
          q`select id from selling_prices where edition_id=${c.editionId} and ended_at is null`,
        )
        guard(
          (old?.id ?? null) === c.snapshot.expectedPriceId &&
            b.reviewedBalanceVersion === review.balanceVersion,
          'STALE_APPROVAL',
        )
        guard(
          !review.averageCostUsd ||
            new Decimal(c.proposedUsd).gte(review.averageCostUsd) ||
            b.confirmBelowCost,
          'BELOW_COST_CONFIRMATION_REQUIRED',
          'Confirm below-cost pricing.',
          422,
        )
        await applyPrice(db, c.editionId, c.recordId, c.proposedUsd)
      }
      await db.rows(
        q`update price_changes set state=${action === 'approve' ? 'applied' : action === 'withdraw' ? 'withdrawn' : 'rejected'},below_cost_confirmed=${b.confirmBelowCost ?? false} where id=${p.id}`,
      )
      return change(db, p.id)
    },
    {
      roles: action === 'withdraw' ? team : admin,
      body:
        action === 'approve'
          ? obj({ ...decision, reviewedBalanceVersion: stringQty, confirmBelowCost: z.boolean() })
          : obj(decision),
      access: action === 'withdraw' ? 'Requester only.' : undefined,
    },
  )

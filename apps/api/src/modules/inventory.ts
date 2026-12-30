import {
  s,
  q,
  z,
  Db,
  type Row,
  SQL,
  route,
  obj,
  id,
  text,
  qty,
  reason,
  admin,
  team,
  staff,
  usd,
  range,
  many,
  search,
  time,
  stringQty,
  match,
  interval,
  contains,
  paginate,
  page,
  list,
  name,
  paused,
  guard,
} from '../routes.js'
import { Decimal } from 'decimal.js'
const books = q`from book_editions e join inventory_availability a on a.edition_id=e.id join inventory_summary i on i.edition_id=e.id
join stock_balances b on b.id=e.id join categories c on c.id=e.category_id join book_languages l on l.id=e.language_id
left join publishers p on p.id=e.publisher_id left join location_labels h on h.id=e.shelf_label_id left join location_labels t on t.id=e.storage_label_id
cross join lateral(select array(select x.name from edition_authors u join authors x on x.id=u.author_id where u.edition_id=e.id order by credit_order) as authors) au`
const basic = q`e.id book_id,e.title,e.book_code,a.sellable_qty,${paused} trading_paused`
const review = q`exists(select from sale_restrictions where edition_id=e.id and lifted_at is null)`
const pending = q`exists(select from inventory_cases where edition_id=e.id and state='pending')`
const investigation = q`exists(select from count_lines cl join discrepancies d on d.line_id=cl.id where cl.edition_id=e.id and d.state='investigating')`
const last = q`(select max(cs.ended_at) from count_sessions cs join count_lines cl on cl.session_id=cs.id where cl.edition_id=e.id and cs.state='completed')`
const balances = q`b.posted_qty,b.held_qty,b.free_qty,i.minimum_qty,i.stock_status,${review} under_review,b.version::text balance_version,b.updated_at`
const details = q`e.isbn,c.name category,l.name language,p.name publisher,au.authors author_names,e.edition_label,e.book_format format,e.status,e.cover_id,e.publication_year,h.name shelf_label,t.name storage_label,a.price_usd`
export const balanceQuery = q`select ${basic},${balances} ${books}`
const bookQuery = q`select ${basic},${details} ${books}`
const bookSchema = obj({ ...s.book.shape, coverId: id.nullable(), publicationYear: qty.nullable() })
const inventoryRow = s.balance.extend(bookSchema.shape)
const inventoryQuery = q`select ${basic},${balances},${details} ${books}`
const extra = obj({
  lastReceiptAt: time.nullable(),
  lastSaleAt: time.nullable(),
  lastVerifiedCountAt: time.nullable(),
  hasInvestigation: z.boolean(),
  hasPendingAdjustment: z.boolean(),
})
const bfilters = {
  q: search,
  categoryId: many(id),
  authorId: many(id),
  languageId: many(id),
  publisherId: id.optional(),
  status: many(s.status),
  shelfLabelId: id.optional(),
  storageLabelId: id.optional(),
  minPrice: usd.optional(),
  maxPrice: usd.optional(),
  hasIsbn: z.boolean().optional(),
  hasCover: z.boolean().optional(),
}
const ifilters = {
  q: search,
  categoryId: many(id),
  stockStatus: many(s.level),
  underReview: z.boolean().optional(),
  hasHold: z.boolean().optional(),
  hasPendingAdjustment: z.boolean().optional(),
  hasInvestigation: z.boolean().optional(),
  neverCounted: z.boolean().optional(),
  minQty: qty.optional(),
  maxQty: qty.optional(),
  updatedSince: time.optional(),
  lastCountFrom: time.optional(),
  lastCountTo: time.optional(),
}
export function selectList(db: Db, f: Row, inventory: boolean) {
  const t = f.q?.toLowerCase() ?? '',
    isbn = t.replace(/[\s-]/g, '').toUpperCase()
  const relevance = q`case when e.isbn=${isbn} then 1 when lower(e.book_code)=${t} then 2 when lower(e.title)=${t} then 3 when starts_with(lower(e.title),${t}) then 4 when ${contains(q`e.title`, t)} then 5 when ${contains(q`array_to_string(au.authors, ' ')`, t)} then 6 when ${contains(q`concat_ws(' ',p.name,c.name)`, t)} then 7 when ${contains(q`concat_ws(' ',l.name,h.name,t.name,e.book_code)`, t)} then 8 else 9 end`
  const conditions = [match(q`e.category_id`, f.categoryId)]
  if (t) conditions.push(q`${relevance} < 9`)
  if (inventory) {
    conditions.push(
      match(q`i.stock_status`, f.stockStatus),
      match(review, f.underReview),
      match(q`(b.held_qty>0)`, f.hasHold),
      match(pending, f.hasPendingAdjustment),
      match(investigation, f.hasInvestigation),
      match(q`(${last} is null)`, f.neverCounted),
      interval(last, { from: f.lastCountFrom, to: f.lastCountTo }),
    )
    if (f.updatedSince) conditions.push(q`b.updated_at>=${f.updatedSince}`)
    if (f.minQty !== undefined) conditions.push(q`b.free_qty>=${f.minQty}`)
    if (f.maxQty !== undefined) conditions.push(q`b.free_qty<=${f.maxQty}`)
    guard(!(f.minQty > f.maxQty), 'INVALID_PARAMETER', 'Invalid quantity range.', 400)
  } else {
    if (db.actor.role === 'cashier') conditions.push(q`e.status='active'`)
    conditions.push(
      match(q`e.status`, f.status ?? ['active', 'inactive']),
      match(q`e.language_id`, f.languageId),
      match(q`e.publisher_id`, f.publisherId),
      match(q`e.shelf_label_id`, f.shelfLabelId),
      match(q`e.storage_label_id`, f.storageLabelId),
      match(q`(e.isbn is not null)`, f.hasIsbn),
      match(q`(e.cover_id is not null)`, f.hasCover),
    )
    if (f.authorId)
      conditions.push(
        q`exists(select from edition_authors where edition_id=e.id and ${match(q`author_id`, f.authorId)})`,
      )
    if (f.minPrice) conditions.push(q`a.price_usd>=${f.minPrice}`)
    if (f.maxPrice) conditions.push(q`a.price_usd<=${f.maxPrice}`)
    if (f.minPrice && f.maxPrice)
      guard(
        new Decimal(f.minPrice).lte(f.maxPrice),
        'INVALID_PARAMETER',
        'Invalid price range.',
        400,
      )
  }
  const where = q`where ${q.join(conditions, q` and `)}`
  return {
    where,
    query: q`${inventory ? inventoryQuery : bookQuery} ${where}`,
    order: t ? q`${relevance},e.book_code` : q`e.book_code`,
  }
}
for (const inv of [false, true]) {
  const sorts: Record<string, SQL> = {
    bookCode: q`e.book_code`,
    title: q`e.title`,
    updatedAt: inv ? q`b.updated_at` : q`e.updated_at`,
  }
  Object.assign(
    sorts,
    inv
      ? {
          postedQty: q`b.posted_qty`,
          heldQty: q`b.held_qty`,
          freeQty: q`b.free_qty`,
          minimumQty: q`e.minimum_qty`,
          lastCountAt: last,
        }
      : { priceUsd: q`a.price_usd`, createdAt: q`e.created_at` },
  )
  route(
    'get',
    inv ? '/inventory' : '/books',
    inv ? 'listInventory' : 'listBooks',
    inv ? 'inventory:read' : 'books:read',
    page(inv ? inventoryRow : bookSchema),
    async (db, p, b, f) => {
      const { query, order } = selectList(db, f, inv)
      return paginate(db, f, query, sorts, order, q`e.id`)
    },
    {
      roles: inv ? team : staff,
      query: list(Object.keys(sorts).join(' '), inv ? ifilters : bfilters),
    },
  )
}
route(
  'get',
  '/books/:bookId',
  'getBook',
  'books:read',
  bookSchema,
  async (db, p) =>
    db.one(
      q`${bookQuery} where e.id=${p.bookId} and (e.status='active' or ${db.actor.role !== 'cashier'})`,
    ),
  { roles: staff },
)
route(
  'get',
  '/inventory/summary',
  'inventorySummary',
  'inventory:read-summary',
  obj({
    activeTitles: stringQty,
    sellableCopies: stringQty,
    inStockTitles: stringQty,
    lowTitles: stringQty,
    outTitles: stringQty,
    inactiveTitlesWithStock: stringQty,
    heldCopies: stringQty,
    damageUnits: stringQty,
    lossUnits: stringQty,
    unresolvedDifferences: stringQty,
    pendingApprovals: stringQty,
    lastFullCountId: id.nullable(),
    lastFullCountAt: time.nullable(),
    tradingPaused: z.boolean(),
  }),
  async (db, p, b, f) => {
    guard(!!f.from === !!f.to, 'INVALID_PARAMETER', 'Provide both times.', 400)
    const when = f.from
      ? interval(q`posted_at`, f)
      : q`(posted_at at time zone 'Asia/Phnom_Penh')::date=(now() at time zone 'Asia/Phnom_Penh')::date`
    return db.one(q`select
 (count(*) filter(where e.status='active'))::text active_titles,
 coalesce(sum(a.sellable_qty),0)::text sellable_copies,
 (count(*) filter(where e.status='active' and i.stock_status='in_stock'))::text in_stock_titles,
 (count(*) filter(where e.status='active' and i.stock_status='low'))::text low_titles,
 (count(*) filter(where e.status='active' and i.stock_status='out'))::text out_titles,
 (count(*) filter(where e.status='inactive' and b.posted_qty>0))::text inactive_titles_with_stock,
 coalesce(sum(b.held_qty),0)::text held_copies,
 (select coalesce(-sum(delta),0)::text from stock_movements where kind='damage' and ${when}) damage_units,
 (select coalesce(-sum(delta),0)::text from stock_movements where kind='loss' and ${when}) loss_units,
 (select count(*)::text from discrepancies where state<>'resolved') unresolved_differences,
 (select count(*)::text from approval_requests where state='pending') pending_approvals,
 (select id from count_sessions where state='completed' order by ended_at desc limit 1) last_full_count_id,
 (select max(ended_at) from count_sessions where state='completed') last_full_count_at,
 ${paused} trading_paused ${books}`)
  },
  { query: range },
)
route(
  'get',
  '/inventory/:bookId',
  'getBalance',
  'inventory:read',
  obj({ ...s.balance.shape, ...extra.shape }),
  async (db, p) => ({
    ...(await db.one(q`${balanceQuery} where e.id=${p.bookId}`)),
    ...(await db.one(
      q`select (select max(posted_at) from stock_movements where edition_id=e.id and kind='receipt') last_receipt_at,null last_sale_at,${last} last_verified_count_at,${pending} has_pending_adjustment,${investigation} has_investigation from book_editions e where e.id=${p.bookId}`,
    )),
  }),
)
export const valuation = q`select id book_id,average_cost::text average_cost_usd,round(posted_qty*average_cost,2)::text posted_value_usd,round(held_qty*average_cost,2)::text held_value_usd,round(free_qty*average_cost,2)::text available_value_usd,version::text balance_version from stock_balances`
route(
  'get',
  '/inventory/:bookId/valuation',
  'getValuation',
  'inventory:read-valuation',
  obj({
    bookId: id,
    averageCostUsd: s.cost,
    postedValueUsd: text,
    heldValueUsd: text,
    availableValueUsd: text,
    balanceVersion: stringQty,
  }),
  async (db, p) => db.one(q`${valuation} where id=${p.bookId}`),
  { roles: admin },
)
export const ledger = q`select m.id movement_id,m.edition_id book_id,m.book_code,e.title,m.kind,m.delta,m.qty_before,m.qty_after,case when opening_id is not null then 'opening' when receipt_line_id is not null then 'receipt_line' when supplier_return_line_id is not null then 'supplier_return_line' else 'inventory_case' end source_type,coalesce(opening_id,receipt_line_id,supplier_return_line_id,case_id) source_id,m.actor_id,m.occurred_at,m.posted_at,m.reason,m.corrects_id,x.request_id approval_id from stock_movements m join book_editions e on e.id=m.edition_id left join executions x on x.id=m.execution_id`
route(
  'get',
  '/stock-movements',
  'listMovements',
  'stock-movements:read',
  page(s.movement),
  async (db, p, b, f) =>
    paginate(
      db,
      f,
      q`select * from (${ledger}) v where ${interval(q`posted_at`, f)} and ${match(q`book_id`, f.bookId)} and ${match(q`actor_id`, f.actorId)} and ${match(q`kind`, f.kind)} and ${match(q`source_type`, f.sourceType)} and ${match(q`source_id`, f.sourceId)} and ${match(q`corrects_id`, f.correctsId)} and ${match(q`(delta>0)`, f.direction ? f.direction === 'in' : undefined)}`,
      {
        postedAt: q`posted_at`,
        occurredAt: q`occurred_at`,
        delta: q`delta`,
        bookCode: q`book_code`,
      },
      q`posted_at desc`,
      q`movement_id desc`,
    ),
  {
    query: list('postedAt occurredAt delta bookCode', {
      ...range,
      bookId: id.optional(),
      actorId: id.optional(),
      kind: many(s.kinds),
      sourceType: s.movement.shape.sourceType.optional(),
      sourceId: id.optional(),
      correctsId: id.optional(),
      direction: z.enum(['in', 'out']).optional(),
    }),
  },
)
route(
  'get',
  '/stock-movements/:movementId',
  'getMovement',
  'stock-movements:read',
  s.movement,
  async (db, p) => db.one(q`${ledger} where m.id=${p.movementId}`),
)

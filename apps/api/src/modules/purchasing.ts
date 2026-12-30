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
  qty,
  reason,
  expectedVersion,
  admin,
  team,
  actions,
  decision,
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
  setFields,
  guard,
  checkVersion,
} from '../routes.js'
const optional = text.nullable().optional()
const supplierFields = { name: text, contacts: optional, address: optional, notes: optional }
const supplier = obj({
  supplierId: id,
  supplierCode: text,
  name: text,
  contacts: text.nullable(),
  address: text.nullable(),
  notes: text.nullable(),
  isActive: z.boolean(),
})
const suppliers = q`select id supplier_id,supplier_code,name,contacts,address,notes,is_active from suppliers`
const getSupplier = (db: Db, k: number) => db.one(q`${suppliers} where id=${k}`)
route(
  'get',
  '/suppliers',
  'listSuppliers',
  'suppliers:read',
  page(supplier),
  async (db, p, b, f) =>
    paginate(
      db,
      f,
      q`${suppliers} where ${contains(q`concat_ws(' ',name,supplier_code)`, f.q)} and ${match(q`is_active`, f.isActive)}`,
      { name: q`name` },
      q`name`,
      q`id`,
    ),
  { query: list('name', { q: search, isActive: z.boolean().optional() }) },
)
route('get', '/suppliers/:id', 'getSupplier', 'suppliers:read', supplier, async (db, p) =>
  getSupplier(db, p.id),
)
route(
  'post',
  '/suppliers',
  'createSupplier',
  'suppliers:create',
  supplier,
  async (db, p, b) =>
    getSupplier(
      db,
      (
        await db.insert('suppliers', {
          ...b,
          supplierCode: 'SUP-' + crypto.randomUUID().slice(0, 12),
        })
      ).id,
    ),
  { created: true, body: obj(supplierFields) },
)
route(
  'patch',
  '/suppliers/:id',
  'updateSupplier',
  'suppliers:update',
  supplier,
  async (db, p, b) => {
    guard(Object.keys(b).length, 'INVALID_BODY', 'Supply a change.', 422)
    if (b.isActive === false)
      guard(
        !(await db.find(
          q`select from purchase_orders where supplier_id=${p.id} and state not in ('received','closed','cancelled','rejected') union all select from supplier_returns where supplier_id=${p.id} and state='pending'`,
        )),
        'ARCHIVE_BLOCKED',
      )
    await db.rows(q`update suppliers set ${setFields(b)} where id=${p.id}`)
    return getSupplier(db, p.id)
  },
  { body: obj({ ...supplierFields, isActive: z.boolean() }).partial() },
)
const link = obj({
  supplierId: id,
  bookId: id,
  supplierSku: text.nullable(),
  isActive: z.boolean(),
})
route(
  'put',
  '/suppliers/:id/books/:bookId',
  'linkSupplierBook',
  'suppliers:update',
  link,
  async (db, p, b) =>
    db.one(
      q`insert into supplier_editions(supplier_id,edition_id,supplier_sku,is_active) values(${p.id},${p.bookId},${b.supplierSku},${b.isActive}) on conflict(supplier_id,edition_id) do update set supplier_sku=excluded.supplier_sku,is_active=excluded.is_active returning supplier_id,edition_id book_id,supplier_sku,is_active`,
    ),
  { body: obj({ supplierSku: text.nullable(), isActive: z.boolean() }) },
)
route(
  'get',
  '/suppliers/:id/books',
  'listSupplierBooks',
  'suppliers:read',
  page(link),
  async (db, p, b, f) =>
    paginate(
      db,
      f,
      q`select supplier_id,edition_id book_id,supplier_sku,is_active from supplier_editions where supplier_id=${p.id}`,
      { bookId: q`edition_id` },
      q`edition_id`,
      q`id`,
    ),
  { query: list('bookId') },
)
const O = '/purchase-orders',
  R = '/receipts',
  T = '/supplier-returns'
const poInput = {
  supplierId: id,
  lines: z
    .array(obj({ bookId: id, quantity: id, unitCostUsd: s.cost }))
    .min(1)
    .max(500),
}
const header = obj({
  orderId: id,
  supplierId: id,
  reference: text,
  version: id,
  state: text,
  approvalId: id.nullable(),
  orderedAt: time.nullable(),
})
const order = header.extend({
  lines: z.array(
    obj({ orderLineId: id, bookId: id, quantity: id, unitCostUsd: s.cost, outstanding: stringQty }),
  ),
})
const orders = q`select o.id order_id,o.supplier_id,r.reference,r.version,o.state,a.id approval_id,o.ordered_at from purchase_orders o join business_records r on r.id=o.record_id left join approval_requests a on a.record_id=o.record_id and a.record_version=r.version`
const getOrder = async (db: Db, k: number) => ({
  ...(await db.one(q`${orders} where o.id=${k}`)),
  lines: await db.rows(
    q`select l.id order_line_id,l.edition_id book_id,l.quantity,l.unit_cost unit_cost_usd,f.outstanding::text outstanding from order_lines l join order_fulfilment f on f.order_line_id=l.id where l.order_id=${k} order by l.id`,
  ),
})
async function fill(db: Db, k: number, b: Row) {
  guard((await getSupplier(db, b.supplierId)).isActive, 'SUPPLIER_INACTIVE')
  for (const x of b.lines) {
    guard(
      (await db.one(q`select status from book_editions where id=${x.bookId}`)).status !==
        'archived',
      'BOOK_ARCHIVED',
    )
    await db.insert('order_lines', {
      orderId: k,
      editionId: x.bookId,
      quantity: x.quantity,
      unitCost: x.unitCostUsd,
    })
  }
  return getOrder(db, k)
}
route(
  'post',
  O,
  'createOrder',
  'purchase-orders:create',
  order,
  async (db, p, b) =>
    fill(
      db,
      (
        await db.insert('purchase_orders', {
          recordId: await db.record('order'),
          supplierId: b.supplierId,
        })
      ).id,
      b,
    ),
  { created: true, body: obj(poInput) },
)
route(
  'get',
  O,
  'listOrders',
  'purchase-orders:read',
  page(header),
  async (db, p, b, f) =>
    paginate(
      db,
      f,
      q`${orders} where ${match(q`o.supplier_id`, f.supplierId)} and ${match(q`o.state`, f.state)}`,
      { orderId: q`o.id` },
      q`o.id desc`,
      q`o.id desc`,
    ),
  {
    query: list('orderId', {
      supplierId: id.optional(),
      state: many(
        z.enum([
          'draft',
          'pending',
          'authorized',
          'ordered',
          'partial',
          'received',
          'closed',
          'rejected',
          'cancelled',
        ]),
      ),
    }),
  },
)
route('get', O + '/:id', 'getOrder', 'purchase-orders:read', order, async (db, p) =>
  getOrder(db, p.id),
)
async function working(db: Db, k: number, b: Row, states: string[]) {
  const o = await db.one(
    q`select o.*,r.version from purchase_orders o join business_records r on o.record_id=r.id where o.id=${k}`,
  )
  checkVersion(o.version, b.expectedVersion)
  guard(states.includes(o.state), 'ORDER_NOT_OPEN')
  return o
}
route(
  'patch',
  O + '/:id',
  'reviseOrder',
  'purchase-orders:update',
  order,
  async (db, p, b) => {
    const o = await working(db, p.id, b, ['draft', 'rejected', 'authorized'])
    await db.rows(q`delete from order_lines where order_id=${o.id}`)
    await db.rows(
      q`update purchase_orders set state='draft',authorized_by=null,supplier_id=${b.supplierId} where id=${p.id}`,
    )
    await db.bump(o.recordId)
    return fill(db, p.id, b)
  },
  { body: obj({ ...poInput, expectedVersion }) },
)
for (const action of ['submit', 'approve', 'reject', 'place', 'close', 'cancel'] as const) {
  route(
    'post',
    O + '/:id/' + action,
    action + 'Order',
    'purchase-orders:' + action,
    order,
    async (db, p, b) => {
      const states = {
        submit: ['draft'],
        approve: ['pending'],
        reject: ['pending'],
        place: ['authorized'],
        close: ['ordered', 'partial'],
        cancel: ['draft', 'authorized', 'rejected'],
      }
      const o = await working(db, p.id, b, states[action])
      guard((await getSupplier(db, o.supplierId)).isActive, 'SUPPLIER_INACTIVE')
      if (action === 'submit')
        await db.propose(o.recordId, 'purchase', b.reason, await getOrder(db, p.id))
      if (action === 'approve' || action === 'reject') await db.decide(o.recordId, b, action)
      if (action === 'close')
        for (const l of (await getOrder(db, p.id)).lines)
          if (+l.outstanding)
            await db.insert('order_closures', {
              recordId: await db.record('closure'),
              orderLineId: l.orderLineId,
              quantity: Number(l.outstanding),
              reason: b.reason,
              authorizedBy: db.actor.id,
            })
      const state = {
        submit: 'pending',
        approve: 'authorized',
        reject: 'rejected',
        place: 'ordered',
        close: 'closed',
        cancel: 'cancelled',
      }[action]
      await db.rows(
        q`update purchase_orders set ${setFields({ state, authorizedBy: action === 'approve' ? db.actor.id : undefined, orderedAt: action === 'place' ? q`clock_timestamp()` : undefined })} where id=${p.id}`,
      )
      return getOrder(db, p.id)
    },
    {
      roles: ['submit', 'place'].includes(action) ? team : admin,
      body: ['approve', 'reject'].includes(action)
        ? obj(decision)
        : obj({ expectedVersion, reason }),
    },
  )
}
const receiptHeader = obj({
  receiptId: id,
  orderId: id,
  supplierId: id,
  invoiceNo: text,
  deliveryRef: text,
  receivedAt: time,
  receivedBy: id,
})
const receipt = receiptHeader.extend({
  lines: z.array(
    obj({
      receiptLineId: id,
      orderLineId: id,
      delivered: id,
      accepted: qty,
      rejected: qty,
      rejectionReason: text.nullable(),
      unitCostUsd: s.cost,
    }),
  ),
})
const receipts = q`select g.id receipt_id,g.supplier_id,g.order_id,i.invoice_no,g.delivery_ref,g.received_at,g.received_by from goods_receipts g join supplier_invoices i on i.id=g.invoice_id`
const getReceipt = async (db: Db, k: number) => ({
  ...(await db.one(q`${receipts} where g.id=${k}`)),
  lines: await db.rows(
    q`select id receipt_line_id,order_line_id,delivered,accepted,rejected,rejection_reason,unit_cost unit_cost_usd from receipt_lines where receipt_id=${k} order by id`,
  ),
})
route(
  'get',
  R,
  'listReceipts',
  'receipts:read',
  page(receiptHeader),
  async (db, p, b, f) =>
    paginate(
      db,
      f,
      q`${receipts} where ${match(q`g.order_id`, f.orderId)} and ${match(q`g.supplier_id`, f.supplierId)} and ${interval(q`received_at`, f)}`,
      { receivedAt: q`received_at` },
      q`received_at desc`,
      q`g.id desc`,
    ),
  { query: list('receivedAt', { orderId: id.optional(), supplierId: id.optional(), ...range }) },
)
route('get', R + '/:id', 'getReceipt', 'receipts:read', receipt, async (db, p) =>
  getReceipt(db, p.id),
)
route(
  'post',
  R,
  'receiveStock',
  'receipts:create',
  receipt,
  async (db, p, b) => {
    await db.unpaused()
    const o = await working(db, b.orderId, b, ['ordered', 'partial'])
    const supplierId = o.supplierId
    let inv = await db.find(
      q`select id,invoice_date::text invoice_date from supplier_invoices where supplier_id=${supplierId} and invoice_no=${b.invoiceNo}`,
    )
    if (inv) guard(inv.invoiceDate === b.invoiceDate, 'INVOICE_CONFLICT')
    else
      inv = await db.insert('supplier_invoices', {
        supplierId,
        invoiceDate: b.invoiceDate,
        invoiceNo: b.invoiceNo,
      })
    const g = await db.insert('goods_receipts', {
      recordId: await db.record('receipt'),
      orderId: o.id,
      supplierId,
      invoiceId: inv.id,
      deliveryRef: b.deliveryRef,
      receivedBy: db.actor.id,
    })
    for (const line of b.lines) {
      guard(
        line.accepted + line.rejected === line.delivered &&
          (!line.rejected || line.rejectionReason),
        'INVALID_INSPECTION',
        'Reconcile all delivered copies and explain rejections.',
        422,
      )
      const l = await db.one(
        q`select l.edition_id,l.unit_cost,f.outstanding from order_lines l join order_fulfilment f on f.order_line_id=l.id where l.id=${line.orderLineId} and l.order_id=${o.id}`,
      )
      guard(line.accepted <= Number(l.outstanding), 'EXCESS_RECEIPT')
      const before = await db.stockState(l.editionId)
      const r = await db.insert('receipt_lines', {
        ...line,
        orderId: o.id,
        receiptId: g.id,
        unitCost: l.unitCost,
      })
      if (line.rejected)
        await db.insert('rejection_actions', {
          receiptLineId: r.id,
          outcome: 'reported',
          quantity: line.rejected,
          actorId: db.actor.id,
          notes: line.rejectionReason,
        })
      await db.warn(l.editionId, before)
    }
    await db.rows(
      q`update purchase_orders set state=case when exists(select from order_fulfilment where order_id=${o.id} and outstanding>0) then 'partial' else 'received' end where id=${o.id}`,
    )
    await db.notice('receipt.created', { receiptId: g.id }, 'team', g.recordId)
    return getReceipt(db, g.id)
  },
  {
    created: true,
    body: obj({
      orderId: id,
      expectedVersion,
      invoiceNo: text,
      invoiceDate: z.iso.date(),
      deliveryRef: text,
      lines: z
        .array(
          obj({
            orderLineId: id,
            delivered: id,
            accepted: qty,
            rejected: qty,
            rejectionReason: optional,
          }),
        )
        .min(1)
        .max(500),
    }),
  },
)
const origin = z.enum(['accepted', 'rejected', 'written_off'])
const retLine = { receiptLineId: id, quantity: id, origin, damageCaseId: id.nullable() }
const retHead = obj({
  returnId: id,
  supplierId: id,
  reason,
  state: text,
  approvalId: id,
  version: id,
})
const ret = retHead.extend({ lines: z.array(obj(retLine)) })
const returns = q`select t.id return_id,t.supplier_id,t.reason,t.state,a.id approval_id,a.record_version version from supplier_returns t join approval_requests a on a.record_id=t.record_id`
const getReturn = async (db: Db, k: number) => ({
  ...(await db.one(q`${returns} where t.id=${k}`)),
  lines: await db.rows(
    q`select receipt_line_id,quantity,origin,damage_case_id from supplier_return_lines where return_id=${k} order by id`,
  ),
})
async function eligible(db: Db, l: Row, supplier: number) {
  const r = await db.one(
    q`select rl.*,ol.edition_id,b.free_qty from receipt_lines rl join goods_receipts g on g.id=rl.receipt_id join order_lines ol on ol.id=rl.order_line_id join stock_balances b on b.id=ol.edition_id where rl.id=${l.receiptLineId} and g.supplier_id=${supplier}`,
  )
  if (l.origin === 'accepted') {
    const damage = await db.one(
      q`select coalesce(-sum(delta),0)::int n from inventory_cases where source_receipt_line_id=${r.id} and kind='damage' and state in ('posted','pending')`,
    )
    r.accepted -= damage.n
  }
  const prev = await db.one(
    q`select coalesce(sum(sl.quantity),0)::int used from supplier_return_lines sl join supplier_returns sr on sr.id=sl.return_id where sl.receipt_line_id=${r.id} and sl.origin=${l.origin} and sr.state='completed'`,
  )
  guard(
    l.quantity + prev.used <= (l.origin === 'rejected' ? r.rejected : r.accepted),
    'INELIGIBLE_RETURN',
  )
  if (l.origin === 'accepted') guard(l.quantity <= r.freeQty, 'INSUFFICIENT_STOCK')
  if (l.origin === 'written_off')
    guard(
      await db.find(
        q`select from inventory_cases c where id=${l.damageCaseId ?? null} and source_receipt_line_id=${r.id} and kind='damage' and state='posted' and -delta>=${l.quantity}+(select coalesce(sum(quantity),0) from damage_dispositions where case_id=c.id and action in ('returned','written_off','restored'))`,
      ),
      'INELIGIBLE_RETURN',
    )
  return r.editionId
}
route(
  'post',
  T,
  'requestSupplierReturn',
  'supplier-returns:request',
  ret,
  async (db, p, b) => {
    const recordId = await db.record('return')
    const t = await db.insert('supplier_returns', {
      recordId,
      supplierId: b.supplierId,
      reason: b.reason,
      state: 'pending',
    })
    for (const line of b.lines) {
      await eligible(db, line, b.supplierId)
      await db.insert('supplier_return_lines', { returnId: t.id, ...line })
    }
    await db.propose(recordId, 'supplier_return', b.reason, b)
    return getReturn(db, t.id)
  },
  {
    created: true,
    body: obj({
      supplierId: id,
      reason,
      lines: z
        .array(obj({ ...retLine, damageCaseId: id.optional() }))
        .min(1)
        .max(100),
    }),
  },
)
route(
  'get',
  T,
  'listSupplierReturns',
  'suppliers:read',
  page(retHead),
  async (db, p, b, f) =>
    paginate(db, f, returns, { returnId: q`t.id` }, q`t.id desc`, q`t.id desc`),
  { query: list('returnId') },
)
route('get', T + '/:id', 'getSupplierReturn', 'suppliers:read', ret, async (db, p) =>
  getReturn(db, p.id),
)
for (const action of actions)
  route(
    'post',
    T + '/:id/' + action,
    action + 'SupplierReturn',
    'supplier-returns:' + action,
    ret,
    async (db, p, b) => {
      const t = await db.one(q`select * from supplier_returns where id=${p.id}`)
      const executionId = await db.decide(t.recordId, b, action)
      if (action === 'approve') {
        await db.unpaused()
        await db.rows(
          q`update supplier_returns set authorized_by=${db.actor.id},state='approved' where id=${t.id}`,
        )
        for (const l of await db.rows(
          q`select * from supplier_return_lines where return_id=${t.id}`,
        )) {
          const k = await eligible(db, l, t.supplierId)
          const before = await db.stockState(k)
          if (l.origin === 'accepted')
            await db.insert('stock_movements', {
              supplierReturnLineId: l.id,
              executionId,
              actorId: db.actor.id,
            })
          else if (l.origin === 'rejected')
            await db.insert('rejection_actions', {
              receiptLineId: l.receiptLineId,
              outcome: 'returned',
              quantity: l.quantity,
              actorId: db.actor.id,
              notes: b.reason,
            })
          else
            await db.insert('damage_dispositions', {
              caseId: l.damageCaseId,
              action: 'returned',
              quantity: l.quantity,
              actorId: db.actor.id,
              reason: b.reason,
            })
          await db.warn(k, before)
        }
      }
      await db.rows(
        q`update supplier_returns set state=${action === 'approve' ? 'completed' : action === 'reject' ? 'rejected' : 'withdrawn'} where id=${t.id}`,
      )
      return getReturn(db, t.id)
    },
    { roles: action === 'withdraw' ? team : admin, body: obj(decision) },
  )

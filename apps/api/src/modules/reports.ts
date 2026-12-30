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
  admin,
  team,
  staff,
  range,
  many,
  search,
  time,
  stringQty,
  match,
  interval,
  paginate,
  page,
  list,
  name,
  guard,
} from '../routes.js'
import { Download, excel } from '../routes.js'
import { balanceQuery, valuation, ledger, selectList } from './inventory.js'
import { count, C, P } from './counts.js'
import ExcelJS from 'exceljs'
import PDFDocument from 'pdfkit'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const fonts = new Map<string, Promise<Buffer>>()
async function typeface(file: string) {
  let cached = fonts.get(file)
  if (!cached) {
    const { readFile } = await import('node:fs/promises')
    cached = readFile(require.resolve(file))
      .then((data) => require('wawoff2').decompress(data))
      .then((bytes) => Buffer.from(bytes))
    fonts.set(file, cached)
  }
  return cached
}
const notice = obj({
  notificationId: id,
  category: text,
  priority: text,
  messageKey: text,
  arguments: z.record(z.string(), z.unknown()),
  createdAt: time,
  readAt: time.nullable(),
})
const inbox = (db: Db) =>
  q`select n.id notification_id,n.category,n.priority,n.message_key,n.arguments,n.created_at,r.read_at from notifications n join notification_recipients r on n.id=r.notification_id where r.employee_id=${db.actor.id}`
route(
  'get',
  '/notifications',
  'getInbox',
  'notifications:read',
  page(notice),
  async (db, p, b, f) =>
    paginate(
      db,
      f,
      q`${inbox(db)} and ${match(q`n.priority`, f.priority)} and ${match(q`n.category`, f.category)} and ${match(q`(r.read_at is null)`, f.unread)}`,
      { createdAt: q`n.created_at` },
      q`n.created_at desc`,
      q`n.id desc`,
    ),
  {
    roles: staff,
    query: list('createdAt', {
      priority: z.enum(['normal', 'high', 'urgent']).optional(),
      category: search,
      unread: z.boolean().optional(),
    }),
  },
)
route(
  'post',
  '/notifications/:id/read',
  'markRead',
  'notifications:read',
  notice,
  async (db, p) => {
    await db.rows(
      q`update notification_recipients set read_at=coalesce(read_at,clock_timestamp()) where notification_id=${p.id} and employee_id=${db.actor.id}`,
    )
    return db.one(q`${inbox(db)} and n.id=${p.id}`)
  },
  { roles: staff, body: obj({}) },
)
route(
  'post',
  '/notifications/read-all',
  'markAllRead',
  'notifications:read',
  obj({ updated: qty }),
  async (db) => ({
    updated: (
      await db.rows(
        q`update notification_recipients set read_at=clock_timestamp() where read_at is null and employee_id=${db.actor.id} returning id`,
      )
    ).length,
  }),
  { roles: staff, body: obj({}) },
)
const events = obj({
  eventId: id,
  actorId: id.nullable(),
  action: text,
  targetType: text,
  targetKey: text,
  reason: text.nullable(),
  loggedAt: time,
})
route(
  'get',
  '/audit-events',
  'listAuditEvents',
  'audit:read',
  page(events),
  async (db, p, b, f) =>
    paginate(
      db,
      f,
      q`select id event_id,actor_id,action,target_type,target_key,reason,logged_at from audit_events where ${match(q`actor_id`, f.actorId)} and ${interval(q`logged_at`, f)} and ${match(q`action`, f.action)}`,
      { loggedAt: q`logged_at` },
      q`logged_at desc`,
      q`id desc`,
    ),
  { roles: admin, query: list('loggedAt', { ...range, actorId: id.optional(), action: search }) },
)
const review = obj({
  approvalId: id,
  reference: text,
  recordId: id,
  version: id,
  requestedBy: id,
  action: text,
  reason: text,
  state: s.reviewState,
  submittedAt: time,
  expiresAt: time.nullable(),
})
route(
  'get',
  '/approvals',
  'listApprovals',
  'approvals:read',
  page(review),
  async (db, p, b, f) =>
    paginate(
      db,
      f,
      q`select a.id approval_id,r.reference,a.record_id,a.record_version version,a.requested_by,a.action,a.reason,a.state,a.submitted_at,a.expires_at from approval_requests a join business_records r on r.id=a.record_id where (${db.actor.role === 'admin'} or a.requested_by=${db.actor.id}) and ${match(q`a.requested_by`, f.requestedBy)} and ${match(q`a.state`, f.state)} and ${match(q`a.action`, f.action)} and ${interval(q`a.submitted_at`, f)}`,
      { submittedAt: q`a.submitted_at` },
      q`a.submitted_at desc`,
      q`a.id desc`,
    ),
  {
    query: list('submittedAt', {
      ...range,
      requestedBy: id.optional(),
      state: many(s.reviewState),
      action: search,
    }),
    access: 'Managers see their own submissions only.',
  },
)
const auditReport = obj({
  bookId: id,
  postedQty: qty,
  heldQty: qty,
  ledgerQty: stringQty,
  activeHolds: stringQty,
})
route(
  'get',
  '/reports/reconciliation',
  'checkLedger',
  'reports:read',
  page(auditReport),
  async (db, p, b, f) =>
    paginate(
      db,
      f,
      q`select edition_id book_id,posted_qty,held_qty,ledger_qty::text,active_holds::text from ledger_reconciliation where (${!f.differencesOnly} or posted_qty<>ledger_qty or held_qty<>active_holds)`,
      { bookId: q`edition_id` },
      q`edition_id`,
      q`edition_id`,
    ),
  { query: list('bookId', { differencesOnly: z.boolean().optional() }) },
)
route(
  'get',
  '/reports/count-accuracy',
  'countAccuracy',
  'reports:read',
  page(
    obj({
      countId: id,
      endedAt: time,
      titles: stringQty,
      firstPct: text.nullable(),
      verifiedPct: text.nullable(),
    }),
  ),
  async (db, p, b, f) =>
    paginate(
      db,
      f,
      q`select c.id count_id,c.ended_at,a.titles::text,a.first_pct::text,a.verified_pct::text from count_accuracy a join count_sessions c on c.id=a.session_id where c.state='completed' and ${interval(q`c.ended_at`, f)}`,
      { endedAt: q`c.ended_at` },
      q`c.ended_at desc`,
      q`c.id desc`,
    ),
  { query: list('endedAt', range) },
)
route(
  'get',
  '/reports/losses',
  'financialLossSummary',
  'inventory:read-valuation',
  obj({ grossLossUsd: text, recoveriesUsd: text, netLossUsd: text }),
  async (db, p, b, f) =>
    db.one(
      q`select round(gross,2)::text gross_loss_usd,round(recovered,2)::text recoveries_usd,round(gross-recovered,2)::text net_loss_usd from (select coalesce(sum(-delta*unit_cost) filter(where kind in ('loss','damage')),0) gross,coalesce(sum(delta*unit_cost) filter(where kind in ('recovery','restoration')),0) recovered from stock_movements where ${interval(q`posted_at`, f)}) totals`,
    ),
  { roles: admin, query: range },
)
const exportsByName = {
  inventory: balanceQuery,
  movements: ledger,
  valuation,
  receipts: q`select g.delivery_ref,g.received_at,l.edition_id book_id,r.accepted,r.rejected,r.delivered,r.unit_cost::text unit_cost_usd from receipt_lines r join goods_receipts g on g.id=r.receipt_id join order_lines l on l.id=r.order_line_id`,
  cases: q`select id case_id,edition_id book_id,kind,delta,reported_at,state from inventory_cases where discrepancy_id is null`,
  counts: q`select c.id count_id,c.name,c.ended_at,r.titles::text,r.first_pct::text,r.verified_pct::text from count_sessions c join count_accuracy r on r.session_id=c.id where c.state='completed'`,
}
async function spreadsheet(rows: Row[], tab: string) {
  const wb = new ExcelJS.Workbook(),
    ws = wb.addWorksheet(tab, { views: [{ state: 'frozen', ySplit: 1 }] })
  const keys = Object.keys(rows[0] ?? {})
  ws.columns = keys.map((k) => ({
    header: k,
    key: k,
    width: Math.max(
      18,
      Math.min(48, ...rows.slice(0, 100).map((r) => String(r[k] ?? '').length + 2)),
    ),
  }))
  ws.addRows(rows)
  ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } }
  ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF144438' } }
  return new Download(Buffer.from(await wb.xlsx.writeBuffer()), excel, 'Shelfwise-' + tab + '.xlsx')
}
for (const [key, query] of Object.entries(exportsByName)) {
  const date = (
    {
      movements: 'posted_at',
      receipts: 'received_at',
      cases: 'reported_at',
      counts: 'ended_at',
    } as Row
  )[key]
  const book = key !== 'counts'
  route(
    'get',
    '/exports/' + key,
    'export_' + key,
    'reports:export',
    z.any(),
    async (db, p, b, f) => {
      const filter = key === 'inventory' ? selectList(db, f, true).where : q.empty()
      const rows = await db.rows(
        q`select * from (${query} ${filter}) v where ${date ? interval(q`${name(date)}`, f) : q`true`} and ${book ? match(q`book_id`, f.bookId) : q`true`} order by 1 limit 50001`,
      )
      guard(rows.length <= 50000, 'EXPORT_TOO_LARGE', 'Narrow the date range or book filter.', 422)
      return spreadsheet(rows, key)
    },
    {
      binary: excel,
      roles: key === 'valuation' ? admin : team,
      query: {
        ...(book ? { bookId: id.optional() } : {}),
        ...(date ? range : {}),
        ...(key === 'inventory'
          ? { stockStatus: many(s.level), categoryId: many(id), q: search }
          : {}),
      },
    },
  )
}
route(
  'get',
  C + '/export',
  'exportCount',
  'reports:export',
  z.any(),
  async (db, p) => {
    guard((await count(db, p.countId)).state === 'completed', 'REPORT_UNAVAILABLE')
    return spreadsheet(
      await db.rows(
        q`select l.book_code,l.title,r.expected_qty,r.first_qty::text,r.first_difference::text,r.verified_qty::text,r.verified_difference::text from count_results r join count_lines l on l.id=r.line_id where r.session_id=${p.countId} order by r.line_id`,
      ),
      'count',
    )
  },
  { binary: excel },
)
async function pdf(rows: Row[], blind: boolean, k: number, pass?: number) {
  const doc = new PDFDocument({ size: 'A4', margin: 32, autoFirstPage: false })
  const chunks: Buffer[] = []
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on('data', (x) => chunks.push(x))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)
  })
  doc.registerFont(
    'latin',
    await typeface('@fontsource/noto-sans/files/noto-sans-latin-400-normal.woff2'),
  )
  doc.registerFont(
    'khmer',
    await typeface('@fontsource/noto-sans-khmer/files/noto-sans-khmer-khmer-400-normal.woff2'),
  )
  const cols = blind
    ? ['Code', 'Title', 'Shelf', 'Storage', 'Shelf qty', 'Back qty']
    : ['Code', 'Title', 'Expected', 'First', 'Verified', 'Delta']
  const positions = [37, 115, 343, 411, 469, 525]
  const widths = [74, 221, 65, 56, 53, 40]
  const draw = (x: string, i: number, y: number) => {
    doc
      .font(/[\u1780-\u17FF]/.test(x) ? 'khmer' : 'latin')
      .fontSize(8)
      .text(x, positions[i], y, { width: widths[i], height: 21, ellipsis: true })
  }
  let index = 0
  do {
    doc.addPage()
    doc
      .fillColor('#144438')
      .font('latin')
      .fontSize(19)
      .text('Shelfwise   /   ' + (blind ? 'Blind count' : 'Verified count'), 34, 31)
    doc
      .fontSize(10)
      .text(
        'Count ' + k + (pass ? '     Pass ' + pass : '') + '      /      Page ' + (1 + index / 24),
        34,
        65,
      )
    doc.rect(32, 91, 531, 26).fill('#144438').fillColor('white')
    cols.forEach((x, i) => draw(x, i, 98))
    rows.slice(index, index + 24).forEach((r, n) => {
      const y = 118 + n * 28
      doc
        .rect(32, y, 531, 28)
        .fill(n % 2 ? '#f0f5f3' : '#ffffff')
        .fillColor('#122f29')
      const line = blind
        ? [r.bookCode, r.title, r.shelfLabel, r.storageLabel, '______', '______']
        : [r.bookCode, r.title, r.expectedQty, r.firstQty, r.verifiedQty, r.verifiedDifference]
      line.forEach((x, i) => draw(String(x ?? '-'), i, y + 4))
    })
    index += 24
  } while (index < rows.length)
  doc.end()
  return new Download(await done, 'application/pdf', 'Shelfwise-count-' + k + '.pdf')
}
route(
  'get',
  P + '/sheet.pdf',
  'printBlindSheet',
  'stock-counts:read-sheet',
  z.any(),
  async (db, p) => {
    const c = await count(db, p.countId, true)
    guard(c.openPassId === p.passId, 'PASS_CLOSED')
    return pdf(
      await db.rows(
        q`select book_code,title,shelf_label,storage_label from blind_count_entry where session_id=${p.countId} and pass_id=${p.passId} order by line_id`,
      ),
      true,
      p.countId,
      p.passId,
    )
  },
  { binary: 'application/pdf', access: 'Assigned operator only. Blank observation columns.' },
)
route(
  'get',
  C + '/report.pdf',
  'printCount',
  'stock-counts:read-report',
  z.any(),
  async (db, p) => {
    guard((await count(db, p.countId)).state === 'completed', 'REPORT_UNAVAILABLE')
    return pdf(
      await db.rows(
        q`select l.book_code,l.title,r.expected_qty,r.first_qty,r.verified_qty,r.verified_difference from count_results r join count_lines l on l.id=r.line_id where r.session_id=${p.countId} order by r.line_id`,
      ),
      false,
      p.countId,
    )
  },
  { binary: 'application/pdf' },
)

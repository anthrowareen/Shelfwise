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
  usd,
  many,
  time,
  stringQty,
  match,
  paginate,
  page,
  list,
  guard,
  fail,
  json,
} from '../routes.js'
import { Download, excel, Fault } from '../routes.js'
import { newBook, createBook, validateBook } from './catalog.js'
import { applyPrice } from './pricing.js'
import ExcelJS from 'exceljs'
import { Decimal } from 'decimal.js'
import { fileTypeFromBuffer } from 'file-type'
import { createHash, randomUUID } from 'node:crypto'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
const dir = () => process.env.SHELFWISE_FILES || '.shelfwise-private'
const digest = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')
const file = obj({ fileId: id, originalName: text, contentType: text, sizeBytes: stringQty })
async function upload(db: Db, f: Express.Multer.File, isWorkbook = false) {
  const type = await fileTypeFromBuffer(f.buffer).catch(() => undefined)
  guard(
    type &&
      (isWorkbook
        ? [excel]
        : ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
      ).includes(type.mime),
    'UNSUPPORTED_MEDIA_TYPE',
    'Choose a valid supported file.',
    415,
  )
  const objectKey = randomUUID()
  await mkdir(dir(), { recursive: true })
  await writeFile(join(dir(), objectKey), f.buffer, { flag: 'wx' })
  const originalName = Buffer.from(f.originalname, 'latin1')
    .toString('utf8')
    .replace(/[\x00-\x1f\\/]/g, '_')
  return db.insert('file_assets', {
    objectKey,
    originalName,
    contentType: type.mime,
    sizeBytes: f.size,
    uploadedBy: db.actor.id,
    checksum: digest(f.buffer),
  })
}
async function bytes(asset: Row) {
  guard(z.uuid().safeParse(asset.objectKey).success, 'INVALID_FILE_KEY')
  const data = await readFile(join(dir(), asset.objectKey))
  guard(digest(data) === asset.checksum, 'FILE_CHANGED')
  return data
}
route(
  'post',
  '/files',
  'uploadAttachment',
  'attachments:create',
  file,
  async (db, p, b, f, a) => {
    const x = await upload(db, a!)
    return {
      fileId: x.id,
      originalName: x.originalName,
      contentType: x.contentType,
      sizeBytes: String(x.sizeBytes),
    }
  },
  { created: true, upload: true, access: 'Single JPEG, PNG, WebP or PDF up to 8 MiB.' },
)
route(
  'get',
  '/files/:id',
  'downloadAttachment',
  'attachments:read',
  z.any(),
  async (db, p) => {
    const a = await db.one(
      q`select * from file_assets where id=${p.id} and (uploaded_by=${db.actor.id} or ${db.actor.role === 'admin'} or exists(select from book_editions where cover_id=${p.id} and status='active'))`,
    )
    return new Download(await bytes(a), 'application/octet-stream', a.originalName)
  },
  {
    binary: 'application/octet-stream',
    roles: staff,
    access: 'Uploader or Admin. Other staff may fetch active covers only.',
  },
)
const header = [
  'title',
  'categoryId',
  'languageId',
  'quantity',
  'unitCostUsd',
  'priceUsd',
  'minimumQty',
  'isbn',
  'authorIds',
  'publisherId',
  'editionLabel',
  'format',
  'publicationYear',
  'shelfLabelId',
  'storageLabelId',
]
const bookInput = newBook.extend({ quantity: qty, unitCostUsd: s.cost, priceUsd: usd })
async function available(db: Db, date?: string) {
  await db.unpaused()
  guard(
    await db.find(q`select from store_profiles where id=1 and trading_started_at is null`),
    'OPENING_CLOSED',
  )
  if (date)
    guard(
      await db.find(q`select 1 where ${date}::date<=(now() at time zone 'Asia/Phnom_Penh')::date`),
      'INVALID_SETUP_DATE',
      'Choose today or earlier.',
      422,
    )
}
export async function open(db: Db, recordId: number, b: Row, confirmed: boolean, rowId?: number) {
  guard(new Decimal(b.priceUsd).gt(0), 'INVALID_PRICE', 'Use a positive price.', 422)
  guard(
    confirmed || new Decimal(b.priceUsd).gte(b.unitCostUsd),
    'BELOW_COST_CONFIRMATION_REQUIRED',
    'Confirm below-cost pricing.',
    422,
  )
  const { quantity, unitCostUsd, priceUsd, ...meta } = b
  const k = b.bookId ?? (await createBook(db, meta)).bookId
  guard(
    await db.find(
      q`select from stock_balances s join book_editions e on e.id=s.id where e.id=${k} and e.status<>'archived' and s.version=0 and not exists(select from opening_entries where edition_id=e.id) and not exists(select from selling_prices where edition_id=e.id) and not exists(select from price_changes where edition_id=e.id and state='pending')`,
    ),
    'ALREADY_INITIALIZED',
  )
  const row = await db.insert('opening_entries', {
    recordId,
    rowId,
    editionId: k,
    quantity,
    unitCost: unitCostUsd,
    authorizedBy: db.actor.id,
  })
  await applyPrice(db, k, recordId, priceUsd)
  await db.warn(k, undefined)
  return { openingId: row.id, bookId: k, quantity, priceUsd, unitCostUsd }
}
const opening = obj({
  openingId: id,
  bookId: id,
  quantity: qty,
  unitCostUsd: s.cost,
  priceUsd: usd,
})
route(
  'post',
  '/opening-stock',
  'createOpening',
  'opening-stock:create',
  opening,
  async (db, p, b) => {
    await available(db, b.setupDate)
    const result = await open(db, await db.record('opening'), b, b.confirmBelowCost)
    await db.audit('opening.confirm', 'opening', result.openingId, b.reason, undefined, b)
    return result
  },
  {
    roles: admin,
    created: true,
    body: opening
      .omit({ openingId: true })
      .extend({ setupDate: z.iso.date(), confirmBelowCost: z.boolean(), reason }),
  },
)
route(
  'get',
  '/opening-stock',
  'listOpenings',
  'imports:read-history',
  page(opening),
  async (db, p, b, f) =>
    paginate(
      db,
      f,
      q`select o.id opening_id,o.edition_id book_id,o.quantity,o.unit_cost::text unit_cost_usd,p.price_usd from opening_entries o join selling_prices p on p.source_id=o.record_id and p.edition_id=o.edition_id`,
      { openingId: q`o.id` },
      q`o.id desc`,
      q`o.id desc`,
    ),
  { roles: admin, query: list('openingId') },
)
route(
  'post',
  '/store/start-trading',
  'startTrading',
  'store:start-trading',
  obj({ tradingStartedAt: time }),
  async (db, p, b) => {
    await available(db)
    guard(b.confirm === true, 'CONFIRM_REQUIRED')
    return db.one(
      q`update store_profiles set trading_started_at=clock_timestamp() where id=1 returning trading_started_at`,
    )
  },
  {
    roles: admin,
    body: obj({ confirm: z.literal(true), reason }),
    access: 'Closes opening inventory permanently in this database.',
  },
)
route(
  'get',
  '/imports/template',
  'getOpeningTemplate',
  'imports:download-template',
  z.any(),
  async () => {
    const wb = new ExcelJS.Workbook(),
      sheet = wb.addWorksheet('Opening')
    sheet.addRow(header)
    sheet.getRow(1).font = { bold: true }
    sheet.columns.forEach((c) => {
      c.width = 21
    })
    sheet.getColumn('H').numFmt = '@'
    return new Download(Buffer.from(await wb.xlsx.writeBuffer()), excel, 'Shelfwise-Opening.xlsx')
  },
  { binary: excel },
)
const state = z.enum(['uploaded', 'invalid', 'validated', 'committed', 'rejected', 'superseded'])
const summary = obj({
  versionId: id,
  batchId: id,
  reference: text,
  setupDate: z.iso.date(),
  revision: id,
  state,
  previewDigest: text,
  rowCount: qty,
  errors: qty,
  createdBy: id,
  createdAt: time,
})
const preview = summary.extend({
  rows: z.array(obj({ rowNo: id, values: z.record(z.string(), z.unknown()).nullable() })),
  issues: z.array(
    obj({
      rowNo: id.nullable(),
      fieldName: text,
      inputValue: z.string().nullable(),
      message: text,
      suggestion: text,
    }),
  ),
  totalValueUsd: text.optional(),
})
const batches = q`select v.id version_id,v.batch_id,b.batch_ref reference,b.setup_date::text setup_date,v.revision,v.state,v.preview_digest,(select count(*)::int from import_rows where version_id=v.id) row_count,(select count(*)::int from validation_issues where version_id=v.id and severity='error') errors,b.created_by,b.created_at from import_versions v join import_batches b on b.id=v.batch_id`
async function details(db: Db, k: number) {
  const result = await db.one(q`${batches} where v.id=${k}`)
  const rows = await db.rows(
    q`select row_no,validated_values as values from import_rows where version_id=${k} order by row_no`,
  )
  const issues = await db.rows(
    q`select r.row_no,i.field_name,i.input_value,i.message,i.suggestion from validation_issues i left join import_rows r on r.id=i.row_id where i.version_id=${k} order by i.id`,
  )
  const sum = rows.reduce(
    (a, r) => (r.values ? a.plus(new Decimal(r.values.unitCostUsd).times(r.values.quantity)) : a),
    new Decimal(0),
  )
  return {
    ...result,
    rows,
    issues,
    ...(db.actor.role === 'admin' ? { totalValueUsd: sum.toFixed(2) } : {}),
  }
}
route(
  'get',
  '/imports',
  'listImports',
  'imports:read-history',
  page(summary),
  async (db, p, b, f) =>
    paginate(
      db,
      f,
      q`${batches} where ${match(q`v.state`, f.state)}`,
      { versionId: q`v.id` },
      q`v.id desc`,
      q`v.id desc`,
    ),
  { query: list('versionId', { state: many(state) }) },
)
route('get', '/imports/:id', 'previewImport', 'imports:preview', preview, async (db, p) =>
  details(db, p.id),
)
function parseCells(data: Row) {
  const result: Row = {}
  for (const [key, v] of Object.entries(data)) {
    if (v === null || v === undefined || v === '') continue
    if (key === 'authorIds') result[key] = String(v).split(',').map(Number)
    else if (key === 'unitCostUsd' || key === 'priceUsd') {
      const scale = key === 'priceUsd' ? 2 : 8
      if (!/^\d+(\.\d+)?$/.test(String(v)) || new Decimal(v).decimalPlaces() > scale)
        result[key] = 'invalid'
      else result[key] = new Decimal(v).toFixed(scale)
    } else if (key.endsWith('Id') || ['publicationYear', 'quantity', 'minimumQty'].includes(key))
      result[key] = /^\d+$/.test(String(v)) ? Number(v) : v
    else result[key] = String(v)
  }
  return result
}
route(
  'post',
  '/imports',
  'validateOpeningWorkbook',
  'imports:upload',
  preview,
  async (db, p, b, f, file) => {
    await available(db, f.setupDate)
    const book = new ExcelJS.Workbook()
    try {
      await book.xlsx.load(file!.buffer as never)
    } catch {
      fail(422, 'INVALID_WORKBOOK', 'Unreadable XLSX.')
    }
    const ws = book.worksheets[0]
    guard(
      ws &&
        ws.rowCount > 1 &&
        ws.rowCount <= 5001 &&
        ws.columnCount === header.length &&
        header.every((v, i) => ws.getCell(1, i + 1).text === v),
      'INVALID_WORKBOOK',
      'Use the template with 1–5000 data rows.',
      422,
    )
    const asset = await upload(db, file!, true)
    const batch = f.batchId
      ? await db.one(
          q`select * from import_batches where id=${f.batchId} and setup_date=${f.setupDate} and (created_by=${db.actor.id} or ${db.actor.role === 'admin'})`,
        )
      : await db.insert('import_batches', {
          batchRef: 'IMP-' + randomUUID(),
          createdBy: db.actor.id,
          setupDate: f.setupDate,
        })
    const prev = await db.find(
      q`select * from import_versions where batch_id=${batch.id} order by revision desc limit 1`,
    )
    guard(prev?.state !== 'committed', 'ALREADY_COMMITTED')
    if (prev?.state === 'validated')
      await db.rows(q`update import_versions set state='superseded' where id=${prev.id}`)
    const recordId = await db.record('import')
    const v = await db.insert('import_versions', {
      recordId,
      batchId: batch.id,
      revision: (prev?.revision ?? 0) + 1,
      fileId: asset.id,
      previewDigest: digest(Buffer.from(asset.checksum + '-' + recordId + '-' + f.setupDate)),
    })
    let errors = 0
    const known = new Set<string>()
    for (let i = 2; i <= ws.rowCount; i++) {
      const row = ws.getRow(i)
      if (!row.hasValues) continue
      const raw = Object.fromEntries(header.map((n, j) => [n, row.getCell(j + 1).value ?? null]))
      const fields = parseCells(raw)
      const check = bookInput.safeParse(fields)
      const issues = check.success
        ? []
        : check.error.issues.map((i) => ({
            field: String(i.path[0] ?? 'row'),
            message: 'Invalid field',
          }))
      if (Object.values(raw).some((v) => typeof v === 'object' && v !== null))
        issues.push({ field: 'row', message: 'Use plain values without formulas.' })
      if (check.success) {
        const { quantity, priceUsd, unitCostUsd, ...meta } = check.data
        try {
          await validateBook(db, meta)
          fields.isbn = meta.isbn ?? null
          const key =
            fields.isbn ??
            JSON.stringify([
              meta.title.toLowerCase(),
              meta.languageId,
              meta.publisherId,
              meta.authorIds,
              meta.format,
              meta.editionLabel,
            ])
          if (known.has(key)) issues.push({ field: 'isbn', message: 'Duplicate in workbook' })
          known.add(key)
          if (new Decimal(priceUsd).lte(0))
            issues.push({ field: 'priceUsd', message: 'Price must be positive.' })
        } catch (err) {
          if (!(err instanceof Fault)) throw err
          issues.push({ field: err.code.includes('ISBN') ? 'isbn' : 'row', message: err.code })
        }
      }
      const entry = await db.insert('import_rows', {
        versionId: v.id,
        rowNo: i,
        rawCells: json(raw),
        validatedValues: issues.length ? null : json(fields),
      })
      errors += issues.length
      for (const issue of issues)
        await db.insert('validation_issues', {
          versionId: v.id,
          rowId: entry.id,
          fieldName: issue.field,
          inputValue: String(raw[issue.field] ?? '').slice(0, 200),
          severity: 'error',
          message: issue.message,
          suggestion:
            'Check the template, active references and duplicate editions, then upload a revision.',
        })
    }
    guard(
      await db.find(q`select from import_rows where version_id=${v.id}`),
      'EMPTY_WORKBOOK',
      'Add a row.',
      422,
    )
    await db.rows(
      q`update import_versions set state=${errors ? 'invalid' : 'validated'} where id=${v.id}`,
    )
    return details(db, v.id)
  },
  {
    upload: true,
    created: true,
    query: { setupDate: z.iso.date(), batchId: id.optional() },
    access: 'XLSX from the template. Re-upload with batchId to create a revision.',
  },
)
for (const action of ['commit', 'reject'])
  route(
    'post',
    '/imports/:id/' + action,
    action + 'Import',
    'imports:' + action,
    summary,
    async (db, p, b) => {
      await available(db)
      const v = await db.one(q`select * from import_versions where id=${p.id}`)
      guard(
        v.state === 'validated' && v.previewDigest === b.previewDigest,
        'STALE_PREVIEW',
        'Refresh the validated preview.',
      )
      if (action === 'commit') {
        await bytes(await db.one(q`select * from file_assets where id=${v.fileId}`))
        await db.rows(
          q`update import_versions set state='committed',below_cost_confirmed=${b.confirmBelowCost} where id=${v.id}`,
        )
        for (const row of await db.rows(
          q`select * from import_rows where version_id=${v.id} order by row_no`,
        ))
          await open(db, v.recordId, row.validatedValues, b.confirmBelowCost, row.id)
      } else await db.rows(q`update import_versions set state='rejected' where id=${v.id}`)
      await db.notice('imports.' + action, { versionId: v.id }, 'team', v.recordId)
      return db.one(q`${batches} where v.id=${v.id}`)
    },
    {
      roles: admin,
      body:
        action === 'commit'
          ? obj({ previewDigest: text, confirmBelowCost: z.boolean(), reason })
          : obj({ previewDigest: text, reason }),
    },
  )

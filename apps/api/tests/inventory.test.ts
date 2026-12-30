import { provision } from '../src/passwords.js'
import { routes } from '../src/routes.js'
import { writeFile, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import { appFor } from '../src/app.js'
import { connect } from '../src/db.js'
import { seed } from '../src/fixtures.js'
import { q } from '../src/routes.js'
test('Inventory service', async (t) => {
  const temp = await mkdtemp(join(tmpdir(), 'shelfwise-test-'))
  process.env.SHELFWISE_FILES = temp
  t.after(() => rm(temp, { recursive: true, force: true }))
  const db = await connect()
  t.after(() => db.close())
  await seed(db)
  const api = request(appFor(db, true))
  const cookies = ['']
  for (const { username, password } of await provision(db)) {
    const r = await api
      .post('/api/v1/auth/login')
      .send({ username, password, newPassword: crypto.randomUUID() })
      .expect(200)
    cookies.push(r.headers['set-cookie'][0].split(';')[0])
  }
  async function call(
    method: 'get' | 'post' | 'put' | 'patch',
    path: string,
    body?: any,
    code = 200,
    actor = 1,
  ) {
    const r = await api[method]('/api/v1' + path)
      .set('Cookie', cookies[actor])
      .send(body)
    assert.equal(r.status, code, method + ' ' + path + ' ' + JSON.stringify(r.body).slice(0, 360))
    if (r.status >= 400) assert.ok(r.body.code && r.body.requestId)
    if (path.endsWith('.pdf') && r.status === 200) {
      assert.ok(r.body.subarray(0, 4).equals(Buffer.from('%PDF')))
      if (process.env.PREVIEW_DIR)
        await writeFile(
          join(process.env.PREVIEW_DIR, path.endsWith('sheet.pdf') ? 'blind.pdf' : 'report.pdf'),
          r.body,
        )
    }
    return r.body
  }
  const get = (path: string, actor = 1, status = 200) => call('get', path, undefined, status, actor)
  const post = (path: string, body: any, code = 200, actor = 1) =>
    call('post', path, body, code, actor)
  const edition = {
    title: 'ទុំទាវ',
    categoryId: 1,
    languageId: 1,
    shelfLabelId: 1,
    storageLabelId: 2,
  }
  await t.test('Every business operation rejects an absent local identity', async () => {
    for (const route of routes) {
      if (!route.roles.length) continue
      const path = route.path.replace(/:\w+/g, '1')
      await call(route.method, path, undefined, 401, 0)
    }
  })
  await get('/health', 0)
  await get('/books', 0, 401)
  await post('/books', edition, 403, 3)
  const one = await post('/books', edition, 201)
  assert.equal(one.bookCode, 'BK-0001')
  await post('/books', edition, 409)
  await get('/inventory', 3, 403)
  await get('/inventory/1/valuation', 2, 403)
  assert.equal((await get('/books?q=' + encodeURIComponent(edition.title), 3)).items.length, 1)
  await get('/inventory/1')
  await get('/inventory/summary')
  await t.test(
    'Inventory table includes catalog details and accepts combined filters',
    async () => {
      const filters = '?categoryId=1&stockStatus=out&q=' + encodeURIComponent(edition.title)
      const page = await get('/inventory' + filters)
      assert.equal(page.totalItems, '1')
      assert.equal(page.items[0].category, 'Literature')
      assert.equal(page.items[0].language, 'Khmer')
      assert.deepEqual(page.items[0].authorNames, [])
      assert.equal(page.items[0].stockStatus, 'out')
      assert.equal(page.items[0].priceUsd, null)
      await get('/exports/inventory' + filters)
      await get('/inventory?sortOrder=asc', 1, 400)
    },
  )
  await get('/books?categoryId=1&categoryId=2')
  await get('/inventory/1/valuation')
  await get('/stock-movements')
  await call('patch', '/books/1', { expectedUpdatedAt: one.updatedAt, title: 'ទុំទាវ 2026' })
  await call('patch', '/books/1', { expectedUpdatedAt: one.updatedAt, title: 'Conflict' }, 409)
  const pr = await post(
    '/books/1/price-changes',
    { expectedPriceId: null, proposedUsd: '6.50', reason: 'Initial' },
    201,
    2,
  )
  const confirm = {
    expectedVersion: 1,
    approvalId: pr.approvalId,
    reviewedBalanceVersion: '0',
    confirmBelowCost: false,
    reason: 'Reviewed',
  }
  await post('/price-changes/1/approve', confirm, 403, 2)
  await post('/price-changes/1/approve', confirm)
  assert.equal((await get('/books/1')).priceUsd, '6.50')
  await db.transact(async (d) => {
    await d.rows(
      q`update store_profiles set business_hours=case when to_char(now() at time zone 'Asia/Phnom_Penh','HH24')='01' then '03:00-04:00' else '01:00-02:00' end`,
    )
  })
  const draft = await post(
    '/stock-counts',
    { clientRequestId: crypto.randomUUID(), operatorId: 2, name: 'Test' },
    201,
  )
  const started = await post('/stock-counts/1/start', { expectedVersion: 1 }, 200, 2)
  const sheet = '/stock-counts/1/passes/1/lines'
  await get(sheet, 1, 403)
  await get('/stock-counts/1/passes/1/sheet.pdf', 2)
  assert.equal((await get(sheet, 2)).totalLines, 1)
  const rev = (n: number, storageQty: number | null, code = 200) =>
    call(
      'put',
      sheet + '/1/revisions/' + n,
      { shelfQty: 0, storageQty, physicalCounter: null },
      code,
      2,
    )
  assert.equal((await rev(1, null)).physicalQty, null)
  await post('/stock-counts/1/passes/1/submit', { expectedVersion: 2 }, 422, 2)
  await rev(1, 0, 409)
  assert.equal((await rev(2, 0)).physicalQty, '0')
  assert.equal('expectedQty' in (await rev(2, 0)), false)
  const submitted = await post('/stock-counts/1/passes/1/submit', { expectedVersion: 2 }, 200, 2)
  await post('/stock-counts/1/complete', { expectedVersion: submitted.version })
  assert.equal((await get('/stock-counts/1/report')).finalAccuracyPct, '100.00')
  await post('/suppliers', { name: 'Phnom Penh Books' }, 201)
  const po = await post(
    '/purchase-orders',
    { supplierId: 1, lines: [{ bookId: 1, quantity: 30, unitCostUsd: '4.25000000' }] },
    201,
    2,
  )
  const step = { expectedVersion: 1, reason: 'Reviewed' }
  const order = await post('/purchase-orders/1/submit', step, 200, 2)
  await post('/purchase-orders/1/approve', { ...step, approvalId: order.approvalId })
  await post('/purchase-orders/1/place', step, 200, 2)
  const goods = {
    orderId: po.orderId,
    expectedVersion: 1,
    deliveryRef: 'D1',
    invoiceNo: 'I1',
    invoiceDate: '2026-12-28',
    lines: [
      { orderLineId: 1, delivered: 30, accepted: 25, rejected: 5, rejectionReason: 'Torn pages' },
    ],
  }
  await post('/receipts', goods, 201, 2)
  await post('/receipts', goods, 409, 2)
  assert.equal((await get('/inventory/1')).postedQty, 25)
  assert.equal((await get('/purchase-orders/1')).lines[0].outstanding, '5')
  await post('/receipts', { ...goods, deliveryRef: 'D2' }, 409, 2)
  const ret = await post(
    '/supplier-returns',
    {
      supplierId: 1,
      reason: 'Return 2',
      lines: [
        { receiptLineId: 1, origin: 'accepted', quantity: 2 },
        { receiptLineId: 1, origin: 'rejected', quantity: 5 },
      ],
    },
    201,
    2,
  )
  await post('/supplier-returns/1/approve', { ...step, approvalId: ret.approvalId })
  assert.equal((await get('/inventory/1')).postedQty, 23)
  await post(
    '/stock-counts',
    { clientRequestId: crypto.randomUUID(), operatorId: 2, name: 'Second count' },
    201,
  )
  const sc = '/stock-counts/2'
  let curr = await post(sc + '/start', { expectedVersion: 1 }, 200, 2)
  for (const i of [2, 3]) {
    const pass = sc + '/passes/' + i
    await get(sc + '/results', 2, 409)
    await call(
      'put',
      pass + '/lines/2/revisions/1',
      { shelfQty: 11, storageQty: 10, physicalCounter: null },
      200,
      2,
    )
    curr = await post(pass + '/submit', { expectedVersion: curr.version }, 200, 2)
    if (i === 2) curr = await post(sc + '/recounts', { expectedVersion: curr.version }, 200, 2)
  }
  const diff = await get('/discrepancies/1')
  const checked = await post(
    '/discrepancies/1/investigations',
    {
      expectedVersion: diff.version,
      verifiedEntryId: diff.observations.at(-1).entryId,
      finding: 'missing',
      notes: 'Checked both rooms',
    },
    200,
    2,
  )
  assert.equal((await get('/inventory/1')).sellableQty, 0)
  const adj = await post(
    '/discrepancies/1/adjustments',
    { expectedVersion: checked.version, reason: 'Verified shortage' },
    201,
    2,
  )
  await get('/stock-adjustments/1', 4, 404)
  await post(sc + '/release', { expectedVersion: (await get(sc)).version })
  const impact = await get('/stock-adjustments/1/impact')
  const dec = { ...step, approvalId: adj.approvalId, reviewedBalanceVersion: impact.balanceVersion }
  await post('/stock-adjustments/1/approve', dec, 403, 2)
  await post('/stock-adjustments/1/approve', dec)
  await post('/stock-adjustments/1/approve', dec, 409)
  assert.equal((await get('/inventory/1')).postedQty, 21)
  await post(sc + '/complete', { expectedVersion: (await get(sc)).version })
  assert.equal((await get(sc + '/report')).shortageUnits, '2')
  const damage = {
    bookId: 1,
    description: 'Torn pages',
    quantity: 5,
    occurredAt: new Date().toISOString(),
    reason: 'Inspection',
  }
  const small = await post('/damage-reports', damage, 201, 2)
  assert.equal(small.state, 'posted')
  assert.equal((await get('/inventory/1')).postedQty, 16)
  const large = await post(
    '/damage-reports',
    { ...damage, quantity: 1, incidentId: small.incidentId },
    201,
    2,
  )
  assert.equal(large.state, 'pending')
  assert.equal((await get('/inventory/1')).heldQty, 1)
  await post('/inventory-cases/' + large.caseId + '/reject', {
    ...step,
    approvalId: large.approvalId,
  })
  const work = '/inventory-cases/' + large.caseId + '/dispositions'
  for (const action of ['inspected', 'cleared'])
    await post(work, { action, quantity: 1, reason: 'Checked' })
  assert.equal((await get('/inventory/1')).heldQty, 0)
  const recovery = await post(
    '/recoveries',
    {
      originalCaseId: 1,
      quantity: 1,
      reason: 'Found',
      description: 'Back shelf',
      occurredAt: new Date().toISOString(),
      discoveryLocation: 'A-02',
      itemCondition: 'resellable',
    },
    201,
    2,
  )
  const rec = '/inventory-cases/' + recovery.caseId
  await post(rec + '/approve', {
    ...step,
    approvalId: recovery.approvalId,
    reviewedBalanceVersion: (await get(rec + '/impact')).balanceVersion,
  })
  assert.equal((await get('/inventory/1')).postedQty, 17)
  await get('/reports/reconciliation')
  await get('/reports/losses')
  await get('/reports/count-accuracy')
  await get('/notifications')
  await get('/audit-events')
  await get('/approvals')
  await get('/stock-adjustments')
  await get('/stock-movements')
  await get('/stock-counts')
  await get('/suppliers')
  await get('/receipts')
  await get('/price-changes')
  await get('/categories')
  await get('/count-participants')
  await get('/books/1/prices')
  await get('/inventory-cases')
  await get('/supplier-returns')
  await get('/purchase-orders')
  await get('/books/1/catalog')
  await get('/inventory?underReview=false&hasHold=false')
  await get('/books?sortBy=title&sortOrder=desc')
  await get('/stock-counts/2/results')
  await get('/stock-counts/2/report.pdf')
  await get('/exports/valuation', 2, 403)
  await get('/exports/inventory')
  await get('/imports/template')
  const Excel = (await import('exceljs')).default
  const workbook = new Excel.Workbook()
  const table = workbook.addWorksheet('Opening')
  table.addRow([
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
  ])
  table.addRow(['Second edition', 1, 1, 12, '6.00', '5.00'])
  table.addRow(['Third edition', 1, 1, -1, '4.00', '8.00'])
  async function preview(batch = '') {
    const buf = Buffer.from(await workbook.xlsx.writeBuffer())
    const resp = await api
      .post('/api/v1/imports?setupDate=2020-01-01' + batch)
      .set('Cookie', cookies[2])
      .attach('file', buf, 'import.xlsx')
    assert.equal(resp.status, 201, JSON.stringify(resp.body))
    assert.equal('totalValueUsd' in resp.body, false)
    return resp.body
  }
  const invalid = await preview()
  assert.equal(invalid.state, 'invalid')
  table.getCell('D3').value = 3
  const valid = await preview('&batchId=' + invalid.batchId)
  assert.equal(valid.state, 'validated', JSON.stringify(valid))
  const commit = {
    previewDigest: valid.previewDigest,
    reason: 'Opening inventory',
    confirmBelowCost: true,
  }
  const k = '/imports/' + valid.versionId + '/commit'
  await post(k, commit, 403, 2)
  await post(k, { ...commit, confirmBelowCost: false }, 422)
  assert.equal((await get('/inventory')).totalItems, '1')
  await post(k, commit)
  await post(k, commit, 409)
  assert.equal((await get('/inventory')).totalItems, '3')
  assert.equal((await get('/reports/reconciliation?differencesOnly=true')).totalItems, '0')
  await post('/store/start-trading', { confirm: true, reason: 'Begin trading' })
  await post(
    '/opening-stock',
    {
      bookId: 1,
      quantity: 1,
      unitCostUsd: '1.00000000',
      priceUsd: '2.00',
      setupDate: '2020-01-01',
      reason: 'Opening',
      confirmBelowCost: false,
    },
    409,
  )
  await t.test('Catalog integrity, filters, revision protection and role denials', async () => {
    await get('/books?page=0', 1, 400)
    await get('/books?sortBy=averageCost', 1, 400)
    await get('/inventory?minQty=5&maxQty=1', 1, 400)
    await get('/books?status=active&status=inactive')
    await get('/books?categoryId=0', 1, 400)
    await post('/books', { ...edition, isbn: '123' }, 422)
    const newBook = await post('/books', { ...edition, isbn: '978-0-14-032872-1' }, 201)
    await post('/books', { ...edition, isbn: '9780140328721' }, 409)
    assert.equal((await get('/books?q=9780140328721')).items[0].bookId, newBook.bookId)
    const act = '/books/' + newBook.bookId
    const archived = await post(act + '/archive', {
      expectedUpdatedAt: newBook.updatedAt,
      reason: 'No inventory',
    })
    await get(act, 3, 404)
    const restored = await post(act + '/restore', {
      expectedUpdatedAt: archived.updatedAt,
      reason: 'Restock',
    })
    assert.equal(restored.status, 'inactive')
    await post(act + '/activate', { expectedUpdatedAt: restored.updatedAt, reason: 'Reactivated' })
    const c = await get('/books/1/catalog')
    await post('/books/1/archive', { expectedUpdatedAt: c.updatedAt, reason: 'Stock remains' }, 409)
    await call('patch', '/books/1', { expectedUpdatedAt: c.updatedAt, postedQty: 1 }, 422)
    await call('put', '/books/1/minimum', { expectedUpdatedAt: c.updatedAt, minimumQty: 0 })
    await get('/inventory/1/valuation', 3, 403)
    await get('/audit-events', 2, 403)
    await get('/reports/losses', 2, 403)
    await get('/stock-movements/1')
    await get('/opening-stock')
    await get('/stock-counts/2/export')
    await get('/exports/receipts')
    await get('/exports/movements')
    await get('/exports/cases')
    await get('/exports/valuation')
    await get('/exports/counts')
  })
  await t.test('Competing starts and operator transfer', async () => {
    const a = await post(
      '/stock-counts',
      { clientRequestId: crypto.randomUUID(), operatorId: 2, name: 'Concurrent A' },
      201,
    )
    const b = await post(
      '/stock-counts',
      { clientRequestId: crypto.randomUUID(), operatorId: 2, name: 'Concurrent B' },
      201,
    )
    const attempts = await Promise.all(
      [a, b].map((c) =>
        api
          .post('/api/v1/stock-counts/' + c.countId + '/start')
          .set('Cookie', cookies[2])
          .send({ expectedVersion: 1 }),
      ),
    )
    assert.deepEqual(attempts.map((r) => r.status).sort(), [200, 409])
    const current = attempts.find((r) => r.status === 200)!.body
    const base = '/stock-counts/' + current.countId
    const switched = await post(base + '/transfer', {
      expectedVersion: current.version,
      operatorId: 4,
      reason: 'Shift change',
    })
    const url = base + '/passes/' + current.openPassId + '/lines'
    await get(url, 2, 403)
    await get(url, 4)
    await post(
      base + '/cancel',
      { expectedVersion: switched.version, reason: 'Closed test' },
      200,
      4,
    )
  })
  // MORE
})

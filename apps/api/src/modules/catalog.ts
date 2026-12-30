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
  note,
  reason,
  admin,
  team,
  staff,
  search,
  time,
  fmt,
  match,
  contains,
  paginate,
  page,
  list,
  name,
  setFields,
  guard,
} from '../routes.js'
const refs = [
  ['categories', 'categories', 'categoryId'],
  ['authors', 'authors', 'authorId'],
  ['publishers', 'publishers', 'publisherId'],
  ['languages', 'book_languages', 'languageId'],
  ['location-labels', 'location_labels', 'labelId'],
] as const
for (const [path, table, key] of refs) {
  const label = path === 'location-labels',
    lang = path === 'languages'
  const region = z.enum(['shelf', 'storage'])
  const fields: Record<string, z.ZodType> = { name: text.max(240) }
  if (label) fields.area = region
  if (lang) fields.code = text.max(30)
  const result = obj({ ...fields, [key]: id, isActive: z.boolean() })
  const select = q`select id as ${name(key)},name,is_active ${label ? q`,area` : lang ? q`,code` : q.empty()} from ${name(table)}`
  const perm = (label ? 'locations' : path) + ':manage',
    read = path === 'categories' ? 'categories:read' : perm
  const roles = path === 'categories' ? staff : team
  const op = path.replace('-', '_')
  const item = (db: Db, k: number) =>
    db.one(q`${select} where id=${k} and (is_active or ${db.actor.role !== 'cashier'})`)
  route(
    'get',
    '/' + path,
    'list_' + op,
    read,
    page(result),
    async (db, p, b, f) =>
      paginate(
        db,
        f,
        q`${select} where ${contains(q`name`, f.q)} and ${match(q`is_active`, db.actor.role === 'cashier' ? true : f.isActive)} and ${label ? match(q`area`, f.area) : q`true`}`,
        { name: q`name` },
        q`name`,
        q`id`,
      ),
    {
      roles,
      query: list('name', {
        q: search,
        isActive: z.boolean().optional(),
        ...(label ? { area: region.optional() } : {}),
      }),
    },
  )
  route('get', '/' + path + '/:id', 'get_' + op, read, result, async (db, p) => item(db, p.id), {
    roles,
  })
  async function unique(db: Db, b: Row, k?: number) {
    if (b.name) b.name = b.name.trim().normalize('NFC').replace(/\s+/g, ' ')
    if (table === 'categories' && b.name)
      guard(
        !(await db.find(
          q`select from categories where lower(name)=lower(${b.name}) and id<>${k ?? 0}`,
        )),
        'DUPLICATE_CATEGORY',
      )
  }
  route(
    'post',
    '/' + path,
    'create_' + op,
    perm,
    result,
    async (db, p, b) => {
      await unique(db, b)
      return item(db, (await db.insert(table, b)).id)
    },
    { created: true, body: obj(fields) },
  )
  route(
    'patch',
    '/' + path + '/:id',
    'update_' + op,
    perm,
    result,
    async (db, p, b) => {
      guard(Object.keys(b).length, 'INVALID_BODY', 'Provide a change.', 422)
      await unique(db, b, p.id)
      await db.one(q`update ${name(table)} set ${setFields(b)} where id=${p.id} returning id`)
      return item(db, p.id)
    },
    { body: obj({ name: text.max(240).optional(), isActive: z.boolean().optional() }) },
  )
}
export const editionFields = {
  title: text.max(600),
  categoryId: id,
  languageId: id,
  isbn: z.string().max(40).nullable().optional(),
  authorIds: z.array(id).max(100).optional(),
  publisherId: id.nullable().optional(),
  editionLabel: text.nullable().optional(),
  format: text.nullable().optional(),
  publicationYear: z.number().int().min(1).max(9999).nullable().optional(),
  description: note.nullable().optional(),
  coverId: id.nullable().optional(),
  shelfLabelId: id.nullable().optional(),
  storageLabelId: id.nullable().optional(),
  confirmDistinctEdition: z.boolean().optional(),
}
export const newBook = obj({ ...editionFields, minimumQty: qty.optional() })
const catalog = obj({
  bookId: id,
  bookCode: text,
  title: text,
  categoryId: id,
  languageId: id,
  isbn: text.nullable(),
  authorIds: z.array(id),
  publisherId: id.nullable(),
  editionLabel: text.nullable(),
  format: text.nullable(),
  publicationYear: id.nullable(),
  description: text.nullable(),
  coverId: id.nullable(),
  shelfLabelId: id.nullable(),
  storageLabelId: id.nullable(),
  minimumQty: qty,
  status: s.status,
  updatedAt: time,
  createdAt: time,
})
const record = (db: Db, k: number) =>
  db.one(
    q`select id book_id,book_code,title,isbn,category_id,language_id,publisher_id,edition_label,book_format format,publication_year,description,cover_id,shelf_label_id,storage_label_id,minimum_qty,status,${fmt('e.updated_at')} updated_at,${fmt('e.created_at')} created_at,array(select author_id from edition_authors where edition_id=e.id order by credit_order) author_ids from book_editions e where id=${k}`,
  )
export function isbnCode(input?: string | null) {
  if (!input?.trim()) return null
  const x = input.replace(/[\s-]/g, '').toUpperCase()
  const valid =
    /^(?:\d{9}[0-9X]|97[89]\d{10})$/.test(x) &&
    [...x].reduce(
      (a, c, i) => a + (c === 'X' ? 10 : Number(c)) * (x.length === 10 ? 10 - i : i % 2 ? 3 : 1),
      0,
    ) %
      (x.length === 10 ? 11 : 10) ===
      0
  guard(valid, 'INVALID_ISBN', 'Check the ISBN and check digit.', 422)
  return x
}
export async function validateBook(db: Db, b: Row, k = 0) {
  if (b.isbn !== undefined) b.isbn = isbnCode(b.isbn)
  if (b.title) b.title = b.title.normalize('NFC').trim()
  if (b.isbn)
    guard(
      !(await db.find(q`select from book_editions where isbn=${b.isbn} and id<>${k}`)),
      'DUPLICATE_ISBN',
      'This ISBN already exists.',
    )
  for (const [field, table, area] of [
    ['categoryId', 'categories'],
    ['languageId', 'book_languages'],
    ['publisherId', 'publishers'],
    ['shelfLabelId', 'location_labels', 'shelf'],
    ['storageLabelId', 'location_labels', 'storage'],
  ]) {
    if (b[field])
      guard(
        await db.find(
          q`select from ${name(table)} where id=${b[field]} and is_active ${area ? q`and area=${area}` : q.empty()}`,
        ),
        area ? 'INVALID_LOCATION' : 'INVALID_REFERENCE',
        'Choose an active reference of the right type.',
        422,
      )
  }
  if (b.coverId)
    guard(
      await db.find(
        q`select from file_assets where id=${b.coverId} and content_type like 'image/%' and (uploaded_by=${db.actor.id} or ${db.actor.role === 'admin'})`,
      ),
      'INVALID_REFERENCE',
      'Select an accessible image.',
      422,
    )
  if (b.authorIds) {
    guard(
      new Set(b.authorIds).size === b.authorIds.length,
      'INVALID_AUTHOR_LIST',
      'Repeated author.',
      422,
    )
    for (const a of b.authorIds)
      guard(
        await db.find(q`select from authors where id=${a} and is_active`),
        'INVALID_AUTHOR_LIST',
        'Invalid author.',
        422,
      )
  }
  const m = k ? { ...(await record(db, k)), ...b } : b
  if (
    !m.isbn &&
    !b.confirmDistinctEdition &&
    (!k ||
      ['title', 'isbn', 'authorIds', 'languageId', 'editionLabel', 'format', 'publisherId'].some(
        (x) => x in b,
      ))
  )
    guard(
      !(await db.find(
        q`select from book_editions where lower(title)=lower(${m.title}) and language_id=${m.languageId} and id<>${k} and publisher_id is not distinct from ${m.publisherId ?? null} and edition_label is not distinct from ${m.editionLabel ?? null} and book_format is not distinct from ${m.format ?? null} and to_jsonb(array(select author_id from edition_authors where edition_id=book_editions.id order by author_id))=${JSON.stringify([...(m.authorIds ?? [])].sort((a, b) => a - b))}::jsonb`,
      )),
      'POSSIBLE_DUPLICATE',
      'Review the similar edition, then confirm if distinct.',
    )
}
async function authors(db: Db, k: number, a?: number[]) {
  if (!a) return
  await db.rows(q`delete from edition_authors where edition_id=${k}`)
  for (const [i, authorId] of a.entries())
    await db.insert('edition_authors', { editionId: k, authorId, creditOrder: i + 1 })
}
export async function createBook(db: Db, b: Row) {
  await validateBook(db, b)
  const { authorIds, format, confirmDistinctEdition, ...fields } = b
  const { id: k } = await db.one(
    q`select nextval(pg_get_serial_sequence('book_editions','id'))::int id`,
  )
  await db.insert('book_editions', {
    ...fields,
    id: k,
    bookCode: 'BK-' + String(k).padStart(4, '0'),
    bookFormat: format,
  })
  await authors(db, k, authorIds)
  await db.audit(
    'books:create',
    'book',
    k,
    confirmDistinctEdition ? 'Confirmed distinct edition' : undefined,
    undefined,
    fields,
  )
  return record(db, k)
}
route(
  'post',
  '/books',
  'createBook',
  'books:create',
  catalog,
  async (db, p, b) => {
    await db.unpaused()
    return createBook(db, b)
  },
  { created: true, body: newBook, location: '/books/{bookId}' },
)
const B = '/books/:bookId'
route('get', B + '/catalog', 'getCatalogRecord', 'books:update', catalog, async (db, p) =>
  record(db, p.bookId),
)
async function editable(db: Db, k: number, b: Row) {
  await db.unpaused()
  const old = await record(db, k)
  guard(old.updatedAt === b.expectedUpdatedAt, 'VERSION_CONFLICT', 'Reload the catalog record.')
  return old
}
route(
  'patch',
  B,
  'updateBook',
  'books:update',
  catalog,
  async (db, p, b) => {
    const k = p.bookId,
      old = await editable(db, k, b)
    guard(old.status !== 'archived', 'BOOK_ARCHIVED')
    guard(
      Object.keys(b).some((x) => !['expectedUpdatedAt', 'confirmDistinctEdition'].includes(x)),
      'INVALID_BODY',
      'Supply changes.',
      422,
    )
    guard(
      !['languageId', 'editionLabel', 'format'].some((x) => x in b && b[x] !== old[x]) ||
        !(await db.find(q`select from stock_movements where edition_id=${k}`)),
      'EDITION_IN_USE',
      'Create a separate edition.',
    )
    await validateBook(db, b, k)
    const { expectedUpdatedAt, confirmDistinctEdition, format, authorIds, ...fields } = b
    await db.rows(
      q`update book_editions set ${setFields({ ...fields, bookFormat: format, updatedAt: q`clock_timestamp()` })} where id=${k}`,
    )
    await authors(db, k, authorIds)
    const result = await record(db, k)
    await db.audit(
      'books:update',
      'book',
      k,
      confirmDistinctEdition ? 'Confirmed distinct edition' : undefined,
      old,
      result,
    )
    return result
  },
  { body: obj(editionFields).partial().extend({ expectedUpdatedAt: time }) },
)
route(
  'put',
  B + '/minimum',
  'setMinimum',
  'books:update-minimum',
  catalog,
  async (db, p, b) => {
    const k = p.bookId,
      old = await record(db, k)
    guard(old.status !== 'archived', 'BOOK_ARCHIVED')
    if (old.minimumQty === b.minimumQty) return old
    await editable(db, k, b)
    const before = await db.stockState(k)
    await db.rows(q`update book_editions set minimum_qty=${b.minimumQty} where id=${k}`)
    await db.warn(k, before)
    return record(db, k)
  },
  { body: obj({ minimumQty: qty, expectedUpdatedAt: time }) },
)
for (const [action, from, to] of [
  ['activate', ['inactive'], 'active'],
  ['deactivate', ['active'], 'inactive'],
  ['archive', ['inactive', 'active'], 'archived'],
  ['restore', ['archived'], 'inactive'],
] as const) {
  route(
    'post',
    B + '/' + action,
    action + 'Book',
    'books:' + (['archive', 'restore'].includes(action) ? action : 'update'),
    catalog,
    async (db, p, b) => {
      const k = p.bookId,
        old = await editable(db, k, b)
      guard((from as readonly string[]).includes(old.status))
      if (action === 'archive')
        guard(
          !(await db.find(q`select from stock_balances where id=${k} and (posted_qty>0
 or exists(select from order_lines l join purchase_orders o on l.order_id=o.id where edition_id=${k} and state in ('draft','pending','ordered','partial','authorized'))
 or exists(select from inventory_cases where edition_id=${k} and state in ('draft','pending','approved'))
 or exists(select from price_changes where edition_id=${k} and state='pending')
 or exists(select from count_lines l join count_sessions c on c.id=l.session_id where edition_id=${k} and state not in ('completed','cancelled')))`)),
          'ARCHIVE_BLOCKED',
          'Resolve stock and outstanding work first.',
        )
      if (action === 'activate')
        await validateBook(
          db,
          { categoryId: old.categoryId, languageId: old.languageId, confirmDistinctEdition: true },
          k,
        )
      const before = await db.stockState(k)
      await db.rows(q`update book_editions set status=${to} where id=${k}`)
      await db.warn(k, before)
      return record(db, k)
    },
    { body: obj({ expectedUpdatedAt: time, reason }) },
  )
}

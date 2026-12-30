import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { Pencil, PackageMinus, Boxes } from 'lucide-react'
import { read, today, levels } from './api'
import { Cover } from './art'
import { useStore, useAction, Modal, Empty, type CatalogItem, type Result } from './shared/ui'
import { toast } from 'sonner'

type RecordData = Result<'getCatalogRecord'>
type Fields = {
  title: string
  isbn: string
  author: string
  categoryId: number
  languageId: number
  minimumQty: number
  qty: number
  cost: string
  price: string
  cover: FileList
}
export function BookDialog({
  book,
  close,
  created,
}: {
  book: CatalogItem | 'new'
  close: () => void
  created: () => void
}) {
  const { actor, api } = useStore()
  const [view, set] = useState(book === 'new' ? 'Add book' : 'Book details')
  const id = book === 'new' ? 0 : book.bookId
  const params = { path: { bookId: id } }
  const staff = actor.role !== 'cashier'
  const info = useQuery({
    queryKey: ['catalog', id],
    queryFn: () => read(api.GET('/books/{bookId}/catalog', { params })),
    enabled: staff && !!id,
  })
  const stock = useQuery({
    queryKey: ['balance', id],
    queryFn: () => read(api.GET('/inventory/{bookId}', { params })),
    enabled: staff && !!id,
  })
  const b = stock.data
  const { act, busy } = useAction()
  return (
    <Modal title={view} close={close}>
      {book !== 'new' && view === 'Book details' ? (
        <div className="stack">
          <div className="book large">
            <Cover book={book} />
            <div>
              {book.title}
              <small>{book.authorNames.join(', ')}</small>
            </div>
          </div>
          <dl>
            {Object.entries({
              'Book code': book.bookCode,
              ISBN: book.isbn,
              Category: book.category,
              Language: book.language,
              Shelf: book.shelfLabel,
              Storage: book.storageLabel,
              'Selling price': book.priceUsd ? '$' + book.priceUsd : null,
              'Sellable copies': book.sellableQty,
              ...(b
                ? {
                    'Stock status': levels[b.stockStatus],
                    'Posted copies': b.postedQty,
                    'Held copies': b.heldQty,
                    'Minimum stock': b.minimumQty,
                  }
                : {}),
            }).map(([key, value]) => (
              <div key={key}>
                <dt>{key}</dt>
                <dd>{value ?? '—'}</dd>
              </div>
            ))}
          </dl>
          {staff && (info.error || stock.error) && <Empty error={info.error || stock.error} />}
          {staff && (
            <div className="actions">
              <button className="btn" disabled={!info.data} onClick={() => set('Edit book')}>
                <Pencil />
                Edit book
              </button>
              {b && b.freeQty > 0 && (
                <button className="btn" onClick={() => set('Report damage')}>
                  <PackageMinus />
                  Report damage
                </button>
              )}
              {actor.role === 'admin' && b?.balanceVersion === '0' && !book.priceUsd && (
                <button className="btn primary" onClick={() => set('Opening stock')}>
                  <Boxes />
                  Opening stock
                </button>
              )}
            </div>
          )}
        </div>
      ) : view === 'Report damage' ? (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault()
            const f = new FormData(e.currentTarget)
            act(
              async () => {
                const report = await read(
                  api.POST('/damage-reports', {
                    body: {
                      bookId: id,
                      description: String(f.get('reason')),
                      reason: String(f.get('reason')),
                      quantity: Number(f.get('qty')),
                      occurredAt: new Date().toISOString(),
                    },
                  }),
                )
                if (report.state === 'pending') toast.info('Awaiting administrator approval.')
              },
              'Damage report saved',
              close,
            )
          }}
        >
          <label>
            Damaged copies
            <input name="qty" type="number" min="1" max={b?.freeQty} required />
          </label>
          <label>
            What happened?
            <textarea name="reason" required maxLength={2000} />
          </label>
          <button className="btn primary" disabled={busy}>
            Submit report
          </button>
        </form>
      ) : (
        <Editor
          record={info.data}
          book={book === 'new' ? undefined : book}
          openingOnly={view === 'Opening stock'}
          created={created}
          close={close}
        />
      )}
    </Modal>
  )
}
function Editor({
  record,
  book,
  openingOnly,
  created,
  close,
}: {
  record?: RecordData
  book?: CatalogItem
  openingOnly: boolean
  created: () => void
  close: () => void
}) {
  const { api, actor } = useStore()
  const [opening, set] = useState(openingOnly)
  const {
    register,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<Fields>({
    defaultValues: {
      title: record?.title,
      isbn: record?.isbn || '',
      author: book?.authorNames.join(', ') || '',
      categoryId: record?.categoryId,
      languageId: record?.languageId,
      minimumQty: record?.minimumQty ?? 5,
      qty: 0,
    },
  })
  const categories = useQuery({
    queryKey: ['categories'],
    queryFn: () => read(api.GET('/categories', { params: { query: { pageSize: 100 } } })),
  })
  const langs = useQuery({
    queryKey: ['languages'],
    queryFn: () =>
      read(api.GET('/languages', { params: { query: { pageSize: 100, isActive: true } } })),
  })
  const { act, busy } = useAction()
  const [saved, setSaved] = useState<number>()
  const metadata = !openingOnly && !saved
  if (metadata && (!categories.data || !langs.data)) {
    return <Empty error={categories.error || langs.error} loading />
  }
  const submit = (v: Fields) =>
    act(
      async () => {
        let bookId = saved || record?.bookId
        if (metadata) {
          const author = v.author.trim()
          let authorIds = record?.authorIds || []
          if (author !== (book?.authorNames.join(', ') || '')) {
            authorIds = []
            if (author) {
              const found = await read(
                api.GET('/authors', {
                  params: { query: { q: author, isActive: true, pageSize: 100 } },
                }),
              )
              const a =
                found.items.find((a) => a.name.toLowerCase() === author.toLowerCase()) ||
                (await read(api.POST('/authors', { body: { name: author } })))
              authorIds = [a.authorId]
            }
          }
          let coverId: number | undefined
          if (v.cover?.length) {
            const data = new FormData()
            data.set('file', v.cover[0])
            const response = await fetch('/api/v1/files', {
              method: 'POST',
              headers: { Authorization: 'Bearer ' + actor.token },
              body: data,
            })
            const result = await response.json()
            if (!response.ok) throw Error(result.message)
            coverId = result.fileId
          }
          const payload = {
            title: v.title.trim(),
            isbn: v.isbn.trim() || null,
            authorIds,
            categoryId: v.categoryId,
            languageId: v.languageId,
            coverId,
          }
          if (record) {
            const params = { path: { bookId: record.bookId } }
            const edited = await read(
              api.PATCH('/books/{bookId}', {
                params,
                body: { ...payload, expectedUpdatedAt: record.updatedAt },
              }),
            )
            if (v.minimumQty !== edited.minimumQty)
              await read(
                api.PUT('/books/{bookId}/minimum', {
                  params,
                  body: { minimumQty: v.minimumQty, expectedUpdatedAt: edited.updatedAt },
                }),
              )
          } else {
            const result = await read(
              api.POST('/books', { body: { ...payload, minimumQty: v.minimumQty } }),
            )
            bookId = result.bookId
            setSaved(bookId)
            created()
          }
        }
        if (opening && bookId)
          await read(
            api.POST('/opening-stock', {
              body: {
                bookId,
                quantity: v.qty,
                priceUsd: Number(v.price).toFixed(2),
                unitCostUsd: Number(v.cost).toFixed(8),
                setupDate: today(),
                confirmBelowCost: false,
                reason: 'Opening stock count',
              },
            }),
          )
      },
      openingOnly ? 'Opening stock recorded' : record ? 'Book saved' : 'Book added',
      close,
    )
  return (
    <form className="stack" onSubmit={handleSubmit(submit)}>
      {metadata && (
        <>
          <label>
            Book title
            <input {...register('title')} required maxLength={600} />
          </label>
          <div className="pair">
            <label>
              Author
              <input
                {...register('author')}
                maxLength={160}
                readOnly={(record?.authorIds.length || 0) > 1}
              />
            </label>
            <label>
              ISBN
              <input {...register('isbn')} maxLength={40} />
            </label>
          </div>
          <div className="pair">
            <label>
              Category
              <select required {...register('categoryId', { valueAsNumber: true })}>
                <option value="">Select category</option>
                {categories.data?.items
                  .filter((c) => c.isActive)
                  .map((c) => (
                    <option key={c.categoryId} value={c.categoryId}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Language
              <select required {...register('languageId', { valueAsNumber: true })}>
                <option value="">Select language</option>
                {langs.data?.items.map((l) => (
                  <option key={l.languageId} value={l.languageId}>
                    {l.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label>
            Minimum stock
            <input
              type="number"
              min="0"
              required
              {...register('minimumQty', { valueAsNumber: true })}
            />
          </label>
          <label>
            Cover image
            <input type="file" accept="image/jpeg,image/png,image/webp" {...register('cover')} />
          </label>
          {!record && actor.role === 'admin' && (
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={opening} onChange={(e) => set(e.target.checked)} />
              Set opening stock and price
            </label>
          )}
        </>
      )}
      {saved && <p>Book created. Finish entering the opening balance or close to return later.</p>}
      {opening && (
        <>
          <label>
            Opening copies
            <input type="number" min="0" required {...register('qty', { valueAsNumber: true })} />
          </label>
          <div className="pair">
            <label>
              Unit cost (USD)
              <input type="number" min="0" step="0.00000001" required {...register('cost')} />
            </label>
            <label>
              Selling price (USD)
              <input type="number" min="0.01" step="0.01" required {...register('price')} />
            </label>
          </div>
        </>
      )}
      <div className="actions justify-end">
        <button className="btn" type="button" onClick={close}>
          Cancel
        </button>
        <button className="btn primary" disabled={busy || isSubmitting}>
          {record || saved ? 'Save changes' : 'Add book'}
        </button>
      </div>
    </form>
  )
}

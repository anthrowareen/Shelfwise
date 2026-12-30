import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { Header, Pager, Empty, Modal, State, useStore, useAction, type Result } from './shared/ui'
import { read, date, today } from './api'

function useSuppliers() {
  const { api } = useStore()
  return useQuery({
    queryKey: ['vendors'],
    queryFn: async () => {
      const vendors: Result<'listSuppliers'>['items'] = []
      for (let page = 1; ; page++) {
        const list = await read(
          api.GET('/suppliers', { params: { query: { page, pageSize: 100 } } }),
        )
        vendors.push(...list.items)
        if (vendors.length >= Number(list.totalItems) || !list.items.length) return vendors
      }
    },
  })
}
export function Suppliers() {
  const { api } = useStore()
  const [edit, set] = useState<Result<'listSuppliers'>['items'][number] | 'new'>()
  const { act, busy } = useAction()
  const vendors = useSuppliers()
  const current = edit === 'new' ? null : edit
  const close = () => set(undefined)
  return (
    <>
      <Header title="Suppliers">
        <button className="btn primary" onClick={() => set('new')}>
          <Plus />
          Add supplier
        </button>
      </Header>
      <div className="panel">
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Supplier</th>
                <th>Contact</th>
                <th>Address</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {vendors.data?.map((v) => (
                <tr key={v.supplierId}>
                  <td>
                    {v.name}
                    <small>{v.supplierCode}</small>
                  </td>
                  <td>{v.contacts || '—'}</td>
                  <td>{v.address || '—'}</td>
                  <td>
                    <State value={v.isActive ? 'active' : 'inactive'} />
                  </td>
                  <td>
                    <button className="btn" onClick={() => set(v)}>
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!vendors.data?.length && <Empty loading={vendors.isPending} error={vendors.error} />}
      </div>
      {edit && (
        <Modal title={current ? 'Edit supplier' : 'Add supplier'} close={close}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault()
              const data = new FormData(e.currentTarget)
              const body = {
                name: String(data.get('name')).trim(),
                contacts: String(data.get('contacts')).trim() || null,
                address: String(data.get('address')).trim() || null,
              }
              act(
                () =>
                  current
                    ? read(
                        api.PATCH('/suppliers/{id}', {
                          params: { path: { id: current.supplierId } },
                          body,
                        }),
                      )
                    : read(api.POST('/suppliers', { body })),
                'Supplier saved',
                close,
              )
            }}
          >
            <label>
              Name
              <input name="name" defaultValue={current?.name} required />
            </label>
            <label>
              Contact
              <input name="contacts" defaultValue={current?.contacts || ''} />
            </label>
            <label>
              Address
              <input name="address" defaultValue={current?.address || ''} />
            </label>
            <button className="btn primary" disabled={busy}>
              Save supplier
            </button>
          </form>
        </Modal>
      )}
    </>
  )
}

export function Orders() {
  const { api } = useStore()
  const [page, setPage] = useState(1),
    [id, open] = useState<number>()
  const vendors = useSuppliers()
  const orders = useQuery({
    queryKey: ['orders', page],
    queryFn: () => read(api.GET('/purchase-orders', { params: { query: { page, pageSize: 15 } } })),
  })
  const close = () => open(undefined)
  return (
    <>
      <Header title="Purchase orders">
        <button className="btn primary" onClick={() => open(0)}>
          <Plus />
          New order
        </button>
      </Header>
      <div className="panel">
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Order</th>
                <th>Supplier</th>
                <th>Status</th>
                <th>Ordered</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {orders.data?.items.map((o) => (
                <tr key={o.orderId}>
                  <td>PO-{o.orderId}</td>
                  <td>{vendors.data?.find((v) => v.supplierId === o.supplierId)?.name}</td>
                  <td>
                    <State value={o.state} />
                  </td>
                  <td>{o.orderedAt ? date(o.orderedAt) : '—'}</td>
                  <td>
                    <button className="btn" onClick={() => open(o.orderId)}>
                      View order
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!orders.data?.items.length && (
          <Empty loading={orders.isPending} error={orders.error}>
            Create a purchase order to receive books from a supplier.
          </Empty>
        )}
        <Pager total={orders.data?.totalItems || '0'} page={page} setPage={setPage} size={15} />
      </div>
      {id === 0 ? (
        <NewOrder
          close={close}
          created={(n) => {
            setPage(1)
            open(n)
          }}
        />
      ) : (
        id && <Order id={id} close={close} />
      )}
    </>
  )
}
function NewOrder({ close, created }: { close: () => void; created: (n: number) => void }) {
  const { api } = useStore(),
    vendors = useSuppliers(),
    { act, busy } = useAction()
  const [q, search] = useState('')
  const titles = useQuery({
    queryKey: ['bookOptions', q],
    queryFn: () =>
      read(api.GET('/books', { params: { query: { q: q.trim() || undefined, pageSize: 100 } } })),
  })
  return (
    <Modal title="New purchase order" close={close}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          const f = new FormData(e.currentTarget)
          act(async () => {
            const o = await read(
              api.POST('/purchase-orders', {
                body: {
                  supplierId: Number(f.get('vendor')),
                  lines: [
                    {
                      bookId: Number(f.get('book')),
                      quantity: Number(f.get('quantity')),
                      unitCostUsd: Number(f.get('cost')).toFixed(8),
                    },
                  ],
                },
              }),
            )
            created(o.orderId)
          }, 'Draft created')
        }}
      >
        <label>
          Supplier
          <select required name="vendor">
            <option value="">Choose a supplier</option>
            {vendors.data
              ?.filter((v) => v.isActive)
              .map((v) => (
                <option key={v.supplierId} value={v.supplierId}>
                  {v.name}
                </option>
              ))}
          </select>
        </label>
        <label>
          Find a book
          <input
            type="search"
            value={q}
            maxLength={160}
            onChange={(e) => search(e.target.value)}
            placeholder="Title, author or code"
          />
        </label>
        <label>
          Book
          <select required name="book">
            <option value="">Choose a book</option>
            {titles.data?.items.map((b) => (
              <option key={b.bookId} value={b.bookId}>
                {b.title} · {b.bookCode}
              </option>
            ))}
          </select>
        </label>
        <div className="pair">
          <label>
            Copies
            <input name="quantity" min="1" type="number" required />
          </label>
          <label>
            Unit cost (USD)
            <input type="number" name="cost" min="0.00000001" step="0.00000001" required />
          </label>
        </div>
        <button className="btn primary" disabled={busy}>
          Create draft
        </button>
      </form>
    </Modal>
  )
}
function Order({ id, close }: { id: number; close: () => void }) {
  const { actor, api } = useStore(),
    { act, busy } = useAction()
  const params = { path: { id } }
  const result = useQuery({
    queryKey: ['order', id],
    queryFn: () => read(api.GET('/purchase-orders/{id}', { params })),
  })
  const o = result.data
  const vendors = useSuppliers()
  const [reason, set] = useState('')
  const admin = actor.role === 'admin'
  function command(action: 'submit' | 'approve' | 'reject' | 'place') {
    if (!o) return
    const body = {
      expectedVersion: o.version,
      reason: reason.trim() || 'Reviewed purchase order PO-' + id,
    }
    act(
      async () => {
        if (action === 'approve' || action === 'reject')
          return read(
            api.POST(`/purchase-orders/{id}/${action}`, {
              params,
              body: { ...body, approvalId: o.approvalId! },
            }),
          )
        return read(api.POST(`/purchase-orders/{id}/${action}`, { params, body }))
      },
      'Order updated',
      () => set(''),
    )
  }
  return (
    <Modal title={'Purchase order PO-' + id} close={close}>
      {!o ? (
        <Empty loading={result.isPending} error={result.error} />
      ) : (
        <div className="stack">
          <div className="flex justify-between">
            <b>{vendors.data?.find((v) => v.supplierId === o.supplierId)?.name}</b>
            <State value={o.state} />
          </div>
          {o.lines.map((line) => (
            <OrderLine key={line.orderLineId} line={line} />
          ))}
          {(o.state === 'draft' ||
            (admin && o.state === 'pending') ||
            o.state === 'authorized') && (
            <label>
              Review note
              <input value={reason} onChange={(e) => set(e.target.value)} placeholder="Optional" />
            </label>
          )}
          {o.state === 'draft' && (
            <button className="btn primary" disabled={busy} onClick={() => command('submit')}>
              Submit for approval
            </button>
          )}
          {o.state === 'pending' &&
            (admin ? (
              <div className="actions">
                <button className="btn primary" disabled={busy} onClick={() => command('approve')}>
                  Approve
                </button>
                <button
                  className="btn"
                  disabled={!reason.trim() || busy}
                  onClick={() => command('reject')}
                >
                  Reject with note
                </button>
              </div>
            ) : (
              <p>Waiting for administrator approval.</p>
            ))}
          {o.state === 'authorized' && (
            <button className="btn primary" disabled={busy} onClick={() => command('place')}>
              Mark as ordered
            </button>
          )}
          {['ordered', 'partial'].includes(o.state) && (
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault()
                const f = new FormData(e.currentTarget)
                const lines = o.lines
                  .map((l) => ({
                    orderLineId: l.orderLineId,
                    delivered: Number(f.get('qty' + l.orderLineId)),
                    accepted: Number(f.get('qty' + l.orderLineId)),
                    rejected: 0,
                  }))
                  .filter((l) => l.delivered)
                act(
                  () =>
                    read(
                      api.POST('/receipts', {
                        body: {
                          orderId: id,
                          expectedVersion: o.version,
                          invoiceNo: String(f.get('invoice')),
                          invoiceDate: String(f.get('date')),
                          deliveryRef: String(f.get('ref')),
                          lines,
                        },
                      }),
                    ),
                  'Stock received',
                  close,
                )
              }}
            >
              <label>
                Delivery reference
                <input name="ref" required />
              </label>
              <div className="pair">
                <label>
                  Invoice number
                  <input name="invoice" required />
                </label>
                <label>
                  Invoice date
                  <input name="date" type="date" defaultValue={today()} max={today()} required />
                </label>
              </div>
              {o.lines
                .filter((l) => +l.outstanding > 0)
                .map((l) => (
                  <label key={l.orderLineId}>
                    Accepted copies · BK-{String(l.bookId).padStart(4, '0')}
                    <input
                      type="number"
                      min="0"
                      name={'qty' + l.orderLineId}
                      max={l.outstanding}
                      required
                    />
                  </label>
                ))}
              <button className="btn primary" disabled={busy}>
                Receive stock
              </button>
            </form>
          )}
        </div>
      )}
    </Modal>
  )
}
function OrderLine({ line: l }: { line: Result<'getOrder'>['lines'][number] }) {
  const { api } = useStore()
  const book = useQuery({
    queryKey: ['book', l.bookId],
    queryFn: () => read(api.GET('/books/{bookId}', { params: { path: { bookId: l.bookId } } })),
  })
  return (
    <div>
      {book.data?.title} · BK-{String(l.bookId).padStart(4, '0')}
      <small>
        {l.quantity} copies × ${Number(l.unitCostUsd).toFixed(2)} · {l.outstanding} outstanding
      </small>
    </div>
  )
}

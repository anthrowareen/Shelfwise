import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import {
  Header,
  Pager,
  Empty,
  Modal,
  State,
  Export,
  useStore,
  useAction,
  type Result,
} from './shared/ui'
import { read, date, today } from './api'

type Count = Result<'getCount'>
export function Counts() {
  const { actor, api } = useStore(),
    { act, busy } = useAction()
  const [page, setPage] = useState(1),
    [open, set] = useState<number>()
  const staff = useQuery({
    queryKey: ['participants'],
    queryFn: () =>
      read(
        api.GET('/count-participants', { params: { query: { duty: 'operator', pageSize: 100 } } }),
      ),
  })
  const list = useQuery({
    queryKey: ['counts', page],
    queryFn: () => read(api.GET('/stock-counts', { params: { query: { page, pageSize: 15 } } })),
  })
  const close = () => set(undefined)
  return (
    <>
      <Header title="Stock counts">
        <button className="btn primary" onClick={() => set(0)}>
          <Plus />
          New count
        </button>
      </Header>
      <div className="panel">
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Full count</th>
                <th>Operator</th>
                <th>Status</th>
                <th>Started</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {list.data?.items.map((c) => (
                <tr key={c.countId}>
                  <td>{c.name}</td>
                  <td>
                    {staff.data?.items.find((m) => m.employeeId === c.operatorId)?.displayName ||
                      c.operatorId}
                  </td>
                  <td>
                    <State value={c.state} />
                  </td>
                  <td>{c.startedAt ? date(c.startedAt) : '—'}</td>
                  <td>
                    <button className="btn" onClick={() => set(c.countId)}>
                      Open
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!list.data?.items.length && (
          <Empty loading={list.isPending} error={list.error}>
            Create a full count to verify shelf and storage quantities after closing.
          </Empty>
        )}
        <Pager page={page} size={15} setPage={setPage} total={list.data?.totalItems || '0'} />
      </div>
      {open === 0 ? (
        <Modal title="New full count" close={close}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault()
              const f = new FormData(e.currentTarget)
              act(async () => {
                const c = await read(
                  api.POST('/stock-counts', {
                    body: {
                      name: String(f.get('name')),
                      operatorId: Number(f.get('operator')),
                      clientRequestId: crypto.randomUUID(),
                    },
                  }),
                )
                setPage(1)
                set(c.countId)
              }, 'Count created')
            }}
          >
            <label>
              Count name
              <input
                name="name"
                maxLength={160}
                required
                defaultValue={'Full count · ' + today()}
              />
            </label>
            <label>
              Assigned operator
              <select required name="operator" defaultValue={actor.id} key={staff.data?.totalItems}>
                {staff.data?.items.map((m) => (
                  <option key={m.employeeId} value={m.employeeId}>
                    {m.displayName}
                  </option>
                ))}
              </select>
            </label>
            <p>
              The operator can start a blind count after closing. Trading pauses during counting.
            </p>
            <button className="btn primary" disabled={busy || !staff.data}>
              Create count
            </button>
          </form>
        </Modal>
      ) : (
        open && <CountDialog countId={open} close={close} />
      )}
    </>
  )
}
function CountDialog({ countId, close }: { countId: number; close: () => void }) {
  const { actor, api } = useStore(),
    { act, busy } = useAction()
  const [cancel, setCancel] = useState(false)
  const params = { path: { countId } }
  const result = useQuery({
    queryKey: ['count', countId],
    queryFn: () => read(api.GET('/stock-counts/{countId}', { params })),
  })
  const c = result.data
  if (!c)
    return (
      <Modal title="Stock count" close={close}>
        <Empty loading={result.isPending} error={result.error} />
      </Modal>
    )
  const body = { expectedVersion: c.version }
  const mine = c.operatorId === actor.id
  const done = ['completed', 'cancelled'].includes(c.state)
  return (
    <Modal title={c.name} close={close} wide>
      <div className="stack">
        <div className="actions">
          <State value={c.state} />
          {c.tradingPaused && <p>Trading paused</p>}
        </div>
        {['draft', 'scheduled'].includes(c.state) && (
          <>
            <p>
              Demo store hours are 08:00–20:00 in Phnom Penh. Only the assigned operator can start a
              full count outside those hours.
            </p>
            {mine && (
              <button
                disabled={busy}
                className="btn primary"
                onClick={() =>
                  act(
                    () => read(api.POST('/stock-counts/{countId}/start', { params, body })),
                    'Blind count started',
                  )
                }
              >
                Start count and pause trading
              </button>
            )}
          </>
        )}
        {c.openPassId &&
          (mine ? (
            <Sheet count={c} passId={c.openPassId} />
          ) : (
            <p>The assigned operator is counting.</p>
          ))}
        {c.state === 'submitted' &&
          (mine ? (
            <button
              className="btn primary"
              disabled={busy}
              onClick={() =>
                act(
                  () => read(api.POST('/stock-counts/{countId}/recounts', { params, body })),
                  'Recount started',
                )
              }
            >
              Start blind recount
            </button>
          ) : (
            <p>Waiting for the assigned operator to recount differences.</p>
          ))}
        {['review', 'pending'].includes(c.state) && <Review count={c} />}
        {c.state === 'completed' && (
          <div className="actions">
            <Export
              path={'stock-counts/' + countId + '/report.pdf'}
              label="Count report"
              name="count.pdf"
            />
            <Export
              path={'stock-counts/' + countId + '/export'}
              label="Count details"
              name="count.xlsx"
            />
          </div>
        )}
        {!done &&
          (mine || actor.role === 'admin') &&
          (cancel ? (
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault()
                const reason = String(new FormData(e.currentTarget).get('reason'))
                act(
                  () =>
                    read(
                      api.POST('/stock-counts/{countId}/cancel', {
                        params,
                        body: { ...body, reason },
                      }),
                    ),
                  'Count cancelled',
                  close,
                )
              }}
            >
              <label>
                Cancellation reason
                <input name="reason" required />
              </label>
              <div className="actions">
                <button className="btn" type="button" onClick={() => setCancel(false)}>
                  Keep count
                </button>
                <button className="btn" disabled={busy}>
                  Confirm cancellation
                </button>
              </div>
            </form>
          ) : (
            <button className="link justify-self-start" onClick={() => setCancel(true)}>
              Cancel count
            </button>
          ))}
      </div>
    </Modal>
  )
}
function Sheet({ count, passId }: { count: Count; passId: number }) {
  const { api } = useStore(),
    { act, busy } = useAction()
  const [page, setPage] = useState(1)
  const path = { countId: count.countId, passId }
  const sheet = useQuery({
    queryKey: ['sheet', path, page],
    queryFn: () =>
      read(
        api.GET('/stock-counts/{countId}/passes/{passId}/lines', {
          params: { path, query: { page, pageSize: 10 } },
        }),
      ),
  })
  const s = sheet.data
  if (!s) return <Empty loading={sheet.isPending} error={sheet.error} />
  return (
    <>
      <div className="flex items-center justify-between">
        <strong>
          {s.completeLines} of {s.totalLines} recorded
        </strong>
        <Export
          label="Blind sheet"
          path={'stock-counts/' + count.countId + '/passes/' + passId + '/sheet.pdf'}
          name="sheet.pdf"
        />
      </div>
      {s.lines.items.map((l) => (
        <form
          key={l.lineId + '-' + l.revision}
          className="grid grid-cols-2 sm:grid-cols-[2fr_1fr_1fr_auto] gap-3 items-end"
          onSubmit={(e) => {
            e.preventDefault()
            const f = new FormData(e.currentTarget)
            act(
              () =>
                read(
                  api.PUT(
                    '/stock-counts/{countId}/passes/{passId}/lines/{lineId}/revisions/{revision}',
                    {
                      params: { path: { ...path, lineId: l.lineId, revision: l.revision + 1 } },
                      body: {
                        shelfQty: Number(f.get('shelf')),
                        storageQty: Number(f.get('storage')),
                        physicalCounter: null,
                      },
                    },
                  ),
                ),
              'Count saved',
            )
          }}
        >
          <strong>
            {l.title}
            <small>
              {l.bookCode}
              {l.savedAt ? ' · Saved' : ''}
            </small>
          </strong>
          <label>
            Shelf {l.shelfLabel}
            <input type="number" min="0" defaultValue={l.shelfQty ?? ''} name="shelf" required />
          </label>
          <label>
            Storage {l.storageLabel}
            <input
              type="number"
              min="0"
              defaultValue={l.storageQty ?? ''}
              name="storage"
              required
            />
          </label>
          <button className="btn" disabled={busy}>
            Save
          </button>
        </form>
      ))}
      <Pager page={page} setPage={setPage} size={10} total={s.lines.totalItems} />
      <button
        className="btn primary"
        disabled={busy || s.remainingLines > 0}
        onClick={() =>
          act(
            () =>
              read(
                api.POST('/stock-counts/{countId}/passes/{passId}/submit', {
                  params: { path },
                  body: { expectedVersion: count.version },
                }),
              ),
            'Count submitted',
          )
        }
      >
        Submit saved counts
      </button>
    </>
  )
}
function Review({ count: c }: { count: Count }) {
  const { api } = useStore(),
    { act, busy } = useAction()
  const [page, set] = useState(1)
  const params = { path: { countId: c.countId } },
    body = { expectedVersion: c.version }
  const result = useQuery({
    queryKey: ['differences', c.countId, page],
    queryFn: () =>
      read(
        api.GET('/stock-counts/{countId}/results', {
          params: { ...params, query: { differencesOnly: true, page, pageSize: 10 } },
        }),
      ),
  })
  const data = result.data
  if (!data) return <Empty loading={result.isPending} error={result.error} />
  return (
    <>
      {data.items.map((d) => (
        <div className="stack border-t border-gray-200 pt-3" key={d.lineId}>
          <strong>
            {d.title} · {d.state}
          </strong>
          <p>
            Expected {d.expectedQty} · First count {d.firstQty} · Verified {d.verifiedQty || '—'}
          </p>
          {d.discrepancyId && d.state !== 'resolved' && (
            <Difference id={d.discrepancyId} paused={!c.releasedAt} />
          )}
        </div>
      ))}
      {data.items.length === 0 && <p>All quantities match.</p>}
      <Pager page={page} setPage={set} total={data.totalItems} size={10} />
      <div className="actions">
        {!c.releasedAt && data.items.length > 0 && (
          <button
            className="btn"
            disabled={busy}
            onClick={() =>
              act(
                () => read(api.POST('/stock-counts/{countId}/release', { params, body })),
                'Trading resumed',
              )
            }
          >
            Resume trading for approvals
          </button>
        )}
        <button
          className="btn primary"
          disabled={busy}
          onClick={() =>
            act(
              () => read(api.POST('/stock-counts/{countId}/complete', { params, body })),
              'Count completed',
            )
          }
        >
          Complete count
        </button>
      </div>
    </>
  )
}
function Difference({ id, paused }: { id: number; paused: boolean }) {
  const { api, actor } = useStore(),
    { busy, act } = useAction()
  const params = { path: { discrepancyId: id } }
  const result = useQuery({
    queryKey: ['difference', id],
    queryFn: () => read(api.GET('/discrepancies/{discrepancyId}', { params })),
  })
  const d = result.data
  if (!d) return <Empty loading={result.isPending} error={result.error} />
  if (d.result.state === 'pending')
    return actor.role === 'admin' && !paused ? (
      <Approval id={d.adjustmentIds.at(-1)!} />
    ) : (
      <p>Awaiting admin review after trading resumes.</p>
    )
  const reasons = [
    'missing',
    'damage',
    'misplacement',
    'theft',
    'source_error',
    'unknown',
    'other',
  ] as const
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault()
        const f = new FormData(e.currentTarget),
          reason = String(f.get('reason')),
          expectedVersion = d.version
        if (d.verifiedEntryId)
          act(
            () =>
              read(
                api.POST('/discrepancies/{discrepancyId}/adjustments', {
                  params,
                  body: { expectedVersion, reason },
                }),
              ),
            'Adjustment requested',
          )
        else
          act(
            () =>
              read(
                api.POST('/discrepancies/{discrepancyId}/investigations', {
                  params,
                  body: {
                    expectedVersion,
                    notes: reason,
                    finding: reasons[Number(f.get('finding'))],
                    verifiedEntryId: d.observations.at(-1)!.entryId,
                  },
                }),
              ),
            'Investigation recorded',
          )
      }}
    >
      {!d.verifiedEntryId && (
        <label>
          Finding
          <select name="finding">
            {reasons.map((r, i) => (
              <option key={r} value={i}>
                {r.replace('_', ' ')}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        {d.verifiedEntryId ? 'Adjustment reason' : 'Investigation notes'}
        <input name="reason" required />
      </label>
      <button className="btn" disabled={busy}>
        {d.verifiedEntryId ? 'Request adjustment' : 'Verify recount and save findings'}
      </button>
    </form>
  )
}
function Approval({ id }: { id: number }) {
  const { api } = useStore(),
    { busy, act } = useAction(),
    params = { path: { id } }
  const change = useQuery({
    queryKey: ['adjustment', id],
    queryFn: () => read(api.GET('/stock-adjustments/{id}', { params })),
  })
  const impact = useQuery({
    queryKey: ['impact', id],
    queryFn: () => read(api.GET('/stock-adjustments/{id}/impact', { params })),
  })
  const [reason, set] = useState('')
  const a = change.data,
    v = impact.data
  if (!a || !v)
    return (
      <Empty loading={change.isPending || impact.isPending} error={change.error || impact.error} />
    )
  const body = { approvalId: a.approvalId, expectedVersion: a.version, reason }
  return (
    <>
      <p>
        {a.reason} · {v.delta} copies · USD {v.unitCostUsd} per copy · USD {v.estimatedImpactUsd}{' '}
        total impact
      </p>
      <label>
        Decision reason
        <input value={reason} onChange={(e) => set(e.target.value)} />
      </label>
      <div className="actions">
        <button
          className="btn primary"
          disabled={busy || !reason.trim()}
          onClick={() =>
            act(
              () =>
                read(
                  api.POST('/stock-adjustments/{id}/approve', {
                    params,
                    body: {
                      ...body,
                      reviewedBalanceVersion: v.balanceVersion,
                      confirmedUnitCostUsd: v.unitCostUsd,
                    },
                  }),
                ),
              'Adjustment approved',
            )
          }
        >
          Confirm cost and approve
        </button>
        <button
          className="btn"
          disabled={busy || !reason.trim()}
          onClick={() =>
            act(
              () => read(api.POST('/stock-adjustments/{id}/reject', { params, body })),
              'Adjustment rejected',
            )
          }
        >
          Reject
        </button>
      </div>
    </>
  )
}

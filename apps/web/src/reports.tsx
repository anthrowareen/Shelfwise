import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Header, Pager, Empty, Export, useStore } from './shared/ui'
import { read, date } from './api'

export function Movements() {
  const { api } = useStore()
  const [page, set] = useState(1)
  const result = useQuery({
    queryKey: ['movements', page],
    queryFn: () => read(api.GET('/stock-movements', { params: { query: { page, pageSize: 15 } } })),
  })
  return (
    <>
      <Header title="Stock movements">
        <Export path="exports/movements" name="Shelfwise-movements.xlsx" />
      </Header>
      <div className="panel">
        <div className="scroll">
          <table>
            <thead>
              <tr>
                {['Book', 'Movement', 'Before', 'Change', 'After', 'Posted'].map((s) => (
                  <th key={s}>{s}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {result.data?.items.map((r) => (
                <tr key={r.movementId}>
                  <td>
                    <strong>{r.title}</strong>
                    <small>{r.bookCode}</small>
                  </td>
                  <td className="capitalize">{r.kind.replaceAll('_', ' ')}</td>
                  <td>{r.qtyBefore}</td>
                  <td className={r.delta > 0 ? 'text-emerald-700' : 'text-red-700'}>
                    {r.delta > 0 ? '+' : ''}
                    {r.delta}
                  </td>
                  <td>{r.qtyAfter}</td>
                  <td>{date(r.postedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!result.data?.items.length && <Empty loading={result.isPending} error={result.error} />}
        <Pager total={result.data?.totalItems || '0'} page={page} setPage={set} size={15} />
      </div>
    </>
  )
}
export function Reports() {
  const { actor } = useStore()
  const reports = {
    inventory: 'Stock on hand and holds',
    movements: 'Stock movement ledger',
    receipts: 'Goods received',
    cases: 'Damage, losses and recoveries',
    counts: 'Completed stock counts',
    valuation: 'Inventory valuation',
  }
  return (
    <>
      <Header title="Reports" />
      <div className="panel divide-y divide-gray-100">
        {Object.entries(reports)
          .filter(([k]) => actor.role === 'admin' || k !== 'valuation')
          .map(([k, label]) => (
            <div key={k} className="flex p-5 gap-4 justify-between items-center">
              <strong>{label}</strong>
              <Export path={'exports/' + k} label="Excel" name={'Shelfwise-' + k + '.xlsx'} />
            </div>
          ))}
      </div>
    </>
  )
}

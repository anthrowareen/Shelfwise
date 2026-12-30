import { useState, useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useReactTable, getCoreRowModel, flexRender, type ColumnDef } from '@tanstack/react-table'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  ChevronDown,
  Ellipsis,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import { read, levels, type Level } from './api'
import {
  useStore,
  Header,
  Pager,
  Empty,
  Export,
  Modal,
  type CatalogItem,
  type InventoryItem,
} from './shared/ui'
import { Cover, MetricArt } from './art'
import { BookDialog } from './books'
type Row = CatalogItem | InventoryItem
const emptyRows: Row[] = []
type Sort = 'title' | 'bookCode' | 'freeQty' | 'priceUsd'
export function Inventory({ catalog }: { catalog: boolean }) {
  const { api, actor } = useStore()
  const [page, setPage] = useState(1),
    [category, setCategory] = useState(''),
    [level, setLevel] = useState<Level | ''>('')
  const [input, setInput] = useState(''),
    [q, search] = useState('')
  const [sort, setSort] = useState<Sort>(),
    [desc, setDesc] = useState(false)
  const [options, setOptions] = useState(false),
    [size, setSize] = useState(10)
  const [extra, showExtra] = useState(false)
  const [book, open] = useState<Row | 'new'>()
  const [selected, select] = useState<number[]>([])
  useEffect(() => {
    const t = setTimeout(() => {
      search(input.trim())
      setPage(1)
    }, 220)
    return () => clearTimeout(t)
  }, [input])
  const categories = useQuery({
    queryKey: ['categories'],
    queryFn: () => read(api.GET('/categories', { params: { query: { pageSize: 100 } } })),
  })
  const summary = useQuery({
    queryKey: ['summary'],
    queryFn: () => read(api.GET('/inventory/summary')),
    enabled: !catalog,
  })
  const s = summary.data
  const query = {
    page,
    pageSize: size,
    q: q || undefined,
    categoryId: category ? [Number(category)] : undefined,
    sortOrder: !sort ? undefined : desc ? ('desc' as const) : ('asc' as const),
  }
  const result = useQuery({
    queryKey: ['books', catalog, query, level, sort],
    queryFn: async () => {
      if (catalog)
        return read(
          api.GET('/books', {
            params: { query: { ...query, sortBy: sort === 'freeQty' ? undefined : sort } },
          }),
        )
      return read(
        api.GET('/inventory', {
          params: {
            query: {
              ...query,
              stockStatus: level ? [level] : undefined,
              sortBy: sort === 'priceUsd' ? undefined : sort,
            },
          },
        }),
      )
    },
  })
  const rows: Row[] = result.data?.items || emptyRows
  const exportFilters = new URLSearchParams()
  if (level) exportFilters.set('stockStatus', level)
  if (category) exportFilters.set('categoryId', category)
  if (q) exportFilters.set('q', q)
  const changeLevel = (l: Level | '') => {
    setLevel(l)
    setPage(1)
  }
  const reset = () => {
    setInput('')
    setCategory('')
    changeLevel('')
    setSort(undefined)
    setDesc(false)
    select([])
  }
  const sortButton = (key: Sort, label: string) => {
    const Icon = key === sort ? (desc ? ArrowDown : ArrowUp) : ArrowUpDown
    return (
      <button
        className="sort"
        onClick={() => {
          setSort(key)
          setDesc(sort === key && !desc)
          setPage(1)
        }}
      >
        {label}
        <Icon size={13} />
      </button>
    )
  }
  const all = rows.length > 0 && rows.every((r) => selected.includes(r.bookId))
  const columns: ColumnDef<Row>[] = [
    {
      id: 'select',
      header: () => (
        <input
          type="checkbox"
          aria-label="Select page"
          checked={all}
          onChange={() =>
            select(
              all
                ? selected.filter((id) => !rows.some((r) => r.bookId === id))
                : [...new Set([...selected, ...rows.map((r) => r.bookId)])],
            )
          }
        />
      ),
      cell: ({ row: { original: b } }) => (
        <input
          type="checkbox"
          aria-label={'Select ' + b.title}
          checked={selected.includes(b.bookId)}
          onChange={() =>
            select(
              selected.includes(b.bookId)
                ? selected.filter((i) => i !== b.bookId)
                : [...selected, b.bookId],
            )
          }
        />
      ),
    },
    {
      id: 'book',
      header: () => sortButton('title', 'Book title'),
      cell: ({ row: { original: b } }) => (
        <button className="book" onClick={() => open(b)}>
          <Cover book={b} />
          <span>
            {b.title}
            <small>{b.authorNames.join(', ') || 'Unknown author'}</small>
          </span>
        </button>
      ),
    },
    { id: 'code', accessorKey: 'bookCode', header: () => sortButton('bookCode', 'Book code') },
    { id: 'category', accessorKey: 'category', header: 'Category' },
    {
      id: 'price',
      header: () => (catalog ? sortButton('priceUsd', 'Price') : 'Price'),
      cell: ({ row: { original: b } }) => (b.priceUsd ? '$' + b.priceUsd : '—'),
    },
    {
      id: 'qty',
      header: () => (catalog ? 'Sellable' : sortButton('freeQty', 'In stock')),
      cell: ({ row: { original: b } }) => (
        <strong>{'freeQty' in b ? b.freeQty : b.sellableQty}</strong>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      cell: ({ row: { original: b } }) =>
        'stockStatus' in b ? (
          <span className={'pill ' + b.stockStatus}>{levels[b.stockStatus]}</span>
        ) : (
          <span className={'pill ' + b.status}>{b.status}</span>
        ),
    },
    { id: 'shelf', header: 'Shelf', cell: ({ row }) => row.original.shelfLabel || '—' },
    {
      id: 'more',
      header: '',
      cell: ({ row: { original: b } }) => (
        <button className="icon" aria-label={'Manage ' + b.title} onClick={() => open(b)}>
          <Ellipsis />
        </button>
      ),
    },
  ]
  const table = useReactTable({
    data: rows,
    columns,
    manualPagination: true,
    getCoreRowModel: getCoreRowModel(),
    state: { columnVisibility: { shelf: extra } },
  })
  const stats = [
    ['Total titles', s?.activeTitles],
    ['Sellable copies', s?.sellableCopies],
    ['Low stock', s?.lowTitles],
    ['Out of stock', s?.outTitles],
  ]
  return (
    <>
      <Header title={catalog ? 'Book catalog' : 'Inventory'}>
        {!catalog && (
          <Export path={'exports/inventory?' + exportFilters} name="Shelfwise-inventory.xlsx" />
        )}
        {actor.role !== 'cashier' && (
          <button className="btn primary" onClick={() => open('new')}>
            <Plus />
            Add book
          </button>
        )}
      </Header>
      {!catalog && (
        <div className="stats">
          {stats.map(([title, v], i) => {
            const content = (
              <>
                <div>
                  {title}
                  <b>{v == null ? '—' : Number(v).toLocaleString('en-US')}</b>
                </div>
                <MetricArt index={i} />
              </>
            )
            const value = i === 2 ? 'low' : 'out'
            return i < 2 ? (
              <div key={i} className="stat">
                {content}
              </div>
            ) : (
              <button
                className="stat"
                aria-pressed={value === level}
                key={i}
                onClick={() => changeLevel(level === value ? '' : value)}
              >
                {content}
              </button>
            )
          })}
        </div>
      )}
      {summary.error && <Empty error={summary.error} />}
      {s?.tradingPaused && (
        <p className="warning">
          Trading is paused for a physical count. <a href="#stock-counts">View counts</a>
        </p>
      )}
      <div className="panel">
        <div className="toolbar">
          <div className="search">
            <Search />
            <input
              aria-label="Search books"
              type="search"
              maxLength={160}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Search title, author, ISBN or code…"
            />
          </div>
          <div className="filters">
            <div className="filter">
              <select
                aria-label="Category"
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value)
                  setPage(1)
                }}
              >
                <option value="">All categories</option>
                {categories.data?.items.map((c) => (
                  <option key={c.categoryId} value={c.categoryId}>
                    {c.name}
                  </option>
                ))}
              </select>
              <ChevronDown />
            </div>
            {!catalog && (
              <div className="filter">
                <select
                  aria-label="Stock status"
                  value={level}
                  onChange={(e) => changeLevel(e.target.value as Level | '')}
                >
                  <option value="">All statuses</option>
                  {Object.entries(levels).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
                <ChevronDown />
              </div>
            )}
            <button
              className="btn square"
              title="Table settings"
              aria-label="Table settings"
              onClick={() => setOptions(true)}
            >
              <SlidersHorizontal />
            </button>
          </div>
        </div>
        {selected.length > 0 && (
          <div className="selection">
            <Check />
            {selected.length} selected{' '}
            <button
              className="ml-auto"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(
                    selected.map((id) => 'BK-' + String(id).padStart(4, '0')).join('\n'),
                  )
                  select([])
                } catch {
                  toast.error('Clipboard access unavailable.')
                }
              }}
            >
              Copy book codes
            </button>
            <button aria-label="Clear selection" onClick={() => select([])}>
              <X />
            </button>
          </div>
        )}
        <div className="scroll">
          <table className="inventory">
            <thead>
              {table.getHeaderGroups().map((g) => (
                <tr key={g.id}>
                  {g.headers.map((h) => (
                    <th key={h.id} data-col={h.column.id}>
                      {flexRender(h.column.columnDef.header, h.getContext())}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.map((r) => (
                <tr
                  key={r.original.bookId}
                  className={selected.includes(r.original.bookId) ? 'selected' : ''}
                >
                  {r.getVisibleCells().map((c) => (
                    <td data-col={c.column.id} key={c.id}>
                      {flexRender(c.column.columnDef.cell, c.getContext())}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!rows.length && (
          <Empty loading={result.isPending} error={result.error}>
            No matching books.{' '}
            <button className="link" onClick={reset}>
              Clear filters
            </button>
          </Empty>
        )}
        <Pager page={page} size={size} total={result.data?.totalItems || '0'} setPage={setPage} />
      </div>
      {options && (
        <Modal title="Table settings" close={() => setOptions(false)}>
          <div className="stack">
            <label>
              Books per page
              <select
                value={size}
                onChange={(e) => {
                  setSize(+e.target.value)
                  setPage(1)
                }}
              >
                {[10, 25, 50, 100].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <label className="flex gap-2 items-center">
              <input type="checkbox" checked={extra} onChange={() => showExtra(!extra)} />
              Show shelf location
            </label>
            <div className="actions">
              <button className="btn" onClick={reset}>
                Reset filters
              </button>
              <button className="btn primary" onClick={() => setOptions(false)}>
                Done
              </button>
            </div>
          </div>
        </Modal>
      )}
      {book && (
        <BookDialog
          book={book}
          close={() => open(undefined)}
          created={() => {
            reset()
            setSort('bookCode')
            setDesc(true)
          }}
        />
      )}
    </>
  )
}

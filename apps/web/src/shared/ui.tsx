import { createContext, useContext, useState, type ReactNode } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import * as Dialog from '@radix-ui/react-dialog'
import { ChevronLeft, ChevronRight, X, Download } from 'lucide-react'
import { toast } from 'sonner'
import type { Client, Staff } from '../api'
import type { operations } from '../../../../packages/contracts/src/index'

export type Result<T extends keyof operations> = operations[T] extends {
  responses: { 200: { content: { 'application/json': infer D } } }
}
  ? D
  : never
export type InventoryItem = Result<'listInventory'>['items'][number]
export type CatalogItem = Result<'listBooks'>['items'][number]
export const Store = createContext<{ api: Client; actor: Staff }>(null!)
export const useStore = () => useContext(Store)
export function useAction() {
  const cache = useQueryClient()
  const task = useMutation({
    mutationFn: ({ run }: { run: () => Promise<unknown>; success: string; done?: () => void }) =>
      run(),
    onSuccess: async (_, args) => {
      await cache.invalidateQueries()
      toast.success(args.success)
      args.done?.()
    },
    onError: (error) => {
      // Multi-step forms may already have saved a catalog entry or reference.
      void cache.invalidateQueries()
      toast.error(error.message)
    },
  })
  return {
    busy: task.isPending,
    act: (run: () => Promise<unknown>, success: string, done?: () => void) => {
      if (!task.isPending) task.mutate({ run, success, done })
    },
  }
}
export function Modal({
  title,
  children,
  close,
  wide = false,
}: {
  title: string
  children: ReactNode
  close: () => void
  wide?: boolean
}) {
  return (
    <Dialog.Root
      open
      onOpenChange={(v) => {
        if (!v) close()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="shade" />
        <Dialog.Content aria-describedby={undefined} className={'modal ' + (wide ? 'wide' : '')}>
          <div className="flex items-center justify-between mb-5">
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close className="icon" aria-label="Close">
              <X />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
export function Header({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="heading">
      <h1>{title}</h1>
      <div className="actions">{children}</div>
    </div>
  )
}
export function Empty({
  error,
  loading,
  children,
}: {
  error?: Error | null
  loading?: boolean
  children?: ReactNode
}) {
  return (
    <div className="empty" role="status">
      {error?.message || (loading ? 'Loading…' : children || 'No records to show.')}
    </div>
  )
}
export function Pager({
  page,
  size,
  total,
  setPage,
}: {
  page: number
  size: number
  total: string
  setPage: (page: number) => void
}) {
  const n = Number(total),
    max = Math.ceil(n / size)
  if (!n) return null
  return (
    <div className="pager">
      <span>
        Showing {(page - 1) * size + 1}–{Math.min(page * size, n)} of {n}
      </span>
      <div className="flex gap-1">
        <button
          className="icon"
          aria-label="Previous page"
          disabled={page === 1}
          onClick={() => setPage(page - 1)}
        >
          <ChevronLeft />
        </button>
        {Array.from(
          { length: Math.min(5, max) },
          (_, i) => i + Math.max(1, Math.min(page - 2, max - 4)),
        ).map((p) => (
          <button
            key={p}
            aria-current={p === page ? 'page' : undefined}
            className="icon"
            onClick={() => setPage(p)}
          >
            {p}
          </button>
        ))}
        <button
          aria-label="Next page"
          disabled={page >= max}
          className="icon"
          onClick={() => setPage(page + 1)}
        >
          <ChevronRight />
        </button>
      </div>
    </div>
  )
}
export function Export({
  path,
  name,
  label = 'Export',
}: {
  path: string
  name: string
  label?: string
}) {
  const { actor } = useStore()
  const [busy, setBusy] = useState(false)
  async function save() {
    setBusy(true)
    try {
      const res = await fetch('/api/v1/' + path, {
        headers: { Authorization: 'Bearer ' + actor.token },
      })
      if (!res.ok) throw Error((await res.json()).message)
      const a = document.createElement('a')
      a.href = URL.createObjectURL(await res.blob())
      a.download = name
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 3000)
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <button className="btn" disabled={busy} onClick={save}>
      <Download />
      {busy ? 'Preparing…' : label}
    </button>
  )
}
export function State({ value }: { value: string }) {
  return <span className={'pill ' + value}>{value.replaceAll('_', ' ')}</span>
}

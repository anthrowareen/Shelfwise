import createClient from 'openapi-fetch'
import type { paths } from '../../../packages/contracts/src/index'
export type Staff = {
  id: number
  name: string
  role: 'admin' | 'manager' | 'cashier'
  token: string
}
export async function staff(token?: string): Promise<{ members: Staff[]; temporary: boolean }> {
  const response = await fetch('/local/session', {
    headers: { 'X-Shelfwise': 'staff', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
  })
  if (!response.ok) throw Error('Start Shelfwise on 127.0.0.1 and refresh this page.')
  return response.json()
}
export function client(actor: Staff) {
  return createClient<paths>({
    baseUrl: '/api/v1',
    headers: { Authorization: 'Bearer ' + actor.token },
  })
}
export type Client = ReturnType<typeof client>
export async function read<T>(
  response: Promise<{ data?: T; error?: unknown }>,
): Promise<NonNullable<T>> {
  const { data, error } = await response
  if (data == null) {
    const e = error as { code?: string; message?: string; fields?: { path: string }[] }
    const fields = e?.fields?.map((f) => f.path).join(', ')
    throw Error([e?.code, e?.message || 'Unable to load data.', fields].filter(Boolean).join(' · '))
  }
  return data
}
export type Book = { bookId: number; title: string; bookCode: string }
export type Level = 'in_stock' | 'low' | 'out'
export const levels = { in_stock: 'In stock', low: 'Low stock', out: 'Out of stock' }
export const today = () =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Phnom_Penh' }).format(new Date())
export const date = (v: string) =>
  new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Phnom_Penh',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(v))

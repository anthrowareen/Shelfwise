import createClient from 'openapi-fetch'
import type { paths } from '../../../packages/contracts/src/index'
import type { operations } from '../../../packages/contracts/src/index'
export type Session = operations['getSession']['responses'][200]['content']['application/json']
export type Staff = NonNullable<Session['staff']>
export async function auth(
  action: 'session' | 'login' | 'password' | 'logout',
  body?: Record<string, string>,
): Promise<Session> {
  const response = await fetch(
    '/api/v1/auth/' + action,
    body
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      : {},
  )
  const result = await response.json()
  if (!response.ok) {
    if (result.code === 'IDENTITY_REQUIRED') window.dispatchEvent(new Event('session-expired'))
    throw Error(result.message || 'Could not verify your session.')
  }
  return result
}
export async function staffFetch(input: RequestInfo | URL, init?: RequestInit) {
  const response = await fetch(input, init)
  if (response.status === 401) window.dispatchEvent(new Event('session-expired'))
  return response
}
export function client() {
  return createClient<paths>({ baseUrl: '/api/v1', fetch: staffFetch })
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

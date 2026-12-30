import { createHash, randomBytes } from 'node:crypto'
import type { Express, Request, Response } from 'express'
import { z } from 'zod'
import { q, fail, guard, type Database, type Db } from './routes.js'
import { hashPassword, verifyPassword } from './passwords.js'

export const cookieName = 'shelfwise_session'
const lifetime = 12 * 60 * 60 * 1000
const digest = (value: string) => createHash('sha256').update(value).digest('hex')
const cookieOptions = (req: Request) => ({
  httpOnly: true,
  sameSite: 'strict' as const,
  secure: req.secure,
  path: '/api/v1',
})
export function sessionKey(req: Request) {
  const raw = req
    .get('cookie')
    ?.split(';')
    .map((x) => x.trim())
    .find((x) => x.startsWith(cookieName + '='))
    ?.slice(cookieName.length + 1)
  return raw && /^[a-f0-9]{64}$/.test(raw) ? digest(raw) : null
}
const username = z.string().trim().min(1).max(128)
const password = z.string().min(1).max(256)
const replacement = z.string().min(15).max(256).regex(/\S/)
export const loginBody = z.strictObject({ username, password, newPassword: replacement.optional() })
export const changeBody = z.strictObject({ currentPassword: password, newPassword: replacement })
export const staffSchema = z.strictObject({
  id: z.number().int().positive(),
  name: z.string(),
  username: z.string(),
  role: z.enum(['admin', 'manager', 'cashier']),
})
export const authResponse = z.strictObject({
  staff: staffSchema.nullable(),
  requiresChange: z.boolean(),
  temporary: z.boolean(),
})
export type Staff = z.infer<typeof staffSchema>

const profile = q`a.employee_id id,a.username,e.display_name name,a.role`
export async function currentStaff(tx: Db, key: string | null): Promise<Staff | null> {
  if (!key) return null
  const staff = await tx.find(q`select ${profile} from staff_sessions s
    join staff_accounts a on a.id=s.account_id join employees e on e.id=a.employee_id
    where s.session_hash=${key} and s.expires_at>clock_timestamp() and not a.must_change_password
    and a.status='active' and e.is_active`)
  return staff ? staffSchema.parse(staff) : null
}
function validate<T>(schema: z.ZodType<T>, req: Request) {
  guard(req.is('application/json'), 'UNSUPPORTED_MEDIA_TYPE', 'Send application/json.', 415)
  const input = schema.safeParse(req.body)
  if (!input.success)
    fail(422, 'INVALID_BODY', 'Enter your credentials. New passwords must be 15–256 characters.')
  return input.data
}
function checkNew(next: string, old: string) {
  guard(next !== old, 'PASSWORD_UNCHANGED', 'Choose a different password.', 422)
}
async function issue(tx: Db, staff: Staff, previous: string | null) {
  const raw = randomBytes(32).toString('hex')
  await tx.rows(q`delete from staff_sessions where expires_at<=now() or session_hash=${previous}`)
  await tx.rows(q`insert into staff_sessions(account_id,session_hash,expires_at)
      select id,${digest(raw)},now()+interval '12 hours' from staff_accounts where employee_id=${staff.id}`)
  return raw
}
const invalid = () => fail(401, 'INVALID_CREDENTIALS', 'Incorrect username or password.')
const expired = () => fail(401, 'IDENTITY_REQUIRED', 'Sign in to continue.')

// Per-process limits for the single loopback server.
function attemptLimiter() {
  const windows = new Map<string, { count: number; until: number }>()
  return (req: Request, name: string) => {
    const time = Date.now()
    for (const [k, w] of windows) if (w.until <= time) windows.delete(k)
    const ip = req.socket.remoteAddress ?? 'local'
    const key = ip + ':' + name.toLowerCase()
    for (const [id, limit] of [
      [ip, 60],
      [key, 8],
    ] as const) {
      const w = windows.get(id) ?? { count: 0, until: time + 60000 }
      if (w.count >= limit) fail(429, 'TRY_LATER', 'Too many attempts. Try again in a minute.')
      w.count++
      windows.set(id, w)
    }
    return () => windows.delete(key)
  }
}

export function mountAuth(app: Express, database: Database, temporary: boolean) {
  const begin = attemptLimiter()
  const send = (res: Response, staff: Staff | null, requiresChange = false) =>
    res.json({ staff, requiresChange, temporary })
  app.use('/api/v1', (req, res, next) => {
    // Browser writes must originate at this exact server (or the Vite proxy).
    const host = req.get('host')
    const origin = req.get('origin')
    const validHost = ['127.0.0.1', 'localhost'].some(
      (h) => host === h + ':' + req.socket.localPort || host === h + ':5173',
    )
    guard(validHost, 'FORBIDDEN', 'Use the local Shelfwise address.', 403)
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      const site = req.get('sec-fetch-site')
      guard(
        (!origin || origin === req.protocol + '://' + host) && (!site || site === 'same-origin'),
        'FORBIDDEN',
        'Use the same Shelfwise origin.',
        403,
      )
    }
    next()
  })
  app.get('/api/v1/auth/session', async (req, res) => {
    const key = sessionKey(req)
    const staff = key ? await database.transact((tx) => currentStaff(tx, key)) : null
    if (key && !staff) res.clearCookie(cookieName, cookieOptions(req))
    send(res, staff)
  })
  app.post('/api/v1/auth/login', async (req, res) => {
    const input = validate(loginBody, req)
    const success = begin(req, input.username)
    const account = await database.transact((tx) =>
      tx.find(q`select a.id,a.password_hash,a.must_change_password
      from staff_accounts a join employees e on e.id=a.employee_id
      where lower(btrim(a.username))=lower(${input.username}) and a.status='active' and e.is_active`),
    )
    const matches = await verifyPassword(input.password, account?.passwordHash)
    if (!account || !matches) return invalid()
    if (account.mustChangePassword && !input.newPassword) return send(res, null, true)
    if (input.newPassword) {
      guard(
        account.mustChangePassword,
        'CHANGE_NOT_REQUIRED',
        'Sign in normally, then use your account settings.',
        409,
      )
      checkNew(input.newPassword, input.password)
    }
    const next = input.newPassword ? await hashPassword(input.newPassword) : null
    const session = await database.transact(async (tx) => {
      const row =
        await tx.find(q`select ${profile} from staff_accounts a join employees e on e.id=a.employee_id
        where a.id=${account.id} and a.password_hash=${account.passwordHash} and a.status='active' and e.is_active
        and a.must_change_password=${account.mustChangePassword} for update of a`)
      if (!row) return invalid()
      const staff = staffSchema.parse(row)
      tx.actor = { id: staff.id, role: staff.role }
      if (next)
        await tx.rows(
          q`update staff_accounts set password_hash=${next},must_change_password=false where id=${account.id}`,
        )
      const raw = await issue(tx, staff, sessionKey(req))
      await tx.audit(next ? 'auth.activate' : 'auth.login', 'employee', staff.id)
      return { staff, raw }
    })
    success()
    res.cookie(cookieName, session.raw, { ...cookieOptions(req), maxAge: lifetime })
    send(res, session.staff)
  })
  app.post('/api/v1/auth/password', async (req, res) => {
    const key = sessionKey(req)
    const { currentPassword, newPassword } = validate(changeBody, req)
    const current = await database.transact(async (tx) => {
      const staff = await currentStaff(tx, key)
      if (!staff) return expired()
      const row = await tx.one(
        q`select password_hash from staff_accounts where employee_id=${staff.id}`,
      )
      return { staff, hash: row.passwordHash }
    })
    const success = begin(req, current.staff.username)
    if (!(await verifyPassword(currentPassword, current.hash))) return invalid()
    checkNew(newPassword, currentPassword)
    const hash = await hashPassword(newPassword)
    const raw = await database.transact(async (tx) => {
      const staff = await currentStaff(tx, key)
      if (!staff || staff.id !== current.staff.id) return expired()
      const changed = await tx.find(q`update staff_accounts set password_hash=${hash}
          where employee_id=${staff.id} and password_hash=${current.hash} returning id`)
      if (!changed) return expired()
      tx.actor = { id: staff.id, role: staff.role }
      await tx.audit('auth.passwordChanged', 'employee', staff.id)
      return issue(tx, staff, key)
    })
    success()
    res.cookie(cookieName, raw, { ...cookieOptions(req), maxAge: lifetime })
    send(res, current.staff)
  })
  app.post('/api/v1/auth/logout', async (req, res) => {
    validate(z.strictObject({}), req)
    const key = sessionKey(req)
    if (key)
      await database.transact(async (tx) => {
        const staff = await currentStaff(tx, key)
        await tx.rows(q`delete from staff_sessions where session_hash=${key}`)
        if (staff) {
          tx.actor = { id: staff.id, role: staff.role }
          await tx.audit('auth.logout', 'employee', staff.id)
        }
      })
    res.clearCookie(cookieName, cookieOptions(req))
    send(res, null)
  })
}

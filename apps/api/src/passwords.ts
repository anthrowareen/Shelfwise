import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { writeFile, mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { existsSync } from 'node:fs'
import { sql as q } from 'drizzle-orm'
import type { Database } from './db.js'
import { privateDir } from './local-postgres.js'

// Version the stored format so a future upgrade can still verify existing passwords.
const prefix = 'scrypt-v1'
function derive(password: string, salt: string) {
  return new Promise<Buffer>((ok, fail) => {
    scrypt(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }, (error, key) =>
      error ? fail(error) : ok(key),
    )
  })
}
export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex')
  return [prefix, salt, (await derive(password, salt)).toString('hex')].join('$')
}
export async function verifyPassword(password: string, stored: string | null) {
  const [version, salt, key] = (stored ?? '').split('$')
  const valid = version === prefix && /^[a-f0-9]{32}$/.test(salt) && /^[a-f0-9]{128}$/.test(key)
  const value = await derive(password, valid ? salt : '0'.repeat(32))
  return valid && timingSafeEqual(value, Buffer.from(key, 'hex'))
}

// Called explicitly by setup or a local operator. Normal startup never replaces credentials.
export async function provision(db: Database, resetUsername?: string, destination?: string) {
  return db.transact(async (tx) => {
    const rows = await tx.rows(q`select id,username,role from staff_accounts where
      ${resetUsername ? q`lower(btrim(username))=lower(${resetUsername})` : q`password_hash is null`}
      order by id for update`)
    if (resetUsername && !rows.length) throw Error('Unknown staff username.')
    const accounts = []
    for (const row of rows) {
      const password = randomBytes(18).toString('base64url')
      const hash = await hashPassword(password)
      await tx.rows(
        q`update staff_accounts set password_hash=${hash},must_change_password=true where id=${row.id}`,
      )
      accounts.push({ username: String(row.username), role: String(row.role), password })
    }
    // If writing fails, roll back password changes so the existing credentials still work.
    if (destination && accounts.length) {
      const lines = accounts.map((a) => [a.username, a.role, a.password].join('\t'))
      await writeFile(
        destination,
        [
          'Shelfwise first sign-in. Choose a new password when prompted.',
          '',
          'Username\tRole\tInitial password',
          ...lines,
          '',
        ].join('\r\n'),
        { mode: 0o600, flag: 'wx' },
      )
    }
    return accounts
  })
}

export async function issuePasswords(db: Database, resetUsername?: string) {
  await mkdir(privateDir, { recursive: true, mode: 0o700 })
  const initial = resolve(privateDir, 'first-login.txt')
  const file =
    resetUsername || existsSync(initial)
      ? resolve(
          privateDir,
          (resetUsername ? 'password-reset-' : 'first-login-') + Date.now() + '.txt',
        )
      : initial
  const accounts = await provision(db, resetUsername, file)
  if (!accounts.length) {
    console.log('All accounts already have passwords.')
    return
  }
  console.log('Private first-login details saved to', file)
}

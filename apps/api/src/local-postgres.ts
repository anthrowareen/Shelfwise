import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const root = fileURLToPath(new URL('../../../', import.meta.url))
export const dataDir = resolve(root, '.local/pgdata')
export const privateDir = resolve(root, '.local/private')
export const pgBin = (name: string) => resolve(root, '.local/pgsql/bin', name + '.exe')
export const localPort = 55432

// Only manage this project's Windows cluster. Never initialize or reseed it on startup.
export function startLocalPostgres() {
  const ctl = pgBin('pg_ctl')
  if (!existsSync(ctl) || !existsSync(resolve(dataDir, 'PG_VERSION')))
    throw Error('Missing local PostgreSQL tools or data directory. Check .local before starting.')
  const status = spawnSync(ctl, ['status', '-D', dataDir], { windowsHide: true })
  if (status.status === 0) return
  if (status.status !== 3) throw Error('Cannot determine local PostgreSQL status.')
  execFileSync(ctl, ['start', '-w', '-D', dataDir, '-l', resolve(privateDir, 'postgres.log')], {
    windowsHide: true,
    stdio: 'inherit',
  })
}

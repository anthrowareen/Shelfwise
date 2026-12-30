import { execFileSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, writeFileSync, appendFileSync } from 'node:fs'
import { resolve } from 'node:path'
import pg from 'pg'
import { connect, migration } from './db.js'
import { seed } from './fixtures.js'
import { sampleCatalog } from './sample-catalog.js'
import { issuePasswords } from './passwords.js'
import {
  dataDir,
  localPort,
  pgBin,
  privateDir,
  root,
  startLocalPostgres,
} from './local-postgres.js'

const envFile = resolve(root, '.env')
if (process.platform !== 'win32' || !existsSync(pgBin('initdb')))
  throw Error('Extract the PostgreSQL Windows archive into .local first.')
if (process.env.DATABASE_URL || [envFile, dataDir, privateDir].some((p) => existsSync(p)))
  throw Error('Existing database or configuration detected. Setup only runs on a fresh workspace.')

// Restrict the credentials and data to the Windows account doing the installation.
const user = execFileSync('whoami.exe', [], { encoding: 'utf8', windowsHide: true }).trim()
function protect(path: string, folder: boolean) {
  execFileSync(
    'icacls.exe',
    [path, '/inheritance:r', '/grant:r', user + ':' + (folder ? '(OI)(CI)' : '') + 'F'],
    { windowsHide: true },
  )
}
mkdirSync(privateDir)
protect(privateDir, true)
mkdirSync(dataDir)
protect(dataDir, true)
const adminPassword = randomBytes(32).toString('hex')
const passwordFile = resolve(privateDir, 'postgres-password.txt')
writeFileSync(passwordFile, adminPassword + '\n', { flag: 'wx' })
execFileSync(
  pgBin('initdb'),
  [
    '-D',
    dataDir,
    '-U',
    'postgres',
    '--pwfile=' + passwordFile,
    '--auth=scram-sha-256',
    '--encoding=UTF8',
    '--locale=C',
  ],
  { windowsHide: true, stdio: 'inherit' },
)
appendFileSync(
  resolve(dataDir, 'postgresql.conf'),
  "\nlisten_addresses = '127.0.0.1'\nport = " + localPort + "\ntimezone = 'UTC'\n",
)
startLocalPostgres()

const admin = { user: 'postgres', password: adminPassword, host: '127.0.0.1', port: localPort }
const cluster = new pg.Client({ ...admin, database: 'postgres' })
const password = randomBytes(32).toString('hex')
await cluster.connect()
try {
  await cluster.query('CREATE ROLE shelfwise_owner NOLOGIN')
  await cluster.query(`CREATE ROLE shelfwise_app LOGIN PASSWORD '${password}'`)
  await cluster.query('CREATE DATABASE shelfwise OWNER shelfwise_owner')
  await cluster.query('REVOKE ALL ON DATABASE shelfwise FROM PUBLIC')
  await cluster.query('GRANT CONNECT ON DATABASE shelfwise TO shelfwise_app')
} finally {
  await cluster.end()
}
const owner = new pg.Client({ ...admin, database: 'shelfwise' })
await owner.connect()
try {
  await owner.query('SET ROLE shelfwise_owner')
  await owner.query(await migration())
  await owner.query(`
    GRANT USAGE ON SCHEMA shelfwise TO shelfwise_app;
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA shelfwise TO shelfwise_app;
    GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA shelfwise TO shelfwise_app;
  `)
} finally {
  await owner.end()
}
const url = `postgresql://shelfwise_app:${password}@127.0.0.1:${localPort}/shelfwise`
writeFileSync(envFile, '', { flag: 'wx' })
protect(envFile, false)
writeFileSync(
  envFile,
  `DATABASE_URL=${url}
SHELFWISE_DEMO_DATABASE=yes
SHELFWISE_LOCAL_POSTGRES=yes
PORT=4100
SHELFWISE_FILES=.shelfwise-private
`,
)
const db = await connect(url)
try {
  await seed(db)
  await issuePasswords(db)
  if (process.argv.includes('--catalog')) await sampleCatalog(db)
} finally {
  await db.close()
}
console.log('Shelfwise database ready on 127.0.0.1:' + localPort)

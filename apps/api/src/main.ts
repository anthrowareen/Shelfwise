import { mountUI } from './local-ui.js'
import { randomBytes } from 'node:crypto'
import { apiReference } from '@scalar/express-api-reference'
import { appFor } from './app.js'
import { connect, q } from './routes.js'
import { document } from './openapi.js'
import { seed } from './fixtures.js'
import { sampleCatalog } from './sample-catalog.js'
import { startLocalPostgres, privateDir, localPort } from './local-postgres.js'
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
if (process.env.NODE_ENV === 'production')
  throw Error('This local preview requires a production authentication adapter before deployment.')
const url = process.env.DATABASE_URL
if (!url && process.env.SHELFWISE_MEMORY !== 'yes')
  throw Error(
    'PostgreSQL is not configured. Set DATABASE_URL in .env or run pnpm demo for a disposable catalog.',
  )
if (url && process.env.SHELFWISE_DEMO_DATABASE !== 'yes')
  throw Error('Use only a separate development database and set SHELFWISE_DEMO_DATABASE=yes.')
const local = !!url && process.env.SHELFWISE_LOCAL_POSTGRES === 'yes'
if (local) {
  const target = new URL(url!)
  if (target.host !== '127.0.0.1:' + localPort || target.pathname !== '/shelfwise')
    throw Error('Unset SHELFWISE_LOCAL_POSTGRES when using an external PostgreSQL server.')
  startLocalPostgres()
}
const db = await connect(url)
if (!url) await seed(db)
const demo = !url && process.env.SHELFWISE_LOCAL_PICKER === 'yes'
if (demo) await sampleCatalog(db)
const staff = await db.transact((d) =>
  d.rows(
    q`select a.employee_id,a.role,e.display_name from staff_accounts a join employees e on e.id=a.employee_id where e.employee_code in ('DEV-1','DEV-2','DEV-3','DEV-4') and staff_role(a.employee_id) is not null order by a.employee_id`,
  ),
)
const identities = new Map<string, number>()
const credentials: string[] = []
if (!staff.length) throw Error('No demo staff. Seed a fresh development database.')
for (const actor of staff) {
  const token = randomBytes(24).toString('hex')
  identities.set('Bearer ' + token, actor.employeeId)
  if (local) credentials.push(actor.displayName + ' (' + actor.role + ')  ' + token)
  else console.log(actor.role, 'employee', actor.employeeId, 'local token', token)
}
const app = appFor(db, identities)
const doc = document()
app.get('/openapi.json', (_, res) => res.json(doc))
app.use('/docs', apiReference({ url: '/openapi.json' }))
const port = Number(process.env.PORT || 4100)
mountUI(
  app,
  staff.map((a) => ({ employeeId: a.employeeId, role: a.role, name: a.displayName })),
  identities,
  demo,
  port,
)
const server = app.listen(port, '127.0.0.1', () => {
  if (local) {
    const file = resolve(
      privateDir,
      port === 4100 ? 'staff-tokens.txt' : 'staff-tokens-' + port + '.txt',
    )
    writeFileSync(file, credentials.join('\r\n') + '\r\n')
    console.log('Local staff tokens saved to', file)
  }
  console.log(
    'Shelfwise at http://127.0.0.1:' + port + '/   API docs at http://127.0.0.1:' + port + '/docs',
    url ? 'Development PostgreSQL' : 'In-memory demo. Resets on exit.',
  )
})
for (const signal of ['SIGTERM', 'SIGINT'])
  process.once(signal, () => server.close(() => void db.close()))

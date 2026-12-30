import { mountUI } from './local-ui.js'
import { provision } from './passwords.js'
import { apiReference } from '@scalar/express-api-reference'
import { appFor } from './app.js'
import { connect, q } from './routes.js'
import { document } from './openapi.js'
import { seed } from './fixtures.js'
import { sampleCatalog } from './sample-catalog.js'
import { startLocalPostgres, localPort } from './local-postgres.js'
if (process.env.NODE_ENV === 'production')
  throw Error('This development server is restricted to local use.')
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
if (!url) {
  await seed(db)
  if (process.env.SHELFWISE_SAMPLE_CATALOG === 'yes') await sampleCatalog(db)
  for (const account of await provision(db))
    console.log('Demo password', account.username, account.password)
} else {
  const ready = await db.transact((tx) =>
    tx.one(
      q`select exists(select from staff_accounts where password_hash is not null and staff_role(employee_id)='admin') as ready`,
    ),
  )
  if (!ready.ready) throw Error('Initialize staff credentials with npm run auth:init.')
}
const app = appFor(db, !url)
const doc = document()
app.get('/openapi.json', (_, res) => res.json(doc))
app.use('/docs', apiReference({ url: '/openapi.json' }))
const port = Number(process.env.PORT || 4100)
mountUI(app)
const server = app.listen(port, '127.0.0.1', () => {
  console.log(
    'Shelfwise at http://127.0.0.1:' + port + '/   API docs at http://127.0.0.1:' + port + '/docs',
    url ? 'Development PostgreSQL' : 'In-memory demo. Resets on exit.',
  )
})
for (const signal of ['SIGTERM', 'SIGINT'])
  process.once(signal, () => server.close(() => void db.close()))

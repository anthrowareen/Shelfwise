import { connect } from './db.js'
import { issuePasswords } from './passwords.js'
import { startLocalPostgres } from './local-postgres.js'
const url = process.env.DATABASE_URL
if (!url || process.env.SHELFWISE_DEMO_DATABASE !== 'yes' || process.env.NODE_ENV === 'production')
  throw Error('Configure your Shelfwise development database first.')
const [action, name] = process.argv.slice(2)
if (action !== 'init' && !(action === 'reset' && name?.trim()))
  throw Error('Use npm run auth:reset -- username')
if (process.env.SHELFWISE_LOCAL_POSTGRES === 'yes') startLocalPostgres()
const db = await connect(url)
try {
  await issuePasswords(db, action === 'reset' ? name.trim() : undefined)
} finally {
  await db.close()
}

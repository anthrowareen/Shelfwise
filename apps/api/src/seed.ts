import { connect } from './db.js'
import { seed } from './fixtures.js'
import { issuePasswords } from './passwords.js'
if (!process.env.DATABASE_URL) throw Error('Set DATABASE_URL for an empty development store.')
const db = await connect(process.env.DATABASE_URL)
try {
  await seed(db)
  await issuePasswords(db)
} finally {
  await db.close()
}

import pg from 'pg'
import { migration } from './db.js'
if (!process.env.DATABASE_URL) throw Error('Set DATABASE_URL for a fresh PostgreSQL database.')
const c = new pg.Client({ connectionString: process.env.DATABASE_URL })
await c.connect()
try {
  await c.query(await migration())
} finally {
  await c.end()
}

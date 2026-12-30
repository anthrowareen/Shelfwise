import test from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import { appFor } from '../src/app.js'
import { connect, q } from '../src/routes.js'
import { seed } from '../src/fixtures.js'
import { provision } from '../src/passwords.js'

test('Password and session lifecycle', async (t) => {
  const db = await connect()
  t.after(() => db.close())
  await seed(db)
  const [admin, manager, cashier] = await provision(db)
  const api = request(appFor(db, true))
  const auth = '/api/v1/auth'
  const login = (username: string, password: string, newPassword?: string) =>
    api.post(auth + '/login').send({ username, password, newPassword })
  const session = (cookie: string) => api.get(auth + '/session').set('Cookie', cookie)
  const read = (cookie: string) => api.get('/api/v1/inventory').set('Cookie', cookie)
  const password = crypto.randomUUID(),
    next = crypto.randomUUID()
  await t.test(
    'No token fallback, no cookie before activation, same-origin writes only',
    async () => {
      await api.get('/api/v1/books').set('Authorization', 'Bearer dev1').expect(401)
      await api.get('/local/session').expect(404)
      await login(admin.username, admin.password).set('Origin', 'http://127.0.0.1:8888').expect(403)
      const bad = await login(admin.username, 'wrong').expect(401)
      assert.equal((await login('absent', 'wrong').expect(401)).body.message, bad.body.message)
      const pending = await login(admin.username, admin.password).expect(200)
      assert.equal(pending.body.requiresChange, true)
      assert.equal(pending.body.staff, null)
      assert.equal(pending.headers['set-cookie'], undefined)
      await login(admin.username, admin.password, 'tiny').expect(422)
    },
  )
  const active = await login(' DARA ', admin.password, password).expect(200)
  const header = active.headers['set-cookie'][0]
  const cookie = header.split(';')[0]
  assert.match(header, /HttpOnly/)
  assert.match(header, /SameSite=Strict/)
  assert.doesNotMatch(JSON.stringify(active.body), /password|hash|token/i)
  await t.test(
    'A valid session survives an application restart and revocation takes effect',
    async () => {
      await login('dara', admin.password).expect(401)
      await request(appFor(db, true)).get('/api/v1/inventory').set('Cookie', cookie).expect(200)
      const other = (await login('dara', password)).headers['set-cookie'][0].split(';')[0]
      await api
        .post(auth + '/password')
        .set('Cookie', cookie)
        .send({ currentPassword: 'wrong', newPassword: next })
        .expect(401)
      const changed = await api
        .post(auth + '/password')
        .set('Cookie', cookie)
        .send({ currentPassword: password, newPassword: next })
        .expect(200)
      const current = changed.headers['set-cookie'][0].split(';')[0]
      await read(cookie).expect(401)
      await read(other).expect(401)
      await read(current).expect(200)
      await login('dara', password).expect(401)
      await api
        .post(auth + '/logout')
        .set('Cookie', current)
        .send({})
        .expect(200)
      assert.equal((await session(current)).body.staff, null)
      await read(current).expect(401)
      const again = (await login('dara', next).expect(200)).headers['set-cookie'][0].split(';')[0]
      await db.transact((tx) =>
        tx.rows(
          q`update staff_sessions set created_at=now()-interval '2 days',expires_at=now()-interval '1 day'`,
        ),
      )
      await read(again).expect(401)
      assert.deepEqual(await provision(db), [])
      const stored = await db.transact((tx) =>
        tx.one(q`select password_hash from staff_accounts where username='dara'`),
      )
      assert.ok(stored.passwordHash.startsWith('scrypt-v1$') && !stored.passwordHash.includes(next))
    },
  )
  await t.test(
    'Manager and cashier permissions, account deactivation and local reset',
    async () => {
      const m = await login(manager.username, manager.password, password).expect(200)
      const c = await login(cashier.username, cashier.password, password).expect(200)
      const mc = m.headers['set-cookie'][0].split(';')[0]
      const cc = c.headers['set-cookie'][0].split(';')[0]
      await read(mc).expect(200)
      await api.get('/api/v1/exports/valuation').set('Cookie', mc).expect(403)
      await read(cc).expect(403)
      await api.get('/api/v1/books').set('Cookie', cc).expect(200)
      await db.transact((tx) =>
        tx.rows(q`update staff_accounts set status='locked' where username='sokha'`),
      )
      await login(manager.username, password).expect(401)
      await read(mc).expect(401)
      await db.transact((tx) =>
        tx.rows(q`update staff_accounts set status='active' where username='sokha'`),
      )
      await read(mc).expect(401)
      await provision(db, cashier.username)
      await login(cashier.username, password).expect(401)
      assert.equal((await session(cc)).body.staff, null)
    },
  )
  await t.test('Login attempts are throttled', async () => {
    for (let i = 0; i < 8; i++) await login('absent2', 'wrong').expect(401)
    await login('absent2', 'wrong').expect(429)
  })
})

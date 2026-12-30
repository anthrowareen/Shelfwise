import { spawn } from 'node:child_process'
import assert from 'node:assert/strict'
import { createServer } from 'node:net'
import { once } from 'node:events'
const reserve = createServer()
reserve.listen(0, '127.0.0.1')
await once(reserve, 'listening')
const port = String(reserve.address().port)
reserve.close()
await once(reserve, 'close')
const child = spawn(process.execPath, ['--import', 'tsx', 'apps/api/src/main.ts'], {
  env: {
    ...process.env,
    DATABASE_URL: '',
    SHELFWISE_MEMORY: 'yes',
    PORT: port,
  },
  stdio: ['ignore', 'pipe', 'pipe'],
  windowsHide: true,
})
let startup = ''
let stderr = ''
child.stderr.on('data', (b) => (stderr += b))
try {
  await new Promise((ok, fail) => {
    const timer = setTimeout(() => fail(Error('startup timeout')), 90000)
    child.on('exit', (code) => {
      clearTimeout(timer)
      fail(Error('Early exit ' + code + ' ' + stderr))
    })
    child.stdout.on('data', (b) => {
      startup += b
      if (startup.includes('Shelfwise at')) {
        clearTimeout(timer)
        ok()
      }
    })
  })
  const origin = 'http://127.0.0.1:' + port
  const docs = await fetch(origin + '/docs')
  assert.ok(docs.ok)
  assert.ok((await docs.text()).toLowerCase().includes('scalar'))
  const openapi = await (await fetch(origin + '/openapi.json')).json()
  assert.ok(openapi.paths['/books'])
  assert.equal((await fetch(origin + '/api/v1/health')).status, 200)
  assert.ok(openapi.paths['/auth/login'])
  const api = origin + '/api/v1'
  const password = startup.match(/Demo password dara ([a-zA-Z0-9_-]+)/)[1]
  const login = await fetch(api + '/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', origin },
    body: JSON.stringify({ username: 'dara', password, newPassword: crypto.randomUUID() }),
  })
  assert.equal(login.status, 200)
  const headers = { cookie: login.headers.get('set-cookie').split(';')[0] }
  const current = await (await fetch(api + '/auth/session', { headers })).json()
  assert.equal(current.staff.name, 'Dara')
  assert.equal((await fetch(api + '/books', { headers })).status, 200)
  assert.equal((await fetch(origin + '/local/session')).status, 404)
  console.log('Local server, Scalar, OpenAPI, readiness and staff password verified.')
} finally {
  child.kill()
}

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
    SHELFWISE_LOCAL_PICKER: '',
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
  const token = startup.match(/admin employee \d+ local token ([a-f0-9]+)/)[1]
  const session = origin + '/local/session'
  const headers = { 'X-Shelfwise': 'staff' }
  assert.equal((await fetch(session)).status, 403)
  assert.deepEqual((await (await fetch(session, { headers })).json()).members, [])
  const current = await (
    await fetch(session, {
      headers: { ...headers, Authorization: 'Bearer ' + token },
    })
  ).json()
  assert.equal(current.members.length, 1)
  assert.equal(current.members[0].name, 'Dara')
  assert.equal(
    (await fetch(origin + '/api/v1/books', { headers: { Authorization: 'Bearer ' + token } }))
      .status,
    200,
  )
  console.log('Local server, Scalar, OpenAPI, readiness and staff token verified.')
} finally {
  child.kill()
}

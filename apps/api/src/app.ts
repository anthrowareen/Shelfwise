import express, { type ErrorRequestHandler } from 'express'
import multer from 'multer'
import { randomUUID } from 'node:crypto'
import {
  routes,
  q,
  Fault,
  fail,
  guard,
  allowed,
  decode,
  Download,
  type Database,
} from './routes.js'
import './features.js'
import { currentStaff, mountAuth, sessionKey } from './auth.js'
const files = multer({
  storage: multer.memoryStorage(),
  limits: { files: 1, fileSize: 8 * 1024 * 1024, fields: 0 },
})
export function appFor(database: Database, temporary = false) {
  const app = express()
  app.disable('x-powered-by')
  app.use((req, res, next) => {
    res.locals.id = randomUUID()
    res.set('X-Request-Id', res.locals.id)
    res.set('Cache-Control', 'no-store')
    next()
  })
  app.use(express.json({ limit: '1mb' }))
  mountAuth(app, database, temporary)
  for (const r of routes)
    app[r.method](
      '/api/v1' + r.path,
      async (req, res, next) => {
        if (r.roles.length && !sessionKey(req))
          fail(401, 'IDENTITY_REQUIRED', 'Sign in to continue.')
        if (r.upload && !(await database.transact((tx) => currentStaff(tx, sessionKey(req)))))
          fail(401, 'IDENTITY_REQUIRED', 'Sign in to continue.')
        if (r.upload) return files.single('file')(req, res, next)
        next()
      },
      async (req, res) => {
        const result: any = await database.transact(async (db) => {
          const write = r.method !== 'get'
          if (write) await db.one(q`select id from store_profiles where id=1 for update`)
          if (r.roles.length) {
            const staff = await currentStaff(db, sessionKey(req))
            if (!staff) fail(401, 'IDENTITY_REQUIRED', 'Sign in to continue.')
            allowed(r.roles.includes(staff.role))
            db.actor = { role: staff.role, id: staff.id }
          }
          const params = decode(r.params, req.params),
            filters = decode(r.filters, req.query)
          if (r.body && !req.is('application/json'))
            fail(415, 'UNSUPPORTED_MEDIA_TYPE', 'Send application/json.')
          if (!r.body && !r.upload && req.body !== undefined)
            fail(400, 'INVALID_PARAMETER', 'Unexpected request body.')
          if (r.upload && !req.file) fail(422, 'INVALID_BODY', 'Attach one file.')
          const parsed = r.body?.safeParse(req.body)
          if (parsed && !parsed.success)
            fail(
              422,
              'INVALID_BODY',
              'Check the submitted fields.',
              parsed.error.issues.map((i) => ({
                path: i.path.join('.') || 'body',
                code: i.code.toUpperCase(),
                message: 'Check this value.',
              })),
            )
          const body: any = parsed?.data ?? {}
          const data = await r.handle(db, params, body, filters, req.file)
          if (data instanceof Download) return data
          const output = r.output.parse(data)
          if (write)
            await db.audit(
              r.op,
              r.path,
              Object.values(params).join('/') || String(Object.values(data)[0]),
              body.reason,
            )
          return output
        })
        if (result instanceof Download) {
          res.attachment(result.filename).type(result.mime).send(result.bytes)
          return
        }
        if (r.location)
          res.location('/api/v1' + r.location.replace(/\{(\w+)\}/g, (_, k) => String(result[k])))
        res.status(r.created ? 201 : 200).json(result)
      },
    )
  app.use('/api/v1', () => fail(404, 'NOT_FOUND', 'Unknown operation.'))
  const error: ErrorRequestHandler = (e, req, res, next) => {
    let x = e instanceof Fault ? e : undefined
    const cause = e.cause ?? e
    if (!x) {
      if (['ECONNREFUSED', '57P01', '57P03', '08006'].includes(cause.code))
        x = new Fault(503, 'UNAVAILABLE', 'Database unavailable.')
      else if (e.type === 'entity.parse.failed' || e instanceof URIError)
        x = new Fault(400, 'MALFORMED_JSON', 'Check request syntax.')
      else if (e.type === 'entity.too.large' || e.code === 'LIMIT_FILE_SIZE')
        x = new Fault(413, 'CONTENT_TOO_LARGE', 'Reduce payload size.')
      else if (e instanceof multer.MulterError)
        x = new Fault(422, 'INVALID_BODY', 'Use one file part.')
      else if (cause.code === '23505')
        x = new Fault(409, 'DUPLICATE_REQUEST', 'A record with this reference already exists.')
      else if (['23514', '23503', '22003', '22007', '22P02'].includes(cause.code))
        x = new Fault(422, 'INVALID_REFERENCE', 'Check values and references.')
      else if (['P0001', 'P0002', '40001', '40P01'].includes(cause.code))
        x = new Fault(
          409,
          'STATE_CONFLICT',
          'Refresh the record and review the requested operation.',
        )
      else {
        if (process.env.DEBUG_LOCAL) console.error(res.locals.id, cause.code ?? e.name)
        x = new Fault(500, 'INTERNAL_ERROR', 'The operation could not be completed.')
      }
    }
    res
      .status(x.status)
      .json({ code: x.code, message: x.message, requestId: res.locals.id, fields: x.fields })
  }
  app.use(error)
  return app
}

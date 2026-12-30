import {
  OpenAPIRegistry,
  OpenApiGeneratorV31,
  type RouteConfig,
} from '@asteasolutions/zod-to-openapi'
import { routes, s } from './routes.js'
import './features.js'
import { authResponse, loginBody, changeBody, cookieName } from './auth.js'
export function document() {
  const reg = new OpenAPIRegistry()
  reg.registerComponent('securitySchemes', 'staffSession', {
    type: 'apiKey',
    in: 'cookie',
    name: cookieName,
    description:
      'Sign in using the staff app or POST /auth/login. The browser sends the session cookie automatically.',
  })
  reg.register('ApiError', s.problem)
  const errors: Record<string, string> = {
    400: 'Malformed parameter or JSON.',
    401: 'Sign-in required or credentials incorrect.',
    403: 'Operation denied.',
    404: 'Missing record or out of scope.',
    409: 'Stale state, version or business rule conflict.',
    413: 'Upload or body exceeds the limit.',
    415: 'Unsupported media type.',
    422: 'Invalid record or incomplete form.',
    429: 'Too many attempts.',
    500: 'Unexpected server error.',
    503: 'Unavailable.',
  }
  for (const [code, description] of Object.entries(errors))
    reg.registerComponent('responses', 'Error' + code, {
      description,
      content: { 'application/json': { schema: { $ref: '#/components/schemas/ApiError' } } },
    })
  for (const [path, operationId, body] of [
    ['login', 'login', loginBody],
    ['session', 'getSession', null],
    ['password', 'changePassword', changeBody],
    ['logout', 'logout', s.object({})],
  ] as const) {
    const responses: RouteConfig['responses'] = {
      200: {
        description: 'Session status. A first login requires resubmission with newPassword.',
        content: { 'application/json': { schema: authResponse } },
      },
    }
    for (const status of [400, 401, 403, 409, 415, 422, 429, 500, 503])
      responses[status] = { $ref: '#/components/responses/Error' + status }
    reg.registerPath({
      path: '/auth/' + path,
      method: body ? 'post' : 'get',
      operationId,
      tags: ['auth'],
      security: path === 'password' ? [{ staffSession: [] }] : [],
      ...(body
        ? {
            request: {
              body: { required: true, content: { 'application/json': { schema: body } } },
            },
          }
        : {}),
      responses,
    })
  }
  const ids = new Set<string>()
  for (const r of routes) {
    if (ids.has(r.op)) throw Error('Duplicate ' + r.op)
    ids.add(r.op)
    const path = r.path.replace(/:(\w+)/g, '{$1}')
    const permissions = r.roles.length ? [r.perm] : []
    const responses: RouteConfig['responses'] = {}
    const schema = { type: 'string' as const, format: 'binary' }
    const out = {
      description: r.created ? 'Created' : 'Success',
      content: r.binary ? { [r.binary]: { schema } } : { 'application/json': { schema: r.output } },
    }
    responses[r.created ? 201 : 200] = out
    for (const n of Object.keys(errors))
      if (r.roles.length || ['500', '503'].includes(n))
        responses[n] = { $ref: '#/components/responses/Error' + n }
    const request: NonNullable<RouteConfig['request']> = {}
    if (Object.keys(r.params.shape).length) request.params = r.params
    if (r.query) request.query = r.filters
    if (r.body)
      request.body = { required: true, content: { 'application/json': { schema: r.body } } }
    if (r.upload)
      request.body = {
        required: true,
        content: {
          'multipart/form-data': {
            schema: { type: 'object', required: ['file'], properties: { file: schema } },
          },
        },
      }
    const op = {
      method: r.method,
      path,
      operationId: r.op,
      tags: [path.split('/')[1]],
      summary: r.op
        .replace(/_/g, ' ')
        .replace(/([A-Z])/g, ' $1')
        .replace(/^./, (c) => c.toUpperCase()),
      description: r.roles.length
        ? 'Eligible roles include ' + r.roles.join(', ') + '. ' + (r.access ?? '')
        : 'Public health probe.',
      security: r.roles.length ? [{ staffSession: [] }] : [],
      request,
      responses,
      'x-roles': r.roles,
      'x-permissions': permissions,
      ...(r.access ? { 'x-access-rule': r.access } : {}),
    }
    reg.registerPath(op)
  }
  return new OpenApiGeneratorV31(reg.definitions).generateDocument({
    openapi: '3.1.0',
    info: {
      title: 'Shelfwise · Inventory API',
      version: '0.2.0',
      description:
        'Single-store Cambodian bookstore. Development only. Prices and BIGINT values use strings. All times use RFC 3339. Use repeated parameters for multi-select filters. Pagination starts at page 1 with 25 items by default, maximum 100. Sign in to Shelfwise on this origin before testing protected routes.',
    },
    servers: [{ url: '/api/v1' }],
  })
}

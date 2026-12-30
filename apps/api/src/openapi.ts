import {
  OpenAPIRegistry,
  OpenApiGeneratorV31,
  type RouteConfig,
} from '@asteasolutions/zod-to-openapi'
import { routes, s } from './routes.js'
import './features.js'
export function document() {
  const reg = new OpenAPIRegistry()
  reg.registerComponent('securitySchemes', 'localStaff', {
    type: 'http',
    scheme: 'bearer',
    description:
      'Ephemeral development tokens printed by the loopback server. No production login.',
  })
  reg.register('ApiError', s.problem)
  const errors: Record<string, string> = {
    400: 'Malformed parameter or JSON.',
    401: 'Staff token required.',
    403: 'Operation denied.',
    404: 'Missing record or out of scope.',
    409: 'Stale state, version or business rule conflict.',
    413: 'Upload or body exceeds the limit.',
    415: 'Unsupported media type.',
    422: 'Invalid record or incomplete form.',
    500: 'Unexpected server error.',
    503: 'Unavailable.',
  }
  for (const [code, description] of Object.entries(errors))
    reg.registerComponent('responses', 'Error' + code, {
      description,
      content: { 'application/json': { schema: { $ref: '#/components/schemas/ApiError' } } },
    })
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
      security: r.roles.length ? [{ localStaff: [] }] : [],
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
        'Single-store Cambodian bookstore. Development only. Prices and BIGINT values use strings. All times use RFC 3339. Use repeated parameters for multi-select filters. Pagination starts at page 1 with 25 items by default, maximum 100. Use local staff tokens in the Authorize dialog.',
    },
    servers: [{ url: '/api/v1' }],
  })
}

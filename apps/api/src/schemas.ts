import { z } from 'zod'
import { extendZodWithOpenApi } from '@asteasolutions/zod-to-openapi'

extendZodWithOpenApi(z)
export const object = z.strictObject
export const int32 = z.number().int().min(-2147483648).max(2147483647).openapi({ format: 'int32' })
export const id = z.number().int().min(1).max(2147483647).openapi({ format: 'int32', example: 42 })
export const qty = z.number().int().min(0).max(2147483647).openapi({ format: 'int32' })
export const time = z.iso.datetime({ offset: true }).openapi({ format: 'date-time' })
export const text = z.string().min(1).regex(/\S/)
export const note = text.max(2000)
const total = z.string().regex(/^(0|[1-9][0-9]*)$/)
const diff = z.string().regex(/^(0|-?[1-9][0-9]*)$/)
const money = z.string().regex(/^(0|[1-9][0-9]{0,13})\.[0-9]{2}$/)
const pct = z.string().regex(/^(100\.00|[0-9]{1,2}\.[0-9]{2})$/)
export const cost = z.string().regex(/^(0|[1-9][0-9]{0,11})\.[0-9]{8}$/)
export const status = z.enum(['active', 'inactive', 'archived'])
export const level = z.enum(['in_stock', 'low', 'out'])
export const countState = z.enum([
  'draft',
  'scheduled',
  'counting',
  'submitted',
  'recount',
  'review',
  'pending',
  'completed',
  'cancelled',
])
export const kinds = z.enum([
  'opening',
  'receipt',
  'supplier_return',
  'damage',
  'loss',
  'recovery',
  'restoration',
  'adjustment',
  'correction',
])
export const finding = z.enum([
  'count_error',
  'source_error',
  'misplacement',
  'damage',
  'missing',
  'theft',
  'unknown',
  'other',
])
export const reviewState = z.enum([
  'pending',
  'approved',
  'rejected',
  'withdrawn',
  'expired',
  'invalidated',
  'executed',
])
export const pageQuery = {
  page: id.optional().describe('One-based page. Defaults to 1.'),
  pageSize: z.number().int().min(1).max(100).optional().describe('Defaults to 25. Maximum 100.'),
}
export const page = (name: string, item: z.ZodType) =>
  object({
    items: z.array(item).max(100),
    page: id,
    pageSize: z.number().int().min(1).max(100),
    totalItems: total,
  }).openapi(name)
export const reason = note.describe(
  'Required explanation. Exclude financial details from shared notes.',
)
export const expectedVersion = id.describe('Current business record version of the named resource.')
export const command = object({ expectedVersion }).openapi('CountCommand')
export const problem = object({
  code: text.describe('Stable machine code, for example REVISION_CONFLICT.'),
  message: text,
  requestId: z.uuid(),
  fields: z.array(object({ path: text, code: text, message: text })).optional(),
}).openapi('ApiError')
const edition = { bookId: id, bookCode: text, title: text }
const labels = { shelfLabel: text.nullable(), storageLabel: text.nullable() }
export const book = object({
  ...edition,
  ...labels,
  isbn: z
    .string()
    .regex(/^([0-9]{9}[0-9X]|[0-9]{13})$/)
    .nullable(),
  authorNames: z.array(text),
  category: text,
  language: text,
  publisher: text.nullable(),
  editionLabel: text.nullable(),
  format: text.nullable(),
  status,
  priceUsd: money.nullable(),
  sellableQty: qty,
  tradingPaused: z.boolean(),
}).openapi('Book')
export const balance = object({
  ...edition,
  postedQty: qty,
  heldQty: qty,
  freeQty: qty,
  minimumQty: qty,
  stockStatus: level,
  sellableQty: qty,
  underReview: z.boolean(),
  tradingPaused: z.boolean(),
  balanceVersion: total,
  updatedAt: time,
}).openapi('InventoryBalance')
export const movement = object({
  ...edition,
  movementId: id,
  kind: kinds,
  delta: int32,
  qtyBefore: qty,
  qtyAfter: qty,
  sourceType: z.enum(['opening', 'receipt_line', 'supplier_return_line', 'inventory_case']),
  sourceId: id,
  actorId: id,
  occurredAt: time,
  postedAt: time,
  correctsId: id.nullable(),
  reason: text,
  approvalId: id.nullable(),
}).openapi('StockMovement')
export const count = object({
  countId: id,
  reference: text,
  version: id,
  name: text,
  scope: z.literal('full'),
  state: countState,
  operatorId: id,
  helperIds: z.array(id),
  notes: text.nullable(),
  plannedAt: time.nullable(),
  startedAt: time.nullable(),
  releasedAt: time.nullable(),
  endedAt: time.nullable(),
  reviewerId: id.nullable(),
  cancelReason: text.nullable(),
  openPassId: id.nullable(),
  tradingPaused: z.boolean(),
}).openapi('StockCount')
export const draft = {
  name: text.max(160),
  operatorId: id,
  helperIds: z.array(id).max(100).optional(),
  plannedAt: time.nullable().optional(),
  notes: note.nullable().optional(),
}
export const createCount = object({
  ...draft,
  clientRequestId: z
    .uuid()
    .describe('Stable UUID for one create attempt. Reuse only with identical input.'),
}).openapi('CreateCount')
export const entryInput = {
  shelfQty: qty.nullable(),
  storageQty: qty.nullable(),
  physicalCounter: text.max(160).nullable(),
}
export const saveEntry = object(entryInput).openapi('EntryInput')
export const blind = object({
  lineId: id,
  passId: id,
  bookCode: text,
  title: text,
  ...labels,
  ...entryInput,
  revision: qty,
  physicalQty: total.nullable(),
  savedAt: time.nullable(),
}).openapi('BlindLine')
export const sheet = object({
  passId: id,
  passNo: id,
  totalLines: qty,
  completeLines: qty,
  remainingLines: qty,
  percentComplete: pct.nullable(),
  lastSavedAt: time.nullable(),
  lines: page('BlindLinePage', blind),
}).openapi('BlindSheet')
export const comparison = object({
  ...edition,
  lineId: id,
  discrepancyId: id.nullable(),
  snapshotAt: time,
  expectedQty: qty,
  heldQty: qty,
  firstQty: total,
  firstDifference: diff,
  verifiedQty: total.nullable(),
  verifiedDifference: diff.nullable(),
  state: z.enum(['matched', 'recount', 'investigating', 'pending', 'resolved']),
}).openapi('CountResult')
export const investigation = object({
  investigationId: id,
  finding,
  notes: text,
  actorId: id,
  recordedAt: time,
  correctionId: id.nullable(),
}).openapi('Investigation')
export const discrepancy = object({
  discrepancyId: id,
  countId: id,
  version: id,
  result: comparison,
  observations: z.array(
    object({
      entryId: id,
      passId: id,
      passNo: id,
      revision: id,
      physicalQty: total,
      submittedAt: time,
    }),
  ),
  verifiedEntryId: id.nullable(),
  investigations: z.array(investigation),
  adjustmentIds: z.array(id),
  resolution: text.nullable(),
}).openapi('Discrepancy')
export const adjustment = object({
  adjustmentId: id,
  approvalId: id,
  version: id,
  countId: id,
  discrepancyId: id,
  bookId: id,
  delta: int32,
  reason: text,
  requestedBy: id,
  submittedAt: time,
  state: reviewState,
  decidedBy: id.nullable(),
  decidedAt: time.nullable(),
  decisionReason: text.nullable(),
  executedAt: time.nullable(),
  movementId: id.nullable(),
}).openapi('CountAdjustment')
export const report = object({
  count,
  totalTitles: total,
  matchingTitles: total,
  shortageTitles: total,
  excessTitles: total,
  shortageUnits: total,
  excessUnits: total,
  absoluteUnits: total,
  netUnits: diff,
  firstAccuracyPct: pct.nullable(),
  finalAccuracyPct: pct.nullable(),
}).openapi('CountReport')

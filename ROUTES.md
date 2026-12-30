# Shelfwise route index

All paths use the /api/v1 prefix. A = Admin, M = Manager, C = Cashier. Role checks precede assignment and state checks. See the OpenAPI document for field types and body requirements.

## Authentication

Staff sign in with a username and password. Keep the HttpOnly session cookie for every protected request. All POST bodies below are JSON. No client-supplied role is accepted.

| Method | Path | Behavior |
|---|---|---|
| POST | `/auth/login` | Provide username and password. If requiresChange is true, send both again with newPassword to activate the account. |
| GET | `/auth/session` | Returns the current staff profile or null. |
| POST | `/auth/password` | Provide currentPassword and newPassword. Revokes previous sessions and returns a new session. |
| POST | `/auth/logout` | Send an empty object. Invalidates the current session and clears the cookie. |

## approvals

| Method | Path | Permission | Roles | Extra conditions |
|---|---|---|---|---|
| GET | `/approvals` | approvals:read | A / M | Managers see their own submissions only. |

## audit-events

| Method | Path | Permission | Roles | Extra conditions |
|---|---|---|---|---|
| GET | `/audit-events` | audit:read | A | — |

## authors

| Method | Path | Permission | Roles | Extra conditions |
|---|---|---|---|---|
| GET | `/authors` | authors:manage | A / M | — |
| POST | `/authors` | authors:manage | A / M | — |
| GET | `/authors/{id}` | authors:manage | A / M | — |
| PATCH | `/authors/{id}` | authors:manage | A / M | — |

## books

| Method | Path | Permission | Roles | Extra conditions |
|---|---|---|---|---|
| POST | `/books` | books:create | A / M | — |
| GET | `/books` | books:read | A / M / C | — |
| GET | `/books/{bookId}/catalog` | books:update | A / M | — |
| PATCH | `/books/{bookId}` | books:update | A / M | — |
| GET | `/books/{bookId}` | books:read | A / M / C | — |
| PUT | `/books/{bookId}/minimum` | books:update-minimum | A / M | — |
| POST | `/books/{bookId}/activate` | books:update | A / M | — |
| POST | `/books/{bookId}/deactivate` | books:update | A / M | — |
| POST | `/books/{bookId}/archive` | books:archive | A / M | — |
| POST | `/books/{bookId}/restore` | books:restore | A / M | — |
| GET | `/books/{bookId}/prices` | prices:read-history | A / M | — |
| POST | `/books/{bookId}/price-changes` | prices:request | A / M | — |

## categories

| Method | Path | Permission | Roles | Extra conditions |
|---|---|---|---|---|
| GET | `/categories` | categories:read | A / M / C | — |
| POST | `/categories` | categories:manage | A / M | — |
| GET | `/categories/{id}` | categories:read | A / M / C | — |
| PATCH | `/categories/{id}` | categories:manage | A / M | — |

## count-participants

| Method | Path | Permission | Roles | Extra conditions |
|---|---|---|---|---|
| GET | `/count-participants` | stock-counts:read | A / M | — |

## damage-reports

| Method | Path | Permission | Roles | Extra conditions |
|---|---|---|---|---|
| POST | `/damage-reports` | damage:report | A / M | Independent Manager posting at most 5 copies AND USD 50 per known incident. Other reports need Admin. |

## discrepancies

| Method | Path | Permission | Roles | Extra conditions |
|---|---|---|---|---|
| GET | `/discrepancies/{discrepancyId}` | stock-counts:read-results | A / M | — |
| POST | `/discrepancies/{discrepancyId}/investigations` | stock-counts:investigate | A / M | — |
| POST | `/discrepancies/{discrepancyId}/adjustments` | stock-adjustments:request | A / M | — |

## exports

| Method | Path | Permission | Roles | Extra conditions |
|---|---|---|---|---|
| GET | `/exports/inventory` | reports:export | A / M | — |
| GET | `/exports/movements` | reports:export | A / M | — |
| GET | `/exports/valuation` | reports:export | A | — |
| GET | `/exports/receipts` | reports:export | A / M | — |
| GET | `/exports/cases` | reports:export | A / M | — |
| GET | `/exports/counts` | reports:export | A / M | — |

## files

| Method | Path | Permission | Roles | Extra conditions |
|---|---|---|---|---|
| POST | `/files` | attachments:create | A / M | Single JPEG, PNG, WebP or PDF up to 8 MiB. |
| GET | `/files/{id}` | attachments:read | A / M / C | Uploader or Admin. Other staff may fetch active covers only. |

## health

| Method | Path | Permission | Roles | Extra conditions |
|---|---|---|---|---|
| GET | `/health` | Public | Public | — |

## imports

| Method | Path | Permission | Roles | Extra conditions |
|---|---|---|---|---|
| GET | `/imports/template` | imports:download-template | A / M | — |
| GET | `/imports` | imports:read-history | A / M | — |
| POST | `/imports` | imports:upload | A / M | XLSX from the template. Re-upload with batchId to create a revision. |
| GET | `/imports/{id}` | imports:preview | A / M | — |
| POST | `/imports/{id}/commit` | imports:commit | A | — |
| POST | `/imports/{id}/reject` | imports:reject | A | — |

## inventory

| Method | Path | Permission | Roles | Extra conditions |
|---|---|---|---|---|
| GET | `/inventory` | inventory:read | A / M | — |
| GET | `/inventory/summary` | inventory:read-summary | A / M | — |
| GET | `/inventory/{bookId}` | inventory:read | A / M | — |
| GET | `/inventory/{bookId}/valuation` | inventory:read-valuation | A | — |

## inventory-cases

| Method | Path | Permission | Roles | Extra conditions |
|---|---|---|---|---|
| GET | `/inventory-cases` | damage:read | A / M | — |
| GET | `/inventory-cases/{id}` | damage:read | A / M | — |
| GET | `/inventory-cases/{id}/impact` | damage:read-financial-impact | A | — |
| POST | `/inventory-cases/{id}/approve` | inventory-cases:approve | A | — |
| POST | `/inventory-cases/{id}/reject` | inventory-cases:reject | A | — |
| POST | `/inventory-cases/{id}/withdraw` | inventory-cases:withdraw | A / M | — |
| POST | `/inventory-cases/{id}/dispositions` | damage:clear-hold | A | — |
| GET | `/inventory-cases/{id}/dispositions` | damage:read | A / M | — |

## languages

| Method | Path | Permission | Roles | Extra conditions |
|---|---|---|---|---|
| GET | `/languages` | languages:manage | A / M | — |
| POST | `/languages` | languages:manage | A / M | — |
| GET | `/languages/{id}` | languages:manage | A / M | — |
| PATCH | `/languages/{id}` | languages:manage | A / M | — |

## location-labels

| Method | Path | Permission | Roles | Extra conditions |
|---|---|---|---|---|
| GET | `/location-labels` | locations:manage | A / M | — |
| POST | `/location-labels` | locations:manage | A / M | — |
| GET | `/location-labels/{id}` | locations:manage | A / M | — |
| PATCH | `/location-labels/{id}` | locations:manage | A / M | — |

## loss-reports

| Method | Path | Permission | Roles | Extra conditions |
|---|---|---|---|---|
| POST | `/loss-reports` | loss:report | A / M | Requires Admin authorization before posting. |

## notifications

| Method | Path | Permission | Roles | Extra conditions |
|---|---|---|---|---|
| GET | `/notifications` | notifications:read | A / M / C | — |
| POST | `/notifications/{id}/read` | notifications:read | A / M / C | — |
| POST | `/notifications/read-all` | notifications:read | A / M / C | — |

## opening-stock

| Method | Path | Permission | Roles | Extra conditions |
|---|---|---|---|---|
| POST | `/opening-stock` | opening-stock:create | A | — |
| GET | `/opening-stock` | imports:read-history | A | — |

## price-changes

| Method | Path | Permission | Roles | Extra conditions |
|---|---|---|---|---|
| GET | `/price-changes` | prices:request | A / M | Manager sees own proposals. |
| GET | `/price-changes/{id}` | prices:request | A / M | Manager sees own proposals. |
| GET | `/price-changes/{id}/impact` | prices:read-margin | A | — |
| POST | `/price-changes/{id}/approve` | prices:approve | A | — |
| POST | `/price-changes/{id}/reject` | prices:reject | A | — |
| POST | `/price-changes/{id}/withdraw` | prices:withdraw | A / M | Requester only. |

## publishers

| Method | Path | Permission | Roles | Extra conditions |
|---|---|---|---|---|
| GET | `/publishers` | publishers:manage | A / M | — |
| POST | `/publishers` | publishers:manage | A / M | — |
| GET | `/publishers/{id}` | publishers:manage | A / M | — |
| PATCH | `/publishers/{id}` | publishers:manage | A / M | — |

## purchase-orders

| Method | Path | Permission | Roles | Extra conditions |
|---|---|---|---|---|
| POST | `/purchase-orders` | purchase-orders:create | A / M | — |
| GET | `/purchase-orders` | purchase-orders:read | A / M | — |
| GET | `/purchase-orders/{id}` | purchase-orders:read | A / M | — |
| PATCH | `/purchase-orders/{id}` | purchase-orders:update | A / M | — |
| POST | `/purchase-orders/{id}/submit` | purchase-orders:submit | A / M | — |
| POST | `/purchase-orders/{id}/approve` | purchase-orders:approve | A | — |
| POST | `/purchase-orders/{id}/reject` | purchase-orders:reject | A | — |
| POST | `/purchase-orders/{id}/place` | purchase-orders:place | A / M | — |
| POST | `/purchase-orders/{id}/close` | purchase-orders:close | A | — |
| POST | `/purchase-orders/{id}/cancel` | purchase-orders:cancel | A | — |

## receipts

| Method | Path | Permission | Roles | Extra conditions |
|---|---|---|---|---|
| GET | `/receipts` | receipts:read | A / M | — |
| POST | `/receipts` | receipts:create | A / M | — |
| GET | `/receipts/{id}` | receipts:read | A / M | — |

## recoveries

| Method | Path | Permission | Roles | Extra conditions |
|---|---|---|---|---|
| POST | `/recoveries` | recovery:request | A / M | Requires Admin authorization before posting. |

## reports

| Method | Path | Permission | Roles | Extra conditions |
|---|---|---|---|---|
| GET | `/reports/reconciliation` | reports:read | A / M | — |
| GET | `/reports/count-accuracy` | reports:read | A / M | — |
| GET | `/reports/losses` | inventory:read-valuation | A | — |

## restorations

| Method | Path | Permission | Roles | Extra conditions |
|---|---|---|---|---|
| POST | `/restorations` | recovery:request | A / M | Requires Admin authorization before posting. |

## stock-adjustments

| Method | Path | Permission | Roles | Extra conditions |
|---|---|---|---|---|
| GET | `/stock-adjustments` | stock-adjustments:read | A / M | Admin or original requester. |
| GET | `/stock-adjustments/{id}` | stock-adjustments:read | A / M | Admin or original requester. |
| GET | `/stock-adjustments/{id}/impact` | stock-adjustments:read-impact | A | — |
| POST | `/stock-adjustments/{id}/approve` | stock-adjustments:approve | A | Admin review required. |
| POST | `/stock-adjustments/{id}/reject` | stock-adjustments:reject | A | Admin review required. |
| POST | `/stock-adjustments/{id}/withdraw` | stock-adjustments:withdraw | A / M | Original requester only. |

## stock-corrections

| Method | Path | Permission | Roles | Extra conditions |
|---|---|---|---|---|
| POST | `/stock-corrections` | stock-adjustments:request | A / M | Requires Admin authorization before posting. |

## stock-counts

| Method | Path | Permission | Roles | Extra conditions |
|---|---|---|---|---|
| GET | `/stock-counts` | stock-counts:read | A / M | — |
| POST | `/stock-counts` | stock-counts:create | A / M | — |
| GET | `/stock-counts/{countId}` | stock-counts:read | A / M | — |
| PATCH | `/stock-counts/{countId}` | stock-counts:update | A / M | — |
| POST | `/stock-counts/{countId}/start` | stock-counts:start | A / M | Assigned operator only. |
| POST | `/stock-counts/{countId}/transfer` | stock-counts:transfer | A | — |
| GET | `/stock-counts/{countId}/passes/{passId}/lines` | stock-counts:read-sheet | A / M | Assigned operator only. |
| PUT | `/stock-counts/{countId}/passes/{passId}/lines/{lineId}/revisions/{revision}` | stock-counts:enter | A / M | Assigned operator only. |
| POST | `/stock-counts/{countId}/passes/{passId}/submit` | stock-counts:submit | A / M | Assigned operator only. |
| POST | `/stock-counts/{countId}/recounts` | stock-counts:recount | A / M | Assigned operator only. |
| POST | `/stock-counts/{countId}/release` | stock-counts:release | A / M | All safeguards required. |
| POST | `/stock-counts/{countId}/complete` | stock-counts:complete | A / M | All safeguards required. |
| POST | `/stock-counts/{countId}/cancel` | stock-counts:cancel | A / M | Admin or assigned operator. |
| GET | `/stock-counts/{countId}/report` | stock-counts:read-report | A / M | — |
| GET | `/stock-counts/{countId}/results` | stock-counts:read-results | A / M | — |
| GET | `/stock-counts/{countId}/export` | reports:export | A / M | — |
| GET | `/stock-counts/{countId}/passes/{passId}/sheet.pdf` | stock-counts:read-sheet | A / M | Assigned operator only. Blank observation columns. |
| GET | `/stock-counts/{countId}/report.pdf` | stock-counts:read-report | A / M | — |

## stock-movements

| Method | Path | Permission | Roles | Extra conditions |
|---|---|---|---|---|
| GET | `/stock-movements` | stock-movements:read | A / M | — |
| GET | `/stock-movements/{movementId}` | stock-movements:read | A / M | — |

## store

| Method | Path | Permission | Roles | Extra conditions |
|---|---|---|---|---|
| POST | `/store/start-trading` | store:start-trading | A | Closes opening inventory permanently in this database. |

## supplier-returns

| Method | Path | Permission | Roles | Extra conditions |
|---|---|---|---|---|
| POST | `/supplier-returns` | supplier-returns:request | A / M | — |
| GET | `/supplier-returns` | suppliers:read | A / M | — |
| GET | `/supplier-returns/{id}` | suppliers:read | A / M | — |
| POST | `/supplier-returns/{id}/approve` | supplier-returns:approve | A | — |
| POST | `/supplier-returns/{id}/reject` | supplier-returns:reject | A | — |
| POST | `/supplier-returns/{id}/withdraw` | supplier-returns:withdraw | A / M | — |

## suppliers

| Method | Path | Permission | Roles | Extra conditions |
|---|---|---|---|---|
| GET | `/suppliers` | suppliers:read | A / M | — |
| POST | `/suppliers` | suppliers:create | A / M | — |
| GET | `/suppliers/{id}` | suppliers:read | A / M | — |
| PATCH | `/suppliers/{id}` | suppliers:update | A / M | — |
| PUT | `/suppliers/{id}/books/{bookId}` | suppliers:update | A / M | — |
| GET | `/suppliers/{id}/books` | suppliers:read | A / M | — |

# Shelfwise bookstore inventory

**Local developer guide · 0.2.0 · 30 December 2026**

Shelfwise is an inventory-first staff application for one Cambodian bookstore. A React and Vite interface talks to an Express API with PostgreSQL, Drizzle and Zod. The 140 API operations share 117 paths. See [the API directory](ROUTES.md), [the approved architecture](docs/Shelfwise-Technology-Stack-and-Architecture.md) and [the database design](docs/database/Shelfwise-Database-Design.pdf).

## 1. Run the bookstore locally

Open [Shelfwise](http://127.0.0.1:4100/) if the server is running. Otherwise double-click **Start-Shelfwise.cmd** and keep the window open. The launcher starts the project's PostgreSQL cluster if necessary and reuses the existing database. The app requires Node.js 22.18 or later with npm. The first dependency install needs internet access.

**First sign-in** — Open `.local/private/first-login.txt` as the Windows account that installed Shelfwise. Use your username and the initial password listed for your account. Each employee should receive only their own row. Choose a personal password of 15–256 characters to finish signing in. Initial passwords stop working once replaced. Remove the file when everyone has set a password. Keep it out of source control, screenshots and shared folders.

**Returning staff** — Sign in with your username and personal password. Open the account menu to change your password or sign out. Sessions expire after 12 hours. The browser can resume a valid session across page reloads and server restarts. Sign out on shared computers. Changing a password revokes all previous sessions. Deactivating an employee, locking an account or changing its role also revokes sessions.

**Lost password** — The local Windows operator can run `npm run auth:reset -- sokha` from the project directory, replacing `sokha` with the required username. This immediately revokes the account's sessions. The command prints the location of a private reset file. Give that employee the new initial password. Their next sign-in requires a personal password.

From a terminal at the configured project root, run `npm start` to serve the current build. To install dependencies and rebuild with pnpm 10.15.1, run the following commands.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [the API explorer](http://127.0.0.1:4100/docs) while the server is running. [The OpenAPI JSON](http://127.0.0.1:4100/openapi.json) and [the health check](http://127.0.0.1:4100/api/v1/health) are available on the same port. The Scalar explorer can require network access for its browser assets. The API and generated specification can be used independently.

**Storage** uses PostgreSQL on `127.0.0.1:55432`, database `shelfwise`, schema `shelfwise`, and application account `shelfwise_app`. The password is in the ignored `.env` file. The dedicated cluster lives in `.local/pgdata`. Keep that directory, the PostgreSQL binaries in `.local/pgsql`, local credentials in `.local/private`, and uploaded files in `.shelfwise-private`. None are tracked in Git. Stop a foreground app with Ctrl+C. PostgreSQL runs independently. To stop the cluster after closing the app, run `.\.local\pgsql\bin\pg_ctl.exe stop -D .local\pgdata -m smart -w` from the project root.

For a separate, disposable PGlite catalog, run `pnpm demo` with the regular server stopped. The terminal prints initial passwords for this disposable demo only. Its data and logins reset on restart. A missing or unreachable PostgreSQL connection on normal startup causes an error.

### Try the staff interface

1. Choose **Low stock** or **Out of stock**, search for a title or author, and open a book to see stock details. The quantity column shows free stock. Holds, sale restrictions, and trading pauses can reduce sellable quantities.
2. Select **Add book** as Dara. Set opening quantities and a selling price if needed. The catalog record and opening entry are separate operations. If opening fails, correct the input or reopen the saved book.
3. Use **Purchase orders** to create a one-title draft, submit for approval, approve as admin, mark as ordered and record accepted copies against a delivery and invoice. See **Stock movements** for the ledger.
4. Under **Stock counts**, create a full count. Only the operator can start it outside store hours (08:00–20:00 in Phnom Penh). Record both locations, including zeros. Submit, recount differences, investigate and request adjustments. Release trading before approving adjustments.
5. Open the top-right staff account menu to change your password or sign out. Cashiers see the active catalog.

The web app covers the common inventory workflows. Use Scalar for advanced operations such as multi-line orders, rejected deliveries, supplier returns, price approvals, loss and recovery cases, advanced discrepancy reconciliation and Excel imports. The interface uses English labels, supports Khmer book data and shows USD prices.

Sign in on the same origin before using Scalar. For a separate HTTP client send JSON to `POST /api/v1/auth/login` with `username` and `password` and retain the response cookie. If `requiresChange` is true, repeat the login with `newPassword` included. The role is always read from PostgreSQL. The old bearer-token and role-picker endpoints are unavailable.

| Username | ID on a fresh database | Try this role for |
|---|---:|---|
| `dara` · Admin | 1 | Opening stock, valuation, approvals and transfers |
| `sokha` · Manager | 2 | Receiving, counting, price requests and operational reports |
| `reaksa` · Cashier | 3 | Active book search and availability |
| `sreypov` · Manager | 4 | Transfer and record-ownership tests |

This is a local development application. It stores salted scrypt password hashes and digests of random session identifiers. The cookie is HttpOnly, SameSite Strict and scoped to /api/v1. The local HTTP server binds only to loopback. Keep it off public networks. Production deployment, HTTPS configuration, MFA and email recovery remain outside this setup.

## 2. First exercise

The examples below assume a fresh catalog. Use the disposable demo to practice and pick a distinct title. The seed provides category 1, language 1, shelf label 1 and storage label 2. Use Admin to create a new edition. Replace example IDs with the IDs returned by your server.

**POST /api/v1/books** creates the book and initializes an empty balance.

```json
{
  "title": "ទុំទាវ",
  "categoryId": 1,
  "languageId": 1,
  "format": "Paperback",
  "shelfLabelId": 1,
  "storageLabelId": 2,
  "minimumQty": 5
}
```

**POST /api/v1/opening-stock** declares an initial quantity, opening unit cost and initial selling price for an unused edition. Choose a setup date no later than today in Cambodia. This operation is available only before trading starts and before separate pricing or a stock transaction for that edition.

```json
{
  "bookId": 1,
  "setupDate": "2026-12-01",
  "quantity": 25,
  "unitCostUsd": "4.25000000",
  "priceUsd": "6.50",
  "confirmBelowCost": false,
  "reason": "Opening shelf and storage count"
}
```

Try the following requests with the indicated roles.

| Request | Expected outcome |
|---|---|
| Cashier · GET /api/v1/books?q=ទុំទាវ | Search finds the book, its selling price and 25 sellable copies. |
| Cashier · GET /api/v1/inventory/1 | 403. Detailed inventory is restricted. |
| Manager · GET /api/v1/inventory/1 | Posted 25, held 0, free 25 and a string balanceVersion. |
| Manager · GET /api/v1/inventory/1/valuation | 403. Only Admin receives financial valuation. |
| Admin · GET /api/v1/inventory/1/valuation | Posted value USD 106.25. |
| Manager · GET /api/v1/stock-movements?bookId=1 | One opening movement with a signed delta of 25. |
| Admin · GET /api/v1/reports/reconciliation?differencesOnly=true | An empty page means the balance, ledger and holds agree. |

**POST /api/v1/store/start-trading** takes `{"confirm":true,"reason":"Opening setup complete"}`. That closes opening setup for the current database. Wait until manual opening entries and workbooks are complete. All later additions use approved inventory events.

## 3. How to follow the workflows

### Catalog and pricing

Use GET /books/{bookId}/catalog to read editable fields. Send its exact updatedAt string back as expectedUpdatedAt. Preserve microseconds. A stale edit returns 409. Archive requires cleared stock and obligations. Restore returns the same edition in inactive status. Use the dedicated minimum endpoint to change the threshold.

To request a new price, first read the latest effective price from /books/{bookId}/prices. Send its ID in expectedPriceId or null if there is no approved price. Managers may see the latest permitted invoice cost. Admin reviews /price-changes/{id}/impact. Copy the proposal version, approval ID and reviewed balance version into the decision. Approval closes the prior price interval. The original price stays effective throughout review.

### Full counts and adjustments

1. Create a draft with POST /stock-counts. Use a new UUID for clientRequestId and an active Admin or Manager for operatorId. A retry with the same request ID conflicts. Find the existing count using its CNT- reference.
2. The assigned operator starts the session with its latest expectedVersion. The demo store is open 08:00–20:00 in Asia/Phnom_Penh. Count starts are allowed outside that interval. The test suite chooses closed hours inside its own isolated fixture. Use those tests to exercise this workflow during the day.
3. Read /stock-counts/{countId}/passes/{passId}/lines and the printable sheet.pdf. The operator enters shelfQty and storageQty separately. Null means blank. Zero means physically counted and empty. Use the next revision number in the PUT path. Retry the same revision only with the identical observation. Wait for each acknowledgement before advancing.
4. Submit a complete pass. Every mismatched title goes through /recounts. The second sheet includes disputed lines only. Open results after submission, select a submitted recount observation and document an investigation. A shortage blocks the affected edition.
5. Resolve a proven source error with its authorized movement. Otherwise submit the discrepancy for review. The server derives the signed difference. Release unaffected trading only after checks succeed. Another count remains blocked until closure.
6. Admin reviews /stock-adjustments/{id}/impact. Provide reviewedBalanceVersion, expectedVersion, approvalId and reason. Positive changes require the exact confirmedUnitCostUsd. List intervening movement IDs in ascending order and confirm they do not explain the discrepancy. Reject ambiguous corrections and investigate again. Posting, approval, audit and restriction changes share one transaction.
7. Reload the session version before completing. Compare the final report, PDF and Excel export. Accuracy uses the original expectation and verified observations before stock correction.

### Purchasing and receiving

Create a supplier and a purchase order containing bookId, quantity and unitCostUsd per line. Submit a draft, approve as Admin, then place the authorized order. Only accepted receipt lines create stock movements. Rejection reasons are required. The outstanding quantity is ordered less accepted and formally closed copies. A duplicate supplier delivery reference cannot post twice.

Supplier returns support accepted, rejected and written_off origins. Only accepted eligible copies deduct inventory. The service records the physical return of previously rejected or already written-off copies separately. Use the relevant receipt line, damage case and approval IDs.

### Damage, loss, recovery and correction

Use /damage-reports for known incidents. Reuse incidentId for related reports. The implementation also groups identical descriptions on the same Cambodia date. Staff still need to identify related incidents described differently. The Manager can post up to five copies and USD 50 combined. Other cases require Admin. A pending damage report immediately reserves its copies. Rejection alone never clears that hold. Record inspection before clearance.

Use /loss-reports for missing copies, /recoveries for found loss copies, /restorations for resellable previously damaged copies, and /stock-corrections to compensate for an original incorrect movement. Supply occurrence time separately from posting. Explain delayed events. Approvals and dispositions are under /inventory-cases. Damaged recovered copies remain segregated. Never directly mutate a balance or ledger row.

### Excel and supporting files

Download GET /imports/template. Keep all 15 column headers and use reference IDs from this database. Use a comma-separated authorIds field. ISBN values should be text. Supply quantity explicitly, including zero, and positive priceUsd. Omit the minimum for the default of five. Use plain values without formulas. Upload the XLSX as multipart field file to POST /imports?setupDate=2026-12-01. Limits are 8 MiB and 5,000 data rows. Send batchId on a replacement revision.

Review the validated rows, issues and previewDigest. Admin commits the reviewed version with its digest, reason and explicit confirmBelowCost boolean. The entire transaction rolls back on failure. Use a new revision for edits. Admin can reject with a reason. Admin-only total value is omitted from Manager previews. GET /imports/{id} identifies an import version.

POST /files accepts one multipart JPEG, PNG, WebP or PDF in file. Use its fileId for cover or evidence links. The local adapter stores object keys and checksums in PostgreSQL and bytes on disk. It has no cloud lifecycle, malware scanner or orphan cleanup service. Exercise it only with trusted demo files.

### Printouts, exports and review

The PDF endpoints print a blind count worksheet or the completed comparison. Operational reports do not reveal inventory costs. Excel exports cover inventory, movements, receipts, valuation, non-count cases, count history and per-count details. Narrow reports over 50,000 rows. Review notifications via /notifications and resolve the underlying issue separately. The /approvals list identifies the business reference and approval. Use the relevant module to execute its decision.

## 4. Development and verification

| Command | Purpose |
|---|---|
| pnpm dev | Rebuild the site and start the configured PostgreSQL application. |
| pnpm start | Start the configured PostgreSQL application with the current web build. |
| pnpm build | Type-check and bundle the web app into apps/web/dist. |
| pnpm demo | Serve the existing build and API with a sample catalog in memory. |
| pnpm dev:web | Run Vite on 127.0.0.1:5173 with proxying to the running API on 4100. |
| pnpm api:generate | Generate OpenAPI from the route registry, validate it, then generate browser TypeScript types. |
| pnpm check | Run strict TypeScript checking. |
| pnpm test | Run integration checks with Supertest against a fresh PGlite database. |
| pnpm test:startup | Start and stop a real local server on a temporary port and check docs, JSON, health and staff access. |
| pnpm format | Format authored TypeScript and JavaScript with Prettier. |

The API rejects missing identity before reading the business request. The application checks current account state, resource ownership and business status. Responses use strict Zod schemas. IDs are positive int32. Exact prices, costs and large totals are strings. For validation errors read fields. For a conflict, reload the document and compare before resubmitting. Preserve the error requestId for troubleshooting.

### Backups and first-time PostgreSQL setup

The initial backup at `.local/private/initial-shelfwise.dump` contains the original catalog only. Create new snapshots after changes. In PowerShell at the project root, run the following commands.

```powershell
$env:PGPASSWORD = (Get-Content -Raw .local/private/postgres-password.txt).Trim()
try {
  $stamp = Get-Date -Format yyyyMMdd-HHmmss
  .\.local\pgsql\bin\pg_dump.exe -h 127.0.0.1 -p 55432 -U postgres -d shelfwise -Fc -f ".local/private/shelfwise-$stamp.dump"
  if ($LASTEXITCODE -ne 0) { throw "Backup failed" }
} finally {
  Remove-Item Env:PGPASSWORD
}
```

Keep backups and a copy of `.shelfwise-private` somewhere private outside the project. Use `pg_restore` with a new empty database to check a backup. The dump contains database objects and rows. Cluster roles and uploaded files must be handled separately.

**On another Windows machine only**, install dependencies, then extract the `pgsql/bin`, `pgsql/lib` and `pgsql/share` directories from the [EDB PostgreSQL 18 Windows x64 archive](https://www.enterprisedb.com/download-postgresql-binaries) into `.local`. From a fresh workspace run `npm run db:setup -- --catalog` once for the sample catalog or omit `--catalog` for an empty store. The installer refuses to overwrite existing configuration or data. Regular startup never migrates or seeds the database.

### Externally managed development PostgreSQL

Create a **fresh, disposable development database**. For PowerShell, use a connection string appropriate for your local cluster. Keep credentials out of source control. These commands modify the specified database. Never run them on a live store. The example assumes an existing empty database and local PostgreSQL credentials.

```powershell
$env:DATABASE_URL = "postgresql://localhost:5432/shelfwise_demo"
$env:SHELFWISE_DEMO_DATABASE = "yes"
$env:SHELFWISE_LOCAL_POSTGRES = "no"
pnpm migrate
pnpm seed
pnpm dev
```

Run migration and seeding only once on a fresh external development database. The migration installs inventory phase 001 and authentication phase 002. Seeding issues first-login passwords once. Subsequent starts reuse the database. Optional SQL checks are in apps/api/migrations.

### Updating an older token-based database

On an existing 001 database, back up the database and apply only `apps/api/migrations/002_auth.sql` as the schema owner. If the API uses a separate role, grant it SELECT, INSERT, UPDATE and DELETE on `shelfwise.staff_sessions` plus USAGE and SELECT on `shelfwise.staff_sessions_id_seq`. Run `npm run auth:init` once to issue passwords for accounts without a hash. Do not run the inventory migration or seeding again. Rebuild the site and restart the application.

### Project map

| Location | Purpose |
|---|---|
| apps/api/src/app.ts | Express request handling, identity adapter, error mapping and output validation |
| apps/api/src/routes.ts | Route declarations, typed parameter parsing, filtering and paging |
| apps/api/src/db.ts | Drizzle SQL, node-postgres and PGlite adapters, audit and approval helpers |
| apps/api/src/modules | Catalog, inventory, pricing, counts, discrepancy review, purchasing, cases, opening and reports |
| apps/api/tests | Integration and server startup tests |
| packages/contracts/openapi.json | Generated OpenAPI 3.1 document |
| apps/web/src | Staff screens, shared controls and typed API client |
| packages/contracts/src/generated/api.types.ts | Generated React API client types |
| ROUTES.md | Complete route, permission and eligibility index |

### Release boundaries

This is a development build. Steps 06–09 use the approved business rules and practical implementation defaults pending owner review. Payments, checkout, retail shifts, KHQR, public hosting, R2 storage, CI/CD and deployment remain deferred. The optional retail SQL under docs/database is reference material only. Notifications are in-app records. Scheduling stores a planned time without a reminder worker. The tests cover representative workflows plus missing identity on every protected route. Production load testing remains outstanding.

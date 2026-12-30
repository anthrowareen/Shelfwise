# Shelfwise — Technology Stack and Architecture Specification

**Version 1.0 · 29 December 2026 · Inventory-first release · Decision baseline**

## Contents

- [01 · Technology stack and architecture](#section-01)
- [02 · Approved scope and deferred work](#section-02)
- [03 · Runtime and ownership](#section-03)
- [04 · Business modules and use cases](#section-04)
- [05 · Stock integrity and reconciliation](#section-05)
- [06 · API and database conventions](#section-06)
- [07 · React feature boundaries](#section-07)
- [08 · A bilingual interface for daily work](#section-08)
- [09 · State, forms and synchronization](#section-09)
- [10 · Uploads, Excel and print output](#section-10)
- [11 · Testing and developer tooling](#section-11)
- [12 · Hosting and manual releases](#section-12)
- [13 · Monorepo and project ownership](#section-13)
- [14 · Naming, paths and Git workflow](#section-14)
- [15 · Root command reference](#section-15)
- [16 · Acceptance checks and open decisions](#section-16)
- [17 · Backend architecture](#section-17)
- [18 · Frontend architecture](#section-18)
- [19 · Interface and accessibility](#section-19)
- [20 · State, API client and forms](#section-20)
- [21 · Files, imports and printing](#section-21)
- [22 · Quality and verification](#section-22)
- [23 · Infrastructure and releases](#section-23)
- [24 · Repository and project organization](#section-24)

<a id="section-01"></a>

## 01 · Technology stack and architecture

Shelfwise is a single-store bookstore application for Cambodia. The first release centers on receiving books, controlling inventory and verifying physical counts.

> **Decision baseline · 29 December 2026**
>
> Version 1.0 records 14 approved technology steps and 138 active engineering rules. Authentication design and CI/CD remain open. This specification describes the target system. It makes no claim that software has been built, tested or deployed.

### The system in one minute

React and Vite build the employee interface. Express serves that build and a REST API from one application container. Business modules share PostgreSQL and coordinate stock changes in a transaction. Cloudflare R2 stores uploaded files. A developer releases the application manually to Railway.

### Reading guide

| Section | What to look up |
| --- | --- |
| 02–03 | Decision register, system boundaries and deployment diagram |
| 04–06 | Backend modules, stock integrity, API contracts and data conventions |
| 07–09 | React feature layout, bilingual design system, state ownership and forms |
| 10–12 | Files, printing, quality checks, hosting, manual releases and recovery |
| 13–15 | Monorepo layout, naming, Git workflow and development commands |
| 16 | Inventory acceptance checks, unresolved choices and release readiness |
| 17–24 | Complete engineering rules by ID, including the two deferred QA identifiers |

### How to use this baseline

The numbered rules govern implementation. Examples explain how to apply them. Detailed schemas, endpoint lists and example filenames can evolve through design review. Record consequential changes in an architecture decision record and update the affected tests.

<a id="section-02"></a>

## 02 · Approved scope and deferred work

The project has one codebase, two applications and one production application image. Build inventory first. Add later workflows only when their requirements are ready.

| Step | Area | Decision |
| --- | --- | --- |
| 01 | Server | Node.js, Express.js and strict TypeScript |
| 02 | Browser | React, Vite and strict TypeScript |
| 03 | Database | PostgreSQL as the authoritative transactional store |
| 04 | Data access | Drizzle ORM, Drizzle Kit migrations and node-postgres (pg) |
| 05 | API | REST under /api/v1 with OpenAPI and generated client types |
| 06 | System | Modular monolith, one backend deployment and database |
| 07 | Backend | Feature modules, layered services, focused repositories, policies and adapters |
| 08 | Deferred | Authentication, session technology and detailed security policy |
| 09 | Frontend | Feature-based React with shared UI and public module exports |
| 10 | Design | Tailwind CSS, shadcn/ui, Radix UI and TanStack Table |
| 11 | Data and forms | TanStack Query, Zustand, React Router, OpenAPI client, React Hook Form and Zod |
| 12 | Files | Multer, Sharp, R2, ExcelJS, Playwright and print layouts |
| 13 | Quality | Vitest, Supertest, Testcontainers, Playwright and manual checks |
| 14 | Operations | Docker, Railway Singapore, Cloudflare and manual releases |
| 15 | Repository | pnpm Workspaces, Turborepo and GitHub Flow |
| 16 | Deferred | CI/CD, GitHub Actions, automated deployment and required CI checks |

> **Business scope**
>
> English and Khmer, USD and KHR, Asia/Phnom_Penh store time. Plan for roughly 3,000 titles. Full stock counts come first. Scheduling is optional. Partial counts and reorder suggestions belong to v1.1. POS expansion and automated KHQR verification come later.

<a id="section-03"></a>

## 03 · Runtime and ownership

A modular monolith keeps a single release unit while giving each business area a clear owner. The API owns business decisions and PostgreSQL owns durable records.

```mermaid
flowchart TD
  B["Employee browser"] -->|HTTPS| A["Railway · Express"]
  A --> V["React static files"]
  A --> R["REST API and modules"]
  R --> D["PostgreSQL"]
  R --> F["Cloudflare R2"]
  R --> L["Logs and error tracking"]
```

### Boundary contracts

| Boundary | Responsibility |
| --- | --- |
| Browser → Express | Serve the built React application and /api/v1 on one origin. Keep API errors separate from the browser route fallback. |
| Express → modules | Translate HTTP input and output at the edge. Pass validated values and actor context to application services. |
| Modules → PostgreSQL | Use Drizzle over a pg connection pool. Pass the same transaction through all modules that participate in a posting. |
| Modules → R2 | Use a storage interface for document and image operations. Keep object keys, metadata and business links in PostgreSQL. |
| Operations | Pino emits structured logs. Railway collects service logs and metrics. Sentry tracks application errors. UptimeRobot checks health. |

### Why these boundaries matter

Receiving a delivery changes purchase status, stock, costs and history together. A failed write rolls back the entire posting. An external photo upload has its own lifecycle. Keep the database transaction short and reconcile unlinked files on failure.

> **Build-time boundary**
>
> OpenAPI generation produces types for the browser. Database definitions, internal model fields, credentials and server modules stay inside the API workspace.

<a id="section-04"></a>

## 04 · Business modules and use cases

Use small layers for simple catalog maintenance. Group complex workflows by the action the employee takes, with the controller, service, schema and tests together.

| Module | Owns |
| --- | --- |
| catalog, pricing | Book identities, editions, category membership, prices and price history. |
| inventory | Posted balances, holds, movements, availability, loss and recovery. Sole writer of stock balances. |
| stock-counts | Snapshots, operator assignment, count passes, recounts and discrepancies. Requests postings through inventory. |
| suppliers, purchasing | Supplier data, purchase authorization, receiving and supplier returns. Placing an order adds no stock. |
| approvals, audit | Review decisions and attributable history. The owning module verifies the operation again when executing it. |
| users, auth, settings | Employee records, roles, identity boundary and store settings. Detailed authentication technology remains deferred. |
| reports, notifications | Role-filtered reports and notices. Consume published data without mutating stock. |

### Anatomy of a damage report

1. The route applies common middleware. The controller validates the request and passes the authenticated actor and input to the report-damage service.

2. The service loads trusted quantities, related reports and costs. A pure policy decides whether independent posting is allowed or approval is required.

3. The service coordinates inventory, approval and audit writes in one transaction. The response exposes the outcome and permitted fields.

4. The frontend refreshes affected inventory and approval queries after confirmation.

### Module layout

In apps/api/src/modules/inventory/, group get-inventory, get-stock-movements, receive-stock, report-damage, request-adjustment, approve-adjustment, recover-stock and import-opening-stock under features/. Keep common policies, calculations, repositories, types and errors at module level.

> **Dependency rule**
>
> Publish module operations through index.ts. Inject dependencies explicitly. Use a dedicated query for a simple read and a focused repository for repeated data access. Add abstractions only when a real workflow benefits.

<a id="section-05"></a>

## 05 · Stock integrity and reconciliation

One edition has one posted balance. Shelf and storage quantities are observations from a physical count. They do not create separate live balances.

### Quantity and valuation

| Measure | Rule |
| --- | --- |
| Posted | Start at zero. Apply each signed movement once. Whole copies only. Reject negative outcomes and direct balance edits. |
| Free | Posted minus active damage holds. Holds cannot exceed posted copies. |
| Sellable | Zero during a confirmed shortage review, for inactive or archived titles, or when an approved price is missing. Otherwise use free copies. A storewide pause blocks trading separately. |
| Unit cost | Use weighted-average costing in USD with decimal arithmetic. A receipt adds accepted quantity and value. Preserve the cost applied to a loss or reversal. |
| Stock state | Compare free copies with the minimum. Zero is out of stock. One through the minimum is low. Notify on transitions. |

### Posting and correction

Use a unique source event and line to prevent duplicates. Serialize competing changes to the same balance or use an equivalent conditional write. Record before and after quantities, source, reason, actor, cost, approval and both occurrence and posting times. Correct errors with linked compensating entries.

### Physical counts

After closing, start one full count and capture its snapshot together with the trading pause. Assign one Admin or Manager. Reject edits from a former operator after transfer. Hide expectations from entry responses, printouts and recounts. Both observations are mandatory, including explicit zeroes.

Recount every difference. Keep the first and verified results. A confirmed shortage blocks that edition. Excess copies remain unavailable beyond recorded free stock. Release general trading only once unresolved titles are protected. An Admin authorizes corrections. Keep the original snapshot for accuracy reporting.

> **Worked example**
>
> Start with 25 posted copies and no holds. A Manager reports 6 damaged copies. Approval is required, so 25 remain posted and 19 are free. Approval clears the hold and posts −6 once. The result is 19 posted and 19 free.

<a id="section-06"></a>

## 06 · API and database conventions

Define request and response shapes once. The UI consumes generated contract types while the backend retains ownership of validation, costs and business decisions.

### Contract generation

1. Define Zod schemas for public inputs and outputs in the API. Register routes through @asteasolutions/zod-to-openapi in src/openapi/registry.ts.

2. Run the planned pnpm api:generate task. Generate packages/contracts/openapi.json, then use openapi-typescript to produce src/generated/api.types.ts.

3. Export types through @shelfwise/contracts. Use openapi-fetch in shared/api and Scalar for API documentation. Check generated changes alongside the source schemas.

4. Exercise real responses against OpenAPI in integration tests. Use a Vitest-compatible response validator. The exact validator and OpenAPI version remain implementation choices.

### Representative operations

| Method and path | Purpose |
| --- | --- |
| GET /api/v1/books | Search and paginate the catalog. |
| POST /api/v1/books | Create an edition after validation. |
| GET /api/v1/books/{bookId} | Read permitted fields for one edition. |
| PATCH /api/v1/books/{bookId} | Edit descriptive book information. |
| GET /api/v1/stock-movements | Inspect authorized ledger history. |
| POST /api/v1/stock-counts | Create a draft count. |
| POST /api/v1/stock-counts/{id}/submit | Validate completeness and submit a pass. |
| POST /api/v1/stock-adjustments/{id}/approve | Recheck authority and apply the decision once. |

### Data conventions

Use plural kebab-case resource names, camelCase JSON and snake_case storage. Validate identifiers, query filters, pagination and bodies at the boundary. Return consistent errors with a stable code and field details where useful. Avoid leaking internal errors or restricted values.

> **Design work still open**
>
> Finalize the ERD, numeric precision, concurrency mechanism, error envelope, pagination shape and endpoint catalog during database and API design. The examples above illustrate naming and behavior.

<a id="section-07"></a>

## 07 · React feature boundaries

Group files by the bookstore task they support. A developer changing a count screen should be able to find its inputs, API calls and tests in one feature.

### Application layout

| Path under apps/web/src | Responsibility |
| --- | --- |
| app/ | App.tsx, router, guards, layouts and providers. Compose features here. Keep route guards separate from server authorization. |
| features/ | auth, dashboard, books, categories, inventory, stock-counts, suppliers, purchasing, approvals, reports, notifications, audit-logs, users and settings. |
| shared/ui/ | Reusable low-level components such as buttons, inputs, badges, dialogs and tables. |
| shared/components/ | DataTable, PageHeader, SearchInput, ConfirmDialog, CurrencyDisplay, LanguageSwitcher and standard empty or error states. |
| shared/ | Common API client, hooks, stores, configuration, constants, utilities and types. Shared code cannot import a feature. |
| locales/, assets/, styles/ | English and Khmer resources in en/ and km/, fonts, brand artwork, global CSS, tokens, typography and print styles. |

### Example feature · inventory

| Directory or file | Examples |
| --- | --- |
| api/ | inventory.api.ts, inventory.queries.ts, inventory.mutations.ts |
| components/ | InventoryTable.tsx, StockStatusBadge.tsx, DamageReportForm.tsx |
| pages/, hooks/ | InventoryPage.tsx, InventoryDetailPage.tsx, useInventoryFilters.ts |
| schemas/, types/ | damage-report.schema.ts, inventory.types.ts |
| utils/, tests/ | format-stock-status.ts, InventoryTable.test.tsx |
| index.ts | Public component and type exports for other features. |

> **Import direction**
>
> The application composes features. Features can use shared code and published feature interfaces. Shared components depend on UI primitives and generic helpers. Reject cycles and deep imports across feature boundaries.

<a id="section-08"></a>

## 08 · A bilingual interface for daily work

Use a desktop-first layout with a collapsible sidebar, light theme and dense, readable tables. Adapt controls to smaller screens and leave room for Khmer text.

| Technology | Responsibility |
| --- | --- |
| Tailwind CSS | Responsive layouts and styling through semantic CSS variables. |
| shadcn/ui and Radix UI | Project-owned components plus keyboard, focus and interaction primitives. Test final combinations with keyboard and assistive technology. |
| TanStack Table | Sorting, server pagination, filtering, column visibility and row selection. Specialize count-entry interactions separately. |
| Lucide React | Consistent icons with accessible names for icon-only actions. |
| Recharts and Sonner | Charts with readable summaries and transient feedback. Keep critical errors and unsaved states visible. |
| Inter and Noto Sans Khmer | English and Khmer respectively. Include fonts in browser and PDF assets. Check wrapping and marks at all sizes. |

### Starting design values

| Token group | Values for initial visual review |
| --- | --- |
| Brand and surface | Primary #1F584B, hover #174438, background #F8F8F4, surface #FFFFFF. |
| Text and borders | Main #202B2A, muted #536661, border #DDE3DE. |
| Status | Success #18794E, warning #915312, danger #A42F34, information #245C9E. Pair each state with a text label. |
| Geometry | 4px spacing scale, 6–8px corner radii, 40px default controls, 48px standard rows, 40px compact rows. Allow expansion. |
| Type and layout | Start at 14px English and 16px Khmer for table text. Try 240px expanded navigation, 64px collapsed and 24px page padding. |

### Accessibility and localization

Target WCAG 2.2 AA. Check visible focus, accessible names, contrast, touch targets, keyboard order, reduced motion and zoom. Right-align numeric values. Check real Khmer titles in both languages, including narrow tables and print output. Treat dark mode as a later enhancement.

<a id="section-09"></a>

## 09 · State, forms and synchronization

Every value has one primary owner. A count that is being edited is local work. Its acknowledged version belongs to the server.

| Owner | What belongs there |
| --- | --- |
| TanStack Query | Books, inventory, movements, approvals, saved counts and server status. Invalidate affected queries after confirmed mutations. |
| React Router | Page routes, search terms, filters, sort order and pagination that should survive navigation. |
| Zustand | Shared client preferences such as the collapsed sidebar. Keep server records in the query cache. |
| React and Context | useState for local dialogs, useReducer for complex unsaved edits and Context for stable shared configuration. |
| React Hook Form and Zod | Book and damage entry, client-side validation and field errors via @hookform/resolvers. Validate again in Express. |
| openapi-fetch | Typed requests and centralized error translation. AbortController cancels obsolete reads. Use XMLHttpRequest when upload progress is required. |
| i18next and react-i18next | Language selection, translated labels, error messages and pluralization. |
| date-fns and @date-fns/tz | Date operations and store-local display in Asia/Phnom_Penh. |
| decimal.js and Intl | Decimal calculations and Intl.NumberFormat for USD and KHR display. Preserve authoritative values before formatting. |

### Blind count autosave

1. Start from the assigned count entry. Do not send expected quantities to the operator. Treat blank as incomplete and zero as counted.

2. Keep shelf and storage edits local. Display their sum after both values are valid. Autosave valid entries without changing inventory.

3. Track pending edits separately from the latest acknowledged values. A late response cannot mark newer edits as saved.

4. Show the last successful save time. Warn on disconnection, conflict or lost assignment. Resume acknowledged progress and resolve stale edits before submission.

> **Acceptance check**
>
> Enter zero on a shelf and leave storage empty. The row must stay incomplete. Enter zero in storage, wait for confirmation and reload. Both zeroes and the saved state must survive.

<a id="section-10"></a>

## 10 · Uploads, Excel and print output

File handling belongs behind adapters. Keep a local storage implementation for development and a private object store for hosted evidence and documents.

| Stage | Technology and behavior |
| --- | --- |
| Select and transfer | react-dropzone for selection and XMLHttpRequest for progress. Multer handles multipart data on the API. |
| Validate and name | Validate metadata with Zod and inspect content with file-type and the appropriate parser. Enforce size limits. Generate object names with crypto.randomUUID(). |
| Process images | Sharp generates resized WebP display copies and thumbnails. Retain original evidence when required. |
| Store and retrieve | AWS SDK for JavaScript v3 connects to Cloudflare R2. PostgreSQL holds metadata and business links. Recheck access on every download. |
| Exchange data | ExcelJS reads and writes .xlsx files. Use csv-parse and csv-stringify for CSV. Use Node.js streams where supported. |
| Create PDFs | Render HTML with React DOM Server. Print using Playwright Chromium, CSS @page and embedded or locally loaded Inter and Noto Sans Khmer. |
| Print in browser | Use react-to-print or window.print() with @media print. A4 is the default for reports and count sheets. |
| Future output | 80mm receipt layouts, bwip-js barcodes and qrcode images are reserved for later workflows. QR rendering does not implement KHQR verification. |

### Opening inventory import

1. Admin or Manager prepares the workbook. Parse the file, validate rows and preserve Khmer text. Show row, column, rejected value, reason and correction in the preview and downloadable error report.

2. Block the batch if any error remains. Only Admin commits quantities and approved prices. Require explicit confirmation for below-cost exceptions.

3. Bind approval to the validated file and preview. Edits invalidate approval. Revalidate before committing books, prices, costs and movements in one transaction.

4. Roll back every business write on failure. Keep failure details and prevent replay of a completed batch. Test the same retry against a real PostgreSQL database.

<a id="section-11"></a>

## 11 · Testing and developer tooling

Run the same checks locally before merging and releasing. CI/CD is deferred, so a developer reviews the results and records the release decision.

| Test scope | Tools and representative checks |
| --- | --- |
| Unit | Vitest for policies, weighted average cost, stock arithmetic, Zod schemas, utilities and reducers. |
| React components | React Testing Library, user-event, jest-dom, jsdom and MSW. Cover loading, failures, permissions, keyboard entry and form validation. |
| API and database | Supertest with Testcontainers PostgreSQL and Drizzle migrations. Verify transactions, concurrency, visibility and OpenAPI responses. |
| Browser and print | Playwright for workflows, screenshots, English and Khmer layouts and PDF generation. Use axe-core plus manual keyboard checks. |
| Fixtures and load | @faker-js/faker and deterministic fixtures. Add k6 performance tests as workflows stabilize. |

### Coverage targets

| Area | Minimum line coverage |
| --- | --- |
| Inventory rules, financial calculations, authorization | 95% in each area |
| Backend utilities / application services | 90% / 85% |
| Frontend hooks / components | 80% / 75% |
| Whole project | 80% measured with @vitest/coverage-v8 |

### Toolchain

Use ESLint, typescript-eslint, eslint-plugin-react-hooks, eslint-plugin-jsx-a11y, eslint-plugin-simple-import-sort and eslint-plugin-boundaries. Format with Prettier and prettier-plugin-tailwindcss. Use strict TypeScript and Knip to identify unused files and dependencies.

Use VS Code, fnm, pnpm, Git, GitHub, Husky, lint-staged, commitlint and Conventional Commits. Use Bruno for requests, Scalar for API exploration, DBeaver and Drizzle Studio for data. Debug with Chrome DevTools, React Developer Tools and TanStack Query Devtools. Add Storybook as the component library grows.

> **Quality gate**
>
> Coverage measures exercised code. A failed critical scenario blocks release even when line coverage passes. The two deferred automation rules appear in section 22.

<a id="section-12"></a>

## 12 · Hosting and manual releases

Develop locally with Docker Desktop, WSL 2 and Docker Compose. Deploy the application container and PostgreSQL as separate services in Railway’s Singapore region.

| Concern | Implementation |
| --- | --- |
| Image | Use a multi-stage Dockerfile, Node.js LTS Debian Slim, .dockerignore and a health check. Include Chromium, system dependencies and both fonts for PDFs. |
| Local data | Run the official PostgreSQL image with a Docker volume. Use isolated Testcontainers databases for tests. |
| Configuration | Use local .env files, tracked .env.example templates and Railway Variables. Validate at startup with Zod. Frontend build values are public. |
| Routing | Use Cloudflare for domain and DNS management. Direct the app hostname to Railway with HTTPS. Use a private connection to PostgreSQL. |
| Observability | Pino, pino-http and local pino-pretty. Use Railway logs and metrics, Sentry for errors and UptimeRobot for GET /api/v1/health. |
| Backups | Schedule Railway backups. Use pg_dump for independent exports to a private R2 backup location and pg_restore for restore drills. |

### Manual release sequence

1. Run local checks, integration tests and key browser journeys. Build the image and smoke-test it with PostgreSQL, Chromium and Khmer output.

2. Push the reviewed commit. Record its identifier, the previous known-good deployment and pending migrations. Back up the database before schema changes.

3. Verify the target project and service. Initiate deployment with railway up. Coordinate Drizzle migrations with release activation. Apply compatible schema expansions before new code depends on them.

4. Check health, SPA routing, API responses, stock history, file access and a sample PDF. Review logs and verify the active application and schema versions.

### Recovery

Pause affected writes on failure. Restore the previous image only if it supports the current schema. Otherwise use a tested forward fix or restore a backup into an isolated database, reconcile later writes and verify balances before switching traffic. Record the result.

> **Release boundary**
>
> Keep public deployment blocked until authentication and essential access controls are implemented and verified. Use fictional data in the portfolio environment.

<a id="section-13"></a>

## 13 · Monorepo and project ownership

Use one Git repository, one pnpm lockfile and Turborepo tasks. Build directories as features arrive. The paths below describe the target layout.

| Workspace or path | Contents and owner |
| --- | --- |
| apps/web | @shelfwise/web contains React, Vite, src/, public/, index.html, components.json, Vite and Vitest configuration and a frontend .env.example. |
| apps/api | @shelfwise/api contains Express, src/, tests/, drizzle.config.ts, Vitest configuration and a backend .env.example. |
| apps/api/src/ | app.ts creates the app, routes.ts mounts routes and server.ts starts the process. config/, modules/, shared/, infrastructure/ and openapi/ separate responsibilities. |
| apps/api/src/database/ | connection.ts, index.ts, schema/, migrations/, seeds/ and factories/. Group schema files by module and review generated migrations. |
| packages/contracts | @shelfwise/contracts publishes the generated API types, an index.ts and the OpenAPI document. |
| packages/eslint-config | @shelfwise/eslint-config shares base, React and Node lint rules. |
| packages/typescript-config | @shelfwise/typescript-config shares base, React and Node compiler settings. |
| tests/ | Cross-application e2e/, performance/ and fixtures/. Keep API integration setup in apps/api/tests/ and feature tests near their code. |
| docs/ | requirements/, architecture/, database/, design-system/, api/, testing/, deployment/ and decisions/ for architecture decision records. |
| infrastructure/, scripts/ | Docker and database support files, developer setup, backups and deployment helpers. Runtime adapters live inside the API. |

### Root files

Keep package.json, pnpm-workspace.yaml, pnpm-lock.yaml, turbo.json, tsconfig.json and .node-version at the root. Include compose.yaml, Dockerfile, .dockerignore, .env.example, .gitignore, .editorconfig, Prettier, Vitest, Playwright and commitlint configuration.

Use .github/ for issue and pull request templates, .husky/ for hooks and .vscode/ for shared editor defaults. Maintain README.md, CONTRIBUTING.md, CHANGELOG.md and AGENTS.md. Put scoped instructions in each app’s AGENTS.md.

<a id="section-14"></a>

## 14 · Naming, paths and Git workflow

Choose names that make a file’s purpose clear when reading a change list. Match the business vocabulary across API operations, database records and tests.

| Item | Convention and examples |
| --- | --- |
| Directories and utilities | kebab-case such as stock-counts/ and format-currency.ts |
| React views | PascalCase components and pages such as BookForm.tsx and BooksPage.tsx. Keep shadcn/ui primitives in kebab-case. |
| Hooks and callbacks | useInventory.ts, handleSubmit for handlers and onSubmit for callback props. |
| Backend files | report-damage.controller.ts, .service.ts, .schema.ts, .openapi.ts and .test.ts. Use .repository.ts and .policy.ts for dedicated collaborators. |
| Test files | Unit .test.ts or .test.tsx, integration .integration.test.ts and browser .spec.ts. |
| TypeScript | camelCase variables and functions, PascalCase classes, types and interfaces. Use isActive or hasStock for booleans. Use UPPER_SNAKE_CASE for constants and environment names. |
| PostgreSQL | Plural snake_case tables, snake_case columns, id and book_id keys, created_at and updated_at timestamps, is_ or has_ booleans. |
| Database objects | Use idx_ for indexes, uq_ for unique constraints, fk_ for foreign keys and chk_ for checks. For example, uq_books_isbn. |
| Documentation | Use kebab-case Markdown names and numbered ADRs such as ADR-001-modular-monolith.md. |

### GitHub Flow

Keep main stable. Branch from main for one change, review the diff and local test results, then merge and retire the short-lived branch. Hooks run fast checks on staged files. A developer runs the complete checks before merging.

| Branch | Conventional Commit example |
| --- | --- |
| feat/stock-counts | feat(inventory): add blind count entry |
| fix/incorrect-stock-balance | fix(inventory): preserve holds on retry |
| refactor/inventory-service | refactor(api): extract damage policy |
| test/inventory-policies | test(inventory): cover the approval limit |
| docs/database-design | docs(database): describe ledger relationships |
| chore/docker-setup | chore(dev): configure PostgreSQL |

<a id="section-15"></a>

## 15 · Root command reference

These are planned commands for the repository scaffold. Configure them in package.json and turbo.json during initialization. They have not been run against an application.

| Command | Expected behavior |
| --- | --- |
| `pnpm install` | Install workspace dependencies from the root. |
| `pnpm docker:up` | Start local infrastructure with Compose. |
| `pnpm db:generate` | Generate reviewable Drizzle migrations from schema changes. |
| `pnpm db:migrate` | Apply pending migrations to the selected database. |
| `pnpm db:seed` | Populate a development database with fictional records. |
| `pnpm db:studio` | Open Drizzle Studio for the selected environment. |
| `pnpm api:generate` | Generate OpenAPI, then regenerate browser types. |
| `pnpm dev` | Run web and API development processes together. |
| `pnpm dev:web` | Run the Vite frontend only. |
| `pnpm dev:api` | Run the Express backend only. |
| `pnpm lint` | Check lint rules and architecture boundaries. |
| `pnpm lint:fix` | Apply safe automatic lint fixes and review the diff. |
| `pnpm format` | Format tracked project source with Prettier. |
| `pnpm typecheck` | Check all TypeScript workspaces. |
| `pnpm test` | Run unit and component tests. |
| `pnpm test:integration` | Run API and disposable PostgreSQL integration suites. |
| `pnpm test:e2e` | Run Playwright against an isolated test environment. |
| `pnpm test:coverage` | Collect V8 coverage and evaluate the adopted targets. |
| `pnpm build` | Build packages and applications in dependency order. |
| `pnpm check` | Run the local verification tasks required before merge. |
| `pnpm docker:down` | Stop local infrastructure without deleting data volumes. |

> **Task ordering**
>
> Generate contract types before checking or building the web app. Review generated diffs. Keep database mutations, deployment, service startup and secret-dependent tasks outside reusable build caches. Run deployment separately from local checks.

<a id="section-16"></a>

## 16 · Acceptance checks and open decisions

Use inventory workflows to test whether the architecture protects the store’s records. These scenarios are verification targets. No execution results are claimed.

| Scenario | Required result |
| --- | --- |
| Duplicate receipt | Retry the same delivery line. Exactly one movement and one balance change survive. |
| Competing operations | Two requests attempt to consume the last free copy. At most one succeeds and stock stays nonnegative. |
| Manager damage | Five related copies costing $50 total can post. Six copies or two costing $60 require a hold and Admin approval. Never expose restricted cost to the Manager. |
| Missing stock | Require Admin authorization even for one missing copy. Prevent Manager self-approval and preserve linked decisions. |
| Blind recount | Recount a discrepancy without revealing expected figures in responses or print. Reject blank entries, stale edits and the previous operator after reassignment. |
| Import rollback | One invalid row blocks the batch. Editing a preview invalidates approval. A mid-commit failure leaves no partial stock changes. |
| Financial visibility | Allow a Manager to inspect invoice unit costs but withhold valuation and loss. A Cashier sees availability without stock editing or cost access. |
| Internationalization | Find a Khmer title without ISBN, print an A4 count sheet and check that glyphs, totals and page breaks remain legible. |

### Decisions still open

Step 08 will choose identity technology, session policy, account recovery and second-factor implementation. Existing business requirements for employee identity, role limits, locking and audit history remain in force. Step 16 will address CI/CD after the manual workflow is learned.

Next, define the ERD and data dictionary, then finalize REST contracts, wireframes and the implementation plan. During setup, pin compatible versions and validate local commands. Do not infer an exact package version from this document.

### Source and change control

The baseline combines the approved technology steps with Shelfwise-Functional-Requirements.md (FR-AUTH, FR-AUD) and Shelfwise-Inventory-Control-and-Stock-Checking.md (IC-01–60, INV-D01–20). Later approved inventory decisions govern inventory conflicts. Draft policy proposals and implementation assumptions remain separate.

> **Rule register**
>
> Sections 17–24 preserve 138 active rules. STATE-001–010 are reference labels assigned here to the ten approved Step 11 rules. QA-018 and QA-019 remain reserved for deferred automation.

<a id="section-17"></a>

## 17 · Backend architecture

20 active rules · Steps 06–07. Apply these boundaries to all new backend work.

| Rule ID | Approved requirement |
| --- | --- |
| ARC-001 | Organize the backend by business module. |
| ARC-002 | Keep controllers focused on HTTP input, output and status handling. |
| ARC-003 | Coordinate use cases in application services. |
| ARC-004 | Use focused repositories or dedicated query functions for data access. |
| ARC-005 | Keep business rules and calculations independent of Express. |
| ARC-006 | Validate external input at system boundaries. |
| ARC-007 | Enforce authorization on the backend for protected operations. |
| ARC-008 | Give inventory exclusive ownership of stock balance changes. |
| ARC-009 | Expose explicit public interfaces for cross-module operations. |
| ARC-010 | Share a database transaction across related writes that must succeed together. |
| ARC-011 | Prevent circular dependencies between modules. |
| ARC-012 | Keep database models separate from public API contracts. |
| ARC-013 | Give complex operations their own focused services. |
| ARC-014 | Use adapters for storage, Excel and external integrations where beneficial. |
| ARC-015 | Introduce generic abstractions only when a demonstrated need exists. |
| ARC-016 | Write automated tests for business rules and calculations. |
| ARC-017 | Keep posted stock movements immutable. Correct them through linked entries. |
| ARC-018 | Keep unrelated utilities out of the shared layer. |
| ARC-019 | Return consistent API errors across modules. |
| ARC-020 | Apply module conventions to new functionality. |

> **Review check**
>
> A purchasing feature can request stock receipt through inventory’s public interface. It cannot write an inventory balance directly, even when both modules share a transaction.

<a id="section-18"></a>

## 18 · Frontend architecture

20 active rules · Step 09. Use business features to organize React code.

| Rule ID | Approved requirement |
| --- | --- |
| FE-001 | Organize frontend code by business feature. |
| FE-002 | Keep application initialization in app/. |
| FE-003 | Keep reusable infrastructure in shared/. |
| FE-004 | Place feature-specific components inside their owning feature. |
| FE-005 | Prevent circular dependencies. |
| FE-006 | Use public exports for cross-feature access. |
| FE-007 | Prevent shared modules from importing business features. |
| FE-008 | Separate API requests from rendering components. |
| FE-009 | Use React hooks for reusable React behavior. |
| FE-010 | Keep pure calculations independent of React. |
| FE-011 | Make the backend authoritative for business rules. |
| FE-012 | Validate forms before submission. |
| FE-013 | Enable TypeScript strict mode. |
| FE-014 | Avoid unnecessary any types. |
| FE-015 | Reuse types generated from OpenAPI where practical. |
| FE-016 | Support English and Khmer from the beginning. |
| FE-017 | Centralize currency, date and number formatting. |
| FE-018 | Handle loading, error, empty and success states consistently. |
| FE-019 | Build accessible, responsive and reusable components. |
| FE-020 | Avoid unnecessary abstractions and empty directory structures. |

> **Review check**
>
> A book table composes shared UI, consumes data from feature hooks and has no direct dependency on Express, Drizzle or another feature’s private files.

<a id="section-19"></a>

## 19 · Interface and accessibility

20 active rules · Step 10. Keep the interface consistent across operational screens.

| Rule ID | Approved requirement |
| --- | --- |
| UI-001 | Use Tailwind CSS as the primary styling framework. |
| UI-002 | Use shadcn/ui as the reusable component foundation. |
| UI-003 | Use Radix primitives for appropriate interactive components. |
| UI-004 | Represent colors with semantic design tokens. |
| UI-005 | Keep hardcoded brand colors out of business components. |
| UI-006 | Use a 4px spacing system. |
| UI-007 | Apply consistent typography across modules. |
| UI-008 | Support English and Khmer from the beginning. |
| UI-009 | Use one consistent icon library. |
| UI-010 | Standardize button variants and sizes. |
| UI-011 | Reuse table components across data-heavy screens. |
| UI-012 | Right-align numeric quantities and monetary values. |
| UI-013 | Identify states with text and supplementary color or icons. |
| UI-014 | Support keyboard navigation and visible focus indicators. |
| UI-015 | Target WCAG 2.2 AA accessibility. |
| UI-016 | Use consistent loading, empty, error and success states. |
| UI-017 | Design desktop-first operational screens with responsive layouts. |
| UI-018 | Restrict motion to useful feedback and respect reduced-motion preferences. |
| UI-019 | Provide dedicated print styles for business documents. |
| UI-020 | Maintain one visual identity across all features. |

> **Review check**
>
> Test an inventory row with a long Khmer title, visible focus and a low-stock label. Confirm the status remains clear in grayscale and printed layouts.

<a id="section-20"></a>

## 20 · State, API client and forms

10 active rules · Step 11. The STATE prefix is a document reference for the approved list.

| Rule ID | Approved requirement |
| --- | --- |
| STATE-001 | Keep server data in TanStack Query. |
| STATE-002 | Use Zustand only for genuinely shared client state. |
| STATE-003 | Avoid duplicating server data in Zustand. |
| STATE-004 | Generate API types from OpenAPI. |
| STATE-005 | Centralize API error handling. |
| STATE-006 | Validate forms with Zod. |
| STATE-007 | Revalidate all submitted data on the backend. |
| STATE-008 | Preserve search, filters and pagination in the URL. |
| STATE-009 | Invalidate relevant cached queries after successful mutations. |
| STATE-010 | Show inventory changes as confirmed only after backend acknowledgement. |

> **Review check**
>
> Leave a count save request pending. The operator must still see that the entry is unsaved. A failed response must preserve the edit and present a clear recovery action.

### Worked interaction

| Event | Expected behavior |
| --- | --- |
| Search for a title | React Router holds the criteria. TanStack Query fetches the matching page. Cancel superseded requests where practical. |
| Open a damage report | React Hook Form holds the draft. Zod checks shape and basic constraints before sending the request. |
| Submit a report | Express validates again and calculates the authoritative decision. A pending request cannot mark stock as posted. |
| Receive a result | Refresh affected inventory and approval queries. Display the returned outcome and preserve role-based field visibility. |
| Navigate back | Restore the previous search and pagination from the URL. |

<a id="section-21"></a>

## 21 · Files, imports and printing

15 active rules · Step 12. Apply the same access rules to downloaded and printed records.

| Rule ID | Approved requirement |
| --- | --- |
| FILE-001 | Store files in object storage and keep file metadata in PostgreSQL. |
| FILE-002 | Validate file type, content and size on the backend. |
| FILE-003 | Generate unique storage filenames. |
| FILE-004 | Optimize uploaded images and generate thumbnails. |
| FILE-005 | Keep sensitive business documents private. |
| FILE-006 | Use a storage interface with local and cloud implementations. |
| FILE-007 | Validate Excel imports before committing database changes. |
| FILE-008 | Provide import previews and row-level error messages. |
| FILE-009 | Prevent duplicate import execution. |
| FILE-010 | Use database transactions for atomic imports. |
| FILE-011 | Support English and Khmer in generated documents. |
| FILE-012 | Preserve original evidence files where required. |
| FILE-013 | Apply permissions to downloads, exports and printing. |
| FILE-014 | Record sensitive file operations in audit history. |
| FILE-015 | Use dedicated print layouts for business documents. |

> **Review check**
>
> An uploaded photo can have a smaller display derivative. A new thumbnail must never overwrite original evidence. Restrict both the original and its derivatives.

### Document routing

| Document | Required handling |
| --- | --- |
| Book cover | Check content and size, generate a thumbnail and link it to the edition. |
| Supplier invoice | Keep the object private. Check download access and preserve the purchase reference. |
| Opening workbook | Validate rows, bind approval to the exact preview and prevent replay. |
| Blind count sheet | Apply A4 print styles and exclude expected quantities during counting. |

<a id="section-22"></a>

## 22 · Quality and verification

18 active rules · Revised Step 13. Run verification locally during this phase.

| Rule ID | Approved requirement |
| --- | --- |
| QA-001 | Use Vitest as the primary frontend and backend test runner. |
| QA-002 | Write unit tests for critical business rules. |
| QA-003 | Test boundary values and failure scenarios. |
| QA-004 | Use real PostgreSQL instances for database integration tests. |
| QA-005 | Keep test databases isolated from development and production. |
| QA-006 | Verify database transactions and rollback behavior. |
| QA-007 | Test concurrent inventory operations. |
| QA-008 | Check API responses against OpenAPI contracts. |
| QA-009 | Test role permissions and restricted operations. |
| QA-010 | Cover critical user workflows with Playwright. |
| QA-011 | Test English and Khmer interfaces. |
| QA-012 | Include automated accessibility checks. |
| QA-013 | Enable TypeScript strict mode throughout the project. |
| QA-014 | Enforce consistent formatting with Prettier. |
| QA-015 | Use ESLint to enforce code quality and module boundaries. |
| QA-016 | Validate staged files before committing. |
| QA-017 | Follow Conventional Commits. |
| QA-020 | Add regression tests when fixing business-critical bugs. |

> **Deferred · excluded from the active count**
>
> QA-018 would run linting, type checks, tests and builds in CI. QA-019 would require CI success before merge. Both wait for Step 16. QA-020 retains its original ID.

<a id="section-23"></a>

## 23 · Infrastructure and releases

15 active rules · Step 14. Release deliberately, with a verified backup and rollback path.

| Rule ID | Approved requirement |
| --- | --- |
| DEVOPS-001 | Use Docker Compose for local infrastructure. |
| DEVOPS-002 | Use a multi-stage production Dockerfile. |
| DEVOPS-003 | Isolate development, test and production databases. |
| DEVOPS-004 | Validate environment variables at startup. |
| DEVOPS-005 | Never commit secrets or populated .env files. |
| DEVOPS-006 | Keep a current .env.example file. |
| DEVOPS-007 | Manage database schema changes through versioned migrations. |
| DEVOPS-008 | Back up production data before schema changes. |
| DEVOPS-009 | Run linting, type checking, tests and builds before deployment. |
| DEVOPS-010 | Provide a production health endpoint. |
| DEVOPS-011 | Enable structured application logging. |
| DEVOPS-012 | Schedule regular database backups and test restoration. |
| DEVOPS-013 | Keep uploaded files outside the application container. |
| DEVOPS-014 | Document manual deployment and rollback procedures. |
| DEVOPS-015 | Use fictional demonstration data for the public portfolio deployment. |

> **Review check**
>
> A fresh container must be able to serve existing records and files. Verify a sample book cover, protected document and stock movement after restarting the application.

### Release record

Record the commit, operator, target environment, migration list, backup reference, verification outcome and recovery decision. Keep secrets, private credentials and signed download links out of the record.

<a id="section-24"></a>

## 24 · Repository and project organization

20 active rules · Step 15. Keep project structure and written decisions aligned.

| Rule ID | Approved requirement |
| --- | --- |
| REPO-001 | Keep the project in one Git repository. |
| REPO-002 | Use pnpm Workspaces and Turborepo. |
| REPO-003 | Maintain one lockfile at the root. |
| REPO-004 | Separate browser and API applications. |
| REPO-005 | Place genuinely shared code in workspace packages. |
| REPO-006 | Prevent frontend imports from backend source code. |
| REPO-007 | Generate API contract types from OpenAPI. |
| REPO-008 | Never edit generated API types manually. |
| REPO-009 | Follow the naming conventions in section 14. |
| REPO-010 | Enable TypeScript strict mode across the repository. |
| REPO-011 | Commit database migrations to version control. |
| REPO-012 | Keep application environment configuration independent. |
| REPO-013 | Store business documentation under docs/. |
| REPO-014 | Record significant technical decisions as ADRs. |
| REPO-015 | Follow Conventional Commits. |
| REPO-016 | Use short-lived Git branches. |
| REPO-017 | Provide consistent development commands at the repository root. |
| REPO-018 | Maintain project-specific AGENTS.md instructions. |
| REPO-019 | Create directories only when implementing their functionality. |
| REPO-020 | Update documentation whenever requirements or architecture change. |

> **Baseline review**
>
> When a decision changes, identify the affected rule IDs, document the reason and update the examples, tests and development commands that depend on it.

# Shelfwise | PostgreSQL data dictionary

**Version 1.1 · 29 December 2026 · Generated from the installed schema**

The inventory baseline (001) contains 52 tables and 122 foreign keys. Optional retail (002) adds 23 tables. The combined schema has 75 tables and 182 foreign keys. The optional column stock_movements.retail_effect_id is explicitly marked.

All primary and foreign keys are INTEGER. Identity sequences are also INTEGER. The store profile uses 1 and the balance uses the edition ID. Use TypeScript number for IDs. BIGINT remains for non-key fields that need the range. Column order matches PostgreSQL. A dash means no default. Generated expressions are read-only. The posting triggers derive ledger fields on insert. Types such as numeric(20,8) give total digits and fractional digits. The constraints below preserve PostgreSQL expressions. Foreign keys default to NO ACTION. Trigger names and their firing operations refer to the functions in the SQL files.

## Table directory

| Phase | Area | Relation | Purpose |
| --- | --- | --- | --- |
| 001 | Store and staff | [file_assets](#file-assets) | Metadata for a private object, original or derived image. |
| 001 | Store and staff | [store_profiles](#store-profiles) | Singleton business profile and opening inventory cut-off. |
| 001 | Store and staff | [employees](#employees) | Attributable staff members including physical count helpers. |
| 001 | Store and staff | [staff_accounts](#staff-accounts) | Optional individual identity and one fixed role. Credentials are deferred. |
| 001 | Store and staff | [exchange_rates](#exchange-rates) | Historical KHR per USD rate. Record the rate actually used on transactions. |
| 001 | Review and evidence | [business_records](#business-records) | Durable document identity shared by approvals, evidence and audit events. |
| 001 | Review and evidence | [attachments](#attachments) | A document can retain multiple files and uses for each file. |
| 001 | Review and evidence | [approval_requests](#approval-requests) | One immutable proposal snapshot per subject version and action. |
| 001 | Review and evidence | [review_decisions](#review-decisions) | A single final review on the exact submitted proposal. |
| 001 | Review and evidence | [executions](#executions) | Successful approved operation. A batch may have multiple resulting lines. |
| 001 | Review and evidence | [audit_events](#audit-events) | Append-only facts for staff or system actions, including failed attempts. |
| 001 | Review and evidence | [notifications](#notifications) | Durable messages keyed by event, including stock state transitions. |
| 001 | Review and evidence | [notification_recipients](#notification-recipients) | Independent employee read state for each notification. |
| 001 | Catalog and pricing | [categories](#categories) | One primary grouping per edition. |
| 001 | Catalog and pricing | [authors](#authors) | Author identity. Names can coincide. |
| 001 | Catalog and pricing | [publishers](#publishers) | Optional publishing organization. |
| 001 | Catalog and pricing | [book_languages](#book-languages) | Publication language independent of the interface. |
| 001 | Catalog and pricing | [location_labels](#location-labels) | Shelf or storage search hint without a live quantity. |
| 001 | Catalog and pricing | [book_editions](#book-editions) | One stock identity per separately sold edition, format and language. |
| 001 | Catalog and pricing | [edition_authors](#edition-authors) | Many-to-many authorship with display order. |
| 001 | Catalog and pricing | [price_changes](#price-changes) | Proposed or direct selling price change with a reason. |
| 001 | Catalog and pricing | [selling_prices](#selling-prices) | Approved USD price history, at most one current version per edition. |
| 001 | Opening inventory | [import_batches](#import-batches) | Logical opening workbook submission across successive corrections. |
| 001 | Opening inventory | [import_versions](#import-versions) | File and validated preview bound to an exact approval target. |
| 001 | Opening inventory | [import_rows](#import-rows) | Staged workbook cells may be invalid until the whole version passes. |
| 001 | Opening inventory | [validation_issues](#validation-issues) | Version or row level issue with repair advice. |
| 001 | Opening inventory | [opening_entries](#opening-entries) | One initial declaration per edition, either manual or imported. |
| 001 | Purchasing and receiving | [suppliers](#suppliers) | Sourcing organization with a permanent supplier code. |
| 001 | Purchasing and receiving | [supplier_editions](#supplier-editions) | Available sourcing links independent of order history. |
| 001 | Purchasing and receiving | [purchase_orders](#purchase-orders) | One supplier per order. Approval snapshots preserve amended terms. |
| 001 | Purchasing and receiving | [order_lines](#order-lines) | Authorized quantities and USD costs by edition. |
| 001 | Purchasing and receiving | [order_closures](#order-closures) | Authorized reduction in outstanding units without stock movement. |
| 001 | Purchasing and receiving | [supplier_invoices](#supplier-invoices) | Invoice evidence shared by receipts. No supplier settlement implied. |
| 001 | Purchasing and receiving | [goods_receipts](#goods-receipts) | Distinct delivery references allow partial and replacement deliveries. |
| 001 | Purchasing and receiving | [receipt_lines](#receipt-lines) | Inspected quantities for one authorized order line within a delivery. |
| 001 | Purchasing and receiving | [rejection_actions](#rejection-actions) | Follow-up history on refused units, separate from internal loss. |
| 001 | Purchasing and receiving | [supplier_returns](#supplier-returns) | Supplier return document and its authorization lifecycle. |
| 001 | Purchasing and receiving | [supplier_return_lines](#supplier-return-lines) | Physical return source. Only previously accepted, undeducted units affect stock. |
| 001 | Physical counts | [count_sessions](#count-sessions) | Full count scope and pause. Unresolved review prevents another full session. |
| 001 | Physical counts | [count_participants](#count-participants) | Operator history and helpers. Only one open operator interval. |
| 001 | Physical counts | [count_lines](#count-lines) | Immutable snapshot per edition with separate held and expected free units. |
| 001 | Physical counts | [count_passes](#count-passes) | A first pass or subsequent blind recount within a count. |
| 001 | Physical counts | [count_entries](#count-entries) | Append-only autosave revisions. A null observation is different from zero. |
| 001 | Physical counts | [discrepancies](#discrepancies) | One historical variance case per count line, including resolved recounts. |
| 001 | Physical counts | [investigations](#investigations) | Repeat findings for a count case or a stand-alone book investigation. |
| 001 | Physical counts | [sale_restrictions](#sale-restrictions) | Title-level sales block linked to a verified shortage. |
| 001 | Damage, corrections and recovery | [damage_incidents](#damage-incidents) | Group related reports for quantity and carrying-cost limits. |
| 001 | Damage, corrections and recovery | [inventory_cases](#inventory-cases) | One edition per damage, loss, recovery, restoration or adjustment case. |
| 001 | Damage, corrections and recovery | [damage_dispositions](#damage-dispositions) | Inspection and physical handling after damage. Disposal never reposts loss. |
| 001 | Damage, corrections and recovery | [stock_holds](#stock-holds) | One damage reservation per report with one terminal release or consumption. |
| 001 | Inventory ledger | [stock_balances](#stock-balances) | Projection maintained by triggers. One row is created for each edition. |
| 001 | Inventory ledger | [stock_movements](#stock-movements) | Immutable costed ledger. Supply exactly one source. Trigger derives the balance trail. |
| 002 | Drawers and shifts | [cash_drawers](#cash-drawers) | Physical drawer at the single store. |
| 002 | Drawers and shifts | [shifts](#shifts) | One live shift per operator and drawer through reconciliation. |
| 002 | Drawers and shifts | [cash_counts](#cash-counts) | Blind drawer declaration by currency and pass number. |
| 002 | Drawers and shifts | [shift_discrepancies](#shift-discrepancies) | Count review with separate currency deltas derived from a cash count. |
| 002 | Checkout and sales | [carts](#carts) | Walk-in transaction owned by an operator within a shift. Holds reserve nothing. |
| 002 | Checkout and sales | [cart_lines](#cart-lines) | Candidate sale items revalidated at checkout. |
| 002 | Checkout and sales | [discounts](#discounts) | A cart-level proposal tied to one cart version with finite approval lifetime. |
| 002 | Checkout and sales | [checkout_attempts](#checkout-attempts) | Idempotent checkout attempt including interrupted transactions. |
| 002 | Checkout and sales | [sales](#sales) | One completed transaction per cart with historical totals and conversion rate. |
| 002 | Checkout and sales | [sale_lines](#sale-lines) | Original quantity, price and allocated discount. Cost comes from the costed sale movement. |
| 002 | Checkout and sales | [sales_receipts](#sales-receipts) | One numbered original with immutable printable facts. |
| 002 | Checkout and sales | [receipt_copies](#receipt-copies) | Reprints preserve the original receipt number. |
| 002 | Settlement and reconciliation | [payments](#payments) | One settlement per positive sale. Unmatched funds can exist before a sale. |
| 002 | Settlement and reconciliation | [payment_reconciliations](#payment-reconciliations) | Investigation of confirmed funds without a completed sale. |
| 002 | Settlement and reconciliation | [payment_corrections](#payment-corrections) | Append-only payment method or currency correction without stock effects. |
| 002 | Settlement and reconciliation | [cash_movements](#cash-movements) | Signed physical cash in or out. Record tender and change separately. |
| 002 | Returns and reversals | [customer_returns](#customer-returns) | A request against one sale. Evaluate eligibility at submission time. |
| 002 | Returns and reversals | [customer_return_lines](#customer-return-lines) | Returned quantity by original line and condition. Defects are segregated. |
| 002 | Returns and reversals | [refunds](#refunds) | Actual funds paid against one approved customer return. |
| 002 | Returns and reversals | [sale_cancellations](#sale-cancellations) | One executed cancellation per sale. Prior attempts remain approval records. |
| 002 | Returns and reversals | [cancellation_lines](#cancellation-lines) | Quantity physically restored per cancelled line. |
| 002 | Returns and reversals | [exchanges](#exchanges) | Optional later link from a return to a distinct new sale. |
| 002 | Returns and reversals | [retail_effects](#retail-effects) | Exactly one typed sale, return or cancellation source for a retail posting. |

<a id="file-assets"></a>

## file_assets

**001 · Store and staff**  
Metadata for a private object, original or derived image.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `object_key` | `text` | No | — |
| `original_name` | `text` | No | — |
| `content_type` | `text` | No | — |
| `size_bytes` | `bigint` | No | — |
| `checksum` | `text` | No | — |
| `original_id` | `integer` | Yes | — |
| `uploaded_at` | `timestamptz` | No | `clock_timestamp()` |
| `uploaded_by` | `integer` | Yes | — |

### Keys and constraints

- `file_assets_check` · `CHECK (original_id IS DISTINCT FROM id)`
- `file_assets_size_bytes_check` · `CHECK (size_bytes >= 0)`
- `file_assets_original_id_fkey` · `FOREIGN KEY (original_id) REFERENCES file_assets(id)`
- `file_assets_uploaded_by_fkey` · `FOREIGN KEY (uploaded_by) REFERENCES employees(id)`
- `file_assets_pkey` · `PRIMARY KEY (id)`
- `file_assets_object_key_key` · `UNIQUE (object_key)`

### Additional indexes

- `CREATE INDEX idx_file_assets_original_id ON shelfwise.file_assets USING btree (original_id)`
- `CREATE INDEX idx_file_assets_uploaded_by ON shelfwise.file_assets USING btree (uploaded_by)`

<a id="store-profiles"></a>

## store_profiles

**001 · Store and staff**  
Singleton business profile and opening inventory cut-off.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `1` |
| `name_en` | `text` | No | — |
| `name_km` | `text` | No | — |
| `address` | `text` | Yes | — |
| `contact` | `text` | Yes | — |
| `business_hours` | `text` | Yes | — |
| `timezone` | `text` | No | `'Asia/Phnom_Penh'::text` |
| `default_locale` | `text` | No | `'km'::text` |
| `logo_id` | `integer` | Yes | — |
| `receipt_header` | `text` | Yes | — |
| `receipt_footer` | `text` | Yes | — |
| `trading_started_at` | `timestamptz` | Yes | — |

### Keys and constraints

- `store_profiles_default_locale_check` · `CHECK (default_locale = ANY (ARRAY['en'::text, 'km'::text]))`
- `store_profiles_id_check` · `CHECK (id = 1)`
- `store_profiles_timezone_check` · `CHECK (timezone = 'Asia/Phnom_Penh'::text)`
- `store_profiles_logo_id_fkey` · `FOREIGN KEY (logo_id) REFERENCES file_assets(id)`
- `store_profiles_pkey` · `PRIMARY KEY (id)`

### Additional indexes

- `CREATE INDEX idx_store_profiles_logo_id ON shelfwise.store_profiles USING btree (logo_id)`

<a id="employees"></a>

## employees

**001 · Store and staff**  
Attributable staff members including physical count helpers.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `employee_code` | `text` | No | — |
| `display_name` | `text` | No | — |
| `phone` | `text` | Yes | — |
| `email` | `text` | Yes | — |
| `locale` | `text` | No | `'km'::text` |
| `is_active` | `boolean` | No | `true` |
| `created_at` | `timestamptz` | No | `clock_timestamp()` |

### Keys and constraints

- `employees_display_name_check` · `CHECK (btrim(display_name) <> ''::text)`
- `employees_locale_check` · `CHECK (locale = ANY (ARRAY['en'::text, 'km'::text]))`
- `employees_pkey` · `PRIMARY KEY (id)`
- `employees_employee_code_key` · `UNIQUE (employee_code)`

<a id="staff-accounts"></a>

## staff_accounts

**001 · Store and staff**  
Optional individual identity and one fixed role. Credentials are deferred.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `employee_id` | `integer` | No | — |
| `username` | `text` | No | — |
| `role` | `text` | No | — |
| `status` | `text` | No | `'active'::text` |
| `created_at` | `timestamptz` | No | `clock_timestamp()` |

### Keys and constraints

- `staff_accounts_role_check` · `CHECK (role = ANY (ARRAY['admin'::text, 'manager'::text, 'cashier'::text]))`
- `staff_accounts_status_check` · `CHECK (status = ANY (ARRAY['active'::text, 'inactive'::text, 'locked'::text]))`
- `staff_accounts_username_check` · `CHECK (btrim(username) <> ''::text)`
- `staff_accounts_employee_id_fkey` · `FOREIGN KEY (employee_id) REFERENCES employees(id)`
- `staff_accounts_pkey` · `PRIMARY KEY (id)`
- `staff_accounts_employee_id_key` · `UNIQUE (employee_id)`

### Additional indexes

- `CREATE UNIQUE INDEX uq_accounts_username ON shelfwise.staff_accounts USING btree (lower(btrim(username)))`

<a id="exchange-rates"></a>

## exchange_rates

**001 · Store and staff**  
Historical KHR per USD rate. Record the rate actually used on transactions.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `khr_per_usd` | `numeric(16,6)` | No | — |
| `set_by` | `integer` | No | — |
| `effective_at` | `timestamptz` | No | `clock_timestamp()` |
| `ended_at` | `timestamptz` | Yes | — |

### Keys and constraints

- `exchange_rates_check` · `CHECK (ended_at IS NULL OR ended_at > effective_at)`
- `exchange_rates_khr_per_usd_check` · `CHECK (khr_per_usd <> 'NaN'::numeric)`
- `exchange_rates_khr_per_usd_check1` · `CHECK (khr_per_usd > 0::numeric)`
- `exchange_rates_set_by_fkey` · `FOREIGN KEY (set_by) REFERENCES employees(id)`
- `exchange_rates_pkey` · `PRIMARY KEY (id)`

### Additional indexes

- `CREATE INDEX idx_exchange_rates_set_by ON shelfwise.exchange_rates USING btree (set_by)`
- `CREATE UNIQUE INDEX uq_current_exchange ON shelfwise.exchange_rates USING btree ((true)) WHERE (ended_at IS NULL)`

### Triggers

- `fixed_rate` · BEFORE UPDATE · `EXECUTE FUNCTION reject_change()`

<a id="business-records"></a>

## business_records

**001 · Review and evidence**  
Durable document identity shared by approvals, evidence and audit events.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `reference` | `text` | No | — |
| `kind` | `text` | No | — |
| `created_by` | `integer` | No | — |
| `created_at` | `timestamptz` | No | `clock_timestamp()` |
| `version` | `integer` | No | `1` |

### Keys and constraints

- `business_records_kind_check` · `CHECK (btrim(kind) <> ''::text)`
- `business_records_reference_check` · `CHECK (btrim(reference) <> ''::text)`
- `business_records_version_check` · `CHECK (version > 0)`
- `business_records_created_by_fkey` · `FOREIGN KEY (created_by) REFERENCES employees(id)`
- `business_records_pkey` · `PRIMARY KEY (id)`
- `business_records_reference_key` · `UNIQUE (reference)`

### Additional indexes

- `CREATE INDEX idx_business_records_created_by ON shelfwise.business_records USING btree (created_by)`

<a id="attachments"></a>

## attachments

**001 · Review and evidence**  
A document can retain multiple files and uses for each file.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `record_id` | `integer` | No | — |
| `file_id` | `integer` | No | — |
| `purpose` | `text` | No | — |
| `linked_by` | `integer` | No | — |
| `linked_at` | `timestamptz` | No | `clock_timestamp()` |

### Keys and constraints

- `attachments_file_id_fkey` · `FOREIGN KEY (file_id) REFERENCES file_assets(id)`
- `attachments_linked_by_fkey` · `FOREIGN KEY (linked_by) REFERENCES employees(id)`
- `attachments_record_id_fkey` · `FOREIGN KEY (record_id) REFERENCES business_records(id)`
- `attachments_pkey` · `PRIMARY KEY (id)`
- `attachments_record_id_file_id_purpose_key` · `UNIQUE (record_id, file_id, purpose)`

### Additional indexes

- `CREATE INDEX idx_attachments_file_id ON shelfwise.attachments USING btree (file_id)`
- `CREATE INDEX idx_attachments_linked_by ON shelfwise.attachments USING btree (linked_by)`

<a id="approval-requests"></a>

## approval_requests

**001 · Review and evidence**  
One immutable proposal snapshot per subject version and action.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `record_id` | `integer` | No | — |
| `record_version` | `integer` | No | — |
| `action` | `text` | No | — |
| `requested_by` | `integer` | No | — |
| `reason` | `text` | No | — |
| `snapshot` | `jsonb` | No | — |
| `submitted_at` | `timestamptz` | No | `clock_timestamp()` |
| `expires_at` | `timestamptz` | Yes | — |
| `state` | `text` | No | `'pending'::text` |

### Keys and constraints

- `approval_requests_check` · `CHECK (expires_at IS NULL OR expires_at > submitted_at)`
- `approval_requests_record_version_check` · `CHECK (record_version > 0)`
- `approval_requests_snapshot_check` · `CHECK (jsonb_typeof(snapshot) = 'object'::text)`
- `approval_requests_state_check` · `CHECK (state = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text, 'withdrawn'::text, 'expired'::text, 'invalidated'::text, 'executed'::text]))`
- `approval_requests_record_id_fkey` · `FOREIGN KEY (record_id) REFERENCES business_records(id)`
- `approval_requests_requested_by_fkey` · `FOREIGN KEY (requested_by) REFERENCES employees(id)`
- `approval_requests_pkey` · `PRIMARY KEY (id)`
- `approval_requests_id_record_id_key` · `UNIQUE (id, record_id)`
- `approval_requests_record_id_record_version_action_key` · `UNIQUE (record_id, record_version, action)`

### Additional indexes

- `CREATE INDEX idx_approval_requests_requested_by ON shelfwise.approval_requests USING btree (requested_by)`
- `CREATE INDEX idx_review_queue ON shelfwise.approval_requests USING btree (state, submitted_at)`
- `CREATE UNIQUE INDEX uq_pending_action ON shelfwise.approval_requests USING btree (record_id, action) WHERE (state = 'pending'::text)`

### Triggers

- `fixed_proposal` · BEFORE UPDATE · `EXECUTE FUNCTION reject_change()`

<a id="review-decisions"></a>

## review_decisions

**001 · Review and evidence**  
A single final review on the exact submitted proposal.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `request_id` | `integer` | No | — |
| `reviewer_id` | `integer` | No | — |
| `outcome` | `text` | No | — |
| `reason` | `text` | Yes | — |
| `decided_at` | `timestamptz` | No | `clock_timestamp()` |

### Keys and constraints

- `review_decisions_check` · `CHECK (outcome = 'approved'::text OR NULLIF(btrim(reason), ''::text) IS NOT NULL)`
- `review_decisions_outcome_check` · `CHECK (outcome = ANY (ARRAY['approved'::text, 'rejected'::text]))`
- `review_decisions_request_id_fkey` · `FOREIGN KEY (request_id) REFERENCES approval_requests(id)`
- `review_decisions_reviewer_id_fkey` · `FOREIGN KEY (reviewer_id) REFERENCES employees(id)`
- `review_decisions_pkey` · `PRIMARY KEY (id)`
- `review_decisions_request_id_key` · `UNIQUE (request_id)`

### Additional indexes

- `CREATE INDEX idx_review_decisions_reviewer_id ON shelfwise.review_decisions USING btree (reviewer_id)`

### Triggers

- `immutable_review_decisions` · BEFORE DELETE, UPDATE · `EXECUTE FUNCTION reject_change()`
- `verify_review` · BEFORE INSERT · `EXECUTE FUNCTION check_review()`

<a id="executions"></a>

## executions

**001 · Review and evidence**  
Successful approved operation. A batch may have multiple resulting lines.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `request_id` | `integer` | No | — |
| `performed_by` | `integer` | No | — |
| `execution_key` | `text` | No | — |
| `executed_at` | `timestamptz` | No | `clock_timestamp()` |

### Keys and constraints

- `executions_performed_by_fkey` · `FOREIGN KEY (performed_by) REFERENCES employees(id)`
- `executions_request_id_fkey` · `FOREIGN KEY (request_id) REFERENCES approval_requests(id)`
- `executions_pkey` · `PRIMARY KEY (id)`
- `executions_execution_key_key` · `UNIQUE (execution_key)`
- `executions_request_id_key` · `UNIQUE (request_id)`

### Additional indexes

- `CREATE INDEX idx_executions_performed_by ON shelfwise.executions USING btree (performed_by)`

### Triggers

- `immutable_executions` · BEFORE DELETE, UPDATE · `EXECUTE FUNCTION reject_change()`
- `verify_execution` · BEFORE INSERT · `EXECUTE FUNCTION check_review()`

<a id="audit-events"></a>

## audit_events

**001 · Review and evidence**  
Append-only facts for staff or system actions, including failed attempts.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `record_id` | `integer` | Yes | — |
| `actor_id` | `integer` | Yes | — |
| `role_at_action` | `text` | Yes | — |
| `action` | `text` | No | — |
| `target_type` | `text` | No | — |
| `target_key` | `text` | No | — |
| `before_state` | `jsonb` | Yes | — |
| `after_state` | `jsonb` | Yes | — |
| `reason` | `text` | Yes | — |
| `logged_at` | `timestamptz` | No | `clock_timestamp()` |

### Keys and constraints

- `audit_events_actor_id_fkey` · `FOREIGN KEY (actor_id) REFERENCES employees(id)`
- `audit_events_record_id_fkey` · `FOREIGN KEY (record_id) REFERENCES business_records(id)`
- `audit_events_pkey` · `PRIMARY KEY (id)`

### Additional indexes

- `CREATE INDEX idx_audit_events_actor_id ON shelfwise.audit_events USING btree (actor_id)`
- `CREATE INDEX idx_audit_events_record_id ON shelfwise.audit_events USING btree (record_id)`
- `CREATE INDEX idx_audit_history ON shelfwise.audit_events USING btree (target_type, target_key, logged_at DESC)`

### Triggers

- `immutable_audit_events` · BEFORE DELETE, UPDATE · `EXECUTE FUNCTION reject_change()`

<a id="notifications"></a>

## notifications

**001 · Review and evidence**  
Durable messages keyed by event, including stock state transitions.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `event_key` | `text` | No | — |
| `record_id` | `integer` | Yes | — |
| `category` | `text` | No | — |
| `priority` | `text` | No | `'normal'::text` |
| `message_key` | `text` | No | — |
| `arguments` | `jsonb` | No | `'{}'::jsonb` |
| `created_at` | `timestamptz` | No | `clock_timestamp()` |

### Keys and constraints

- `notifications_priority_check` · `CHECK (priority = ANY (ARRAY['normal'::text, 'high'::text, 'urgent'::text]))`
- `notifications_record_id_fkey` · `FOREIGN KEY (record_id) REFERENCES business_records(id)`
- `notifications_pkey` · `PRIMARY KEY (id)`
- `notifications_event_key_key` · `UNIQUE (event_key)`

### Additional indexes

- `CREATE INDEX idx_notifications_record_id ON shelfwise.notifications USING btree (record_id)`

<a id="notification-recipients"></a>

## notification_recipients

**001 · Review and evidence**  
Independent employee read state for each notification.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `notification_id` | `integer` | No | — |
| `employee_id` | `integer` | No | — |
| `read_at` | `timestamptz` | Yes | — |

### Keys and constraints

- `notification_recipients_employee_id_fkey` · `FOREIGN KEY (employee_id) REFERENCES employees(id)`
- `notification_recipients_notification_id_fkey` · `FOREIGN KEY (notification_id) REFERENCES notifications(id)`
- `notification_recipients_pkey` · `PRIMARY KEY (id)`
- `notification_recipients_notification_id_employee_id_key` · `UNIQUE (notification_id, employee_id)`

### Additional indexes

- `CREATE INDEX idx_unread ON shelfwise.notification_recipients USING btree (employee_id, notification_id) WHERE (read_at IS NULL)`

<a id="categories"></a>

## categories

**001 · Catalog and pricing**  
One primary grouping per edition.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `name` | `text` | No | — |
| `is_active` | `boolean` | No | `true` |

### Keys and constraints

- `categories_name_check` · `CHECK (btrim(name) <> ''::text)`
- `categories_pkey` · `PRIMARY KEY (id)`

### Additional indexes

- `CREATE UNIQUE INDEX uq_category_name ON shelfwise.categories USING btree (lower(btrim(name)))`

<a id="authors"></a>

## authors

**001 · Catalog and pricing**  
Author identity. Names can coincide.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `name` | `text` | No | — |
| `is_active` | `boolean` | No | `true` |

### Keys and constraints

- `authors_name_check` · `CHECK (btrim(name) <> ''::text)`
- `authors_pkey` · `PRIMARY KEY (id)`

<a id="publishers"></a>

## publishers

**001 · Catalog and pricing**  
Optional publishing organization.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `name` | `text` | No | — |
| `is_active` | `boolean` | No | `true` |

### Keys and constraints

- `publishers_name_check` · `CHECK (btrim(name) <> ''::text)`
- `publishers_pkey` · `PRIMARY KEY (id)`

<a id="book-languages"></a>

## book_languages

**001 · Catalog and pricing**  
Publication language independent of the interface.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `name` | `text` | No | — |
| `is_active` | `boolean` | No | `true` |
| `code` | `text` | No | — |

### Keys and constraints

- `book_languages_name_check` · `CHECK (btrim(name) <> ''::text)`
- `book_languages_pkey` · `PRIMARY KEY (id)`
- `book_languages_code_key` · `UNIQUE (code)`

<a id="location-labels"></a>

## location_labels

**001 · Catalog and pricing**  
Shelf or storage search hint without a live quantity.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `name` | `text` | No | — |
| `is_active` | `boolean` | No | `true` |
| `area` | `text` | No | — |

### Keys and constraints

- `location_labels_area_check` · `CHECK (area = ANY (ARRAY['shelf'::text, 'storage'::text]))`
- `location_labels_name_check` · `CHECK (btrim(name) <> ''::text)`
- `location_labels_pkey` · `PRIMARY KEY (id)`
- `location_labels_area_name_key` · `UNIQUE (area, name)`

<a id="book-editions"></a>

## book_editions

**001 · Catalog and pricing**  
One stock identity per separately sold edition, format and language.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `book_code` | `text` | No | — |
| `title` | `text` | No | — |
| `isbn` | `text` | Yes | — |
| `category_id` | `integer` | No | — |
| `language_id` | `integer` | No | — |
| `publisher_id` | `integer` | Yes | — |
| `edition_label` | `text` | Yes | — |
| `book_format` | `text` | Yes | — |
| `publication_year` | `smallint` | Yes | — |
| `description` | `text` | Yes | — |
| `cover_id` | `integer` | Yes | — |
| `shelf_label_id` | `integer` | Yes | — |
| `storage_label_id` | `integer` | Yes | — |
| `minimum_qty` | `integer` | No | `5` |
| `status` | `text` | No | `'active'::text` |
| `created_at` | `timestamptz` | No | `clock_timestamp()` |
| `updated_at` | `timestamptz` | No | `clock_timestamp()` |

### Keys and constraints

- `book_editions_isbn_check` · `CHECK (isbn ~ '^([0-9]{9}[0-9X]&#124;[0-9]{13})$'::text)`
- `book_editions_minimum_qty_check` · `CHECK (minimum_qty >= 0)`
- `book_editions_publication_year_check` · `CHECK (publication_year >= 1 AND publication_year <= 9999)`
- `book_editions_status_check` · `CHECK (status = ANY (ARRAY['active'::text, 'inactive'::text, 'archived'::text]))`
- `book_editions_title_check` · `CHECK (btrim(title) <> ''::text)`
- `book_editions_category_id_fkey` · `FOREIGN KEY (category_id) REFERENCES categories(id)`
- `book_editions_cover_id_fkey` · `FOREIGN KEY (cover_id) REFERENCES file_assets(id)`
- `book_editions_language_id_fkey` · `FOREIGN KEY (language_id) REFERENCES book_languages(id)`
- `book_editions_publisher_id_fkey` · `FOREIGN KEY (publisher_id) REFERENCES publishers(id)`
- `book_editions_shelf_label_id_fkey` · `FOREIGN KEY (shelf_label_id) REFERENCES location_labels(id)`
- `book_editions_storage_label_id_fkey` · `FOREIGN KEY (storage_label_id) REFERENCES location_labels(id)`
- `book_editions_pkey` · `PRIMARY KEY (id)`
- `book_editions_book_code_key` · `UNIQUE (book_code)`
- `book_editions_isbn_key` · `UNIQUE (isbn)`

### Additional indexes

- `CREATE INDEX idx_book_editions_cover_id ON shelfwise.book_editions USING btree (cover_id)`
- `CREATE INDEX idx_book_editions_language_id ON shelfwise.book_editions USING btree (language_id)`
- `CREATE INDEX idx_book_editions_publisher_id ON shelfwise.book_editions USING btree (publisher_id)`
- `CREATE INDEX idx_book_editions_shelf_label_id ON shelfwise.book_editions USING btree (shelf_label_id)`
- `CREATE INDEX idx_book_editions_storage_label_id ON shelfwise.book_editions USING btree (storage_label_id)`
- `CREATE INDEX idx_books_catalog ON shelfwise.book_editions USING btree (category_id, language_id, status)`
- `CREATE INDEX idx_books_title ON shelfwise.book_editions USING btree (lower(title) text_pattern_ops)`

### Triggers

- `seed_balance` · AFTER INSERT · `EXECUTE FUNCTION create_balance()`
- `validate_edition` · BEFORE INSERT, UPDATE · `EXECUTE FUNCTION edition_check()`

<a id="edition-authors"></a>

## edition_authors

**001 · Catalog and pricing**  
Many-to-many authorship with display order.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `edition_id` | `integer` | No | — |
| `author_id` | `integer` | No | — |
| `credit_order` | `integer` | No | `1` |

### Keys and constraints

- `edition_authors_credit_order_check` · `CHECK (credit_order > 0)`
- `edition_authors_author_id_fkey` · `FOREIGN KEY (author_id) REFERENCES authors(id)`
- `edition_authors_edition_id_fkey` · `FOREIGN KEY (edition_id) REFERENCES book_editions(id)`
- `edition_authors_pkey` · `PRIMARY KEY (id)`
- `edition_authors_edition_id_author_id_key` · `UNIQUE (edition_id, author_id)`
- `edition_authors_edition_id_credit_order_key` · `UNIQUE (edition_id, credit_order)`

### Additional indexes

- `CREATE INDEX idx_edition_authors_author_id ON shelfwise.edition_authors USING btree (author_id)`

<a id="price-changes"></a>

## price_changes

**001 · Catalog and pricing**  
Proposed or direct selling price change with a reason.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `record_id` | `integer` | No | — |
| `edition_id` | `integer` | No | — |
| `proposed_usd` | `numeric(16,2)` | No | — |
| `reason` | `text` | No | — |
| `below_cost_confirmed` | `boolean` | No | `false` |
| `state` | `text` | No | `'draft'::text` |

### Keys and constraints

- `price_changes_proposed_usd_check` · `CHECK (proposed_usd <> 'NaN'::numeric)`
- `price_changes_proposed_usd_check1` · `CHECK (proposed_usd > 0::numeric)`
- `price_changes_state_check` · `CHECK (state = ANY (ARRAY['draft'::text, 'pending'::text, 'rejected'::text, 'withdrawn'::text, 'applied'::text]))`
- `price_changes_edition_id_fkey` · `FOREIGN KEY (edition_id) REFERENCES book_editions(id)`
- `price_changes_record_id_fkey` · `FOREIGN KEY (record_id) REFERENCES business_records(id)`
- `price_changes_pkey` · `PRIMARY KEY (id)`
- `price_changes_record_id_key` · `UNIQUE (record_id)`

### Additional indexes

- `CREATE UNIQUE INDEX uq_price_review ON shelfwise.price_changes USING btree (edition_id) WHERE (state = 'pending'::text)`

<a id="selling-prices"></a>

## selling_prices

**001 · Catalog and pricing**  
Approved USD price history, at most one current version per edition.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `edition_id` | `integer` | No | — |
| `source_id` | `integer` | No | — |
| `price_usd` | `numeric(16,2)` | No | — |
| `approved_by` | `integer` | No | — |
| `effective_at` | `timestamptz` | No | `clock_timestamp()` |
| `ended_at` | `timestamptz` | Yes | — |

### Keys and constraints

- `selling_prices_check` · `CHECK (ended_at IS NULL OR ended_at > effective_at)`
- `selling_prices_price_usd_check` · `CHECK (price_usd <> 'NaN'::numeric)`
- `selling_prices_price_usd_check1` · `CHECK (price_usd > 0::numeric)`
- `selling_prices_approved_by_fkey` · `FOREIGN KEY (approved_by) REFERENCES employees(id)`
- `selling_prices_edition_id_fkey` · `FOREIGN KEY (edition_id) REFERENCES book_editions(id)`
- `selling_prices_source_id_fkey` · `FOREIGN KEY (source_id) REFERENCES business_records(id)`
- `selling_prices_pkey` · `PRIMARY KEY (id)`
- `selling_prices_edition_id_effective_at_key` · `UNIQUE (edition_id, effective_at)`

### Additional indexes

- `CREATE INDEX idx_selling_prices_approved_by ON shelfwise.selling_prices USING btree (approved_by)`
- `CREATE INDEX idx_selling_prices_source_id ON shelfwise.selling_prices USING btree (source_id)`
- `CREATE UNIQUE INDEX uq_current_price ON shelfwise.selling_prices USING btree (edition_id) WHERE (ended_at IS NULL)`

### Triggers

- `fixed_price` · BEFORE UPDATE · `EXECUTE FUNCTION reject_change()`

<a id="import-batches"></a>

## import_batches

**001 · Opening inventory**  
Logical opening workbook submission across successive corrections.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `batch_ref` | `text` | No | — |
| `created_by` | `integer` | No | — |
| `setup_date` | `date` | No | — |
| `created_at` | `timestamptz` | No | `clock_timestamp()` |

### Keys and constraints

- `import_batches_created_by_fkey` · `FOREIGN KEY (created_by) REFERENCES employees(id)`
- `import_batches_pkey` · `PRIMARY KEY (id)`
- `import_batches_batch_ref_key` · `UNIQUE (batch_ref)`

### Additional indexes

- `CREATE INDEX idx_import_batches_created_by ON shelfwise.import_batches USING btree (created_by)`

<a id="import-versions"></a>

## import_versions

**001 · Opening inventory**  
File and validated preview bound to an exact approval target.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `record_id` | `integer` | No | — |
| `batch_id` | `integer` | No | — |
| `revision` | `integer` | No | — |
| `file_id` | `integer` | No | — |
| `preview_digest` | `text` | No | — |
| `state` | `text` | No | `'uploaded'::text` |
| `below_cost_confirmed` | `boolean` | No | `false` |
| `summary` | `jsonb` | Yes | — |

### Keys and constraints

- `import_versions_revision_check` · `CHECK (revision > 0)`
- `import_versions_state_check` · `CHECK (state = ANY (ARRAY['uploaded'::text, 'invalid'::text, 'validated'::text, 'rejected'::text, 'superseded'::text, 'committed'::text]))`
- `import_versions_batch_id_fkey` · `FOREIGN KEY (batch_id) REFERENCES import_batches(id)`
- `import_versions_file_id_fkey` · `FOREIGN KEY (file_id) REFERENCES file_assets(id)`
- `import_versions_record_id_fkey` · `FOREIGN KEY (record_id) REFERENCES business_records(id)`
- `import_versions_pkey` · `PRIMARY KEY (id)`
- `import_versions_batch_id_revision_key` · `UNIQUE (batch_id, revision)`
- `import_versions_record_id_key` · `UNIQUE (record_id)`

### Additional indexes

- `CREATE INDEX idx_import_versions_file_id ON shelfwise.import_versions USING btree (file_id)`
- `CREATE UNIQUE INDEX uq_import_commit ON shelfwise.import_versions USING btree (batch_id) WHERE (state = 'committed'::text)`

### Triggers

- `fixed_workbook` · BEFORE UPDATE · `EXECUTE FUNCTION reject_change()`
- `import_lifecycle` · BEFORE INSERT, UPDATE · `EXECUTE FUNCTION opening_guard()`

<a id="import-rows"></a>

## import_rows

**001 · Opening inventory**  
Staged workbook cells may be invalid until the whole version passes.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `version_id` | `integer` | No | — |
| `row_no` | `integer` | No | — |
| `raw_cells` | `jsonb` | No | — |
| `validated_values` | `jsonb` | Yes | — |

### Keys and constraints

- `import_rows_row_no_check` · `CHECK (row_no > 0)`
- `import_rows_version_id_fkey` · `FOREIGN KEY (version_id) REFERENCES import_versions(id)`
- `import_rows_pkey` · `PRIMARY KEY (id)`
- `import_rows_id_version_id_key` · `UNIQUE (id, version_id)`
- `import_rows_version_id_row_no_key` · `UNIQUE (version_id, row_no)`

### Triggers

- `immutable_import_rows` · BEFORE DELETE, UPDATE · `EXECUTE FUNCTION reject_change()`

<a id="validation-issues"></a>

## validation_issues

**001 · Opening inventory**  
Version or row level issue with repair advice.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `version_id` | `integer` | No | — |
| `row_id` | `integer` | Yes | — |
| `field_name` | `text` | Yes | — |
| `input_value` | `text` | Yes | — |
| `severity` | `text` | No | — |
| `message` | `text` | No | — |
| `suggestion` | `text` | Yes | — |

### Keys and constraints

- `validation_issues_severity_check` · `CHECK (severity = ANY (ARRAY['warning'::text, 'error'::text]))`
- `validation_issues_row_id_version_id_fkey` · `FOREIGN KEY (row_id, version_id) REFERENCES import_rows(id, version_id)`
- `validation_issues_version_id_fkey` · `FOREIGN KEY (version_id) REFERENCES import_versions(id)`
- `validation_issues_pkey` · `PRIMARY KEY (id)`

### Additional indexes

- `CREATE INDEX idx_validation_issues_version_id ON shelfwise.validation_issues USING btree (version_id)`

<a id="opening-entries"></a>

## opening_entries

**001 · Opening inventory**  
One initial declaration per edition, either manual or imported.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `record_id` | `integer` | No | — |
| `row_id` | `integer` | Yes | — |
| `edition_id` | `integer` | No | — |
| `quantity` | `integer` | No | — |
| `unit_cost` | `numeric(20,8)` | No | — |
| `authorized_by` | `integer` | No | — |
| `entered_at` | `timestamptz` | No | `clock_timestamp()` |

### Keys and constraints

- `opening_entries_quantity_check` · `CHECK (quantity >= 0)`
- `opening_entries_unit_cost_check` · `CHECK (unit_cost <> 'NaN'::numeric)`
- `opening_entries_unit_cost_check1` · `CHECK (unit_cost >= 0::numeric)`
- `opening_entries_authorized_by_fkey` · `FOREIGN KEY (authorized_by) REFERENCES employees(id)`
- `opening_entries_edition_id_fkey` · `FOREIGN KEY (edition_id) REFERENCES book_editions(id)`
- `opening_entries_record_id_fkey` · `FOREIGN KEY (record_id) REFERENCES business_records(id)`
- `opening_entries_row_id_fkey` · `FOREIGN KEY (row_id) REFERENCES import_rows(id)`
- `opening_entries_pkey` · `PRIMARY KEY (id)`
- `opening_entries_edition_id_key` · `UNIQUE (edition_id)`
- `opening_entries_row_id_key` · `UNIQUE (row_id)`

### Additional indexes

- `CREATE INDEX idx_opening_entries_authorized_by ON shelfwise.opening_entries USING btree (authorized_by)`
- `CREATE INDEX idx_opening_entries_record_id ON shelfwise.opening_entries USING btree (record_id)`

### Triggers

- `immutable_opening_entries` · BEFORE DELETE, UPDATE · `EXECUTE FUNCTION reject_change()`
- `incoming_opening` · AFTER INSERT · `EXECUTE FUNCTION post_incoming()`

<a id="suppliers"></a>

## suppliers

**001 · Purchasing and receiving**  
Sourcing organization with a permanent supplier code.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `supplier_code` | `text` | No | — |
| `name` | `text` | No | — |
| `contacts` | `text` | Yes | — |
| `address` | `text` | Yes | — |
| `notes` | `text` | Yes | — |
| `is_active` | `boolean` | No | `true` |

### Keys and constraints

- `suppliers_pkey` · `PRIMARY KEY (id)`
- `suppliers_supplier_code_key` · `UNIQUE (supplier_code)`

<a id="supplier-editions"></a>

## supplier_editions

**001 · Purchasing and receiving**  
Available sourcing links independent of order history.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `supplier_id` | `integer` | No | — |
| `edition_id` | `integer` | No | — |
| `supplier_sku` | `text` | Yes | — |
| `is_active` | `boolean` | No | `true` |

### Keys and constraints

- `supplier_editions_edition_id_fkey` · `FOREIGN KEY (edition_id) REFERENCES book_editions(id)`
- `supplier_editions_supplier_id_fkey` · `FOREIGN KEY (supplier_id) REFERENCES suppliers(id)`
- `supplier_editions_pkey` · `PRIMARY KEY (id)`
- `supplier_editions_supplier_id_edition_id_key` · `UNIQUE (supplier_id, edition_id)`

### Additional indexes

- `CREATE INDEX idx_supplier_editions_edition_id ON shelfwise.supplier_editions USING btree (edition_id)`

<a id="purchase-orders"></a>

## purchase_orders

**001 · Purchasing and receiving**  
One supplier per order. Approval snapshots preserve amended terms.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `record_id` | `integer` | No | — |
| `supplier_id` | `integer` | No | — |
| `state` | `text` | No | `'draft'::text` |
| `authorized_by` | `integer` | Yes | — |
| `ordered_at` | `timestamptz` | Yes | — |
| `quote_rate_id` | `integer` | Yes | — |
| `quote_khr` | `numeric(18,0)` | Yes | — |

### Keys and constraints

- `purchase_orders_check` · `CHECK ((state <> ALL (ARRAY['authorized'::text, 'ordered'::text, 'partial'::text, 'received'::text, 'closed'::text])) OR authorized_by IS NOT NULL)`
- `purchase_orders_check1` · `CHECK (quote_khr IS NULL OR quote_rate_id IS NOT NULL)`
- `purchase_orders_quote_khr_check` · `CHECK (quote_khr <> 'NaN'::numeric)`
- `purchase_orders_quote_khr_check1` · `CHECK (quote_khr >= 0::numeric)`
- `purchase_orders_state_check` · `CHECK (state = ANY (ARRAY['draft'::text, 'pending'::text, 'authorized'::text, 'rejected'::text, 'ordered'::text, 'partial'::text, 'received'::text, 'cancelled'::text, 'closed'::text]))`
- `purchase_orders_authorized_by_fkey` · `FOREIGN KEY (authorized_by) REFERENCES employees(id)`
- `purchase_orders_quote_rate_id_fkey` · `FOREIGN KEY (quote_rate_id) REFERENCES exchange_rates(id)`
- `purchase_orders_record_id_fkey` · `FOREIGN KEY (record_id) REFERENCES business_records(id)`
- `purchase_orders_supplier_id_fkey` · `FOREIGN KEY (supplier_id) REFERENCES suppliers(id)`
- `purchase_orders_pkey` · `PRIMARY KEY (id)`
- `purchase_orders_id_supplier_id_key` · `UNIQUE (id, supplier_id)`
- `purchase_orders_record_id_key` · `UNIQUE (record_id)`

### Additional indexes

- `CREATE INDEX idx_purchase_orders_authorized_by ON shelfwise.purchase_orders USING btree (authorized_by)`
- `CREATE INDEX idx_purchase_orders_quote_rate_id ON shelfwise.purchase_orders USING btree (quote_rate_id)`
- `CREATE INDEX idx_purchase_orders_supplier_id ON shelfwise.purchase_orders USING btree (supplier_id)`

### Triggers

- `fixed_received_order` · BEFORE UPDATE · `EXECUTE FUNCTION reject_change()`

<a id="order-lines"></a>

## order_lines

**001 · Purchasing and receiving**  
Authorized quantities and USD costs by edition.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `order_id` | `integer` | No | — |
| `edition_id` | `integer` | No | — |
| `quantity` | `integer` | No | — |
| `unit_cost` | `numeric(20,8)` | No | — |

### Keys and constraints

- `order_lines_quantity_check` · `CHECK (quantity > 0)`
- `order_lines_unit_cost_check` · `CHECK (unit_cost <> 'NaN'::numeric)`
- `order_lines_unit_cost_check1` · `CHECK (unit_cost >= 0::numeric)`
- `order_lines_edition_id_fkey` · `FOREIGN KEY (edition_id) REFERENCES book_editions(id)`
- `order_lines_order_id_fkey` · `FOREIGN KEY (order_id) REFERENCES purchase_orders(id)`
- `order_lines_pkey` · `PRIMARY KEY (id)`
- `order_lines_id_order_id_key` · `UNIQUE (id, order_id)`
- `order_lines_order_id_edition_id_key` · `UNIQUE (order_id, edition_id)`

### Additional indexes

- `CREATE INDEX idx_order_lines_edition_id ON shelfwise.order_lines USING btree (edition_id)`

### Triggers

- `fixed_order_line` · BEFORE UPDATE · `EXECUTE FUNCTION reject_change()`

<a id="order-closures"></a>

## order_closures

**001 · Purchasing and receiving**  
Authorized reduction in outstanding units without stock movement.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `record_id` | `integer` | No | — |
| `order_line_id` | `integer` | No | — |
| `quantity` | `integer` | No | — |
| `reason` | `text` | No | — |
| `authorized_by` | `integer` | No | — |
| `closed_at` | `timestamptz` | No | `clock_timestamp()` |

### Keys and constraints

- `order_closures_quantity_check` · `CHECK (quantity > 0)`
- `order_closures_authorized_by_fkey` · `FOREIGN KEY (authorized_by) REFERENCES employees(id)`
- `order_closures_order_line_id_fkey` · `FOREIGN KEY (order_line_id) REFERENCES order_lines(id)`
- `order_closures_record_id_fkey` · `FOREIGN KEY (record_id) REFERENCES business_records(id)`
- `order_closures_pkey` · `PRIMARY KEY (id)`
- `order_closures_record_id_order_line_id_key` · `UNIQUE (record_id, order_line_id)`

### Additional indexes

- `CREATE INDEX idx_order_closures_authorized_by ON shelfwise.order_closures USING btree (authorized_by)`
- `CREATE INDEX idx_order_closures_order_line_id ON shelfwise.order_closures USING btree (order_line_id)`

### Triggers

- `cap_closure` · BEFORE INSERT · `EXECUTE FUNCTION order_capacity()`
- `immutable_order_closures` · BEFORE DELETE, UPDATE · `EXECUTE FUNCTION reject_change()`

<a id="supplier-invoices"></a>

## supplier_invoices

**001 · Purchasing and receiving**  
Invoice evidence shared by receipts. No supplier settlement implied.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `supplier_id` | `integer` | No | — |
| `invoice_no` | `text` | No | — |
| `invoice_date` | `date` | No | — |
| `file_id` | `integer` | Yes | — |

### Keys and constraints

- `supplier_invoices_file_id_fkey` · `FOREIGN KEY (file_id) REFERENCES file_assets(id)`
- `supplier_invoices_supplier_id_fkey` · `FOREIGN KEY (supplier_id) REFERENCES suppliers(id)`
- `supplier_invoices_pkey` · `PRIMARY KEY (id)`
- `supplier_invoices_id_supplier_id_key` · `UNIQUE (id, supplier_id)`
- `supplier_invoices_supplier_id_invoice_no_key` · `UNIQUE (supplier_id, invoice_no)`

### Additional indexes

- `CREATE INDEX idx_supplier_invoices_file_id ON shelfwise.supplier_invoices USING btree (file_id)`

<a id="goods-receipts"></a>

## goods_receipts

**001 · Purchasing and receiving**  
Distinct delivery references allow partial and replacement deliveries.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `record_id` | `integer` | No | — |
| `supplier_id` | `integer` | No | — |
| `order_id` | `integer` | No | — |
| `invoice_id` | `integer` | No | — |
| `delivery_ref` | `text` | No | — |
| `received_by` | `integer` | No | — |
| `received_at` | `timestamptz` | No | `clock_timestamp()` |

### Keys and constraints

- `goods_receipts_invoice_id_supplier_id_fkey` · `FOREIGN KEY (invoice_id, supplier_id) REFERENCES supplier_invoices(id, supplier_id)`
- `goods_receipts_order_id_supplier_id_fkey` · `FOREIGN KEY (order_id, supplier_id) REFERENCES purchase_orders(id, supplier_id)`
- `goods_receipts_received_by_fkey` · `FOREIGN KEY (received_by) REFERENCES employees(id)`
- `goods_receipts_record_id_fkey` · `FOREIGN KEY (record_id) REFERENCES business_records(id)`
- `goods_receipts_supplier_id_fkey` · `FOREIGN KEY (supplier_id) REFERENCES suppliers(id)`
- `goods_receipts_pkey` · `PRIMARY KEY (id)`
- `goods_receipts_id_order_id_key` · `UNIQUE (id, order_id)`
- `goods_receipts_record_id_key` · `UNIQUE (record_id)`
- `goods_receipts_supplier_id_delivery_ref_key` · `UNIQUE (supplier_id, delivery_ref)`

### Additional indexes

- `CREATE INDEX idx_goods_receipts_received_by ON shelfwise.goods_receipts USING btree (received_by)`
- `CREATE INDEX idx_order_supplier_invoice ON shelfwise.goods_receipts USING btree (invoice_id, supplier_id)`

### Triggers

- `immutable_goods_receipts` · BEFORE DELETE, UPDATE · `EXECUTE FUNCTION reject_change()`

<a id="receipt-lines"></a>

## receipt_lines

**001 · Purchasing and receiving**  
Inspected quantities for one authorized order line within a delivery.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `receipt_id` | `integer` | No | — |
| `order_id` | `integer` | No | — |
| `order_line_id` | `integer` | No | — |
| `delivered` | `integer` | No | — |
| `accepted` | `integer` | No | — |
| `rejected` | `integer` | No | — |
| `unit_cost` | `numeric(20,8)` | No | — |
| `rejection_reason` | `text` | Yes | — |

### Keys and constraints

- `receipt_lines_accepted_check` · `CHECK (accepted >= 0)`
- `receipt_lines_check` · `CHECK ((accepted + rejected) = delivered)`
- `receipt_lines_check1` · `CHECK (rejected = 0 OR NULLIF(btrim(rejection_reason), ''::text) IS NOT NULL)`
- `receipt_lines_delivered_check` · `CHECK (delivered > 0)`
- `receipt_lines_rejected_check` · `CHECK (rejected >= 0)`
- `receipt_lines_unit_cost_check` · `CHECK (unit_cost <> 'NaN'::numeric)`
- `receipt_lines_unit_cost_check1` · `CHECK (unit_cost >= 0::numeric)`
- `receipt_lines_order_line_id_order_id_fkey` · `FOREIGN KEY (order_line_id, order_id) REFERENCES order_lines(id, order_id)`
- `receipt_lines_receipt_id_order_id_fkey` · `FOREIGN KEY (receipt_id, order_id) REFERENCES goods_receipts(id, order_id)`
- `receipt_lines_pkey` · `PRIMARY KEY (id)`
- `receipt_lines_receipt_id_order_line_id_key` · `UNIQUE (receipt_id, order_line_id)`

### Additional indexes

- `CREATE INDEX idx_receipt_lines_order ON shelfwise.receipt_lines USING btree (order_id)`

### Triggers

- `cap_receipt` · BEFORE INSERT · `EXECUTE FUNCTION order_capacity()`
- `immutable_receipt_lines` · BEFORE DELETE, UPDATE · `EXECUTE FUNCTION reject_change()`
- `incoming_goods` · AFTER INSERT · `EXECUTE FUNCTION post_incoming()`

<a id="rejection-actions"></a>

## rejection_actions

**001 · Purchasing and receiving**  
Follow-up history on refused units, separate from internal loss.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `receipt_line_id` | `integer` | No | — |
| `outcome` | `text` | No | — |
| `replacement_line_id` | `integer` | Yes | — |
| `quantity` | `integer` | No | — |
| `notes` | `text` | Yes | — |
| `actor_id` | `integer` | No | — |
| `recorded_at` | `timestamptz` | No | `clock_timestamp()` |

### Keys and constraints

- `rejection_actions_outcome_check` · `CHECK (outcome = ANY (ARRAY['reported'::text, 'returned'::text, 'replaced'::text, 'resolved'::text]))`
- `rejection_actions_quantity_check` · `CHECK (quantity > 0)`
- `rejection_actions_actor_id_fkey` · `FOREIGN KEY (actor_id) REFERENCES employees(id)`
- `rejection_actions_receipt_line_id_fkey` · `FOREIGN KEY (receipt_line_id) REFERENCES receipt_lines(id)`
- `rejection_actions_replacement_line_id_fkey` · `FOREIGN KEY (replacement_line_id) REFERENCES receipt_lines(id)`
- `rejection_actions_pkey` · `PRIMARY KEY (id)`

### Additional indexes

- `CREATE INDEX idx_rejection_actions_actor_id ON shelfwise.rejection_actions USING btree (actor_id)`
- `CREATE INDEX idx_rejection_actions_receipt_line_id ON shelfwise.rejection_actions USING btree (receipt_line_id)`
- `CREATE INDEX idx_rejection_actions_replacement_line_id ON shelfwise.rejection_actions USING btree (replacement_line_id)`

<a id="supplier-returns"></a>

## supplier_returns

**001 · Purchasing and receiving**  
Supplier return document and its authorization lifecycle.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `record_id` | `integer` | No | — |
| `supplier_id` | `integer` | No | — |
| `state` | `text` | No | `'draft'::text` |
| `authorized_by` | `integer` | Yes | — |
| `reason` | `text` | No | — |

### Keys and constraints

- `supplier_returns_check` · `CHECK ((state <> ALL (ARRAY['approved'::text, 'completed'::text])) OR authorized_by IS NOT NULL)`
- `supplier_returns_state_check` · `CHECK (state = ANY (ARRAY['draft'::text, 'pending'::text, 'approved'::text, 'rejected'::text, 'completed'::text, 'withdrawn'::text]))`
- `supplier_returns_authorized_by_fkey` · `FOREIGN KEY (authorized_by) REFERENCES employees(id)`
- `supplier_returns_record_id_fkey` · `FOREIGN KEY (record_id) REFERENCES business_records(id)`
- `supplier_returns_supplier_id_fkey` · `FOREIGN KEY (supplier_id) REFERENCES suppliers(id)`
- `supplier_returns_pkey` · `PRIMARY KEY (id)`
- `supplier_returns_record_id_key` · `UNIQUE (record_id)`

### Additional indexes

- `CREATE INDEX idx_supplier_returns_authorized_by ON shelfwise.supplier_returns USING btree (authorized_by)`
- `CREATE INDEX idx_supplier_returns_supplier_id ON shelfwise.supplier_returns USING btree (supplier_id)`

<a id="supplier-return-lines"></a>

## supplier_return_lines

**001 · Purchasing and receiving**  
Physical return source. Only previously accepted, undeducted units affect stock.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `return_id` | `integer` | No | — |
| `receipt_line_id` | `integer` | No | — |
| `origin` | `text` | No | — |
| `quantity` | `integer` | No | — |
| `damage_case_id` | `integer` | Yes | — |

### Keys and constraints

- `supplier_return_lines_check` · `CHECK ((origin = 'written_off'::text) = (damage_case_id IS NOT NULL))`
- `supplier_return_lines_origin_check` · `CHECK (origin = ANY (ARRAY['accepted'::text, 'rejected'::text, 'written_off'::text]))`
- `supplier_return_lines_quantity_check` · `CHECK (quantity > 0)`
- `supplier_return_lines_damage_case_id_fkey` · `FOREIGN KEY (damage_case_id) REFERENCES inventory_cases(id)`
- `supplier_return_lines_receipt_line_id_fkey` · `FOREIGN KEY (receipt_line_id) REFERENCES receipt_lines(id)`
- `supplier_return_lines_return_id_fkey` · `FOREIGN KEY (return_id) REFERENCES supplier_returns(id)`
- `supplier_return_lines_pkey` · `PRIMARY KEY (id)`
- `supplier_return_lines_return_id_receipt_line_id_origin_key` · `UNIQUE (return_id, receipt_line_id, origin)`

### Additional indexes

- `CREATE INDEX idx_supplier_return_damage ON shelfwise.supplier_return_lines USING btree (damage_case_id)`
- `CREATE INDEX idx_supplier_return_lines_receipt_line_id ON shelfwise.supplier_return_lines USING btree (receipt_line_id)`

### Triggers

- `immutable_supplier_return_lines` · BEFORE DELETE, UPDATE · `EXECUTE FUNCTION reject_change()`

<a id="count-sessions"></a>

## count_sessions

**001 · Physical counts**  
Full count scope and pause. Unresolved review prevents another full session.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `record_id` | `integer` | No | — |
| `name` | `text` | No | — |
| `scope` | `text` | No | `'full'::text` |
| `state` | `text` | No | `'draft'::text` |
| `planned_at` | `timestamptz` | Yes | — |
| `started_at` | `timestamptz` | Yes | — |
| `released_at` | `timestamptz` | Yes | — |
| `ended_at` | `timestamptz` | Yes | — |
| `reviewer_id` | `integer` | Yes | — |
| `notes` | `text` | Yes | — |
| `cancel_reason` | `text` | Yes | — |

### Keys and constraints

- `count_sessions_check` · `CHECK ((state = ANY (ARRAY['draft'::text, 'scheduled'::text, 'cancelled'::text])) OR started_at IS NOT NULL)`
- `count_sessions_check1` · `CHECK ((state = ANY (ARRAY['completed'::text, 'cancelled'::text])) = (ended_at IS NOT NULL))`
- `count_sessions_check2` · `CHECK (state <> 'cancelled'::text OR NULLIF(btrim(cancel_reason), ''::text) IS NOT NULL)`
- `count_sessions_check3` · `CHECK (released_at IS NULL OR released_at >= started_at)`
- `count_sessions_check4` · `CHECK ((state <> ALL (ARRAY['counting'::text, 'submitted'::text, 'recount'::text])) OR released_at IS NULL)`
- `count_sessions_scope_check` · `CHECK (scope = 'full'::text)`
- `count_sessions_state_check` · `CHECK (state = ANY (ARRAY['draft'::text, 'scheduled'::text, 'counting'::text, 'submitted'::text, 'recount'::text, 'review'::text, 'pending'::text, 'completed'::text, 'cancelled'::text]))`
- `count_sessions_record_id_fkey` · `FOREIGN KEY (record_id) REFERENCES business_records(id)`
- `count_sessions_reviewer_id_fkey` · `FOREIGN KEY (reviewer_id) REFERENCES employees(id)`
- `count_sessions_pkey` · `PRIMARY KEY (id)`
- `count_sessions_record_id_key` · `UNIQUE (record_id)`

### Additional indexes

- `CREATE INDEX idx_count_sessions_reviewer_id ON shelfwise.count_sessions USING btree (reviewer_id)`
- `CREATE UNIQUE INDEX uq_one_full_count ON shelfwise.count_sessions USING btree ((true)) WHERE (state = ANY (ARRAY['counting'::text, 'submitted'::text, 'recount'::text, 'review'::text, 'pending'::text]))`

### Triggers

- `count_lifecycle` · BEFORE INSERT, UPDATE · `EXECUTE FUNCTION guard_session()`

<a id="count-participants"></a>

## count_participants

**001 · Physical counts**  
Operator history and helpers. Only one open operator interval.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `session_id` | `integer` | No | — |
| `employee_id` | `integer` | Yes | — |
| `helper_name` | `text` | Yes | — |
| `duty` | `text` | No | — |
| `assigned_by` | `integer` | No | — |
| `assigned_at` | `timestamptz` | No | `clock_timestamp()` |
| `ended_at` | `timestamptz` | Yes | — |

### Keys and constraints

- `count_participants_check` · `CHECK (employee_id IS NOT NULL OR duty = 'helper'::text AND NULLIF(btrim(helper_name), ''::text) IS NOT NULL)`
- `count_participants_check1` · `CHECK (ended_at IS NULL OR ended_at >= assigned_at)`
- `count_participants_duty_check` · `CHECK (duty = ANY (ARRAY['operator'::text, 'helper'::text]))`
- `count_participants_assigned_by_fkey` · `FOREIGN KEY (assigned_by) REFERENCES employees(id)`
- `count_participants_employee_id_fkey` · `FOREIGN KEY (employee_id) REFERENCES employees(id)`
- `count_participants_session_id_fkey` · `FOREIGN KEY (session_id) REFERENCES count_sessions(id)`
- `count_participants_pkey` · `PRIMARY KEY (id)`

### Additional indexes

- `CREATE INDEX idx_count_participants_assigned_by ON shelfwise.count_participants USING btree (assigned_by)`
- `CREATE INDEX idx_count_participants_employee_id ON shelfwise.count_participants USING btree (employee_id)`
- `CREATE UNIQUE INDEX uq_active_counter ON shelfwise.count_participants USING btree (session_id) WHERE ((duty = 'operator'::text) AND (ended_at IS NULL))`

### Triggers

- `counter_role` · BEFORE INSERT, UPDATE · `EXECUTE FUNCTION validate_counter()`

<a id="count-lines"></a>

## count_lines

**001 · Physical counts**  
Immutable snapshot per edition with separate held and expected free units.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `session_id` | `integer` | No | — |
| `edition_id` | `integer` | No | — |
| `expected_qty` | `integer` | No | — |
| `held_qty` | `integer` | No | `0` |
| `book_code` | `text` | No | — |
| `title` | `text` | No | — |
| `shelf_label` | `text` | Yes | — |
| `storage_label` | `text` | Yes | — |
| `balance_version` | `bigint` | No | — |
| `snapshot_at` | `timestamptz` | No | `clock_timestamp()` |

### Keys and constraints

- `count_lines_balance_version_check` · `CHECK (balance_version >= 0)`
- `count_lines_expected_qty_check` · `CHECK (expected_qty >= 0)`
- `count_lines_held_qty_check` · `CHECK (held_qty >= 0)`
- `count_lines_edition_id_fkey` · `FOREIGN KEY (edition_id) REFERENCES book_editions(id)`
- `count_lines_session_id_fkey` · `FOREIGN KEY (session_id) REFERENCES count_sessions(id)`
- `count_lines_pkey` · `PRIMARY KEY (id)`
- `count_lines_id_edition_id_key` · `UNIQUE (id, edition_id)`
- `count_lines_id_session_id_key` · `UNIQUE (id, session_id)`
- `count_lines_session_id_edition_id_key` · `UNIQUE (session_id, edition_id)`

### Additional indexes

- `CREATE INDEX idx_count_lines_edition_id ON shelfwise.count_lines USING btree (edition_id)`

### Triggers

- `immutable_count_lines` · BEFORE DELETE, UPDATE · `EXECUTE FUNCTION reject_change()`

<a id="count-passes"></a>

## count_passes

**001 · Physical counts**  
A first pass or subsequent blind recount within a count.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `session_id` | `integer` | No | — |
| `pass_no` | `integer` | No | — |
| `started_at` | `timestamptz` | No | `clock_timestamp()` |
| `submitted_at` | `timestamptz` | Yes | — |
| `submitted_by` | `integer` | Yes | — |

### Keys and constraints

- `count_passes_check` · `CHECK ((submitted_at IS NULL) = (submitted_by IS NULL))`
- `count_passes_check1` · `CHECK (submitted_at IS NULL OR submitted_at >= started_at)`
- `count_passes_pass_no_check` · `CHECK (pass_no >= 1)`
- `count_passes_session_id_fkey` · `FOREIGN KEY (session_id) REFERENCES count_sessions(id)`
- `count_passes_submitted_by_fkey` · `FOREIGN KEY (submitted_by) REFERENCES employees(id)`
- `count_passes_pkey` · `PRIMARY KEY (id)`
- `count_passes_id_session_id_key` · `UNIQUE (id, session_id)`
- `count_passes_session_id_pass_no_key` · `UNIQUE (session_id, pass_no)`

### Additional indexes

- `CREATE INDEX idx_count_passes_submitted_by ON shelfwise.count_passes USING btree (submitted_by)`
- `CREATE UNIQUE INDEX uq_count_pass_open ON shelfwise.count_passes USING btree (session_id) WHERE (submitted_at IS NULL)`

### Triggers

- `verify_submission` · BEFORE INSERT, UPDATE · `EXECUTE FUNCTION close_pass()`

<a id="count-entries"></a>

## count_entries

**001 · Physical counts**  
Append-only autosave revisions. A null observation is different from zero.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `session_id` | `integer` | No | — |
| `line_id` | `integer` | No | — |
| `pass_id` | `integer` | No | — |
| `revision` | `integer` | No | — |
| `shelf_qty` | `integer` | Yes | — |
| `storage_qty` | `integer` | Yes | — |
| `physical_qty` | `bigint` | Yes | `generated ((shelf_qty)::bigint + storage_qty)` |
| `entered_by` | `integer` | No | — |
| `physical_counter` | `text` | Yes | — |
| `saved_at` | `timestamptz` | No | `clock_timestamp()` |

### Keys and constraints

- `count_entries_revision_check` · `CHECK (revision > 0)`
- `count_entries_shelf_qty_check` · `CHECK (shelf_qty >= 0)`
- `count_entries_storage_qty_check` · `CHECK (storage_qty >= 0)`
- `count_entries_entered_by_fkey` · `FOREIGN KEY (entered_by) REFERENCES employees(id)`
- `count_entries_line_id_session_id_fkey` · `FOREIGN KEY (line_id, session_id) REFERENCES count_lines(id, session_id)`
- `count_entries_pass_id_session_id_fkey` · `FOREIGN KEY (pass_id, session_id) REFERENCES count_passes(id, session_id)`
- `count_entries_session_id_fkey` · `FOREIGN KEY (session_id) REFERENCES count_sessions(id)`
- `count_entries_pkey` · `PRIMARY KEY (id)`
- `count_entries_id_line_id_key` · `UNIQUE (id, line_id)`
- `count_entries_line_id_pass_id_revision_key` · `UNIQUE (line_id, pass_id, revision)`

### Additional indexes

- `CREATE INDEX idx_count_entries_entered_by ON shelfwise.count_entries USING btree (entered_by)`
- `CREATE INDEX idx_count_entries_session_id ON shelfwise.count_entries USING btree (session_id)`

### Triggers

- `check_count_entry` · BEFORE INSERT · `EXECUTE FUNCTION verify_entry()`
- `immutable_count_entries` · BEFORE DELETE, UPDATE · `EXECUTE FUNCTION reject_change()`

<a id="discrepancies"></a>

## discrepancies

**001 · Physical counts**  
One historical variance case per count line, including resolved recounts.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `record_id` | `integer` | No | — |
| `line_id` | `integer` | No | — |
| `first_entry_id` | `integer` | No | — |
| `verified_entry_id` | `integer` | Yes | — |
| `state` | `text` | No | `'recount'::text` |
| `resolved_by` | `integer` | Yes | — |
| `resolution` | `text` | Yes | — |
| `resolved_at` | `timestamptz` | Yes | — |

### Keys and constraints

- `discrepancies_check` · `CHECK (verified_entry_id IS DISTINCT FROM first_entry_id)`
- `discrepancies_check1` · `CHECK (state <> 'resolved'::text OR resolved_at IS NOT NULL AND resolution IS NOT NULL AND resolved_by IS NOT NULL)`
- `discrepancies_state_check` · `CHECK (state = ANY (ARRAY['recount'::text, 'investigating'::text, 'pending'::text, 'resolved'::text]))`
- `discrepancies_first_entry_id_line_id_fkey` · `FOREIGN KEY (first_entry_id, line_id) REFERENCES count_entries(id, line_id)`
- `discrepancies_line_id_fkey` · `FOREIGN KEY (line_id) REFERENCES count_lines(id)`
- `discrepancies_record_id_fkey` · `FOREIGN KEY (record_id) REFERENCES business_records(id)`
- `discrepancies_resolved_by_fkey` · `FOREIGN KEY (resolved_by) REFERENCES employees(id)`
- `discrepancies_verified_entry_id_line_id_fkey` · `FOREIGN KEY (verified_entry_id, line_id) REFERENCES count_entries(id, line_id)`
- `discrepancies_pkey` · `PRIMARY KEY (id)`
- `discrepancies_line_id_key` · `UNIQUE (line_id)`
- `discrepancies_record_id_key` · `UNIQUE (record_id)`

### Additional indexes

- `CREATE INDEX idx_discrepancies_resolved_by ON shelfwise.discrepancies USING btree (resolved_by)`

### Triggers

- `require_recount` · BEFORE INSERT, UPDATE · `EXECUTE FUNCTION check_variance()`

<a id="investigations"></a>

## investigations

**001 · Physical counts**  
Repeat findings for a count case or a stand-alone book investigation.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `record_id` | `integer` | No | — |
| `edition_id` | `integer` | No | — |
| `discrepancy_id` | `integer` | Yes | — |
| `finding` | `text` | No | — |
| `notes` | `text` | No | — |
| `actor_id` | `integer` | No | — |
| `recorded_at` | `timestamptz` | No | `clock_timestamp()` |
| `correction_id` | `integer` | Yes | — |

### Keys and constraints

- `investigations_finding_check` · `CHECK (finding = ANY (ARRAY['count_error'::text, 'source_error'::text, 'misplacement'::text, 'damage'::text, 'missing'::text, 'theft'::text, 'unknown'::text, 'other'::text]))`
- `investigations_actor_id_fkey` · `FOREIGN KEY (actor_id) REFERENCES employees(id)`
- `investigations_correction_id_fkey` · `FOREIGN KEY (correction_id) REFERENCES stock_movements(id)`
- `investigations_discrepancy_id_fkey` · `FOREIGN KEY (discrepancy_id) REFERENCES discrepancies(id)`
- `investigations_edition_id_fkey` · `FOREIGN KEY (edition_id) REFERENCES book_editions(id)`
- `investigations_record_id_fkey` · `FOREIGN KEY (record_id) REFERENCES business_records(id)`
- `investigations_pkey` · `PRIMARY KEY (id)`

### Additional indexes

- `CREATE INDEX idx_investigations_actor_id ON shelfwise.investigations USING btree (actor_id)`
- `CREATE INDEX idx_investigations_correction ON shelfwise.investigations USING btree (correction_id)`
- `CREATE INDEX idx_investigations_discrepancy_id ON shelfwise.investigations USING btree (discrepancy_id)`
- `CREATE INDEX idx_investigations_edition_id ON shelfwise.investigations USING btree (edition_id)`
- `CREATE INDEX idx_investigations_record_id ON shelfwise.investigations USING btree (record_id)`

### Triggers

- `investigation_edition` · BEFORE INSERT, UPDATE · `EXECUTE FUNCTION check_case_link()`

<a id="sale-restrictions"></a>

## sale_restrictions

**001 · Physical counts**  
Title-level sales block linked to a verified shortage.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `edition_id` | `integer` | No | — |
| `discrepancy_id` | `integer` | No | — |
| `started_at` | `timestamptz` | No | `clock_timestamp()` |
| `lifted_at` | `timestamptz` | Yes | — |
| `lifted_by` | `integer` | Yes | — |

### Keys and constraints

- `sale_restrictions_check` · `CHECK ((lifted_at IS NULL) = (lifted_by IS NULL))`
- `sale_restrictions_check1` · `CHECK (lifted_at IS NULL OR lifted_at >= started_at)`
- `sale_restrictions_discrepancy_id_fkey` · `FOREIGN KEY (discrepancy_id) REFERENCES discrepancies(id)`
- `sale_restrictions_edition_id_fkey` · `FOREIGN KEY (edition_id) REFERENCES book_editions(id)`
- `sale_restrictions_lifted_by_fkey` · `FOREIGN KEY (lifted_by) REFERENCES employees(id)`
- `sale_restrictions_pkey` · `PRIMARY KEY (id)`
- `sale_restrictions_discrepancy_id_key` · `UNIQUE (discrepancy_id)`

### Additional indexes

- `CREATE INDEX idx_sale_restrictions_edition_id ON shelfwise.sale_restrictions USING btree (edition_id)`
- `CREATE INDEX idx_sale_restrictions_lifted_by ON shelfwise.sale_restrictions USING btree (lifted_by)`

### Triggers

- `restriction_edition` · BEFORE INSERT, UPDATE · `EXECUTE FUNCTION check_case_link()`

<a id="damage-incidents"></a>

## damage_incidents

**001 · Damage, corrections and recovery**  
Group related reports for quantity and carrying-cost limits.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `record_id` | `integer` | No | — |
| `description` | `text` | No | — |
| `occurred_at` | `timestamptz` | No | — |

### Keys and constraints

- `damage_incidents_record_id_fkey` · `FOREIGN KEY (record_id) REFERENCES business_records(id)`
- `damage_incidents_pkey` · `PRIMARY KEY (id)`
- `damage_incidents_record_id_key` · `UNIQUE (record_id)`

<a id="inventory-cases"></a>

## inventory_cases

**001 · Damage, corrections and recovery**  
One edition per damage, loss, recovery, restoration or adjustment case.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `record_id` | `integer` | No | — |
| `edition_id` | `integer` | No | — |
| `kind` | `text` | No | — |
| `delta` | `integer` | No | — |
| `unit_cost` | `numeric(20,8)` | No | — |
| `incident_id` | `integer` | Yes | — |
| `original_case_id` | `integer` | Yes | — |
| `discrepancy_id` | `integer` | Yes | — |
| `source_receipt_line_id` | `integer` | Yes | — |
| `reason` | `text` | No | — |
| `description` | `text` | No | — |
| `discovery_location` | `text` | Yes | — |
| `item_condition` | `text` | Yes | — |
| `reported_by` | `integer` | No | — |
| `occurred_at` | `timestamptz` | No | — |
| `reported_at` | `timestamptz` | No | `clock_timestamp()` |
| `state` | `text` | No | `'draft'::text` |
| `authorized_by` | `integer` | Yes | — |

### Keys and constraints

- `inventory_cases_check` · `CHECK (occurred_at <= reported_at)`
- `inventory_cases_check1` · `CHECK ((kind = 'damage'::text) = (incident_id IS NOT NULL))`
- `inventory_cases_check2` · `CHECK ((kind <> ALL (ARRAY['damage'::text, 'loss'::text])) OR delta < 0)`
- `inventory_cases_check3` · `CHECK ((kind <> ALL (ARRAY['recovery'::text, 'restoration'::text])) OR delta > 0 AND original_case_id IS NOT NULL)`
- `inventory_cases_check4` · `CHECK (kind <> 'recovery'::text OR discovery_location IS NOT NULL AND item_condition IS NOT NULL)`
- `inventory_cases_check5` · `CHECK (original_case_id IS DISTINCT FROM id)`
- `inventory_cases_check6` · `CHECK ((state <> ALL (ARRAY['approved'::text, 'posted'::text])) OR authorized_by IS NOT NULL)`
- `inventory_cases_delta_check` · `CHECK (delta <> 0)`
- `inventory_cases_kind_check` · `CHECK (kind = ANY (ARRAY['damage'::text, 'loss'::text, 'recovery'::text, 'restoration'::text, 'adjustment'::text, 'correction'::text]))`
- `inventory_cases_reason_check` · `CHECK (btrim(reason) <> ''::text)`
- `inventory_cases_state_check` · `CHECK (state = ANY (ARRAY['draft'::text, 'pending'::text, 'approved'::text, 'rejected'::text, 'withdrawn'::text, 'posted'::text]))`
- `inventory_cases_unit_cost_check` · `CHECK (unit_cost <> 'NaN'::numeric)`
- `inventory_cases_unit_cost_check1` · `CHECK (unit_cost >= 0::numeric)`
- `inventory_cases_authorized_by_fkey` · `FOREIGN KEY (authorized_by) REFERENCES employees(id)`
- `inventory_cases_discrepancy_id_fkey` · `FOREIGN KEY (discrepancy_id) REFERENCES discrepancies(id)`
- `inventory_cases_edition_id_fkey` · `FOREIGN KEY (edition_id) REFERENCES book_editions(id)`
- `inventory_cases_incident_id_fkey` · `FOREIGN KEY (incident_id) REFERENCES damage_incidents(id)`
- `inventory_cases_original_case_id_fkey` · `FOREIGN KEY (original_case_id) REFERENCES inventory_cases(id)`
- `inventory_cases_record_id_fkey` · `FOREIGN KEY (record_id) REFERENCES business_records(id)`
- `inventory_cases_reported_by_fkey` · `FOREIGN KEY (reported_by) REFERENCES employees(id)`
- `inventory_cases_source_receipt_line_id_fkey` · `FOREIGN KEY (source_receipt_line_id) REFERENCES receipt_lines(id)`
- `inventory_cases_pkey` · `PRIMARY KEY (id)`
- `inventory_cases_id_edition_id_key` · `UNIQUE (id, edition_id)`
- `inventory_cases_record_id_key` · `UNIQUE (record_id)`

### Additional indexes

- `CREATE INDEX idx_case_review ON shelfwise.inventory_cases USING btree (state, reported_at)`
- `CREATE INDEX idx_inventory_cases_authorized_by ON shelfwise.inventory_cases USING btree (authorized_by)`
- `CREATE INDEX idx_inventory_cases_edition_id ON shelfwise.inventory_cases USING btree (edition_id)`
- `CREATE INDEX idx_inventory_cases_incident_id ON shelfwise.inventory_cases USING btree (incident_id)`
- `CREATE INDEX idx_inventory_cases_original_case_id ON shelfwise.inventory_cases USING btree (original_case_id)`
- `CREATE INDEX idx_inventory_cases_reported_by ON shelfwise.inventory_cases USING btree (reported_by)`
- `CREATE INDEX idx_inventory_cases_source_receipt_line_id ON shelfwise.inventory_cases USING btree (source_receipt_line_id)`
- `CREATE UNIQUE INDEX uq_applied_variance ON shelfwise.inventory_cases USING btree (discrepancy_id) WHERE ((discrepancy_id IS NOT NULL) AND (state = 'posted'::text) AND (kind = ANY (ARRAY['loss'::text, 'adjustment'::text])))`

### Triggers

- `case_edition` · BEFORE INSERT, UPDATE · `EXECUTE FUNCTION check_case_link()`
- `fixed_stock_case` · BEFORE UPDATE · `EXECUTE FUNCTION reject_change()`
- `protect_posted_case` · BEFORE DELETE, UPDATE · `EXECUTE FUNCTION reject_change()`
- `reserve_on_report` · AFTER INSERT, UPDATE · `EXECUTE FUNCTION reserve_damage()`

<a id="damage-dispositions"></a>

## damage_dispositions

**001 · Damage, corrections and recovery**  
Inspection and physical handling after damage. Disposal never reposts loss.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `case_id` | `integer` | No | — |
| `action` | `text` | No | — |
| `quantity` | `integer` | No | — |
| `reason` | `text` | No | — |
| `actor_id` | `integer` | No | — |
| `recorded_at` | `timestamptz` | No | `clock_timestamp()` |

### Keys and constraints

- `damage_dispositions_action_check` · `CHECK (action = ANY (ARRAY['inspected'::text, 'cleared'::text, 'returned'::text, 'written_off'::text, 'restored'::text, 'segregated'::text]))`
- `damage_dispositions_quantity_check` · `CHECK (quantity > 0)`
- `damage_dispositions_actor_id_fkey` · `FOREIGN KEY (actor_id) REFERENCES employees(id)`
- `damage_dispositions_case_id_fkey` · `FOREIGN KEY (case_id) REFERENCES inventory_cases(id)`
- `damage_dispositions_pkey` · `PRIMARY KEY (id)`

### Additional indexes

- `CREATE INDEX idx_damage_dispositions_actor_id ON shelfwise.damage_dispositions USING btree (actor_id)`
- `CREATE INDEX idx_damage_dispositions_case_id ON shelfwise.damage_dispositions USING btree (case_id)`

### Triggers

- `immutable_damage_dispositions` · BEFORE DELETE, UPDATE · `EXECUTE FUNCTION reject_change()`

<a id="stock-holds"></a>

## stock_holds

**001 · Damage, corrections and recovery**  
One damage reservation per report with one terminal release or consumption.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `case_id` | `integer` | No | — |
| `edition_id` | `integer` | No | — |
| `quantity` | `integer` | No | — |
| `state` | `text` | No | `'active'::text` |
| `placed_at` | `timestamptz` | No | `clock_timestamp()` |
| `ended_at` | `timestamptz` | Yes | — |
| `ended_by` | `integer` | Yes | — |

### Keys and constraints

- `stock_holds_check` · `CHECK ((state = 'active'::text) = (ended_at IS NULL))`
- `stock_holds_check1` · `CHECK ((state = 'active'::text) = (ended_by IS NULL))`
- `stock_holds_check2` · `CHECK (ended_at IS NULL OR ended_at >= placed_at)`
- `stock_holds_quantity_check` · `CHECK (quantity > 0)`
- `stock_holds_state_check` · `CHECK (state = ANY (ARRAY['active'::text, 'released'::text, 'consumed'::text]))`
- `stock_holds_case_id_edition_id_fkey` · `FOREIGN KEY (case_id, edition_id) REFERENCES inventory_cases(id, edition_id)`
- `stock_holds_edition_id_fkey` · `FOREIGN KEY (edition_id) REFERENCES book_editions(id)`
- `stock_holds_ended_by_fkey` · `FOREIGN KEY (ended_by) REFERENCES employees(id)`
- `stock_holds_pkey` · `PRIMARY KEY (id)`
- `stock_holds_case_id_key` · `UNIQUE (case_id)`

### Additional indexes

- `CREATE INDEX idx_stock_holds_edition_id ON shelfwise.stock_holds USING btree (edition_id)`
- `CREATE INDEX idx_stock_holds_ended_by ON shelfwise.stock_holds USING btree (ended_by)`

### Triggers

- `apply_hold` · BEFORE INSERT, UPDATE · `EXECUTE FUNCTION change_hold()`
- `prevent_hold_delete` · BEFORE DELETE · `EXECUTE FUNCTION reject_change()`

<a id="stock-balances"></a>

## stock_balances

**001 · Inventory ledger**  
Projection maintained by triggers. One row is created for each edition.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | — |
| `posted_qty` | `integer` | No | `0` |
| `held_qty` | `integer` | No | `0` |
| `free_qty` | `integer` | Yes | `generated (posted_qty - held_qty)` |
| `average_cost` | `numeric(20,8)` | No | `0` |
| `version` | `bigint` | No | `0` |
| `updated_at` | `timestamptz` | No | `clock_timestamp()` |

### Keys and constraints

- `stock_balances_average_cost_check` · `CHECK (average_cost <> 'NaN'::numeric)`
- `stock_balances_average_cost_check1` · `CHECK (average_cost >= 0::numeric)`
- `stock_balances_check` · `CHECK (held_qty >= 0 AND held_qty <= posted_qty)`
- `stock_balances_posted_qty_check` · `CHECK (posted_qty >= 0)`
- `stock_balances_version_check` · `CHECK (version >= 0)`
- `stock_balances_id_fkey` · `FOREIGN KEY (id) REFERENCES book_editions(id)`
- `stock_balances_pkey` · `PRIMARY KEY (id)`

### Triggers

- `protect_balance` · BEFORE DELETE, INSERT, UPDATE · `EXECUTE FUNCTION guard_balance()`

<a id="stock-movements"></a>

## stock_movements

**001 · Inventory ledger**  
Immutable costed ledger. Supply exactly one source. Trigger derives the balance trail.

The combined definition below includes 002. In 001 omit retail_effect_id and its FK, unique key and trigger a_retail_source. The baseline ck_one_source checks only the first four source keys. Supply only the source reference, actor, applicable execution and correction link. The trigger supplies the rest.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `edition_id` | `integer` | No | — |
| `opening_id` | `integer` | Yes | — |
| `receipt_line_id` | `integer` | Yes | — |
| `supplier_return_line_id` | `integer` | Yes | — |
| `case_id` | `integer` | Yes | — |
| `execution_id` | `integer` | Yes | — |
| `corrects_id` | `integer` | Yes | — |
| `actor_id` | `integer` | No | — |
| `occurred_at` | `timestamptz` | No | — |
| `posted_at` | `timestamptz` | No | `clock_timestamp()` |
| `reason` | `text` | No | — |
| `book_code` | `text` | No | — |
| `kind` | `text` | No | — |
| `delta` | `integer` | No | — |
| `qty_before` | `integer` | No | — |
| `qty_after` | `integer` | No | — |
| `unit_cost` | `numeric(20,8)` | No | — |
| `average_after` | `numeric(20,8)` | No | — |
| `balance_version` | `bigint` | No | — |
| `retail_effect_id` (002) | `integer` | Yes | — |

### Keys and constraints

- `ck_one_source` · `CHECK (num_nonnulls(opening_id, receipt_line_id, supplier_return_line_id, case_id, retail_effect_id) = 1)`
- `stock_movements_average_after_check` · `CHECK (average_after <> 'NaN'::numeric)`
- `stock_movements_average_after_check1` · `CHECK (average_after >= 0::numeric)`
- `stock_movements_check` · `CHECK (occurred_at <= posted_at)`
- `stock_movements_check1` · `CHECK ((qty_before + delta) = qty_after)`
- `stock_movements_check2` · `CHECK (corrects_id IS DISTINCT FROM id)`
- `stock_movements_delta_check` · `CHECK (delta <> 0)`
- `stock_movements_qty_after_check` · `CHECK (qty_after >= 0)`
- `stock_movements_qty_before_check` · `CHECK (qty_before >= 0)`
- `stock_movements_unit_cost_check` · `CHECK (unit_cost <> 'NaN'::numeric)`
- `stock_movements_unit_cost_check1` · `CHECK (unit_cost >= 0::numeric)`
- `stock_movements_actor_id_fkey` · `FOREIGN KEY (actor_id) REFERENCES employees(id)`
- `stock_movements_case_id_fkey` · `FOREIGN KEY (case_id) REFERENCES inventory_cases(id)`
- `stock_movements_corrects_id_fkey` · `FOREIGN KEY (corrects_id) REFERENCES stock_movements(id)`
- `stock_movements_edition_id_fkey` · `FOREIGN KEY (edition_id) REFERENCES book_editions(id)`
- `stock_movements_execution_id_fkey` · `FOREIGN KEY (execution_id) REFERENCES executions(id)`
- `stock_movements_opening_id_fkey` · `FOREIGN KEY (opening_id) REFERENCES opening_entries(id)`
- `stock_movements_receipt_line_id_fkey` · `FOREIGN KEY (receipt_line_id) REFERENCES receipt_lines(id)`
- `stock_movements_retail_effect_id_fkey` · `FOREIGN KEY (retail_effect_id) REFERENCES retail_effects(id)`
- `stock_movements_supplier_return_line_id_fkey` · `FOREIGN KEY (supplier_return_line_id) REFERENCES supplier_return_lines(id)`
- `stock_movements_pkey` · `PRIMARY KEY (id)`
- `stock_movements_case_id_key` · `UNIQUE (case_id)`
- `stock_movements_edition_id_balance_version_key` · `UNIQUE (edition_id, balance_version)`
- `stock_movements_opening_id_key` · `UNIQUE (opening_id)`
- `stock_movements_receipt_line_id_key` · `UNIQUE (receipt_line_id)`
- `stock_movements_retail_effect_id_key` · `UNIQUE (retail_effect_id)`
- `stock_movements_supplier_return_line_id_key` · `UNIQUE (supplier_return_line_id)`

### Additional indexes

- `CREATE INDEX idx_ledger_chronology ON shelfwise.stock_movements USING btree (edition_id, posted_at DESC, id DESC)`
- `CREATE INDEX idx_ledger_posted ON shelfwise.stock_movements USING btree (posted_at, kind)`
- `CREATE INDEX idx_stock_movements_actor_id ON shelfwise.stock_movements USING btree (actor_id)`
- `CREATE INDEX idx_stock_movements_corrects_id ON shelfwise.stock_movements USING btree (corrects_id)`
- `CREATE INDEX idx_stock_movements_execution_id ON shelfwise.stock_movements USING btree (execution_id)`

### Triggers

- `a_retail_source` · BEFORE INSERT · `EXECUTE FUNCTION prepare_retail()`
- `apply_stock` · AFTER INSERT · `EXECUTE FUNCTION apply_movement()`
- `immutable_stock_movements` · BEFORE DELETE, UPDATE · `EXECUTE FUNCTION reject_change()`
- `prepare_stock` · BEFORE INSERT · `EXECUTE FUNCTION prepare_movement()`

<a id="cash-drawers"></a>

## cash_drawers

**002 · Drawers and shifts**  
Physical drawer at the single store.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `code` | `text` | No | — |
| `name` | `text` | No | — |
| `is_active` | `boolean` | No | `true` |

### Keys and constraints

- `cash_drawers_pkey` · `PRIMARY KEY (id)`
- `cash_drawers_code_key` · `UNIQUE (code)`

<a id="shifts"></a>

## shifts

**002 · Drawers and shifts**  
One live shift per operator and drawer through reconciliation.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `record_id` | `integer` | No | — |
| `drawer_id` | `integer` | No | — |
| `operator_id` | `integer` | No | — |
| `opening_usd` | `numeric(16,2)` | No | — |
| `opening_khr` | `bigint` | No | — |
| `opened_at` | `timestamptz` | No | `clock_timestamp()` |
| `state` | `text` | No | `'open'::text` |
| `closed_at` | `timestamptz` | Yes | — |
| `closure_reason` | `text` | Yes | — |

### Keys and constraints

- `shifts_check` · `CHECK ((state = 'closed'::text) = (closed_at IS NOT NULL))`
- `shifts_opening_khr_check` · `CHECK (opening_khr >= 0)`
- `shifts_opening_usd_check` · `CHECK (opening_usd <> 'NaN'::numeric)`
- `shifts_opening_usd_check1` · `CHECK (opening_usd >= 0::numeric)`
- `shifts_state_check` · `CHECK (state = ANY (ARRAY['open'::text, 'counting'::text, 'review'::text, 'closed'::text]))`
- `shifts_drawer_id_fkey` · `FOREIGN KEY (drawer_id) REFERENCES cash_drawers(id)`
- `shifts_operator_id_fkey` · `FOREIGN KEY (operator_id) REFERENCES employees(id)`
- `shifts_record_id_fkey` · `FOREIGN KEY (record_id) REFERENCES business_records(id)`
- `shifts_pkey` · `PRIMARY KEY (id)`
- `shifts_id_operator_id_key` · `UNIQUE (id, operator_id)`
- `shifts_record_id_key` · `UNIQUE (record_id)`

### Additional indexes

- `CREATE UNIQUE INDEX uq_drawer_active ON shelfwise.shifts USING btree (drawer_id) WHERE (state <> 'closed'::text)`
- `CREATE UNIQUE INDEX uq_operator_active ON shelfwise.shifts USING btree (operator_id) WHERE (state <> 'closed'::text)`

<a id="cash-counts"></a>

## cash_counts

**002 · Drawers and shifts**  
Blind drawer declaration by currency and pass number.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `shift_id` | `integer` | No | — |
| `pass_no` | `integer` | No | — |
| `declared_usd` | `numeric(16,2)` | No | — |
| `declared_khr` | `bigint` | No | — |
| `expected_usd` | `numeric(16,2)` | No | — |
| `expected_khr` | `bigint` | No | — |
| `rate_id` | `integer` | No | — |
| `counted_by` | `integer` | No | — |
| `submitted_at` | `timestamptz` | No | `clock_timestamp()` |

### Keys and constraints

- `cash_counts_declared_khr_check` · `CHECK (declared_khr >= 0)`
- `cash_counts_declared_usd_check` · `CHECK (declared_usd <> 'NaN'::numeric)`
- `cash_counts_declared_usd_check1` · `CHECK (declared_usd >= 0::numeric)`
- `cash_counts_expected_usd_check` · `CHECK (expected_usd <> 'NaN'::numeric)`
- `cash_counts_pass_no_check` · `CHECK (pass_no >= 1)`
- `cash_counts_counted_by_fkey` · `FOREIGN KEY (counted_by) REFERENCES employees(id)`
- `cash_counts_rate_id_fkey` · `FOREIGN KEY (rate_id) REFERENCES exchange_rates(id)`
- `cash_counts_shift_id_fkey` · `FOREIGN KEY (shift_id) REFERENCES shifts(id)`
- `cash_counts_pkey` · `PRIMARY KEY (id)`
- `cash_counts_shift_id_pass_no_key` · `UNIQUE (shift_id, pass_no)`

### Additional indexes

- `CREATE INDEX idx_cash_counts_counted_by ON shelfwise.cash_counts USING btree (counted_by)`
- `CREATE INDEX idx_cash_counts_rate_id ON shelfwise.cash_counts USING btree (rate_id)`

### Triggers

- `immutable_cash_counts` · BEFORE DELETE, UPDATE · `EXECUTE FUNCTION reject_change()`

<a id="shift-discrepancies"></a>

## shift_discrepancies

**002 · Drawers and shifts**  
Count review with separate currency deltas derived from a cash count.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `record_id` | `integer` | No | — |
| `cash_count_id` | `integer` | No | — |
| `explanation` | `text` | No | — |
| `outcome` | `text` | No | `'pending'::text` |
| `reviewer_id` | `integer` | Yes | — |

### Keys and constraints

- `shift_discrepancies_outcome_check` · `CHECK (outcome = ANY (ARRAY['pending'::text, 'approved'::text, 'recount'::text]))`
- `shift_discrepancies_cash_count_id_fkey` · `FOREIGN KEY (cash_count_id) REFERENCES cash_counts(id)`
- `shift_discrepancies_record_id_fkey` · `FOREIGN KEY (record_id) REFERENCES business_records(id)`
- `shift_discrepancies_reviewer_id_fkey` · `FOREIGN KEY (reviewer_id) REFERENCES employees(id)`
- `shift_discrepancies_pkey` · `PRIMARY KEY (id)`
- `shift_discrepancies_cash_count_id_key` · `UNIQUE (cash_count_id)`
- `shift_discrepancies_record_id_key` · `UNIQUE (record_id)`

### Additional indexes

- `CREATE INDEX idx_shift_discrepancies_reviewer_id ON shelfwise.shift_discrepancies USING btree (reviewer_id)`

<a id="carts"></a>

## carts

**002 · Checkout and sales**  
Walk-in transaction owned by an operator within a shift. Holds reserve nothing.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `record_id` | `integer` | No | — |
| `shift_id` | `integer` | No | — |
| `operator_id` | `integer` | No | — |
| `state` | `text` | No | `'open'::text` |
| `created_at` | `timestamptz` | No | `clock_timestamp()` |

### Keys and constraints

- `carts_state_check` · `CHECK (state = ANY (ARRAY['open'::text, 'held'::text, 'abandoned'::text, 'completed'::text]))`
- `carts_record_id_fkey` · `FOREIGN KEY (record_id) REFERENCES business_records(id)`
- `carts_shift_id_operator_id_fkey` · `FOREIGN KEY (shift_id, operator_id) REFERENCES shifts(id, operator_id)`
- `carts_pkey` · `PRIMARY KEY (id)`
- `carts_id_shift_id_key` · `UNIQUE (id, shift_id)`
- `carts_record_id_key` · `UNIQUE (record_id)`

### Additional indexes

- `CREATE INDEX idx_carts_operator ON shelfwise.carts USING btree (operator_id)`

<a id="cart-lines"></a>

## cart_lines

**002 · Checkout and sales**  
Candidate sale items revalidated at checkout.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `cart_id` | `integer` | No | — |
| `edition_id` | `integer` | No | — |
| `quantity` | `integer` | No | — |

### Keys and constraints

- `cart_lines_quantity_check` · `CHECK (quantity > 0)`
- `cart_lines_cart_id_fkey` · `FOREIGN KEY (cart_id) REFERENCES carts(id)`
- `cart_lines_edition_id_fkey` · `FOREIGN KEY (edition_id) REFERENCES book_editions(id)`
- `cart_lines_pkey` · `PRIMARY KEY (id)`
- `cart_lines_cart_id_edition_id_key` · `UNIQUE (cart_id, edition_id)`

### Additional indexes

- `CREATE INDEX idx_cart_lines_edition_id ON shelfwise.cart_lines USING btree (edition_id)`

<a id="discounts"></a>

## discounts

**002 · Checkout and sales**  
A cart-level proposal tied to one cart version with finite approval lifetime.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `record_id` | `integer` | No | — |
| `cart_id` | `integer` | No | — |
| `cart_version` | `integer` | No | — |
| `percentage` | `numeric(5,2)` | No | — |
| `reason` | `text` | No | — |
| `state` | `text` | No | `'pending'::text` |
| `approved_at` | `timestamptz` | Yes | — |
| `expires_at` | `timestamptz` | Yes | — |

### Keys and constraints

- `discounts_cart_version_check` · `CHECK (cart_version > 0)`
- `discounts_check` · `CHECK (approved_at IS NULL OR expires_at IS NOT NULL AND expires_at = (approved_at + '00:15:00'::interval))`
- `discounts_percentage_check` · `CHECK (percentage <> 'NaN'::numeric)`
- `discounts_percentage_check1` · `CHECK (percentage >= 0::numeric AND percentage <= 100::numeric)`
- `discounts_state_check` · `CHECK (state = ANY (ARRAY['pending'::text, 'authorized'::text, 'invalidated'::text, 'rejected'::text, 'applied'::text, 'expired'::text]))`
- `discounts_cart_id_fkey` · `FOREIGN KEY (cart_id) REFERENCES carts(id)`
- `discounts_record_id_fkey` · `FOREIGN KEY (record_id) REFERENCES business_records(id)`
- `discounts_pkey` · `PRIMARY KEY (id)`
- `discounts_record_id_key` · `UNIQUE (record_id)`

### Additional indexes

- `CREATE UNIQUE INDEX uq_cart_discount ON shelfwise.discounts USING btree (cart_id) WHERE (state = ANY (ARRAY['authorized'::text, 'applied'::text, 'pending'::text]))`

<a id="checkout-attempts"></a>

## checkout_attempts

**002 · Checkout and sales**  
Idempotent checkout attempt including interrupted transactions.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `cart_id` | `integer` | No | — |
| `attempt_key` | `text` | No | — |
| `state` | `text` | No | `'pending'::text` |
| `started_at` | `timestamptz` | No | `clock_timestamp()` |

### Keys and constraints

- `checkout_attempts_state_check` · `CHECK (state = ANY (ARRAY['pending'::text, 'failed'::text, 'interrupted'::text, 'completed'::text]))`
- `checkout_attempts_cart_id_fkey` · `FOREIGN KEY (cart_id) REFERENCES carts(id)`
- `checkout_attempts_pkey` · `PRIMARY KEY (id)`
- `checkout_attempts_attempt_key_key` · `UNIQUE (attempt_key)`
- `checkout_attempts_id_cart_id_key` · `UNIQUE (id, cart_id)`

### Additional indexes

- `CREATE INDEX idx_checkout_attempts_cart_id ON shelfwise.checkout_attempts USING btree (cart_id)`

<a id="sales"></a>

## sales

**002 · Checkout and sales**  
One completed transaction per cart with historical totals and conversion rate.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `record_id` | `integer` | No | — |
| `cart_id` | `integer` | No | — |
| `shift_id` | `integer` | No | — |
| `attempt_id` | `integer` | No | — |
| `rate_id` | `integer` | No | — |
| `subtotal_usd` | `numeric(16,2)` | No | — |
| `discount_usd` | `numeric(16,2)` | No | `0` |
| `total_usd` | `numeric(16,2)` | Yes | `generated (subtotal_usd - discount_usd)` |
| `total_khr` | `bigint` | No | — |
| `sold_at` | `timestamptz` | No | `clock_timestamp()` |

### Keys and constraints

- `sales_check` · `CHECK (discount_usd >= 0::numeric AND discount_usd <= subtotal_usd)`
- `sales_discount_usd_check` · `CHECK (discount_usd <> 'NaN'::numeric)`
- `sales_subtotal_usd_check` · `CHECK (subtotal_usd <> 'NaN'::numeric)`
- `sales_subtotal_usd_check1` · `CHECK (subtotal_usd >= 0::numeric)`
- `sales_total_khr_check` · `CHECK (total_khr >= 0)`
- `sales_attempt_id_cart_id_fkey` · `FOREIGN KEY (attempt_id, cart_id) REFERENCES checkout_attempts(id, cart_id)`
- `sales_cart_id_shift_id_fkey` · `FOREIGN KEY (cart_id, shift_id) REFERENCES carts(id, shift_id)`
- `sales_rate_id_fkey` · `FOREIGN KEY (rate_id) REFERENCES exchange_rates(id)`
- `sales_record_id_fkey` · `FOREIGN KEY (record_id) REFERENCES business_records(id)`
- `sales_shift_id_fkey` · `FOREIGN KEY (shift_id) REFERENCES shifts(id)`
- `sales_pkey` · `PRIMARY KEY (id)`
- `sales_attempt_id_key` · `UNIQUE (attempt_id)`
- `sales_cart_id_key` · `UNIQUE (cart_id)`
- `sales_id_attempt_id_key` · `UNIQUE (id, attempt_id)`
- `sales_record_id_key` · `UNIQUE (record_id)`

### Additional indexes

- `CREATE INDEX idx_sales_period ON shelfwise.sales USING btree (sold_at)`
- `CREATE INDEX idx_sales_rate_id ON shelfwise.sales USING btree (rate_id)`
- `CREATE INDEX idx_sales_shift_id ON shelfwise.sales USING btree (shift_id)`

### Triggers

- `immutable_sales` · BEFORE DELETE, UPDATE · `EXECUTE FUNCTION reject_change()`

<a id="sale-lines"></a>

## sale_lines

**002 · Checkout and sales**  
Original quantity, price and allocated discount. Cost comes from the costed sale movement.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `sale_id` | `integer` | No | — |
| `edition_id` | `integer` | No | — |
| `title_snapshot` | `text` | No | — |
| `quantity` | `integer` | No | — |
| `unit_price` | `numeric(16,2)` | No | — |
| `discount_usd` | `numeric(16,2)` | No | `0` |

### Keys and constraints

- `sale_lines_check` · `CHECK (discount_usd >= 0::numeric AND discount_usd <= (quantity::numeric * unit_price))`
- `sale_lines_discount_usd_check` · `CHECK (discount_usd <> 'NaN'::numeric)`
- `sale_lines_quantity_check` · `CHECK (quantity > 0)`
- `sale_lines_unit_price_check` · `CHECK (unit_price <> 'NaN'::numeric)`
- `sale_lines_unit_price_check1` · `CHECK (unit_price > 0::numeric)`
- `sale_lines_edition_id_fkey` · `FOREIGN KEY (edition_id) REFERENCES book_editions(id)`
- `sale_lines_sale_id_fkey` · `FOREIGN KEY (sale_id) REFERENCES sales(id)`
- `sale_lines_pkey` · `PRIMARY KEY (id)`
- `sale_lines_id_sale_id_key` · `UNIQUE (id, sale_id)`
- `sale_lines_sale_id_edition_id_key` · `UNIQUE (sale_id, edition_id)`

### Additional indexes

- `CREATE INDEX idx_sale_lines_edition_id ON shelfwise.sale_lines USING btree (edition_id)`

### Triggers

- `immutable_sale_lines` · BEFORE DELETE, UPDATE · `EXECUTE FUNCTION reject_change()`

<a id="sales-receipts"></a>

## sales_receipts

**002 · Checkout and sales**  
One numbered original with immutable printable facts.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `sale_id` | `integer` | No | — |
| `receipt_no` | `text` | No | — |
| `locale` | `text` | No | — |
| `snapshot` | `jsonb` | No | — |
| `issued_at` | `timestamptz` | No | `clock_timestamp()` |

### Keys and constraints

- `sales_receipts_locale_check` · `CHECK (locale = ANY (ARRAY['km'::text, 'en'::text]))`
- `sales_receipts_sale_id_fkey` · `FOREIGN KEY (sale_id) REFERENCES sales(id)`
- `sales_receipts_pkey` · `PRIMARY KEY (id)`
- `sales_receipts_receipt_no_key` · `UNIQUE (receipt_no)`
- `sales_receipts_sale_id_key` · `UNIQUE (sale_id)`

### Triggers

- `immutable_sales_receipts` · BEFORE DELETE, UPDATE · `EXECUTE FUNCTION reject_change()`

<a id="receipt-copies"></a>

## receipt_copies

**002 · Checkout and sales**  
Reprints preserve the original receipt number.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `receipt_id` | `integer` | No | — |
| `printed_by` | `integer` | No | — |
| `printed_at` | `timestamptz` | No | `clock_timestamp()` |

### Keys and constraints

- `receipt_copies_printed_by_fkey` · `FOREIGN KEY (printed_by) REFERENCES employees(id)`
- `receipt_copies_receipt_id_fkey` · `FOREIGN KEY (receipt_id) REFERENCES sales_receipts(id)`
- `receipt_copies_pkey` · `PRIMARY KEY (id)`

### Additional indexes

- `CREATE INDEX idx_receipt_copies_printed_by ON shelfwise.receipt_copies USING btree (printed_by)`
- `CREATE INDEX idx_receipt_copies_receipt_id ON shelfwise.receipt_copies USING btree (receipt_id)`

### Triggers

- `immutable_receipt_copies` · BEFORE DELETE, UPDATE · `EXECUTE FUNCTION reject_change()`

<a id="payments"></a>

## payments

**002 · Settlement and reconciliation**  
One settlement per positive sale. Unmatched funds can exist before a sale.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `record_id` | `integer` | No | — |
| `attempt_id` | `integer` | No | — |
| `sale_id` | `integer` | Yes | — |
| `method` | `text` | No | — |
| `currency` | `text` | No | — |
| `amount` | `numeric(16,2)` | No | — |
| `tender` | `numeric(16,2)` | No | — |
| `change_currency` | `text` | No | — |
| `change_amount` | `numeric(16,2)` | No | `0` |
| `rounding` | `numeric(16,2)` | No | `0` |
| `external_ref` | `text` | Yes | — |
| `verified_by` | `integer` | Yes | — |
| `paid_at` | `timestamptz` | No | `clock_timestamp()` |

### Keys and constraints

- `payments_amount_check` · `CHECK (amount <> 'NaN'::numeric)`
- `payments_amount_check1` · `CHECK (amount > 0::numeric)`
- `payments_change_amount_check` · `CHECK (change_amount <> 'NaN'::numeric)`
- `payments_change_amount_check1` · `CHECK (change_amount >= 0::numeric)`
- `payments_change_currency_check` · `CHECK (change_currency = ANY (ARRAY['USD'::text, 'KHR'::text]))`
- `payments_check` · `CHECK (tender >= amount)`
- `payments_check1` · `CHECK (currency <> 'KHR'::text OR amount = trunc(amount) AND tender = trunc(tender))`
- `payments_check2` · `CHECK (change_currency <> 'KHR'::text OR change_amount = trunc(change_amount))`
- `payments_check3` · `CHECK (method <> 'khqr'::text OR NULLIF(btrim(external_ref), ''::text) IS NOT NULL AND verified_by IS NOT NULL AND tender = amount AND change_amount = 0::numeric AND rounding = 0::numeric)`
- `payments_currency_check` · `CHECK (currency = ANY (ARRAY['USD'::text, 'KHR'::text]))`
- `payments_method_check` · `CHECK (method = ANY (ARRAY['cash'::text, 'khqr'::text]))`
- `payments_rounding_check` · `CHECK (rounding <> 'NaN'::numeric)`
- `payments_tender_check` · `CHECK (tender <> 'NaN'::numeric)`
- `payments_attempt_id_fkey` · `FOREIGN KEY (attempt_id) REFERENCES checkout_attempts(id)`
- `payments_record_id_fkey` · `FOREIGN KEY (record_id) REFERENCES business_records(id)`
- `payments_sale_id_attempt_id_fkey` · `FOREIGN KEY (sale_id, attempt_id) REFERENCES sales(id, attempt_id)`
- `payments_verified_by_fkey` · `FOREIGN KEY (verified_by) REFERENCES employees(id)`
- `payments_pkey` · `PRIMARY KEY (id)`
- `payments_external_ref_key` · `UNIQUE (external_ref)`
- `payments_record_id_key` · `UNIQUE (record_id)`
- `payments_sale_id_key` · `UNIQUE (sale_id)`

### Additional indexes

- `CREATE INDEX idx_payments_attempt_id ON shelfwise.payments USING btree (attempt_id)`
- `CREATE INDEX idx_payments_verified_by ON shelfwise.payments USING btree (verified_by)`

<a id="payment-reconciliations"></a>

## payment_reconciliations

**002 · Settlement and reconciliation**  
Investigation of confirmed funds without a completed sale.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `record_id` | `integer` | No | — |
| `payment_id` | `integer` | No | — |
| `outcome` | `text` | No | `'open'::text` |
| `notes` | `text` | No | — |
| `resolved_by` | `integer` | Yes | — |
| `resolved_at` | `timestamptz` | Yes | — |

### Keys and constraints

- `payment_reconciliations_outcome_check` · `CHECK (outcome = ANY (ARRAY['open'::text, 'linked'::text, 'returned'::text]))`
- `payment_reconciliations_payment_id_fkey` · `FOREIGN KEY (payment_id) REFERENCES payments(id)`
- `payment_reconciliations_record_id_fkey` · `FOREIGN KEY (record_id) REFERENCES business_records(id)`
- `payment_reconciliations_resolved_by_fkey` · `FOREIGN KEY (resolved_by) REFERENCES employees(id)`
- `payment_reconciliations_pkey` · `PRIMARY KEY (id)`
- `payment_reconciliations_payment_id_key` · `UNIQUE (payment_id)`
- `payment_reconciliations_record_id_key` · `UNIQUE (record_id)`

### Additional indexes

- `CREATE INDEX idx_payment_reconciliations_resolved_by ON shelfwise.payment_reconciliations USING btree (resolved_by)`

<a id="payment-corrections"></a>

## payment_corrections

**002 · Settlement and reconciliation**  
Append-only payment method or currency correction without stock effects.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `record_id` | `integer` | No | — |
| `payment_id` | `integer` | No | — |
| `previous_facts` | `jsonb` | No | — |
| `replacement_facts` | `jsonb` | No | — |
| `reason` | `text` | No | — |
| `reviewer_id` | `integer` | No | — |
| `posted_at` | `timestamptz` | No | `clock_timestamp()` |

### Keys and constraints

- `payment_corrections_payment_id_fkey` · `FOREIGN KEY (payment_id) REFERENCES payments(id)`
- `payment_corrections_record_id_fkey` · `FOREIGN KEY (record_id) REFERENCES business_records(id)`
- `payment_corrections_reviewer_id_fkey` · `FOREIGN KEY (reviewer_id) REFERENCES employees(id)`
- `payment_corrections_pkey` · `PRIMARY KEY (id)`
- `payment_corrections_record_id_key` · `UNIQUE (record_id)`

### Additional indexes

- `CREATE INDEX idx_payment_corrections_payment_id ON shelfwise.payment_corrections USING btree (payment_id)`
- `CREATE INDEX idx_payment_corrections_reviewer_id ON shelfwise.payment_corrections USING btree (reviewer_id)`

### Triggers

- `immutable_payment_corrections` · BEFORE DELETE, UPDATE · `EXECUTE FUNCTION reject_change()`

<a id="cash-movements"></a>

## cash_movements

**002 · Settlement and reconciliation**  
Signed physical cash in or out. Record tender and change separately.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `record_id` | `integer` | No | — |
| `shift_id` | `integer` | No | — |
| `line_no` | `integer` | No | — |
| `kind` | `text` | No | — |
| `currency` | `text` | No | — |
| `amount` | `numeric(16,2)` | No | — |
| `recorded_by` | `integer` | No | — |
| `posted_at` | `timestamptz` | No | `clock_timestamp()` |

### Keys and constraints

- `cash_movements_amount_check` · `CHECK (amount <> 'NaN'::numeric)`
- `cash_movements_amount_check1` · `CHECK (amount <> 0::numeric)`
- `cash_movements_check` · `CHECK (currency <> 'KHR'::text OR amount = trunc(amount))`
- `cash_movements_check1` · `CHECK ((kind <> 'tender'::text OR amount > 0::numeric) AND ((kind <> ALL (ARRAY['change'::text, 'refund'::text])) OR amount < 0::numeric))`
- `cash_movements_currency_check` · `CHECK (currency = ANY (ARRAY['USD'::text, 'KHR'::text]))`
- `cash_movements_kind_check` · `CHECK (kind = ANY (ARRAY['tender'::text, 'change'::text, 'refund'::text, 'reversal'::text, 'correction'::text]))`
- `cash_movements_line_no_check` · `CHECK (line_no > 0)`
- `cash_movements_record_id_fkey` · `FOREIGN KEY (record_id) REFERENCES business_records(id)`
- `cash_movements_recorded_by_fkey` · `FOREIGN KEY (recorded_by) REFERENCES employees(id)`
- `cash_movements_shift_id_fkey` · `FOREIGN KEY (shift_id) REFERENCES shifts(id)`
- `cash_movements_pkey` · `PRIMARY KEY (id)`
- `cash_movements_record_id_line_no_key` · `UNIQUE (record_id, line_no)`

### Additional indexes

- `CREATE INDEX idx_cash_movements_recorded_by ON shelfwise.cash_movements USING btree (recorded_by)`
- `CREATE INDEX idx_cash_movements_shift_id ON shelfwise.cash_movements USING btree (shift_id)`

### Triggers

- `immutable_cash_movements` · BEFORE DELETE, UPDATE · `EXECUTE FUNCTION reject_change()`

<a id="customer-returns"></a>

## customer_returns

**002 · Returns and reversals**  
A request against one sale. Evaluate eligibility at submission time.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `record_id` | `integer` | No | — |
| `sale_id` | `integer` | No | — |
| `reason` | `text` | No | — |
| `state` | `text` | No | — |
| `submitted_at` | `timestamptz` | No | `clock_timestamp()` |

### Keys and constraints

- `customer_returns_state_check` · `CHECK (state = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text, 'withdrawn'::text, 'completed'::text]))`
- `customer_returns_record_id_fkey` · `FOREIGN KEY (record_id) REFERENCES business_records(id)`
- `customer_returns_sale_id_fkey` · `FOREIGN KEY (sale_id) REFERENCES sales(id)`
- `customer_returns_pkey` · `PRIMARY KEY (id)`
- `customer_returns_id_sale_id_key` · `UNIQUE (id, sale_id)`
- `customer_returns_record_id_key` · `UNIQUE (record_id)`

### Additional indexes

- `CREATE INDEX idx_customer_returns_sale_id ON shelfwise.customer_returns USING btree (sale_id)`

<a id="customer-return-lines"></a>

## customer_return_lines

**002 · Returns and reversals**  
Returned quantity by original line and condition. Defects are segregated.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `return_id` | `integer` | No | — |
| `sale_id` | `integer` | No | — |
| `sale_line_id` | `integer` | No | — |
| `quantity` | `integer` | No | — |
| `item_condition` | `text` | No | — |
| `refund_usd` | `numeric(16,2)` | No | — |

### Keys and constraints

- `customer_return_lines_item_condition_check` · `CHECK (item_condition = ANY (ARRAY['resellable'::text, 'defective'::text]))`
- `customer_return_lines_quantity_check` · `CHECK (quantity > 0)`
- `customer_return_lines_refund_usd_check` · `CHECK (refund_usd <> 'NaN'::numeric)`
- `customer_return_lines_refund_usd_check1` · `CHECK (refund_usd >= 0::numeric)`
- `customer_return_lines_return_id_sale_id_fkey` · `FOREIGN KEY (return_id, sale_id) REFERENCES customer_returns(id, sale_id)`
- `customer_return_lines_sale_line_id_sale_id_fkey` · `FOREIGN KEY (sale_line_id, sale_id) REFERENCES sale_lines(id, sale_id)`
- `customer_return_lines_pkey` · `PRIMARY KEY (id)`
- `customer_return_lines_return_id_sale_line_id_item_condition_key` · `UNIQUE (return_id, sale_line_id, item_condition)`

### Additional indexes

- `CREATE INDEX idx_returns_sale_line ON shelfwise.customer_return_lines USING btree (sale_line_id)`

<a id="refunds"></a>

## refunds

**002 · Returns and reversals**  
Actual funds paid against one approved customer return.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `record_id` | `integer` | No | — |
| `return_id` | `integer` | No | — |
| `method` | `text` | No | — |
| `currency` | `text` | No | — |
| `amount` | `numeric(16,2)` | No | — |
| `shift_id` | `integer` | Yes | — |
| `processed_by` | `integer` | No | — |
| `external_ref` | `text` | Yes | — |
| `posted_at` | `timestamptz` | No | `clock_timestamp()` |

### Keys and constraints

- `refunds_amount_check` · `CHECK (amount <> 'NaN'::numeric)`
- `refunds_amount_check1` · `CHECK (amount > 0::numeric)`
- `refunds_check` · `CHECK (currency <> 'KHR'::text OR amount = trunc(amount))`
- `refunds_check1` · `CHECK (method = 'cash'::text AND shift_id IS NOT NULL OR method = 'khqr'::text AND external_ref IS NOT NULL)`
- `refunds_currency_check` · `CHECK (currency = ANY (ARRAY['USD'::text, 'KHR'::text]))`
- `refunds_method_check` · `CHECK (method = ANY (ARRAY['cash'::text, 'khqr'::text]))`
- `refunds_processed_by_fkey` · `FOREIGN KEY (processed_by) REFERENCES employees(id)`
- `refunds_record_id_fkey` · `FOREIGN KEY (record_id) REFERENCES business_records(id)`
- `refunds_return_id_fkey` · `FOREIGN KEY (return_id) REFERENCES customer_returns(id)`
- `refunds_shift_id_fkey` · `FOREIGN KEY (shift_id) REFERENCES shifts(id)`
- `refunds_pkey` · `PRIMARY KEY (id)`
- `refunds_external_ref_key` · `UNIQUE (external_ref)`
- `refunds_record_id_key` · `UNIQUE (record_id)`
- `refunds_return_id_key` · `UNIQUE (return_id)`

### Additional indexes

- `CREATE INDEX idx_refunds_processed_by ON shelfwise.refunds USING btree (processed_by)`
- `CREATE INDEX idx_refunds_shift_id ON shelfwise.refunds USING btree (shift_id)`

### Triggers

- `immutable_refunds` · BEFORE DELETE, UPDATE · `EXECUTE FUNCTION reject_change()`

<a id="sale-cancellations"></a>

## sale_cancellations

**002 · Returns and reversals**  
One executed cancellation per sale. Prior attempts remain approval records.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `record_id` | `integer` | No | — |
| `sale_id` | `integer` | No | — |
| `reason` | `text` | No | — |
| `authorized_by` | `integer` | No | — |
| `shift_id` | `integer` | Yes | — |
| `returned_amount` | `numeric(16,2)` | No | — |
| `currency` | `text` | No | — |
| `posted_at` | `timestamptz` | No | `clock_timestamp()` |

### Keys and constraints

- `sale_cancellations_check` · `CHECK (currency <> 'KHR'::text OR returned_amount = trunc(returned_amount))`
- `sale_cancellations_currency_check` · `CHECK (currency = ANY (ARRAY['USD'::text, 'KHR'::text]))`
- `sale_cancellations_returned_amount_check` · `CHECK (returned_amount <> 'NaN'::numeric)`
- `sale_cancellations_returned_amount_check1` · `CHECK (returned_amount >= 0::numeric)`
- `sale_cancellations_authorized_by_fkey` · `FOREIGN KEY (authorized_by) REFERENCES employees(id)`
- `sale_cancellations_record_id_fkey` · `FOREIGN KEY (record_id) REFERENCES business_records(id)`
- `sale_cancellations_sale_id_fkey` · `FOREIGN KEY (sale_id) REFERENCES sales(id)`
- `sale_cancellations_shift_id_fkey` · `FOREIGN KEY (shift_id) REFERENCES shifts(id)`
- `sale_cancellations_pkey` · `PRIMARY KEY (id)`
- `sale_cancellations_id_sale_id_key` · `UNIQUE (id, sale_id)`
- `sale_cancellations_record_id_key` · `UNIQUE (record_id)`
- `sale_cancellations_sale_id_key` · `UNIQUE (sale_id)`

### Additional indexes

- `CREATE INDEX idx_sale_cancellations_authorized_by ON shelfwise.sale_cancellations USING btree (authorized_by)`
- `CREATE INDEX idx_sale_cancellations_shift_id ON shelfwise.sale_cancellations USING btree (shift_id)`

### Triggers

- `immutable_sale_cancellations` · BEFORE DELETE, UPDATE · `EXECUTE FUNCTION reject_change()`

<a id="cancellation-lines"></a>

## cancellation_lines

**002 · Returns and reversals**  
Quantity physically restored per cancelled line.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `cancellation_id` | `integer` | No | — |
| `sale_id` | `integer` | No | — |
| `sale_line_id` | `integer` | No | — |
| `resellable` | `integer` | No | — |

### Keys and constraints

- `cancellation_lines_resellable_check` · `CHECK (resellable >= 0)`
- `cancellation_lines_cancellation_id_sale_id_fkey` · `FOREIGN KEY (cancellation_id, sale_id) REFERENCES sale_cancellations(id, sale_id)`
- `cancellation_lines_sale_line_id_sale_id_fkey` · `FOREIGN KEY (sale_line_id, sale_id) REFERENCES sale_lines(id, sale_id)`
- `cancellation_lines_pkey` · `PRIMARY KEY (id)`
- `cancellation_lines_sale_line_id_key` · `UNIQUE (sale_line_id)`

### Triggers

- `immutable_cancellation_lines` · BEFORE DELETE, UPDATE · `EXECUTE FUNCTION reject_change()`

<a id="exchanges"></a>

## exchanges

**002 · Returns and reversals**  
Optional later link from a return to a distinct new sale.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `return_id` | `integer` | No | — |
| `new_sale_id` | `integer` | No | — |
| `net_usd` | `numeric(16,2)` | No | — |

### Keys and constraints

- `exchanges_net_usd_check` · `CHECK (net_usd <> 'NaN'::numeric)`
- `exchanges_new_sale_id_fkey` · `FOREIGN KEY (new_sale_id) REFERENCES sales(id)`
- `exchanges_return_id_fkey` · `FOREIGN KEY (return_id) REFERENCES customer_returns(id)`
- `exchanges_pkey` · `PRIMARY KEY (id)`
- `exchanges_new_sale_id_key` · `UNIQUE (new_sale_id)`
- `exchanges_return_id_key` · `UNIQUE (return_id)`

<a id="retail-effects"></a>

## retail_effects

**002 · Returns and reversals**  
Exactly one typed sale, return or cancellation source for a retail posting.

| Column | Type | Nullable | Default or generated expression |
| --- | --- | --- | --- |
| `id` | `integer` | No | `identity` |
| `sale_line_id` | `integer` | Yes | — |
| `return_line_id` | `integer` | Yes | — |
| `cancellation_line_id` | `integer` | Yes | — |
| `actor_id` | `integer` | No | — |

### Keys and constraints

- `retail_effects_check` · `CHECK (num_nonnulls(sale_line_id, return_line_id, cancellation_line_id) = 1)`
- `retail_effects_actor_id_fkey` · `FOREIGN KEY (actor_id) REFERENCES employees(id)`
- `retail_effects_cancellation_line_id_fkey` · `FOREIGN KEY (cancellation_line_id) REFERENCES cancellation_lines(id)`
- `retail_effects_return_line_id_fkey` · `FOREIGN KEY (return_line_id) REFERENCES customer_return_lines(id)`
- `retail_effects_sale_line_id_fkey` · `FOREIGN KEY (sale_line_id) REFERENCES sale_lines(id)`
- `retail_effects_pkey` · `PRIMARY KEY (id)`
- `retail_effects_cancellation_line_id_key` · `UNIQUE (cancellation_line_id)`
- `retail_effects_return_line_id_key` · `UNIQUE (return_line_id)`
- `retail_effects_sale_line_id_key` · `UNIQUE (sale_line_id)`

### Additional indexes

- `CREATE INDEX idx_retail_effects_actor_id ON shelfwise.retail_effects USING btree (actor_id)`

### Triggers

- `immutable_retail_effects` · BEFORE DELETE, UPDATE · `EXECUTE FUNCTION reject_change()`
- `retail_stock` · AFTER INSERT · `EXECUTE FUNCTION post_retail()`

## Views

### latest_count_entries

Last saved revision per pass and line.

`id` integer, `session_id` integer, `line_id` integer, `pass_id` integer, `revision` integer, `shelf_qty` integer, `storage_qty` integer, `physical_qty` bigint, `entered_by` integer, `physical_counter` text, `saved_at` timestamptz

### blind_count_entry

Operator projection for the open pass. Filter by assigned session in the API.

`session_id` integer, `line_id` integer, `pass_id` integer, `book_code` text, `title` text, `shelf_label` text, `storage_label` text, `revision` integer, `shelf_qty` integer, `storage_qty` integer, `physical_qty` bigint, `saved_at` timestamptz

### inventory_availability

Sellable quantity and current price without cost. Also check the store pause.

`edition_id` integer, `book_code` text, `title` text, `status` text, `price_usd` numeric(16,2), `sellable_qty` integer

### inventory_summary

Posted, held, free, minimum and stock state.

`edition_id` integer, `posted_qty` integer, `held_qty` integer, `free_qty` integer, `minimum_qty` integer, `stock_status` text

### order_fulfilment

Remaining units after acceptance and closure.

`order_line_id` integer, `order_id` integer, `edition_id` integer, `quantity` integer, `outstanding` bigint

### ledger_reconciliation

Compare balance projection to movements and active holds.

`edition_id` integer, `posted_qty` integer, `held_qty` integer, `ledger_qty` bigint, `active_holds` bigint

### count_results

Submitted first and verified quantities and signed differences. Restricted.

`session_id` integer, `line_id` integer, `edition_id` integer, `expected_qty` integer, `first_qty` bigint, `verified_qty` bigint, `first_difference` bigint, `verified_difference` bigint

### count_accuracy

Final percentage only after completion with verified results.

`session_id` integer, `titles` bigint, `first_pct` numeric, `verified_pct` numeric

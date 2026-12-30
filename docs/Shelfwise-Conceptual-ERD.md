# Shelfwise — Business entities and conceptual ERD

**Database design · Step 01 · Review draft 0.1 · 29 December 2026**

Shelfwise serves a single Cambodian bookstore. The first release must explain where each book came from, how many copies are available, what staff counted and why any balance changed. Start with **Book Edition**, the stock identity shared by those workflows.

The requirements define behavior. The entity names, links and grouping below are design proposals. A business concept may become a table, a value on another record, a constrained relationship or a calculated view. This draft intentionally leaves PostgreSQL columns, indexes, keys and Drizzle definitions for the next design step.

## Reading this model

- **One** means exactly one. **Optional** means zero or one. **Many** can include none unless a minimum is given.
- In the diagrams, `||` means exactly one, `o|` or `|o` means zero or one, `o{` means zero or many and `|{` means one or more. Read the symbol at each end to learn how many of that entity can be related to one record at the other end.
- Each diagram shows part of the same model. Repeated names refer to the same business concept. Links such as the employee who created a record are described in the text where drawing every link would obscure the main relationship.
- A **line** is one item within a document. For example, a purchase order containing three different editions has at least three order lines. A **version** preserves the facts submitted for a particular review.

| Area | Main question | Scope |
|---|---|---|
| 01 · Store and staff | Who acted, and with what authority? | Core, authentication design later |
| 02 · Catalog and pricing | Which edition is stocked and at what approved price? | Core |
| 03 · Opening inventory | Which version of the opening figures was posted? | Core |
| 04 · Purchasing | What was ordered, accepted, rejected or returned? | Core |
| 05 · Inventory ledger | What quantity is recorded and what can be sold? | Core |
| 06 · Damage and recovery | Why are units unavailable and which can be restored? | Core |
| 07 · Physical counts | What did staff observe and how was it reconciled? | Core |
| 08 · Review and evidence | Who approved which version, and did it execute? | Core |
| 09 · Sales and settlement | How will sales, returns and payments connect? | Later |
| 10 · Verification | Can the model explain common and exceptional cases? | Design review |

## 01 · Store and staff

| Concept | What one record represents | Relationships |
|---|---|---|
| Store Profile | The bookstore’s identity, locale, business hours and settings | One profile for the deployment. It provides context for all staff and store operations. No branch hierarchy is required. |
| Employee | A person whose actions Shelfwise attributes to them | One employee may operate many counts, create orders, report damage, request reviews or make eligible decisions. Deactivation preserves history. |
| Staff Account | An individual sign-in identity | Proposed zero or one per employee so physical helpers can be recorded without a login. Each account belongs to one employee. Account credentials, sessions and recovery design are deferred. |
| Role | One of Admin, Manager or Cashier | Each staff account has exactly one current role. Many accounts may share a role. Preserve the role at the time of each historical action. |
| Exchange Rate | A dated KHR-per-USD quotation activated by an Admin | A store can have many historical rates and one active rate once configured. Preserve the conversion used on KHR supplier quotes and later on sales. |

A person may help with a count without entering data. Only the active assigned operator has write authority. Keep helper names or references on the count participation record. The owner’s ability to manage roles does not require a custom permission editor.

## 02 · Catalog and pricing

**One Book Edition is one independently stocked product.** A Khmer paperback, an English paperback and an English hardcover of the same work have three codes, three balances and independent price histories. Ten identical copies of one paperback share one balance. ISBN is optional. The internal code identifies even a book without an ISBN.

```mermaid
erDiagram
    CATEGORY ||--o{ BOOK_EDITION : classifies
    BOOK_LANGUAGE ||--o{ BOOK_EDITION : identifies
    PUBLISHER |o--o{ BOOK_EDITION : publishes
    BOOK_EDITION ||--o{ EDITION_AUTHOR : credits
    AUTHOR ||--o{ EDITION_AUTHOR : contributes
```

| Concept | What one record represents | Relationships |
|---|---|---|
| Book Edition | A particular title, language, edition and separately sold format | Exactly one primary category and book language. Optional publisher, cover, ISBN, edition description, format and year. One stock balance. |
| Category | A maintained catalog grouping | A category may classify many editions. Each edition has one primary category, active when assigned. |
| Book Language | The language of a publication | One language can describe many editions. Staff interface language is a separate preference. |
| Publisher | A publishing organization | Proposed optional single publisher per edition. A publisher may publish many editions. |
| Author and Edition Author | A contributor and one credit linking them to an edition | Many-to-many. Each credit refers to one author and one edition. An edition can have zero credits. Names alone are insufficient to identify authors. |
| Location Label | A maintained shelf or storage label | Many editions can share a label. Proposed optional primary shelf and storage labels per edition. Labels aid search and carry no live quantity. |
| Selling Price | One approved USD price effective for an edition | An edition has zero or many historical prices and at most one current price. A valid current price is required for sale. |
| Price Change | One proposal or direct price action with a reason | One edition can have many changes. At most one is pending. A successful change produces a price version. Initial import may establish a price directly. |

Keep invoice cost, moving average inventory cost and approved selling price distinct. A change in purchase cost does not authorize a price change. Purchase cost history comes from purchase and receipt lines. Valuation history comes from costed postings.

**Proposed simplification.** Store the title on Book Edition initially. Add a parent Book Work if staff need to group translations, editions or formats under one shared title page. The optional parent would own no stock.

## 03 · Opening inventory

```mermaid
erDiagram
    IMPORT_BATCH ||--|{ IMPORT_VERSION : retains
    IMPORT_VERSION ||--o{ IMPORT_ROW : contains
    IMPORT_ROW ||--o{ VALIDATION_ISSUE : produces
    IMPORT_ROW |o--o| OPENING_ENTRY : supplies
    BOOK_EDITION ||--o| OPENING_ENTRY : starts_with
```

| Concept | Relationship and rule |
|---|---|
| Import Batch | One setup operation with an uploader and one or more workbook versions. Only one version can commit successfully. |
| Import Version | One uploaded file and validated preview belonging to one batch. Approval concerns that exact version. Preserve superseded and rejected versions. |
| Import Row | One proposed edition and its proposed initial price, cost and quantity. Invalid or unmatched rows may have no catalog link. Create the final edition only on successful commit. |
| Validation Issue | One row or field problem, rejected value and corrective guidance. File-level errors can attach directly to the version. |
| Opening Entry | One initial quantity and cost for one edition. May come from one committed row or be recorded individually by Admin. Proposed maximum of one initial entry per edition. Preserve an explicit zero. |

An edited workbook requires a new validation and approval. Commit all books, authorized prices, costs and opening quantities together. A retry cannot create another opening posting. Close setup when normal trading starts. Capture zero as an opening fact even if the ledger records only nonzero changes.

## 04 · Suppliers, purchasing and receiving

```mermaid
erDiagram
    SUPPLIER ||--o{ PURCHASE_ORDER : receives
    PURCHASE_ORDER ||--|{ ORDER_LINE : contains
    BOOK_EDITION ||--o{ ORDER_LINE : ordered_as
    PURCHASE_ORDER ||--o{ GOODS_RECEIPT : fulfilled_by
    GOODS_RECEIPT ||--|{ RECEIPT_LINE : contains
    ORDER_LINE ||--o{ RECEIPT_LINE : inspected_in
```

This view shows submitted orders and recorded deliveries. An unfinished draft can temporarily contain no lines.

| Concept | Relationship and rule |
|---|---|
| Supplier and Supplier Edition | A supplier offers many editions and an edition can have many suppliers. Supplier Edition represents one sourcing relationship, including possible suppliers before any order exists. |
| Purchase Order | One request through authorization, placement and closure for one supplier. Keep each submitted version and its approved terms. The same business reference follows the lifecycle. |
| Order Line | One edition, authorized quantity and cost within an order. It may be fulfilled across many receipt lines. Material changes require renewed authorization. |
| Order Closure | An Admin-authorized cancellation or closure of remaining quantities. Record affected order lines, quantities and reason. Receiving history stays intact. |
| Goods Receipt | One delivery against one order in this proposal. It has a distinct reference, receiving employee and delivery time. Each partial or replacement delivery creates another receipt. |
| Supplier Invoice | Supplier document linked to the delivery, supplier and optional stored file. Allow several deliveries to cite one invoice. No payment is inferred from the invoice. |
| Receipt Line | What arrived against one order line in one delivery. Accepted plus rejected equals delivered. The receipt and order line must refer to the same order. |
| Supplier Rejection | A refused quantity, reason, evidence and follow-up outcome on a receipt line. Refused units contribute no balance, valuation or internal damage loss. |
| Supplier Return and Return Line | A supplier return contains one or more lines. Each traces units to the original receipt line and, when applicable, a rejection or previously written-off damage record. Deduct only eligible accepted units still in stock. |

**Ordered quantity outstanding** equals authorized quantity minus cumulative accepted quantity minus formally closed quantity. Ordering and supplier rejection have no stock effect. An accepted receipt line posts once. Approval is required for every Manager purchase, regardless of amount.

## 05 · Inventory balance and movement history

```mermaid
erDiagram
    BOOK_EDITION ||--|| STOCK_BALANCE : has
    BOOK_EDITION ||--o{ STOCK_MOVEMENT : changes_through
    BOOK_EDITION ||--o{ STOCK_HOLD : subject_to
    BOOK_EDITION ||--o{ SALE_RESTRICTION : subject_to
    STOCK_MOVEMENT |o--o{ STOCK_MOVEMENT : corrected_by
```

| Concept | Relationship and rule |
|---|---|
| Stock Balance | Exactly one current balance per edition, even at zero. Includes the current moving average cost and minimum stock setting for that edition in this proposal. Inventory alone changes posted stock. |
| Stock Movement | One immutable signed posting for one edition and one source operation or line. Preserve before and after quantities, cost, actor, occurrence and posting times, reason and applicable approval. A correction links to its original posting. |
| Stock Hold | A quantity temporarily unavailable because of a specific damage report. Many holds can affect the same edition. Release or consume each hold once. |
| Sale Restriction | A title-level block linked to an unresolved confirmed shortage. Preserve when it began and when it was lifted. An excess never increases available stock before approval. |
| Stock Adjustment | A proposed correction of one edition with reason, source and signed quantity. A count discrepancy may lead to revised requests. Only a valid executed adjustment posts a change. Manual corrections and recoveries can also create adjustments. |

**Posted copies** equal the sum of signed movements. **Free copies** equal posted copies less active held copies. Never allow negative quantities or holds above posted stock. **Sellable copies** are zero for a blocked, inactive, archived or unpriced edition. Otherwise use free copies. A storewide trading pause is a separate count-session condition.

Preserve source identity across all postings. An approved adjustment linked to a damage report or recovery must reference the same stock effect. Prevent a second posting for the same operation. The next design step should specify enforceable links to the source documents.

| Source event | Effect on the ledger |
|---|---|
| Opening entry or accepted receipt line | Add the posted quantity. A rejection adds nothing. |
| Pending damage hold | No movement. Reduce free copies immediately. |
| Confirmed damage, loss or eligible supplier return | Deduct once. Consume any related hold at the same time. |
| Count entry, recount or unexecuted approval | No movement. Preserve the observation, restriction or decision. |
| Authorized correction or recovery | Post the signed correction once. Retain the source and any original movement. |
| Later sale, refund or cancellation | Deduct sold copies or restore eligible physical returns. A payment-only correction has no effect. |

A receipt recalculates moving average cost from existing value and accepted incoming cost. Preserve historical costs on movements. Retain original labels and references even after an edition is archived.

## 06 · Damage, missing copies and recovery

```mermaid
erDiagram
    DAMAGE_INCIDENT ||--|{ DAMAGE_REPORT : groups
    BOOK_EDITION ||--o{ DAMAGE_REPORT : affected_by
    DAMAGE_REPORT ||--o| STOCK_HOLD : may_create
    DAMAGE_REPORT ||--o{ DAMAGE_DISPOSITION : resolved_by
    BOOK_EDITION ||--o{ LOSS_REPORT : investigated_in
    LOSS_REPORT ||--o{ RECOVERY : recovered_through
```

| Concept | Relationship and rule |
|---|---|
| Damage Incident | Proposed grouping of known related reports. Evaluate total copies and carrying cost across the incident. A single isolated report can form its own incident. |
| Damage Report | One edition, employee, amount, incident time, reason, description and optional evidence. May reference a supplier or purchase. Only accepted stock can be damaged in this workflow. |
| Damage Disposition | An inspection or resolution affecting some or all reported units. Keep quantities and outcomes such as clearance, disposal, supplier return or restoration. Disposal of already deducted units has no second stock effect. |
| Loss Report | A suspected or confirmed loss of an edition, with investigation notes and optional count discrepancy. Missing units always require Admin authorization. Link the confirmed loss to its one posted deduction. |
| Recovery | One discovery against one original approved loss. Multiple recoveries may reference one loss, up to the quantity still missing. Record who found it, where, condition and decision. Restore only approved resellable units at the original loss cost when available. |

For a Manager, independent posting requires both **at most five related copies** and **at most USD 50 in carrying cost**. Above either limit, hold the copies immediately. Approval clears the hold and deducts once. Rejection requires an inspection outcome before releasing unsafe copies. Managers see the outcome without the restricted carrying cost.

A recovered damaged unit stays outside sellable stock until cleared. A damaged copy restored after a write-off uses a linked positive adjustment. Supplier rejections and later defective customer returns remain separate from internal damage to accepted stock.

## 07 · Full stock counts and investigation

```mermaid
erDiagram
    COUNT_SESSION ||--|{ COUNT_LINE : freezes
    BOOK_EDITION ||--o{ COUNT_LINE : included_in
    COUNT_SESSION ||--o{ COUNT_PASS : contains
    COUNT_LINE ||--o{ COUNT_ENTRY : observed_in
    COUNT_PASS ||--o{ COUNT_ENTRY : collects
    COUNT_LINE ||--o| DISCREPANCY : may_raise
```

This view applies once a count starts. A draft may have no snapshot yet. A count line is the frozen expectation. An entry is what staff physically observed during one pass.

| Concept | Relationship and rule |
|---|---|
| Count Session | One referenced count with scope, status, cut-off time and eventual reviewer. Only one full session may be open, including unresolved review. Multiple drafts are allowed. |
| Count Participation | Links a session to its operators and optional helpers. Keep assignment intervals or transfer history. Exactly one Admin or Manager may enter counts at a time. Transfers revoke the prior operator’s write authority. |
| Count Line | Exactly one frozen snapshot for each included edition in a started session. Preserve expected quantity, labels and time. Identify segregated damage separately. Include active zero-stock editions and inactive editions with inventory. |
| Count Pass | An initial count or a later recount for one session. A recount can cover only disputed lines. Preserve submitted passes. |
| Count Entry | Joins one count line to one pass of the same session. Store shelf and storage observations separately, plus operator and save state. One current entry per pair. Preserve earlier revisions and never overwrite submitted evidence. |
| Discrepancy | A case for a line that differs from its expectation. Preserve first and final differences even if recount resolves the issue. Every initial difference requires at least one blind recount. |
| Investigation | One recorded check, explanation or follow-up on a discrepancy. Allow multiple findings. A single-edition investigation can start independently of a full count. |
| Resolution | The outcome of a case, such as counting error, linked source correction, loss or authorized adjustment. Preserve renewed reviews, but apply each affected unit only once. |

**Entry rules.** Hide expected quantities on blind entry, API responses, print sheets and recount entry. Require both observations. A blank is incomplete. Explicit zero is valid. Only acknowledged saves count as saved. A count entry never changes posted stock.

**Release rules.** Pause stock-changing operations at the cut-off. Resume general trading only after verification, documentation and appropriate title restrictions. A confirmed shortage blocks sales of the entire edition. Excess copies remain excluded pending approval. Preserve the count even when corrections are later posted.

**Reconciliation.** Compare verified physical quantity to the frozen expectation. Resolve known source errors through the original workflow. Before posting any remaining difference, recheck intervening movements. Never reset today’s balance to an earlier count.

## 08 · Approvals, files, notifications and audit

```mermaid
erDiagram
    EMPLOYEE ||--o{ APPROVAL_REQUEST : submits
    APPROVAL_REQUEST ||--o| REVIEW_DECISION : receives
    EMPLOYEE ||--o{ REVIEW_DECISION : decides
    APPROVAL_REQUEST ||--o| EXECUTION : authorizes
    EXECUTION ||--o{ STOCK_MOVEMENT : may_produce
```

The diagram covers reviewed operations. Direct authorized actions may execute without a request. The execution concept represents successful application of one decision. Failed attempts belong in history. A reviewed purchase authorization can complete without any stock movement.

| Concept | Relationship and rule |
|---|---|
| Approval Request | One requester and one immutable submitted version of one business action. The target may be a price change, import, purchase, supplier return, damage, loss, recovery or adjustment. Each target can accumulate a history of requests. |
| Review Decision | At most one final decision for a request. Capture reviewer, time, outcome and reason. A revision after rejection or material change requires fresh authorization. Track withdrawal, expiration and invalidation. |
| Execution | At most one successful execution per approved request. Recheck authority and source facts before acting. An import can post many lines in a single execution. Store the execution reference on the business operation where practical. |
| File Asset and Attachment | The asset identifies stored content. An attachment links it to a specific cover, invoice, workbook version, investigation, approval or incident. One business record may have multiple attachments. Enforce access for each use. |
| Notification and Notification Recipient | One notification concerns a source event and may reach many employees. Each recipient has an independent read state. A delivery failure must not reverse a stock posting. |
| Audit Event | One employee or system action against a business reference. Preserve the actor’s role, time, reason and relevant before/after facts. A record can have many audit events. Keep this history separate from the quantity ledger. |

A Manager cannot approve their own restricted transaction. Cashiers never approve. Log direct owner actions. Stock warnings depend on changes in free quantity and minimum thresholds. Reading a notification never clears the underlying stock condition.

## 09 · Later connections to sales and settlement

These relationships reserve a place for future work. They do not expand the inventory milestone. Keep sales and returns as authorized sources of stock movement until the POS phase.

```mermaid
erDiagram
    CASH_DRAWER ||--o{ SHIFT : used_in
    EMPLOYEE ||--o{ SHIFT : operates
    SHIFT ||--o{ SALE : records
    SALE ||--|{ SALE_LINE : contains
    BOOK_EDITION ||--o{ SALE_LINE : sold_as
    SALE_LINE ||--o{ CUSTOMER_RETURN_LINE : returned_against
```

| Future concepts | How they connect |
|---|---|
| Cash Drawer, Shift, Cash Count and Shift Discrepancy | Each shift belongs to one drawer and one operator. At most one active shift per drawer and per operator. Preserve opening amounts and each closing count by currency. Differences require review and may require recounts. |
| Cash Movement | A physical receipt, change, payout or reversal affects one shift and currency. Link the original payment, refund or correction. A digital payment never adds drawer cash. |
| Cart and Cart Line | One operator and shift own the unpaid cart. Its lines reference editions. Holding a cart reserves no inventory. A cart can become at most one completed sale. |
| Discount and Discount Allocation | One cart may have at most one applied discount. Retain its reason and approval. Allocate the accepted amount across individual sale lines for later refund calculations. |
| Sale and Sale Line | A completed sale belongs to one shift and contains one or more lines. Each line preserves the edition, quantity, original price, allocated discount and unit cost. A sale has no mandatory customer account. |
| Checkout Attempt, Payment Method and Payment | Multiple attempts may precede one sale. A positive completed sale has exactly one successful settlement in one tender currency. A zero-value giveaway needs no payment. Preserve the rate, tender, change and rounding applied. |
| Payment Reconciliation and Payment Correction | Unmatched funds may have no sale yet. Link their resolution to a recovered sale or return of funds. Preserve original and corrected methods. Payment-only changes have no stock effect. KHQR implementation remains deferred. |
| Sales Receipt and Receipt Copy | One numbered original per completed sale. A reprint refers to that same original. Record each copy without creating a second sale. This document is distinct from a Goods Receipt. |
| Customer Return, Customer Return Line and Refund | One request references an original sale. Each return line points to a sale line. Several partial returns may consume its eligible quantity. A refund records actual funds returned. Only resellable copies increase inventory. |
| Returned Item Condition | A defective returned unit links to the original return line. It remains segregated without another deduction. |
| Sale Cancellation and Reversal | A sale may have multiple requests but at most one executed cancellation. Preserve money returned, authorization, linked documents and eligible physical stock reversals. |
| Exchange | Later extension linking an authorized customer return to a new sale. Keep the two stock effects traceable independently. |

Partial counts and reorder suggestions belong to v1.1. Partial counts can reuse the existing session and line concepts with a narrower scope. Reorder suggestions can initially be computed from target, free and eligible on-order quantities.

## 10 · Review before designing tables

### What to calculate rather than maintain independently

| Result | Business records that explain it |
|---|---|
| Free and sellable quantities | Balance, active holds, title restrictions, edition status and valid price |
| Low or out-of-stock state | Free copies and the edition’s minimum |
| Stock valuation | Free quantity and current average cost, with held units shown separately |
| Outstanding purchase quantity | Authorized lines, accepted receipt quantities and closed quantities |
| Count completion and accuracy | Required entries, frozen expectations and verified results before corrections |
| Dashboards, movement reports and approval queues | Existing transaction records filtered by role and status |

A stored balance can make reads fast, but it must reconcile with the ledger. Screens, status labels, file formats, exported summaries and API routes do not each need a business entity. A version, outcome or subtype also does not automatically require a dedicated table.

### Walkthroughs that the model must explain

| Scenario | Expected evidence |
|---|---|
| Order 100, accept 95, reject 5, receive 5 replacements | One order line, two receipt lines, rejection history and movements of +95 and +5. No internal damage loss. |
| Report six damaged copies out of 25 | While pending, 25 posted and 19 free. Approval consumes the hold and posts −6 once. Both quantities then equal 19. |
| Expect 25, first count 22, recount 25 | One snapshot, two pass entries, a resolved discrepancy and no movement. |
| Expect 15, verify 17, then sell 3 before approval | Current balance becomes 12. If the excess remains unexplained, post +2 to reach 14. A late receipt explaining the excess removes the need for that extra correction. |
| Lose three copies, recover two | One approved loss linked to a recovery. Only one further copy remains eligible. |
| Revise a submitted opening workbook | Preserve the first preview and invalidate its authorization. Only the newly approved version can commit. |

### Design proposals to confirm

1. Use Book Edition as the first catalog identity. Add a separate Book Work only if grouping formats and translations is a required workflow.
2. Give each edition one optional primary shelf and one optional storage label. Add more labels only if a single edition must be found in multiple positions.
3. Use one purchase order per goods receipt. A delivery covering several orders can be split into separate receipts sharing an invoice reference.
4. Model one current count entry per line and pass, with retained revision history. Keep expedited autosave updates separate from immutable submitted passes.
5. Keep an employee profile independent of sign-in credentials so helpers can be recorded without sharing accounts.

**Next design step.** Once the concepts are accepted, map them into a logical PostgreSQL schema starting with catalog and pricing. Choose entity keys, required fields, uniqueness, join records and history constraints. Review the transaction rules before drawing the physical ERD.

### Requirements traceability

| Saved source | Relevant coverage |
|---|---|
| Shelfwise-Functional-Requirements.md | FR-AUTH, FR-SET, FR-BOOK, FR-IMP, FR-PRICE, FR-PUR, FR-INV, FR-COUNT, FR-APR, FR-NOT and FR-AUD. Later workflows use FR-SHIFT through FR-CAN. |
| Shelfwise-Inventory-Control-and-Stock-Checking.md | IC-01 through IC-60 and INV-D01 through INV-D20. These take precedence where earlier inventory drafts differ. Separate implementation assumptions remain proposals. |
| Shelfwise-Technology-Stack-and-Architecture.md | Sections 02–06 and 16–17. The inventory module alone changes balances. Business modules share PostgreSQL and maintain explicit ownership. |

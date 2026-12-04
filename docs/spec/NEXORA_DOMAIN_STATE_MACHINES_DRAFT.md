# NEXORA — Domain State Machines
## Target contract v0.2 — 2026-12-05

**Status:** Normative working-draft target; NOT APPROVED FOR IMPLEMENTATION. This document defines business states and command semantics, not current implementation. Every command is tenant-scoped, server-authorized, version-checked and transactional. Rejected commands MUST leave the aggregate, stock buckets, ledger and audit unchanged.

## 1. Common command and quantity contract

Every state-changing command carries: resource ID, `expectedVersion`, stable `operationId`, and typed command payload. The server derives tenant, actor, role, owner/assignee and warehouse grants from authenticated context. Client-supplied values for those fields are ignored/rejected.

- Same operation ID + same canonical payload hash returns the original outcome; same ID + different hash returns conflict. Idempotency scope is tenant + actor + operation family unless the API contract defines a narrower scope.
- A successful command increments aggregate version exactly once and commits business rows, stock buckets, ledger, audit and idempotency outcome atomically.
- Quantities are positive integers for discrete stock. Fractions, zero, negatives, NaN, Infinity and unsafe integer overflow are rejected before mutation. No Math.round/coercion.
- Bucket updates are conditional. A missing row, insufficient quantity or mismatch between document totals and bucket totals aborts the whole transaction. MAX(0, ...) MUST NOT be used to conceal an invariant violation.
- Terminal states reject ordinary mutations. Corrections are new, linked, authorized operations; historical events are not overwritten.
- All timestamps are UTC instants; business dates remain date-only values. All events retain actor, role, tenant, occurred-at, operation/correlation ID, reason where applicable and before/after references.

## 2. Product lifecycle

Product lifecycle is independent of commercial availability.

**Lifecycle states:** `ACTIVE`, `ARCHIVED`.  
**Availability:** `AVAILABLE_FOR_SALE`, `NOT_AVAILABLE_FOR_SALE` (orthogonal flag).

| Current | Command | Result | Preconditions and effects |
|---|---|---|---|
| absent | createProduct | ACTIVE | Stable ID; tenant-scoped normalized SKU uniqueness; version 1 and audit event |
| ACTIVE | updateProduct | ACTIVE | Typed field validation; append product version; historical snapshots unchanged |
| ACTIVE | disableForSale / enableForSale | ACTIVE | Change availability only; no stock movement |
| ACTIVE | archiveProduct | ARCHIVED | Block while physical/reserved/inbound/outbound transit, active reservation, open transfer, unresolved receipt/adjustment or other operational dependency exists; require reason |
| ARCHIVED | restoreProduct | ACTIVE | Same ID; check current SKU collision and valid references; no stock reset; audit |
| ARCHIVED | updatePermittedMetadata | ARCHIVED | Only explicitly non-operational metadata; append version |

Hard delete is prohibited whenever any operational, financial, document, audit or historical reference exists. SKU is never reused after archive. Product rename/SKU change never rewrites quote, transfer, receipt or audit snapshots. Exceptional deletion is Director-authorized only after a proven zero-reference check; the default remains no hard delete.

## 3. Reservation lifecycle

A reservation header contains immutable creator, current responsible Manager, optional quote/revision link, expiry (nullable until policy is configured), reason and version. Each line stores requested, allocated/reserved, fulfilled and released quantities. For every line:
`reservedRemaining = reservedTotal - fulfilledQty - releasedQty`; values cannot be negative. The warehouse reserve bucket equals the sum of active remaining reservations for that product/warehouse.

**Header states:** `ACTIVE`, `PARTIALLY_FULFILLED`, `FULFILLED`, `PARTIALLY_RELEASED`, `RELEASED`, `EXPIRED`, `CANCELLED`.

| Current | Command | Result | Preconditions and effects |
|---|---|---|---|
| absent | createReservation | ACTIVE | One or more lines; positive integer quantities; sufficient available physical stock per line; increment reserve bucket and create lines atomically |
| ACTIVE / PARTIALLY_FULFILLED / PARTIALLY_RELEASED | fulfill(q) | PARTIALLY_FULFILLED or FULFILLED | Warehouse physical actor with assigned-warehouse grant; q ≤ remaining reserved; decrement physical and reserve; ledger + audit |
| ACTIVE / PARTIALLY_FULFILLED / PARTIALLY_RELEASED | release(q) | PARTIALLY_RELEASED or RELEASED | Authorized Manager/Director policy action, explicit reason and quantity; reduce reserve only; no physical movement |
| eligible non-terminal state | cancel | CANCELLED or PARTIALLY_RELEASED | Cancellation closes remaining commercial commitment only through explicit release quantity operation in the same transaction or a separately recorded release command; never creates physical stock |
| eligible non-terminal state | expire | EXPIRED | Only when a configured expiry policy says due; expiration event and release quantity are explicit, audited and atomic |
| eligible non-terminal state | extendExpiry | same state | Director/policy-authorized; explicit new expiry, reason and audit; disabled while NS-385 policy remains unresolved |

State derivation is quantity-based, not client-selected: fully fulfilled => FULFILLED; zero remaining due to release => RELEASED; expiry => EXPIRED; cancellation => CANCELLED; otherwise any fulfilled quantity => PARTIALLY_FULFILLED; otherwise any released quantity => PARTIALLY_RELEASED; else ACTIVE. A cancelled/expired header may retain fulfilled history, but cannot retain unaccounted reserved quantity. No automatic expiry/release is enabled until policy parameters are approved. Reservation creator is immutable; responsible Manager follows linked quote reassignment per S9. Warehousekeeper may fulfill physical quantities but cannot release, cancel for commercial reasons or extend expiry.

## 4. Internal transfer lifecycle

Transfer header has source/destination warehouses, requester, approver, lines, dispatch/receipt operations and version. Each line separately tracks requested, dispatched, received, returned-to-source, lost and damaged quantities. No quantity may be counted in two outcomes. Source physical is reduced only at dispatch; in-transit is increased in the same transaction.

**Header states:** `DRAFT`, `PENDING_APPROVAL`, `APPROVED`, `DISPATCHED`, `PARTIALLY_RECEIVED`, `RECEIVED`, `REJECTED`, `CANCELLED`, `EXCEPTION_CLOSED`.

- DRAFT → PENDING_APPROVAL: validate distinct warehouses, lines, integer quantities, source availability and actor scope.
- PENDING_APPROVAL → APPROVED / REJECTED: authorized Director/approver; requester cannot approve own transfer. Rejection requires reason and no stock effect.
- APPROVED → DISPATCHED: physical dispatch confirmation; source physical decreases and transfer transit increases atomically. Only dispatched quantities enter transit.
- DISPATCHED / PARTIALLY_RECEIVED → PARTIALLY_RECEIVED / RECEIVED: destination records actual received quantities per line; transit decreases and destination physical increases atomically.
- Discrepancy command records measured lost/damaged quantities with controlled reason, evidence/comment and actor. These quantities leave transit but do not enter destination physical. A discrepancy does not masquerade as receipt.
- APPROVED but not dispatched → CANCELLED: no stock movement.
- DISPATCHED / PARTIALLY_RECEIVED: cancellation request is not a stock transition. Any physical return to source requires a separate return shipment/receipt command with measured quantity; transit/source/destination buckets update only on confirmed handover/receipt events.
- EXCEPTION_CLOSED is allowed only when every dispatched unit is accounted for as received, returned, lost or damaged and a Director/authorized approver closes with reason.
- No `instantReceive` shortcut. Dispatch and receipt are separate physical facts.

## 5. Supplier inbound lifecycle

Keep CSV review item, supplier order, supplier shipment and receipt operation as distinct records.

**Review item:** `REQUIRES_DETAILS` → `CONVERTED_TO_SHIPMENT` or `CLOSED_WITHOUT_SHIPMENT`. Conversion requires supplier/counterparty, destination, shipment reference/date and expected lines; close requires reason. One review item converts at most once.

**Shipment states:** `DRAFT`, `ORDERED`, `DISPATCHED`, `PARTIALLY_RECEIVED`, `RECEIVED`, `CANCELLED`, `EXCEPTION_CLOSED`.
- ORDERED is a commercial/order state and creates no transit.
- DISPATCHED requires explicit supplier dispatch evidence and creates incoming transit for dispatched quantities.
- Each receipt operation records actual received, damaged and short/lost quantities separately. Only actual good received quantity increases physical stock; all outcomes reconcile against dispatched quantity.
- Partial receipt is repeatable. Each receipt has operation ID, actor, timestamp, destination, line quantities and reason/evidence for discrepancies.
- Cancel before dispatch has no stock effect. After dispatch, cancellation cannot erase transit; return/claim/discrepancy must account for all dispatched quantities.

## 6. Stock adjustment and stocktake lifecycle

Adjustment is a command aggregate, not a free-form direct bucket edit.

- A Director-administered reason dictionary distinguishes at minimum write-off, damage, loss, surplus and correction; codes have stable IDs and cannot be physically deleted while referenced (P2).
- Adjustment records warehouse/product, direction, positive integer quantity, reason code, required comment/evidence where configured, actor, timestamp, before/after balances, operation ID and expected version.
- Outflow cannot consume reserved stock. Inflow/outflow updates physical quantity and append-only stock ledger in one transaction.
- Stocktake session states: `OPEN`, `COUNTING`, `REVIEW_REQUIRED`, `APPROVED`, `POSTED`, `CANCELLED`. Count submissions are observations, not stock mutations. Variance requires authorized review and generates explicit adjustment operations; posting is atomic and idempotent.
- Corrections never edit prior adjustment/ledger rows; they create linked reversing/correcting operations. Reason dictionary values and any legal retention are governed separately.

## 7. Quote lifecycle

**Quote root:** stable quote number, immutable creator, current assignee, seller/counterparty references, revision sequence and lifecycle.  
**Revision states:** `DRAFT`, `ISSUED`, `SENT`, `ACCEPTED`, `REJECTED`, `EXPIRED`, `CANCELLATION_REQUESTED`, `CANCELLED`, `SUPERSEDED`.

- Draft edits require current assignee or Director; creator identity never changes.
- Issue atomically assigns the next unique, non-reusable company-wide quote number at first issue (C25), snapshots seller requisites, counterparty identity, lines, currency, prices, payment/delivery terms, calculation and validity; issued revision becomes immutable.
- Send records delivery event/channel/time and references the immutable revision/artifact. Sending does not rewrite the revision.
- Material change creates a new revision under the same root quote number; earlier issued revisions remain immutable and accessible according to current ACL.
- ACCEPTED / REJECTED / EXPIRED / CANCELLED / SUPERSEDED revisions are terminal for ordinary edits. A new revision/reissue must be an explicit command with policy guard; no silent reopen.
- Manager may draft/edit/issue/send own or currently assigned quote; cancellation is a request to Director. Director may cancel/reassign. Reassignment changes current assignee only and audits old/new assignee; it never rewrites creator.
- Quote state changes do not implicitly reserve/release stock. Reservation linkage and lifecycle remain separate commands.

## 8. CSV catalogue import lifecycle

**States:** `UPLOADED`, `PARSED`, `PREVIEW_READY`, `REJECTED`, `CONFIRMED`, `APPLYING`, `APPLIED`, `FAILED`, `EXPIRED`.

- Upload validates size, encoding and file type; parsing uses RFC 4180-compatible quoting and retains raw source values.
- PREVIEW_READY stores immutable source hash, schema version, catalog version, normalized proposed operations, row diagnostics and a single-use confirmation token.
- Confirm requires authorized actor, unexpired token, exact source hash and unchanged required catalog preconditions. Reuse or stale version is rejected.
- Apply is a durable job. It is either all-or-nothing or explicitly chunked/resumable; chosen mode is visible before confirmation. Each row operation is idempotent and checkpointed.
- Failure result reports exact applied/rejected/pending row counts and whether rollback was complete. No ambiguous partial-success response. Job retry resumes only uncommitted chunks and cannot duplicate committed rows.
- Preview expiry duration, import limits and job retention are operational TBDs; until configured, imports must not claim durable resumability.

## 9. Audit event lifecycle

Audit events are append-only evidence created in the same transaction as the protected mutation. Required fields: tenant, real actor, represented actor if impersonating, role, action, resource type/ID, occurred-at, operation/correlation ID, source, reason and before/after values or immutable references. Corrections are new linked events. Audit retention, anonymization, tamper-evidence and export filtering remain explicit TBDs; no in-place edit/delete is allowed by the application contract.

## 10. Cross-domain invariants and transaction outcomes

1. Server evaluates authenticated session, active membership, tenant, role, ownership/current assignment, warehouse grant, field projection, resource state and expected version.
2. Business aggregate, affected stock buckets, stock ledger, audit event and idempotency outcome commit atomically.
3. Physical quantity conservation: for each transfer/shipment line, dispatched quantity equals received + returned + lost + damaged + remaining-in-transit, with no negative term or double count.
4. Reservation conservation: reserved total equals fulfilled + released + remaining reserved; aggregate reserve bucket equals sum of remaining active reservation lines.
5. Rejected command leaves all persistent business and stock values unchanged; conflict response exposes only ACL-safe current state.
6. A retry with identical operation identity/payload returns the original outcome; payload mismatch conflicts.
7. No background process silently mutates stock or releases reservation quantities.
8. No UI-provided status, tenant, actor, owner, assignee or warehouse is authoritative.
9. State transitions and quantities are derived by the server; clients cannot set status directly.
10. Every terminal closure requires all quantities reconciled and an explicit closure reason where an exception occurred.

## 11. Required acceptance coverage

- Product: archive blocked by every open dependency; archive/restore preserves ID, history and SKU non-reuse.
- Reservation: partial fulfill/release combinations; release after partial fulfill; cancel/expire with remainder; expiry disabled without policy; Warehousekeeper denied policy release; quote reassignment changes responsible scope.
- Transfer: requester self-approval denied; dispatch separate from receipt; partial/multiple receipts; loss/damage/return accounting; cancellation never restores physical stock without return receipt; duplicate operation replay; invariant mismatch rollback.
- Supplier inbound: order creates no transit; dispatch creates transit; partial receipts and discrepancy accounting; cancellation before/after dispatch.
- Adjustment/stocktake: each reason code; reserved stock protected; count variance approval; correction is linked reversal, not mutation.
- Quote: immutable creator; issue number uniqueness; revision snapshots; assignment ACL; cancellation request vs Director action; quote state does not mutate reservation.
- CSV: quoted values, stale preview, reused token, changed catalog version, chunk retry and exact partial result reporting.
- Audit: actor attribution, impersonation dual identity, append-only correction and atomicity.
- All scenarios require positive and negative cases across tenant/object/role scope, expectedVersion conflict, operationId replay and evidence IDs.

## 12. Explicit unresolved parameters (do not invent)

- NS-385: reservation default expiry, grace/notification, extension policy and exact release mechanics.
- NS-258: rate/abuse thresholds and storage/window parameters.
- NS-025 / NS-048 / NS-266 / NS-462: audit integrity, retention, anonymization, filtering and artifact retention/access policy.
- NS-053 / NS-218: deployment topology, proxy/TLS trust and operational capacity.
- Finance: currency scale, rounding and tax/legal requirements.
- CSV: file/row/column limits, preview TTL, job retention and chunk policy.
- Product taxonomy: category-specific attribute schema and visibility.
- These TBDs do not block specification of the state transition invariants above; affected production activation remains gated until values are approved.

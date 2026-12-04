# NEXORA — Domain State Machines
## Working draft 0.1 — 2026-12-04

**Status:** Draft. States are business states, not implementation claims. All transitions must be server-side commands, tenant-scoped, authorized and transactional. A rejected transition MUST leave state and linked quantities unchanged.

## 1. Product lifecycle
States: `ACTIVE`, `ARCHIVED`. A separate sale-availability flag/state may be used to disable commercial selection without archiving.

| From | Command | To | Guard / side effects |
|---|---|---|---|
| absent | createProduct | ACTIVE | Unique normalized SKU policy; stable productId; actor and initial version recorded |
| ACTIVE | updateProduct | ACTIVE | Validate typed fields; write product version and audit atomically |
| ACTIVE | disableForSale | ACTIVE | Commercial availability changes; stock and history remain |
| ACTIVE | archiveProduct | ARCHIVED | Block if physical/reserved/transit quantities, active reservations, open transfers or unfinished documents exist; otherwise record actor/time/reason |
| ARCHIVED | restoreProduct | ACTIVE | Same productId; validate SKU conflict and all references; audit restoration |
| ARCHIVED | updateHistoricalMetadata | ARCHIVED | Only explicitly allowed metadata; historical snapshots remain unchanged |

Hard delete is prohibited when any reference or history exists. SKU is not reused after archival. Rename does not alter historical document snapshots.

## 2. Reservation lifecycle
Reservation header states: `ACTIVE`, `PARTIALLY_FULFILLED`, `FULFILLED`, `RELEASED`, `EXPIRED`, `CANCELLED`. Each line tracks requested, reserved, fulfilled and released quantities independently.

| From | Command | To | Guard / side effects |
|---|---|---|---|
| absent | createReservation | ACTIVE | Available physical free quantity sufficient; reserve bucket and reservation lines created atomically |
| ACTIVE | fulfill(q) | PARTIALLY_FULFILLED or FULFILLED | q positive integer ≤ remaining reserved; physical stock and reserve reduced consistently; ledger event |
| ACTIVE / PARTIALLY_FULFILLED | release(q) | RELEASED or PARTIALLY_FULFILLED | Explicit actor/reason; release only remaining reserved quantity; no physical stock movement |
| ACTIVE / PARTIALLY_FULFILLED | expire | EXPIRED | Only when expiry policy says due; release is explicit and audited, not opaque background decrement |
| ACTIVE / PARTIALLY_FULFILLED | cancel | CANCELLED | Cancellation itself does not return physical stock; reservation release is a separately recorded quantity operation |
| terminal | any quantity mutation | rejected | No implicit reopen; correction uses a new authorized operation |

Expiry policy parameters (default duration, notification/grace, extension authority) remain TBD under NS-385. No silent automatic release.

## 3. Internal transfer lifecycle
Header states: `DRAFT`, `PENDING_APPROVAL`, `APPROVED`, `DISPATCHED`, `PARTIALLY_RECEIVED`, `RECEIVED`, `REJECTED`, `CANCELLED`, `EXCEPTION_CLOSED`.

- Draft → pending approval: validate source/destination differ, positive integer lines and source availability.
- Pending approval → approved/rejected: authorized approver; requester cannot self-approve.
- Approved → dispatched: physical dispatch confirmation; source physical decreases and internal transit increases in one transaction.
- Dispatched/partially received → partially received/received: destination confirms actual quantities; transit decreases and destination physical increases atomically.
- Approved but not dispatched → cancelled: no stock return event because dispatch did not occur.
- Dispatched → cancellation request: does not itself return stock. Physical return requires a separate confirmed return receipt and measured quantities.
- Lost/damaged/partial loss: separate exception outcome with actual quantity, reason, actor, time and audit; never silently treated as receipt or return.
- Terminal states reject duplicate transitions; idempotency keys protect retries.

## 4. Supplier inbound lifecycle
Entities are separate: CSV review item, supplier order, supplier shipment, receipt operation.

Review item states: `REQUIRES_DETAILS`, `CONVERTED_TO_SHIPMENT`, `CLOSED_WITHOUT_SHIPMENT`. Conversion requires supplier/sender, destination warehouse, shipment date and expected arrival. Close requires a reason. One review item links to at most one shipment.

Shipment states: `DRAFT`, `ORDERED`, `DISPATCHED`, `PARTIALLY_RECEIVED`, `RECEIVED`, `CANCELLED`, `EXCEPTION_CLOSED`. Order does not mean dispatch. Dispatch is explicit, actor-attributed confirmation and alone creates incoming supplier transit. Each receipt accepts a positive integer quantity no greater than remaining dispatched quantity; it atomically decreases incoming transit and increases physical stock by actual received quantity. Partial receipts are repeatable with unique operation IDs.

## 5. Quote lifecycle
States: `DRAFT`, `ISSUED`, `SENT`, `ACCEPTED`, `REJECTED`, `EXPIRED`, `CANCELLATION_REQUESTED`, `CANCELLED`, `SUPERSEDED`.

- Create/edit draft: creator and current assignee recorded separately.
- Issue/send: validate seller, buyer, lines, currency, calculations, validity and required snapshots; create immutable revision.
- Reissue after material change: new revision; previous issued/sent revision remains readable and immutable.
- Manager may operate only own/currently assigned quotes and may request cancellation; Director performs cancellation and reassignment.
- Reassignment changes current assignee, never creator identity; history records prior/new assignee and actor.
- Accepted/rejected/expired/cancelled revisions are terminal for ordinary edits. Reopening requires a new revision or explicitly authorized workflow.
- Quote status changes do not silently create/release stock reservations; reservation linkage follows explicit CR-STK commands.

## 6. CSV import lifecycle
States: `UPLOADED`, `PARSED`, `PREVIEW_READY`, `REJECTED`, `CONFIRMED`, `APPLIED`, `FAILED`, `EXPIRED`.

Upload → parse: validate encoding, quoting, schema and limits. Parse → preview: produce immutable plan, source hash, schema version, catalog version and row diagnostics. Preview → confirm: require authorized actor, unexpired single-use token and unchanged source/catalog assumptions. Confirm → applied: transactional or explicitly chunked resumable plan with per-row idempotency and complete result report. Stale or reused token is rejected. Failure must expose whether no rows, some explicitly committed chunks, or all rows were applied; never report an ambiguous partial success.

## 7. Audit event lifecycle
Audit events are append-only business evidence, not mutable status records. Created atomically with the protected mutation. Corrections are new linked events; no in-place rewrite or delete. Every event includes tenant, actor identity, actor role, occurred_at, action, resource type/id, correlation/operation ID, source and before/after or immutable reference where appropriate. Impersonation records both real and represented actors. Retention/anonymization and tamper-evidence mechanism remain controlled TBDs.

## 8. Cross-domain invariants
1. Every transition checks tenant, actor, permission, ownership, current state and expected version on the server.
2. Every quantity transition updates domain document, buckets and ledger in one DB transaction.
3. Idempotency key is unique within a documented actor/tenant/operation scope; same key+same payload returns original result, same key+different payload conflicts.
4. Optimistic concurrency uses version/ETag/updated sequence; stale writes return conflict and current safe state.
5. No client-side status mutation is authoritative.
6. No cancellation is interpreted as physical return without measured confirmation.
7. Terminal states cannot be silently resurrected.
8. Every rejected command leaves no partial side effects.

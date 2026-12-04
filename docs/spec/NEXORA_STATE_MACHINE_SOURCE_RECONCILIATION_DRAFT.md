# NEXORA — State Machine / Current Workflow Source Reconciliation

**Version:** 0.1  
**Date:** 2026-12-04  
**Status:** SOURCE-INSPECTED DRAFT — NOT APPROVED FOR IMPLEMENTATION  
**Scope:** Read-only comparison of target business state machines with current TypeScript DTOs, Express commands and SQLite store transitions.  
**Implementation impact:** Documentation only. No source code, database, customer data or tests changed/run.

## 1. Executive result

The target state-machine draft is materially more complete than the current application. Current code implements simplified, mostly one-shot workflows for single-product reservations and transfers, plus stock adjustments and CSV preview/import. It does not implement the target partial-quantity, approval, expiry, exception, shipment, or commercial-document lifecycles.

Critical conflicts and gaps:

1. **Reservation quantity is rounded rather than strictly validated.** Store code applies Math.round before checking positivity. A fractional input can be silently converted instead of rejected, contrary to the target invariant.
2. **Reservation fulfilment is all-or-nothing.** DTO status only supports active/fulfilled/released; no line quantities, partial fulfilment, expiry, cancellation, or owner/assignee.
3. **Reservation release/fulfil uses MAX(0, ...) clamps.** This can conceal a mismatch between reservation document and aggregate reserve bucket rather than reject and reconcile.
4. **Transfer cancellation automatically restores source physical stock.** Current cancelTransfer subtracts transit and adds stock back at source. This conflicts with the approved P1 rule that cancellation is not a physical return; a return requires separately confirmed physical receipt and measured quantity.
5. **Transfer creation accepts instantReceive.** This bypasses a distinct dispatch/receipt confirmation path and collapses two physical events into one request.
6. **Transfer receive/cancel are full-quantity only.** No partial receipt, loss, damage, discrepancy, exception closure, return workflow, approval stage, line model or idempotency key.
7. **Stock adjustment is a simple in/out command.** It does not expose a typed reason dictionary, explicit before/after count operation or reversal/correction workflow required by P3.
8. **Supplier inbound is only a CSV review registry.** Preview/import routes do not create a supplier shipment/order/dispatch/receipt state machine; no physical receipt command was found in the inspected routes.
9. **CSV import is synchronous preview then import.** No durable preview token, expiry, source/catalog version binding, job state, chunk checkpoint, row idempotency or resumable operation contract was found in inspected routes.
10. **Product lifecycle is represented by a boolean archive flag.** Target lifecycle requires guarded archive/restore, reference checks and append-only version/history; these constraints are not fully reflected in the inspected API/store model.

## 2. Source snapshots inspected

| File | Blob SHA | Inspected scope |
|---|---|---|
| server.ts | 86818ec2f210874361c64f55048c19b3d833da6e | Reservation, transfer, stock, inbound review, product and CSV route handlers |
| server/store.ts | 600328ee5460f9e4b2f28efbacb556a3bb6accb8 | Reservation, transfer, stock adjustment and inbound/CSV store methods |
| shared/types.ts | 67e517ecda43b548b92925e7b2078eecf9bc6f86 | Product, reservation, transfer, ledger and inbound DTO states |
| docs/spec/NEXORA_DOMAIN_STATE_MACHINES_DRAFT.md | 55cfbe033ed807c6aa2ad5f4497806bd02224042 | Target lifecycle and cross-domain invariants |

Line references are relative to these snapshots and must be refreshed before future code changes.

## 3. Workflow reconciliation

### SM-01 — Reservation

**Current source behavior**
- POST /api/reserves creates one reservation for one product and warehouse.
- Store checks available = stock - reserve, increments reserve, inserts a reservation row and ledger event in one SQLite transaction.
- Quantity is Math.round(params.quantity), then checked finite and > 0.
- Release and fulfil only accept status active.
- Release subtracts the full reservation quantity from reserve using MAX(0, reserve - quantity).
- Fulfil subtracts full quantity from reserve and physical stock using MAX(0, ...) and changes status to fulfilled.
- DTO states are active, fulfilled, released only.

**Target contract**
- Multi-line reservation with requested/reserved/fulfilled/released quantities.
- Partial fulfilment/release; explicit expiry, cancellation and terminal-state behavior.
- Stable creator ID, owner/current assignee, quote link, expiry, reason, operation ID.
- Aggregate reserve must reconcile to active reservation quantities; mismatch blocks mutation.
- Cancellation itself does not return physical stock; release is a separate explicit operation.

**Gap / risk**
- Fractional quantities are rounded.
- No partial fulfilment or release.
- Clamp can hide bucket/document inconsistency.
- No explicit expiry/cancel state or owner/quote/expiry fields in DTO.
- No request idempotency or expected-version contract.

### SM-02 — Internal transfer

**Current source behavior**
- POST /api/transfers accepts one product, source/destination, quantity and instantReceive boolean.
- Store validates source != destination and source free quantity.
- It decrements source stock and either increments destination stock immediately or increments destination transit.
- Transfer row stores one product/quantity and status in_transit/received/cancelled.
- Receive transfers the full quantity from transit to destination stock using MAX(0, transit - quantity).
- Cancel transfers full quantity out of transit and back into source stock.
- No approval stage, partial receipt or discrepancy fields appear in the DTO.

**Target contract**
- Draft → pending approval → approved → dispatched → partial/fully received.
- Dispatch is a separate physical confirmation; requester cannot self-approve.
- Receipt records actual measured quantity; partial receipt can repeat.
- Loss/damage/discrepancy are explicit exception outcomes.
- Cancellation is not a physical return; a dispatched quantity can return only through a separately confirmed and measured return receipt.
- Idempotency and expected state/version protect commands.

**Gap / conflict**
- Automatic source stock restoration on cancel conflicts with approved P1 physical-return semantics.
- instantReceive bypasses distinct dispatch and receipt evidence.
- Full-only quantity and no exception model.
- transit MAX(0,...) can conceal mismatch.
- No transfer list/detail/history route was found in inspected API.

### SM-03 — Manual stock adjustment

**Current source behavior**
- POST /api/stock/adjust accepts mode in/out, quantity and free-text comment.
- Store validates positive quantity after Math.round.
- Outflow checks available stock-reserve; inflow increments stock.
- Ledger event is created in the same store transaction.

**Target contract**
- Reason dictionary, actor/time/comment, before/after values.
- Explicit adjustment/stocktake semantics and correction/reversal records.
- Strict integer validation without rounding/clamping.
- Atomic bucket and ledger mutation with concurrency protection.

**Gap**
- Fractional values are rounded.
- No controlled reason code in route contract.
- No separate physical count/stocktake workflow.
- No general operationId/expectedVersion contract.

### SM-04 — Supplier inbound

**Current source behavior**
- GET /api/inbound-transit/review lists review items.
- POST preview/import parse CSV and create/update review registry records.
- Routes require canImportCsv.
- No supplier shipment, dispatch, shipment-line or physical receipt command was found in inspected route declarations.

**Target contract**
- Review item may convert to one supplier shipment or close with reason.
- Shipment has order/dispatch/partial receipt/received/cancelled/exception states.
- Incoming supplier transit is created only on explicit dispatch confirmation.
- Actual physical receipt quantity updates incoming transit and stock atomically.
- Repeat partial receipts use unique operation IDs.

**Gap**
- Existing CSV review import is not a shipment or receipt workflow.
- No physical receipt endpoint or shipment state model.
- No shipment ownership, line quantities, supplier linkage or idempotent receipt command.

### SM-05 — CSV import

**Current source behavior**
- POST /api/csv/preview parses supplied CSV and returns preview.
- POST /api/csv/import accepts CSV text, mode and distribution and invokes store import synchronously.
- No durable preview token, expiry, source hash binding, catalog version precondition, job status or chunk checkpoint appears in inspected route body.
- Inbound-transit CSV review is a separate review workflow.

**Target contract**
- Upload/parse/preview/reject/confirm/apply/fail/expire states.
- Immutable preview plan tied to source hash, schema version and catalog version.
- Single-use unexpired confirmation token.
- Explicit all-or-nothing or chunked resumable semantics with per-row idempotency and unambiguous partial result.

**Gap**
- Current API is a direct preview/import pair; target confirmation and recovery protocol is absent from inspected route/client contract.

### SM-06 — Product lifecycle

**Current source behavior**
- Product DTO exposes current fields and stock buckets.
- API exposes product create/update/delete and warehouse archive/restore endpoints; no product restore route was found in inspected route inventory.
- Product lifecycle in shared DTO does not expose explicit ACTIVE/ARCHIVED enum or immutable version history object.

**Target contract**
- Archive/restore with checks for stock, reservations, transfers, unfinished documents and history.
- Stable product identity and version snapshots; no hard delete where references/history exist.
- SKU non-reuse after archival and historical document snapshots unaffected by rename.

**Gap**
- Archive/restore semantics are not fully evidenced by inspected route/DTO contract.
- Product version counter is not an append-only version history model; see SPEC-011.

## 4. Cross-domain invariant assessment

| Target invariant | Current source observation | Status |
|---|---|---|
| Strict integer quantity, no rounding | Math.round in reservation, transfer and stock adjustment paths | GAP |
| Rejected command leaves no partial writes | Several methods use DB transactions | PARTIAL; no tests run |
| Bucket/document reconciliation blocks mismatch | Release/fulfil/receive/cancel use MAX(0, ...) | GAP |
| Cancellation != physical return | Transfer cancellation restores source stock automatically | CONFLICT |
| Separate dispatch and receipt | instantReceive can collapse transfer events | GAP |
| Partial fulfilment/receipt | Full quantity only in current DTO/method signatures | GAP |
| Explicit loss/damage outcomes | No fields/states/commands found in inspected route set | GAP |
| Supplier transit only after dispatch | No shipment dispatch/receipt command found | GAP |
| Durable idempotency for physical commands | No common operation ID or idempotency record in inspected route contract | GAP |
| Optimistic concurrency on state transition | No expectedVersion in inspected command payloads | GAP |
| Audit event with protected mutation | Store methods add ledger in transaction | PARTIAL; immutability not DB-enforced |
| Terminal state rejects duplicate command | Status checks exist for several commands | PARTIAL; no idempotency replay contract |

## 5. Required corrections to the target contract package

1. Add an explicit conflict note and acceptance test for transfer cancellation versus physical return. Preserve approved P1 rule; cancellation of an in-transit transfer must not silently create a return-to-source stock movement. Model return receipt as a separate command with actual measured quantity and actor.
2. Replace quantity rounding with strict integer validation in all quantity-mutating commands; reject fractions, NaN, Infinity, zero and negatives as applicable.
3. Remove MAX(0, ...) as an invariant-repair technique; conditional updates must require sufficient affected rows and fail/rollback on mismatch.
4. Add partial quantity and per-line lifecycle model for reservations, transfers and supplier receipts.
5. Add explicit approval, dispatch, receipt, exception and cancellation state transitions.
6. Add stable ownership, warehouse scope, reason codes, operationId/idempotency and expectedVersion to relevant commands.
7. Define durable CSV preview token, source/catalog version binding, expiry, idempotent confirm and resumable apply semantics.
8. Define product archive/restore guards and prohibit destructive hard-delete when any operational/history reference exists.

## 6. Verification limits

- Read-only source inspection only. No test suites, builds, type checks, migrations or runtime workflows were executed.
- Transaction wrappers were observed in relevant store methods, but atomicity under actual DB failure/concurrency is not certified without tests.
- This report does not change implementation status. All target lifecycle behavior remains NOT_VERIFIED until supported by test and runtime evidence.


## 7. Target contract v0.2 reconciliation and disposition

The target state-machine contract has been expanded in SPEC-005 v0.2. This section supersedes only the earlier target-contract summaries; all current-source observations in sections 1–6 remain the read-only findings from the recorded source snapshots.

| Gap group | Normative target provision | Required negative/positive evidence | Current source status |
|---|---|---|---|
| SM-01 Reservation | SPEC-005 §§3,10; line-level quantity conservation, explicit derived states, expiry disabled pending NS-385 | Partial fulfill/release permutations; aggregate reserve mismatch rollback; unauthorized policy action denied | GAP; current one-line/all-or-nothing behavior remains |
| SM-02 Transfer | SPEC-005 §§4,10; approval, dispatch, receipt, discrepancy and return are separate events | Self-approval denied; cancellation does not restore stock; measured return receipt required; quantity conservation | CONFLICT; current cancel restores source stock and instantReceive collapses events |
| SM-03 Adjustment/stocktake | SPEC-005 §6; controlled reason IDs, before/after, stocktake approval and linked corrections | Reserved-stock outflow denied; missing reason denied; correction preserves original event | GAP; current free-text in/out only |
| SM-04 Supplier inbound | SPEC-005 §5; order/dispatch/receipt distinct; transit only after dispatch | Order creates no transit; partial receipt/discrepancy reconciles exactly | GAP; no shipment/physical receipt command found |
| SM-05 CSV | SPEC-005 §8; immutable version-bound preview, single-use token, durable job/checkpoint semantics | stale/reused token denied; chunk retry does not duplicate; partial result explicit | GAP; current synchronous preview/import |
| SM-06 Product | SPEC-005 §2; lifecycle/archive guards, stable identity, no reference cascade | each open dependency blocks archive; restore preserves identity/history | GAP; boolean archive and incomplete product restore evidence |

### 7.1 Approved policy carried into target

- P1: cancellation after dispatch is not physical return; only separately confirmed and measured return quantities restore source physical stock. Loss, damage and receipt remain distinct.
- P2: stock adjustments require Director-administered controlled reason codes and immutable before/after, actor, timestamp, reason and comment; write-off, damage, loss and surplus remain distinct.
- P3: archive is normal product removal; hard delete is prohibited while references/history exist; exceptional deletion requires Director authorization and proof of no references; preserve audit/actor history, prohibit SKU reuse and cascade orphaning.
- C24: reservation states and partial fulfill/release semantics are explicit; expiry/extension policy remains gated; no automatic release without configured policy.
- C25–C29 and S7–S9: quote issue/revision/assignment and reservation responsibility/access semantics are reflected in SPEC-005 §§3 and 7, with authorization inherited from SPEC-003.
- Unresolved policy values remain TBD; the target does not convert proposals into owner-approved decisions.

### 7.2 Additional state consistency rules

For transfer and supplier shipment lines, every dispatched unit must be exactly one of received, returned, lost, damaged or remaining in transit. For reservation lines, every reserved unit must be fulfilled, released or remain reserved. A state is derived from line totals and cannot be independently set by a client. Any mismatch between document totals and aggregate stock buckets is a hard conflict requiring reconciliation, not a clamp or automatic repair.

### 7.3 Verification boundary

This is a specification refinement only. Current implementation remains NOT_VERIFIED. No tests, builds, migrations, runtime flows or source code changes were performed as part of this package. Existing source findings must be refreshed against new source SHAs before implementation begins.

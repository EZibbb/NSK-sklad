# NEXORA — API Contract / Current HTTP Source Reconciliation

**Version:** 0.2  
**Date:** 2026-12-04  
**Status:** SOURCE-INSPECTED DRAFT — NOT APPROVED FOR IMPLEMENTATION  
**Scope:** Read-only comparison of the logical API contract with current Express routes and browser API client.  
**Implementation impact:** Documentation only. No code, schema, data or tests changed/run.

## 1. Executive result

The current HTTP API supports the existing single-company warehouse application. It does not yet implement the broader NEXORA contract for multi-tenant ownership, commercial quotes, seller/counterparty directories, document artifacts, scoped exports, cursor pagination, generic idempotency or optimistic concurrency.

Key findings:

1. Current route authorization is primarily role-capability based. Tenant membership, quote ownership/current assignment, warehouse assignment and field-level projections are not part of the inspected route contract.
2. Existing list pagination uses page/limit offset-style parameters rather than the target cursor bound to filters and ACL scope.
3. Mutations do not carry a common operationId/expectedVersion envelope. Stock/reservation/transfer/CSV replay protection is not represented by a general API idempotency contract.
4. Several routes accept loosely typed bodies and coerce values with Number/String/Boolean; request schemas are not consistently validated at the HTTP boundary.
5. The client sends both HttpOnly cookie credentials and an in-memory Bearer token. The token is returned in JSON; this remains the NS-233 security architecture decision.
6. GET /api/state returns a broad snapshot; products and ledger have paginated alternatives, but transfer/reservation snapshot collections remain broad.
7. CSV export is available to any authenticated role and is not ACL-scoped in the route.
8. No current quote, seller, counterparty, quote-revision, document-artifact, session-inventory, MFA or general operation-status routes were found in the inspected route/client set.
9. Current error responses are not normalized to the target error envelope and requestId/correlation contract.
10. Existing code has useful route-level role checks, transactional store operations and persistent login rate-limit tables; these must be retained and strengthened rather than discarded.

These are source-to-target findings, not a production penetration test. Tests were not executed.

## 2. Source snapshots inspected

| File | Blob SHA | Scope |
|---|---|---|
| server.ts | 86818ec2f210874361c64f55048c19b3d833da6e | Auth middleware and HTTP route declarations |
| src/api.ts | 580367bc22b72976ca1f50526fb64acbb5416811 | Browser request wrapper and exposed client methods |
| server/store.ts | 600328ee5460f9e4b2f28efbacb556a3bb6accb8 | Store methods called by route handlers |
| docs/spec/NEXORA_API_CONTRACT_DRAFT.md | 2815cb9a27624266e03ba5f435961b57223880a7 | Target logical API contract |

Line references are relative to these snapshots; refresh them before any future code change.

## 3. Current route inventory by domain

| Domain | Current routes observed | Target contract difference |
|---|---|---|
| Authentication | GET bootstrap; POST setup/login/logout/impersonate | No session inventory/revoke-by-id, password change, MFA enroll/verify/disable, or explicit impersonation exit |
| Company profile | GET/PATCH company-profile | Singleton profile; not a tenant-scoped seller registry |
| Team | GET/POST team; PATCH/DELETE team/:id | No tenant membership or field-level ACL contract; role governance only |
| State/bootstrap | GET state | Broad snapshot; no cursor, scope-bound snapshot or operation-status endpoint |
| Warehouses | GET/POST/PATCH warehouses; POST archive/restore | No tenant-scoped query or assigned-warehouse predicate |
| FX | GET/PATCH fx-rate; GET fx-rate/history | Numeric REAL-style API; no immutable quote FX snapshot |
| Ledger | GET ledger; GET actors; GET export | Current non-Director filters limited but reads not owner-scoped; export Director-only |
| Reservations | POST reserves; POST reserves/:id/release; POST reserves/:id/fulfill | No read/detail/list route in the inspected API; no owner/quote/warehouse scope in route; no partial command body |
| Transfers | POST transfers; POST transfers/:id/receive; POST transfers/:id/cancel | One-shot full receive/cancel; no list/detail/history, partial receipt, return/loss/damage commands |
| Stock | POST stock/adjust | No typed movement/reversal/count workflow contract |
| Products | GET/POST products; PATCH/DELETE products/:id; POST bulk-prices | No history/restore/taxonomy/typed attributes API; GET returns current product DTO |
| Supplier inbound review | GET review; POST preview/import | Review registry only; no shipment/dispatch/receipt/partial receipt API |
| Catalog CSV | GET export; POST preview/import | No durable import job/status/result resource or scope-bound export job |
| Quotes / sellers / counterparties / documents | No routes found | Entire target commercial document domain remains future API work |

## 4. Target-to-current contract gaps

### API-01 — Tenant and resource-scope evaluation
Target API derives tenant from authenticated membership and applies tenant/object/warehouse/field scope before every query and mutation. Current middleware resolves member, role and permission flags only. No tenant context or resource ownership predicate is attached to route execution in the inspected API.

### API-02 — Pagination and snapshot shape
Current GET /api/products and GET /api/ledger accept page and limit; GET /api/state returns transfers and reservations as whole arrays. Target requires bounded cursor pagination with cursor binding to sort/filter/tenant/ACL scope and stable tie-breakers. Exact page limits and performance budgets remain TBD.

### API-03 — Mutation identity and concurrency
Current client mutation methods send domain payloads directly. No common operationId, expectedVersion, payload hash, replay response or operation-status endpoint appears in the client contract. Target requires durable idempotency for non-repeatable stock/reservation/transfer/inbound/CSV commands and optimistic concurrency where stale edits matter.

### API-04 — Request validation
Some routes validate required IDs, enums and numeric FX values, but many cast req.body and coerce with Number/String/Boolean. This can collapse invalid/missing input into values such as NaN, empty string or truthy strings. A schema-driven validation boundary with field errors is required.

### API-05 — Error envelope and correlation
Current routes frequently return { error: string } and no consistent requestId, typed code, fieldErrors or retryAfterSeconds. Store HttpError handling exists, but the full target status/code mapping is not proven by route inspection. A normalized error contract remains required.

### API-06 — Authentication transport and CSRF
Client request wrapper sends credentials: include, X-Requested-With and Authorization Bearer when in-memory token exists. Auth response contains token. Current server chooses Bearer before cookie. This is not the target's resolved single transport model; NS-233 remains open. Cookie CSRF behavior and exact same-origin policy are recorded separately in SPEC-008.

### API-07 — Export and file access scope
GET /api/csv/export is guarded by authentication only and serializes full product catalogue with active warehouses. GET /api/ledger/export is Director-only but does not establish tenant scope. Target exports must share source-list ACL, be audited, bounded/asynchronous where needed and use time-limited download grants.

### API-08 — Missing target domain routes
No quote, seller organization, counterparty, revision, document artifact, template/brand, session inventory or MFA route was found in inspected server/client sources. These remain specification deliverables and must not be represented as implemented.

### API-09 — State-transition surface
Current reservation/transfer routes expose direct action endpoints; current transfer receive/cancel and reservation fulfill/release are full operations. Target requires every command to map to an explicit state-machine transition with expected state/version, actor/role, reason where required and immutable event.

### API-10 — API/client completeness and generated contract
The browser client has typed wrappers for current endpoints, but no generated OpenAPI/schema artifact was found in the inspected files. Route declarations and client methods are maintained separately; contract drift needs a single reviewed schema or automated parity check.

## 5. Positive current capabilities to preserve

- Central requireAuth middleware and requirePermission route guards.
- Store transaction boundaries for several stock and reservation operations.
- Persistent SQLite login rate-limit storage for multi-process behavior.
- Paginated product and ledger query methods.
- Cookie credentials plus X-Requested-With marker as current transitional behavior (not a final approved architecture).
- Actor context passed from authenticated request into store operations.
- Existing CSV preview/import flow and inbound review registry as foundations, not as completed target workflows.

## 6. Required API contract work before v1.0

1. Define final endpoint inventory with method/path, schemas, status codes and response DTOs.
2. Add tenant, object ownership, warehouse assignment and field projection to each read/write route.
3. Define cursor pagination, filter/sort allowlists, page limits and snapshot boundaries.
4. Define idempotency and expectedVersion per command; identify transaction and unique-key enforcement.
5. Define normalized error envelope and correlation ID propagation.
6. Resolve cookie/Bearer/CSRF transport under NS-233.
7. Define export job/download grants and ACL-equivalent filtering.
8. Add all missing quote/seller/counterparty/document/session/MFA routes.
9. Map every route to state machine, audit event, role/tenant negative tests and evidence.
10. Generate or mechanically validate a route/client contract to prevent drift.

## 7. Verification limits

- This report is read-only inspection of repository source snapshots.
- No HTTP integration tests, type checks, build, runtime requests or security tests were run.
- A route being present does not prove its full store/database invariants; a route being absent from the inspected files does not exclude future work in an uninspected branch.
- Do not promote any target API feature to IMPLEMENTED based on this report. Implementation status remains NOT_VERIFIED.


## 8. Target contract reconciliation addendum — 2026-12-04

The target API contract has been advanced to SPEC-006 v0.3. Sections 11–17 now define the target transport/versioning conventions, canonical representations, domain endpoint catalogue, standard response/error behavior, ACL-bound cursor rules, operation identity and concurrency, durable CSV/job semantics, export/artifact grants and route-level closure checklist.

The additions directly address the ten previously recorded gap groups:
- API-01: explicit server-derived request context and ordered tenant/object/warehouse/field authorization, aligned to SPEC-004.
- API-02: integrity-protected cursors bound to principal, tenant, ACL, filters, sort and expiry; broad state snapshot excluded from target v1.
- API-03: durable operation identity, payload hash, atomic replay record, expectedVersion/If-Match and operation/job status behavior.
- API-04: strict schema boundary, canonical decimal/date/time formats, unknown-property rejection and no silent coercion/rounding.
- API-05: mandatory normalized error envelope, stable codes, requestId and safe field diagnostics.
- API-06: deliberately unresolved; SPEC-008 and NS-233 remain authoritative. No transport decision is inferred by this API revision.
- API-07: export jobs, ACL-equivalent projections, reauthorization at download and short-lived grants.
- API-08: target resource catalogue now includes quotes, counterparties, sellers, revisions/artifacts, session/MFA, imports/exports and operations; absence from current source remains unchanged.
- API-09: named state-machine commands, no generic status patch, explicit expected state/version and atomic business effects.
- API-10: OpenAPI 3.1/equivalent schema source and CI route/client parity are required acceptance gates.

This is a target-contract improvement, not evidence that any route, schema, worker, database constraint or security control has been implemented. Current source inventory and its limitations in sections 1–7 remain valid. No code changed and no tests were run.

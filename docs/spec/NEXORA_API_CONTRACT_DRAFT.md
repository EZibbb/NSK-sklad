# NEXORA — API Contract
## Working draft 0.2 — 2026-12-04

**Status:** Target logical/API design contract, not a claim about existing routes or implemented behavior. Proposed paths and command groups are normative design targets; final field-level schemas and route parity must be generated/reviewed before implementation. Server-side validation and authorization are mandatory.

## 1. API conventions
- Target base path: `/api/v1`. Existing unversioned `/api` routes are legacy compatibility surfaces only; they are not v1 endpoints. JSON request/response unless an endpoint explicitly streams a file.
- UTF-8; timestamps are ISO 8601 UTC; IDs are opaque stable identifiers.
- Stock, reservation, transfer and inbound quantities use integer base units unless the product/UOM contract explicitly declares a fractional precision. Fractional values are exact decimal strings and are validated without rounding or Number coercion. Money and FX are decimal strings plus explicit currency/scale; never binary floating-point JSON numbers.
- List endpoints use bounded cursor pagination: `limit` (server maximum), `cursor`, stable sort with unique ID tie-breaker.
- Filters are allowlisted and validated; arbitrary SQL/order expressions are prohibited.
- Every response includes or propagates a `requestId`/correlation ID. Errors never include secrets, SQL, stack traces or unauthorized resource details.
- Tenant context is derived from authenticated server-side identity, never trusted from a client-supplied tenant ID.

## 2. Authentication and session
Logical operations:
- `POST /auth/login`: authenticate, enforce account state and MFA policy; generic failure response must not enumerate accounts.
- `POST /auth/logout`: revoke current session and clear server/client session context.
- `GET /auth/sessions`: list caller's sessions; Director may access authorized employee session inventory.
- `DELETE /auth/sessions/{sessionId}`: revoke own session; Director may revoke any tenant employee session.
- `POST /auth/password/change`: verify current credential, enforce length/common-compromised/history policy; revoke other sessions.
- `POST /auth/mfa/enroll`, `POST /auth/mfa/verify`, `POST /auth/mfa/disable`: Director MFA mandatory; disable forbidden while policy requires it.
Token transport (cookie vs bearer), CSRF mechanism and exact cookie attributes remain TBD under CR-SEC-003/NS-233.

## 3. Resource command groups
| Domain | Read operations | Commands |
|---|---|---|
| Employees / ACL | employee list/detail, permissions, sessions | create/update/deactivate/reactivate, role change, password reset, revoke sessions |
| Products / taxonomy | product list/detail/history, categories | create/update/archive/restore, taxonomy create/rename/reparent/archive, controlled attribute changes |
| Stock | per-warehouse buckets, reconciliation report | receive, adjust, count submit/approve, reserve/fulfill/release |
| Transfers | transfer list/detail/history | create, submit, approve/reject, dispatch, receive partial/full, request cancellation, confirm physical return, record loss/damage |
| Supplier inbound | review items, orders, shipments | convert review, close review, confirm dispatch, receive partial/full, close exception |
| Quotes | authorized list/detail/revisions/artifacts | create/edit draft, issue, send, accept/reject, request cancel, cancel, reassign |
| Counterparties / sellers | scoped directory and requisites | create/update/archive, assign seller allowlist, update legal/bank requisites |
| CSV | import jobs and preview details | upload, parse, preview, confirm, cancel/expire job, retrieve result |
| Documents | revision-bound artifact metadata/content | generate, retrieve, supersede, archive according to retention policy |
| Registry / audit | filtered registry, audit events | export within ACL; no mutation/delete of audit records |

Each command MUST map to a state-machine transition. A route must not expose a generic unrestricted status setter.

## 4. Mutation envelope
For state-changing commands:
```json
{
  "operationId": "client-generated-unique-id",
  "expectedVersion": 12,
  "reasonCode": "DAMAGE",
  "comment": "Optional explanatory note",
  "payload": {}
}
```
Fields are operation-specific. `operationId` is mandatory for every externally retriable side-effect command and every stock, reservation, transfer, supplier receipt, quote issue/number allocation, CSV confirmation and export/job creation command. Read-only requests do not carry it. `expectedVersion` or `If-Match` is mandatory whenever the command acts on a mutable aggregate or its preconditions can become stale. Reason fields are mandatory only where policy requires them.

Same operation ID and same canonical payload returns the original outcome. Same operation ID with a different payload returns conflict. Unique constraints in persistence enforce the guarantee; in-memory checks alone are insufficient.

## 5. Error contract
| HTTP | Code | Meaning | Client behavior |
|---|---|---|---|
| 400 | VALIDATION_ERROR | Invalid shape, type, range or required field | Show field diagnostics; do not retry unchanged |
| 401 | AUTH_REQUIRED | Missing/invalid/expired authentication | Reset session-scoped state; re-authenticate |
| 403 | FORBIDDEN | Authenticated actor lacks permission | Do not reveal protected resource existence |
| 404 | NOT_FOUND | Missing or intentionally concealed resource | Safe generic message |
| 409 | STATE_CONFLICT | Current state disallows transition | Refresh state; require explicit user decision |
| 409 | VERSION_CONFLICT | expectedVersion stale | Return safe current version; no automatic mutation retry |
| 409 | IDEMPOTENCY_CONFLICT | operationId reused with different payload | Stop; investigate client operation |
| 413 | PAYLOAD_TOO_LARGE | Upload/body limit exceeded | Explain limit; no retry without reducing payload |
| 422 | BUSINESS_RULE_VIOLATION | Valid syntax but domain invariant fails | Explain actionable business constraint |
| 429 | RATE_LIMITED | Rate limit exceeded | Respect Retry-After; bounded backoff |
| 500 | INTERNAL_ERROR | Unexpected server error | Correlation ID only; no internal details |
| 503 | SERVICE_UNAVAILABLE | Dependency/maintenance unavailable | Retry only safe reads/idempotent commands |

Error response shape:
```json
{
  "error": {
    "code": "STATE_CONFLICT",
    "message": "The operation is no longer valid for the current state.",
    "requestId": "opaque-correlation-id",
    "fieldErrors": [],
    "retryAfterSeconds": null
  }
}
```
Never include unauthorized entity names, account existence, SQL details, stack traces or secrets.

## 6. Authorization evaluation order
1. Authenticate session and resolve real actor.
2. Resolve tenant membership and account status.
3. Resolve impersonation context, if any; retain both real and represented actor.
4. Load target resource through tenant-scoped query.
5. Evaluate role, ownership/current assignment, action and field-level scope.
6. Validate state transition and expected version.
7. Validate payload and cross-resource invariants.
8. Execute transaction, persist idempotency result and append audit/ledger evidence.
9. Return only fields permitted for the actor.

Apply the same policy before search results, autocomplete, counts, facets, dashboards, pagination, exports, file URLs and error details.

## 7. Pagination, filtering and exports
- Default page size and maximum page size are bounded (exact values TBD after performance budgets).
- Cursor binds sort order, filter digest and tenant/ACL scope; cursor cannot be replayed across users/tenants.
- Search is parameterized and allowlisted; sort fields are allowlisted.
- Exports are asynchronous for large datasets, scoped to the same ACL as the source list, audited, and time-limited by a secure download grant.
- CSV exports neutralize spreadsheet formula injection; files have safe names and content type.

## 8. Concurrency and transaction behavior
- Quantity operations use a DB transaction and conditional updates; affected-row count must be checked.
- Never use clamp-to-zero to hide insufficient quantities or corrupted buckets.
- Mutations return committed resource version and operation ID.
- Network timeout after write is an unknown outcome, not proof of failure. Client queries operation status or refreshes state before retry.
- Refresh failure after a successful mutation is reported separately from mutation success.
- Old GET responses are discarded using request/session generation.
- Automatic retries are limited to safe reads or idempotent requests with the same operation ID.

## 9. Rate limiting and abuse controls
Apply limits by account, session, IP/network boundary and operation risk as appropriate. Persistent/shared rate-limit storage is required for multi-process production. Monitor 401/403/429/5xx, setup/auth failures and DB contention. Exact thresholds, alert windows and retention remain TBD under NS-258. Do not log passwords, tokens, MFA secrets, full bank details or unnecessary personal data.

## 10. Contract completion gates
Before v1.0 approval, attach for every implemented route: method/path, request schema, response schema, auth policy, tenant/ownership predicate, field allowlist, state transition, transaction boundary, idempotency scope, error codes, audit event, rate limit, tests and evidence. No API is accepted solely because a UI hides its control.


## 11. Transport, versioning and canonical representations
- Target public API root: `/api/v1`. Existing unversioned `/api` routes remain legacy compatibility surfaces and are not silently reinterpreted as v1.
- JSON uses UTF-8 and `application/json`; unsupported media types return `415 UNSUPPORTED_MEDIA_TYPE`. Upload/download routes declare explicit media types and configured size limits.
- Breaking field/meaning changes require a new major API version. Additive optional fields are compatible; deprecation requires a sunset date and migration evidence.
- IDs are opaque strings. Timestamps are RFC 3339 UTC instants; business dates are ISO `YYYY-MM-DD` values. No local-time arithmetic may alter business dates.
- Quantities use exact decimal representations with explicit unit/precision where fractional units are allowed; integer stock units reject fractions. No implicit rounding, truncation or Number coercion. Money and FX rates use decimal strings with explicit precision; binary floating-point is prohibited for persisted financial arithmetic.
- Unknown request properties are rejected unless a schema explicitly allows extensions. Read DTOs use field allowlists, never raw database-row serialization.
- Body, upload, query, cursor and response-size limits must be configured before production. Limit failures cause no partial mutation.

## 12. Normative resource and command endpoint catalogue
All paths below are proposed v1 resources, not existing implementation. Each route requires SPEC-003 authorization and explicit request/response schemas before code is written.

| Resource | Read endpoints | Command endpoints |
|---|---|---|
| Authentication | `GET /auth/me`; `GET /auth/sessions` | `POST /auth/login`; `POST /auth/logout`; `POST /auth/password/change`; MFA enroll/verify/disable; `DELETE /auth/sessions/{sessionId}` |
| Employees and roles | `GET /employees`; `GET /employees/{id}`; `GET /roles/permissions` | create/update/deactivate/reactivate; role change; session revocation |
| Warehouses | `GET /warehouses`; `GET /warehouses/{id}` | create/update/archive/restore; employee warehouse assignment |
| Products and taxonomy | `GET /products`; `GET /products/{id}`; `GET /products/{id}/history`; categories and attribute schemas | create/update/archive/restore; taxonomy create/rename/reparent/archive |
| Stock and counts | `GET /stock`; product/warehouse balances; movements; count detail | receipt; controlled adjustment; count create/submit/approve/reject |
| Reservations | list/detail/history | create; partial fulfil; partial release; policy-controlled extension (disabled until NS-385 is approved/configured) |
| Transfers | list/detail/history | create/submit/approve/reject/dispatch; partial receipt; loss/damage/exception; cancellation request; physical return confirmation |
| Supplier inbound | list/detail/history | shipment creation/dispatch; partial/full receipt; discrepancy and exception closure |
| Counterparties and sellers | scoped directory/detail for each | counterparty create/update/archive; seller entity and allowlist administration; controlled sensitive-requisite reveal/use |
| Quotes | authorized list/detail/revisions/history | create/edit draft; issue/send/accept/reject; cancellation request/Director cancellation; reassign |
| Documents and artifacts | quote artifacts; artifact metadata | immutable revision-bound PDF generation; supersede; retention/archive; short-lived download grant |
| CSV and bulk operations | import list/detail/result; export job | upload/import preview/confirm/cancel; create export job |
| Audit and operations | audit events; job status; restricted health/readiness | audited export; authorized job cancellation/retry; no audit mutation/deletion |

Command paths may be refined during schema design, but semantics, authorization and lifecycle boundaries may not be weakened. Generic unrestricted `PATCH status` and client-selected actor/tenant endpoints are prohibited.

## 13. Standard request and response contracts
- Every request receives a server-generated `requestId`. Optional bounded `X-Client-Request-Id` is correlation metadata only, never authorization or idempotency.
- Authenticated context derives solely from validated session and current employee/membership records. Tenant, actor, role, owner, assignment and warehouse scope are never authoritative client fields.
- Create commands return `201` with resource DTO and requestId; asynchronous work returns `202`, job resource and status URL. Synchronous commands return committed resource/version and operation identity.
- Successful reads return explicit DTOs or `{data, page?, requestId}`; empty collections are empty arrays.
- The section 5 error envelope is mandatory across auth, validation, upload/download and job routes. Each field error contains stable field path, machine code and safe message; sensitive submitted values are not echoed.
- Use `415` for unsupported media type. Error codes are stable identifiers; human messages may be localized.
- Where existence disclosure is unauthorized, return the same safe `404 NOT_FOUND` shape as for an absent resource; avoid inconsistent 403/404 existence oracles.

## 14. Query, pagination and snapshot rules
- Apply tenant/object/warehouse/field ACL before filtering, search, ordering, counting, aggregation, pagination or serialization.
- Opaque integrity-protected cursors bind API version, principal/session scope, tenant, normalized filter digest, sort definition, last sort tuple and expiry. Relevant permission/assignment changes invalidate cursors; they cannot transfer across users or tenants.
- Every list defines default/hard maximum limit, stable sort and unique tie-breaker. Unsupported filter/sort fields return validation errors; arbitrary expressions and unbounded wildcard scans are prohibited.
- Totals/facets/aggregates are omitted unless needed and, if present, computed only over the actor-visible set.
- Broad legacy state snapshot is excluded from target v1. Replace it with purpose-specific bounded resources; bootstrap contains only minimum authorized initialization data and has a documented size ceiling.
- Snapshot/ETag semantics identify a version boundary; clients may not merge pages from different snapshots without an explicit consistency rule.

## 15. Command, idempotency and concurrency rules
- Every externally retriable side-effect command carries an operationId and canonical payload hash. Persist key, actor/tenant scope, command type, payload hash, final status and replayable outcome atomically with the business mutation.
- Default uniqueness scope: tenant + authenticated actor + command family + operationId. Reuse with different payload/command returns `409 IDEMPOTENCY_CONFLICT`; same key/payload returns original outcome or durable job status.
- Exact idempotency retention is an operational TBD under NS-258. Records cannot expire while a command may still be retried or its business/audit reference remains; retention must cover the documented retry horizon.
- Versioned mutations require expectedVersion or If-Match. Stale writes return `409 VERSION_CONFLICT` and do not mutate. No last-write-wins for stock, reservations, transfers, quote issue/revision, seller requisites or import confirmation.
- Timeout after submission is an unknown outcome. Client queries operation/job status or repeats identical key+payload; it never creates a new key merely because a response was lost.
- Stock bucket/ledger changes, reservation/transfer transitions, quote numbering/issue snapshots and idempotency records commit atomically. Failed preconditions/transactions leave no partial business mutation.
- State changes are named commands with explicit preconditions, expected state/version and domain validation. Client-supplied target state is never a generic patch.

## 16. CSV, exports, artifacts and background jobs
- CSV preview creates a durable import resource bound to uploader, tenant, source digest, parser/schema version, catalog snapshot, preview result and expiry. Confirmation references that resource and atomically revalidates preconditions; stale/expired previews require a new preview.
- Import jobs expose queued/running/succeeded/failed/cancelled/expired states, safe progress and stable result. Checkpoints/idempotency prevent duplicate application after worker restart. File/row limits, preview expiry and job retention remain operations parameters.
- Export jobs check authorization at creation and download. Output contains only actor-visible rows/fields; downloads use short-lived unguessable grants, safe filenames and explicit media types. Revoked access invalidates pending grants.
- CSV formula/control prefixes are neutralized. Raw source values remain separately available where traceability requires them.
- Quote PDFs are immutable revision-bound artifacts; reissue creates a new revision/artifact, never overwrites an old artifact. Artifact access is separately authorized/audited. Retention/legal hold remain linked to NS-462/NS-048/NS-025 and qualified review.
- Long-running import/export/generation returns `202` and a job resource with bounded retries, idempotent worker steps and observable terminal errors.

## 17. Contract-to-implementation closure checklist
For every route/command record: operation ID; method/path/version; request/response schema; authentication; tenant predicate; role/action capability; owner/current-assignment predicate; warehouse scope; field allowlist; state transition; validation; transaction boundary; idempotency and retention; expected-version rule; audit event; rate limit; status/error codes; client method; positive/negative/concurrency tests; evidence owner and exact build/database SHA.

A machine-readable OpenAPI 3.1 artifact (or equivalent schema source) is required before implementation acceptance. CI must detect server-route/client-schema drift and verify every route has a schema and cannot bypass authentication, ACL, error normalization or audit policy.

**Explicit unresolved parameters:** NS-233 transport/CSRF remains governed by SPEC-008 pending owner disposition. MFA policy, impersonation return grant, exact pagination/body/upload limits, rate thresholds, idempotency and job retention, audit retention and legal artifact retention remain linked TBDs. This draft does not approve code, migrations or test execution.

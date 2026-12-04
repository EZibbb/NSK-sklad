# NEXORA — API Contract
## Working draft 0.1 — 2026-12-04

**Status:** Logical contract, not a claim about existing routes. Concrete paths, HTTP methods and schemas must be aligned to the codebase during implementation planning. All examples are illustrative. Server-side validation and authorization are mandatory.

## 1. API conventions
- Base path: `/api`; JSON request/response unless an endpoint explicitly streams a file.
- UTF-8; timestamps are ISO 8601 UTC; IDs are opaque stable identifiers.
- Quantities are integers. Money is represented as decimal strings plus ISO currency code; never binary floating-point JSON numbers.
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
Fields are operation-specific. `operationId` is mandatory for stock, reservation, transfer, supplier receipt, CSV confirm and other non-repeatable side effects. `expectedVersion` is mandatory where concurrent updates could invalidate the user's decision. Reason fields are mandatory only for operations whose policy requires them.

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

# NEXORA — Server-Side Authorization Audit

**Version:** 0.1  
**Date:** 2026-12-04  
**Status:** SOURCE-INSPECTED DRAFT — NOT APPROVED FOR IMPLEMENTATION  
**Scope:** Existing HTTP routes, role permission gates, object/warehouse ownership, data projections, tenant isolation and direct-HTTP access.  
**No code changes:** This review is documentation-only. Tests were inspected but NOT executed during this pass.

## 1. Executive result

The current application has useful route-level role checks for several administrative and mutation endpoints. However, the present code is a legacy single-company warehouse application, not yet the multi-tenant NEXORA authorization architecture described in the Master Specification.

The most important source-inspection gaps are:

1. **Tenant isolation is not implemented in the inspected authorization/data path.** No `tenant_id` / `tenantId` references were found in `server.ts`, `server/store.ts` or `shared/types.ts`; the relevant tables and store queries are global. This is a release-blocking architecture gap for the approved multi-tenant SaaS target, not proof of cross-customer exposure in a deployment that currently has one company/database.
2. **Warehousekeeper data minimization is not enforced in API projections.** Authenticated warehousekeepers can call product/state/export/FX/audit read routes that return commercial or broader company data. UI hiding does not protect these endpoints.
3. **Object-level ownership and warehouse-scope checks are absent on several operational commands.** The store resolves reservations/transfers by ID only; it does not compare the caller with the creator/current assignee or authorized warehouse.
4. **Manager reservation release is not ownership-scoped.** The Manager role has `canReserve`; any authenticated Manager can invoke release for any active reservation ID.
5. **Audit reads are broader than the NEXORA role/ownership policy.** Non-admins cannot use some extended filters, but can still query the shared ledger without an actor/warehouse ownership predicate.
6. **CSV export is available to every authenticated role**, although it returns the full catalogue export including prices and stock.

These are specification-to-code gaps requiring design and later implementation. No code change is authorized by this audit.

## 2. Source evidence inspected

| Source | Snapshot blob SHA | Inspected areas |
|---|---|---|
| `server.ts` | `86818ec2f210874361c64f55048c19b3d833da6e` | Auth middleware, all route declarations and route middleware |
| `server/store.ts` | `600328ee5460f9e4b2f28efbacb556a3bb6accb8` | Role-independent data queries, snapshot, reservation/transfer lookup and mutations, ledger filters |
| `shared/types.ts` | `67e517ecda43b548b92925e7b2078eecf9bc6f86` | Role IDs, permission map, product/reservation/transfer DTOs |
| `server/auth.integration.test.ts` | `edfaf794402a9f5170dad85af76f3565e8d1fc2e` | Existing HTTP auth/role test assertions; read only |

Source line references below are relative to the inspected snapshot. Re-fetch before relying on them for a later code change.

## 3. Current role model

The current code roles map conceptually to the NEXORA roles as follows:

| Current role ID | NEXORA role | Current permission baseline |
|---|---|---|
| `admin` | Director | All eleven permissions enabled |
| `manager` | Manager | `canViewCatalog`, `canReserve` |
| `storekeeper` | Warehousekeeper | Manager permissions plus `canFulfillReserve`, `canTransfer`, `canAdjustStock` |

Permission flags are declared in `shared/types.ts:20-34`; values are in `shared/types.ts:45-99`. Server-side `requirePermission()` checks the permission stored on the authenticated request in `server.ts:169-181`.

This model is a coarse role-to-capability map. It does not express tenant, current quote assignment, reservation creator, warehouse assignment, field-level visibility or export scope. Those dimensions are required by the NEXORA contract.

## 4. Route × role matrix (current source)

Legend: **Auth** = any valid session; **D** = `canManageTeam` / Director; **W** = `canManageWarehouses` / Director; **F** = `canManageFx` / Director; **R** = `canReserve` / Manager, Warehousekeeper, Director; **S** = `canFulfillReserve` / Warehousekeeper, Director; **T** = `canTransfer` / Warehousekeeper, Director; **A** = `canAdjustStock` / Warehousekeeper, Director; **P** = `canEditProducts` / Director; **$** = `canEditPrices` / Director; **I** = `canImportCsv` / Director.  
Unauthenticated bootstrap/setup/login/logout routes are marked Public; setup is guarded by one-time state in the store.

| Method / route | Current gate | Manager | Warehousekeeper | Director | Notes |
|---|---|---:|---:|---:|---|
| GET `/api/auth/bootstrap` | Public | Yes | Yes | Yes | Returns only public account hints (id/name) plus setup state; see auth test. |
| POST `/api/auth/setup` | Public + one-time setup guard | Conditional | Conditional | Conditional | Must be completed in controlled provisioning before public exposure. |
| POST `/api/auth/login` | Public + rate limit | Yes | Yes | Yes | Password authentication. |
| POST `/api/auth/logout` | Public/token-aware | Yes | Yes | Yes | Revokes supplied current token and clears cookie. |
| POST `/api/auth/impersonate` | D | No | No | Yes | Creates target-role session; no explicit exit route observed. |
| GET/PATCH `/api/company-profile` | D | No | No | Yes | Company legal profile. |
| GET/POST/PATCH/DELETE `/api/team`, `/api/team/:id` | D | No | No | Yes | Both list and mutations use Director permission. |
| GET `/api/state` | Auth | Yes | Yes | Yes | Snapshot returns products, transfers, reservations, FX, warehouses and account hints; team list only when Director. |
| GET `/api/warehouses` | Auth | Yes | Yes | Yes | Full warehouse directory. |
| POST/PATCH `/api/warehouses`, archive/restore | W | No | No | Yes | Director-only warehouse administration. |
| GET `/api/fx-rate`, GET `/api/fx-rate/history` | Auth | Yes | Yes | Yes | Read routes expose FX settings/history to all roles. |
| PATCH `/api/fx-rate` | F | No | No | Yes | Director-only change. |
| GET `/api/ledger` | Auth + limited filter rules | Yes | Yes | Yes | Non-Director filters restricted, but shared ledger remains queryable. |
| GET `/api/ledger/actors`, GET `/api/ledger/export` | D | No | No | Yes | Director-only actor directory and export. |
| POST `/api/reserves`, POST `/api/reserves/:id/release` | R | Yes | Yes | Yes | Release has no creator/assignee check. |
| POST `/api/reserves/:id/fulfill` | S | No | Yes | Yes | No warehouse assignment check. |
| POST `/api/transfers`, receive/cancel | T | No | Yes | Yes | No source/destination warehouse assignment check. |
| POST `/api/stock/adjust` | A | No | Yes | Yes | No warehouse assignment check. |
| GET `/api/products` | Auth | Yes | Yes | Yes | Returns full Product DTO, including all price tiers. |
| POST `/api/products`, DELETE `/api/products/:id` | P | No | No | Yes | Delete operation archives in store. |
| PATCH `/api/products/:id`, POST `/api/products/bulk-prices` | $ | No | No | Yes | Director-only price/product patch route. |
| GET/POST inbound transit review/preview/import | I (except no separate read role) | No | No | Yes | Director-only. |
| GET `/api/csv/export` | Auth | Yes | Yes | Yes | Full catalogue export is not role-filtered. |
| POST `/api/csv/preview`, POST `/api/csv/import` | I | No | No | Yes | Director-only import. |

No quote, seller-organization or counterparty API routes were found in the inspected `server.ts` route set. These NEXORA domains remain future contract/implementation work, not verified current functionality.

## 5. Confirmed gaps and risks

### AUTHZ-01 — Tenant isolation absent from current route/store/type model
**Severity:** P0 architecture blocker for multi-tenant production  
**Evidence:** No `tenant_id` / `tenantId` occurrences in inspected `server.ts`, `server/store.ts`, `shared/types.ts`; queries such as product, warehouse, reservation, transfer and ledger reads are not tenant-scoped.  
**Impact:** Current code cannot satisfy the Master Specification requirement that every tenant-owned read, mutation, search, aggregate, export and artifact be isolated server-side.  
**Required contract:** Derive tenant context from verified server-side identity; include tenant predicate in every repository query and mutation; use tenant-aware uniqueness and referential integrity; reject client-supplied tenant switching.  
**Verification:** Two-tenant negative tests for guessed IDs, filters, pagination, aggregate totals, exports, ledger, reservations, transfers and concurrent mutations.

### AUTHZ-02 — Warehousekeeper receives price/commercial fields
**Severity:** P1  
**Evidence:** `GET /api/products` is `requireAuth` only (`server.ts:894`); `queryProductsPaginated()` maps full product rows into Product DTOs (`server/store.ts:1912+`); Product includes all price tiers (`shared/types.ts:108-121`). `GET /api/state` is also auth-only (`server.ts:515`) and `getSnapshot()` returns full products, transfers, reservations, FX and warehouses (`server/store.ts:1889+`).  
**Impact:** Warehousekeeper can retrieve stop/partner/wholesale/retail/site prices and commercial reservation metadata by direct HTTP, irrespective of UI hiding. FX and its history are also auth-only (`server.ts:614-630`).  
**Required contract:** Role-specific server DTO projections/field allowlists. Warehousekeeper response must omit prices, discounts, commercial terms, bank requisites and unnecessary counterparty personal data from every endpoint, including snapshots and exports.  
**Verification:** Assert forbidden fields are absent from raw JSON for every warehousekeeper read route; test nested records and alternate query parameters.

### AUTHZ-03 — Full CSV catalogue export available to any authenticated role
**Severity:** P1  
**Evidence:** `GET /api/csv/export` has only `requireAuth` (`server.ts:1087+`); handler serializes all products and active warehouses.  
**Impact:** Manager and Warehousekeeper can directly export company-wide product/pricing/stock information. This bypasses any UI-level export hiding and conflicts with the approved least-privilege and manager export boundary.  
**Required contract:** Define export permission separately from read permission; scope export to role, tenant, ownership and approved fields; log export actor, filters and result count.  
**Verification:** Direct HTTP tests for each role, including full-export, filtered-export, pagination/truncation and field omission.

### AUTHZ-04 — Shared audit ledger query not scoped to actor/warehouse
**Severity:** P1  
**Evidence:** `GET /api/ledger` is `requireAuth` only (`server.ts:634+`). Non-Director branch rejects selected extended filters but calls `queryLedgerPaginated()` with group='all', arbitrary warehouseId/search/action and no actor/ownership scope. `buildLedgerWhere()` (`server/store.ts:1990+`) applies only supplied filters.  
**Impact:** Manager and Warehousekeeper can query shared ledger events beyond their own/assigned/warehouse scope. Omitting a filter returns the global ledger page.  
**Required contract:** Apply server-derived visibility predicate before client filters: Director tenant scope; Manager own/currently assigned quote and linked records; Warehousekeeper permitted warehouse operations only. Do not rely on UI filter defaults.  
**Verification:** Cross-role and cross-warehouse negative tests; vary action, search, warehouseId, actor, date and page parameters; assert counts and records do not leak.

### AUTHZ-05 — Reservation release lacks owner/assignment check
**Severity:** P1  
**Evidence:** `POST /api/reserves/:id/release` uses only `requirePermission('canReserve')` (`server.ts:768+`). `releaseReserve()` loads the reservation by ID using `requireReservation()` (`server/store.ts:2329+`, `2427+`) and does not receive a caller ID or check creator/current assignee.  
**Impact:** Any Manager with a valid session and a reservation ID can release any active reservation. This conflicts with S6 ownership/role boundaries and the NEXORA requirement to bind reservation responsibility to the quote's current assignee.  
**Required contract:** Persist stable creator/owner/quote/tenant identifiers; derive current authorized owner from the linked quote assignment; Director override only where explicitly permitted; deny IDOR attempts without state/ledger mutation.  
**Verification:** Manager A cannot release Manager B's reservation; former assignee loses access after reassignment; Director permitted path; cross-tenant ID guessing returns safe denial.

### AUTHZ-06 — Fulfilment, transfer and adjustment lack warehouse assignment checks
**Severity:** P1  
**Evidence:** Fulfil/release/transfer/adjust routes check coarse role permission only (`server.ts:800-880`); store methods load reservation/transfer/product/warehouse by supplied ID without a user-to-warehouse grant check (`server/store.ts:2375+`, `2437+`, `2630+`, `2660+`).  
**Impact:** Any Warehousekeeper can operate on any warehouse and reservation/transfer in the shared database.  
**Required contract:** Add explicit user-to-warehouse scope and validate both source and destination warehouses for each command. Decide Director override and emergency delegation behavior.  
**Verification:** Warehousekeeper assigned to WH-A cannot read/mutate WH-B records through guessed IDs, filters or alternate source/destination combinations.

### AUTHZ-07 — Impersonation has no explicit exit route in inspected server routes
**Severity:** P1 / owner decision required  
**Evidence:** `POST /api/auth/impersonate` creates a session for the target employee and revokes the Director session (`server.ts:300+`). No stop/return route was found in the complete route list.  
**Impact:** The approved dual-actor audit requirement exists, but a secure and usable return-to-Director mechanism is not specified in current routes.  
**Required contract:** Resolve NS-473: reauthentication or short-lived, scoped, single-use return grant; expiry, replay prevention, device binding as appropriate, and audit of entry/exit.  
**Verification:** Exit only by original Director; expired/replayed/foreign grant denied; impersonated actor cannot mint or broaden return authority.

### AUTHZ-08 — API route coverage is incomplete for NEXORA domains
**Severity:** P1 readiness gap  
**Evidence:** No quote, seller, counterparty or quote-artifact routes were found in `server.ts`.  
**Impact:** Role matrix rows for quote lifecycle, reassignment, seller allowlists, counterparty fields, quote documents and per-revision access cannot yet be verified against server behavior.  
**Required contract:** For each future route, specify method/path, role, tenant predicate, owner predicate, field allowlist, state transition, transaction, audit event and negative tests before implementation.  
**Verification:** Complete route inventory crosswalk with no unclassified route.

## 6. Controls that are present in the inspected code

- `requireAuth` verifies session token and blocks missing/invalid sessions.
- `requirePermission` returns 403 for a missing role permission.
- Director-only gates are present on team/company profile, warehouse administration, FX updates, ledger actor directory/export, product creation/archive/price editing and CSV/inbound imports.
- `GET /api/state` passes `canManageTeam` into `getSnapshot()`; the store returns an empty `teamMembers` array for non-Directors. The earlier 2026-12-01 audit finding that all team members were exposed through this route is superseded by the inspected current source.
- The HTTP auth integration test contains assertions that Manager receives 403 for team/company profile/ledger actor/export/FX mutation; non-Director state omits full teamMembers; cookie CSRF marker and foreign Origin checks work; session revocation and login rate limits are tested in source.
- These are inspected test assertions, not a test run in this audit. No test execution is claimed.

## 7. Test coverage gaps — required negative acceptance tests

At minimum, add and run tests for:

1. Manager and Warehousekeeper cannot access another tenant's products, reservations, transfers, warehouses, ledger, exports or aggregate counts.
2. Warehousekeeper never receives any price tier, FX, discount, bank or unnecessary personal/commercial field through `/api/state`, `/api/products`, CSV, ledger or nested responses.
3. Manager cannot release another Manager's reservation; old assignee cannot operate after quote reassignment.
4. Warehousekeeper cannot fulfil/transfer/adjust outside assigned warehouses.
5. Manager/Warehousekeeper cannot query unrestricted audit history by omitting filters or changing search/action/warehouse/date/page parameters.
6. Manager/Warehousekeeper cannot export full company catalogue unless an explicit permission and scope authorize it.
7. Cross-tenant guessed IDs return a non-disclosing response and cause no state/ledger side effect.
8. Every route has a test for unauthenticated 401 and forbidden-role 403 where applicable.
9. Impersonation entry and exit preserve real actor + represented actor, and return grants cannot be replayed or used by another session.
10. All failed authorization attempts leave domain state, stock buckets, reservations, transfers and ledger unchanged.

## 8. Reconciliation with approved NEXORA policy

| Policy/source | Required consequence |
|---|---|
| Master Spec §2 / CR-ACL | Tenant predicate on every read/write/search/aggregate/export/artifact path. |
| S1–S3 | Server-side role and session enforcement; no account enumeration beyond approved public UX. |
| S6 | Reservation ownership, multi-session policy and current responsibility rules. |
| A6–A10 | Seller allowlist, shared counterparties, audit visibility/export and dual-actor impersonation. |
| A9 / NS-266 | Event × field × filter × export matrix; no broad ledger access by default. |
| NS-368 / NS-391 / NS-435 | Product and counterparty field/action ACLs. |
| NS-473 | Explicit secure impersonation exit/return grant. |
| C24 / P1 / P3 | Reservation and physical-stock commands must enforce the approved lifecycle and not infer physical return from cancellation. |

## 9. Disposition and implementation boundary

- This document records source-inspection findings and target requirements only.
- Do not patch application code as part of specification drafting.
- Resolve policy/TBD items in the Owner Decision Register and backlog where owner choice is required.
- Convert each confirmed gap into a specific acceptance criterion and implementation task.
- Re-run this audit against the exact implementation commit after the Master Specification v1.0 is approved and implementation changes are proposed.

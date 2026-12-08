# NEXORA — Deterministic Test Data and Fixture Blueprint

**Document ID:** SPEC-016  
**Version:** 0.2  
**Date:** 2026-12-05  
**Status:** APPROVED FOR IMPLEMENTATION — OWNER APPROVAL 2026-12-08; CURRENT-SOURCE HARNESS SCOPE  
**Purpose:** Define repeatable, synthetic, isolated fixtures for acceptance tests. This document is a test-data contract only; it does not create production seed data or change application code.

## 1. Authority and separation of concerns

This blueprint is derived from the target logical model in `NEXORA_DATA_MODEL_DRAFT.md`, the API/role/state-machine drafts, and a read-only inspection of the current repository.

The current application baseline and the target NEXORA acceptance model must not be conflated:

- Current source exposes roles `manager`, `storekeeper`, `admin`; default member IDs include `usr-director`, `usr-manager-1`, `usr-storekeeper`. Current default warehouse IDs are `msk`, `spb`, `rov`. Tenant and membership tables, plus tenant-scoped store access, exist in the current source baseline (migration `0009_tenant_identity_foundation`). The current source still does not contain quote/seller/counterparty entities, a full supplier-shipment aggregate, or the complete target reservation/transfer line model.
- Target acceptance fixtures include tenant isolation, commercial entities, richer reservations/transfers, import jobs and immutable artifacts. Tenant identity can be seeded against the current schema, but full target isolation acceptance still requires its own tests. Seller/counterparty/quote entities, richer line models, import-job and immutable-artifact records that are absent from the current source must be marked `NOT_APPLICABLE_TO_CURRENT_BASELINE` until the relevant implementation exists.
- Existing default seed data is not a deterministic test fixture: current team creation timestamps use wall-clock time and catalog seed reads a repository CSV. Acceptance tests must use isolated temporary databases and explicitly seeded records rather than relying on default startup seed contents.
- Never use real customer, employee, supplier, password, bank or tax data. All names, identifiers and values below are synthetic.

## 2. Fixture execution contract

1. Create a fresh isolated database per test or per explicitly declared test scenario. Never share mutable database state between unrelated tests.
2. Apply migrations in order, record migration checksums, and assert foreign-key enforcement before inserting fixture data.
3. Seed using stable fixture IDs and fixed UTC timestamps (e.g. `2026-01-15T10:00:00.000Z`). Do not use `Date.now()`, random IDs, production seed CSV or implicit default rows.
4. Seed in dependency order: tenant/company → users/roles → warehouses → taxonomy/products → stock buckets → business documents → ledger/audit → import/quote/artifact records.
5. Use test-only password/session helpers. Do not store a shared plaintext password in fixture files. Session tokens are generated per test and only token hashes may be persisted.
6. For every test, capture a before-state snapshot, execute one command, capture after-state, and assert both intended changes and absence of unintended changes.
7. For rollback/fault-injection tests, inject failures at named transaction boundaries and verify all affected tables, not only the HTTP response.
8. Concurrency tests require independent DB connections (and, where supported, separate processes) synchronized by an explicit barrier. A single connection or sequential requests are not concurrency evidence.
9. Each test must clean up its temporary DB and generated files, while preserving exported evidence outside the DB before cleanup.
10. Fixed clocks, deterministic ID generators and injectable fault points are test harness requirements; their implementation is a future engineering task, not assumed available today.

## 3. Stable fixture catalogue

### F-IDENTITY — Tenant, company and actors

| Fixture ID | Stable key | Synthetic values / purpose |
|---|---|---|
| TEN-A | `tenant-a` | Primary synthetic company; active; profile complete |
| TEN-B | `tenant-b` | Isolation control company; active; separate data boundary |
| CO-A | `company-a` | Fictional legal entity “Nexora Demo LLC”; tax identifiers use reserved test patterns only |
| U-DIR-A | `user-dir-a` | Director for TEN-A; active; MFA-enabled in target tests |
| U-MGR-A | `user-mgr-a` | Manager for TEN-A; creator/assignee scenarios |
| U-MGR-A2 | `user-mgr-a2` | Second manager for ownership/assignment and concurrency tests |
| U-WH-A | `user-wh-a` | Warehousekeeper for TEN-A |
| U-DIR-B | `user-dir-b` | Director for TEN-B; cross-tenant isolation control |
| U-DISABLED-A | `user-disabled-a` | Disabled former employee; session revocation tests |
| U-OUTSIDE | `user-no-tenant` | Authenticated identity with no active tenant membership, only if supported by the target model |

Current-baseline mapping: `U-DIR-A → usr-director`, `U-MGR-A → usr-manager-1`, `U-WH-A → usr-storekeeper`; role value `admin` represents the current Director role. These mappings are characterization aliases, not proof of tenant support. U-MGR-A2, TEN-A/TEN-B, MFA and disabled-session cases require target capabilities.

### F-WAREHOUSE — Warehouses

| Fixture ID | Stable key | Current-source alias | Purpose |
|---|---|---|---|
| WH-MSK | `warehouse-msk` | `msk` | Primary source warehouse |
| WH-SPB | `warehouse-spb` | `spb` | Destination / partial receipt |
| WH-ROV | `warehouse-rov` | `rov` | Third location / isolation and aggregation |
| WH-ARCH | `warehouse-archived` | None | Archived warehouse with no live quantities |
| WH-BLOCK | `warehouse-blocked` | None | Warehouse with active stock/documents; archive must be blocked |

The three current-source aliases match the current default warehouse IDs. Other fixture warehouses are target-only until created through supported test setup.

### F-PRODUCT — Products and taxonomy

| Fixture ID | Stable key | SKU | Name | Category | State | Min stock |
|---|---|---|---|---|---|---:|
| PRD-A | `product-a` | `NX-DEMO-001` | Demo pump | Equipment | ACTIVE | 5 |
| PRD-B | `product-b` | `NX-DEMO-002` | Demo valve | Components | ACTIVE | 2 |
| PRD-C | `product-c` | `NX-DEMO-003` | Demo sensor | Components | ACTIVE | 0 |
| PRD-ARCH | `product-archived` | `NX-DEMO-004` | Archived demo part | Components | ARCHIVED | 0 |
| PRD-DUP | `product-duplicate-sku` | `NX-DEMO-001` | Duplicate SKU candidate | Equipment | CANDIDATE | 0 |

PRD-DUP is a negative-fixture candidate and must not coexist with PRD-A in a valid committed catalogue if SKU uniqueness is tenant-scoped. Tests that require it must seed it in a separate transaction expected to fail or in a deliberately corrupted database copy.

Suggested PRD-A USD price tiers: stop=80.00, partner=90.00, wholesale=100.00, retail=125.00, site=130.00. PRD-B: 12.50 / 14.00 / 15.00 / 18.00 / 19.00. PRD-C has nullable tiers for missing-price and validation cases. These values are synthetic and are not a commercial price policy.

### F-STOCK — Stock baseline

The following is the clean baseline snapshot before a test executes. All quantities are integer units.

| Product | Warehouse | Physical | Reserved | Free |
|---|---|---:|---:|---:|
| PRD-A | WH-MSK | 20 | 5 | 15 |
| PRD-A | WH-SPB | 8 | 2 | 6 |
| PRD-A | WH-ROV | 0 | 0 | 0 |
| PRD-B | WH-MSK | 3 | 0 | 3 |
| PRD-B | WH-SPB | 10 | 0 | 10 |
| PRD-C | WH-MSK | 0 | 0 | 0 |

Baseline PRD-A totals: physical=28, reserve=7, free=21. Internal transit and supplier incoming transit are separate dimensions and are not included in physical/free. The baseline contains no in-flight documents; tests add them explicitly and assert the related transit buckets.

### F-RESERVATION — Reservation lifecycle

| Fixture ID | Product / warehouse | Quantity | Owner | Initial state | Scenario |
|---|---|---:|---|---|---|
| RSV-ACT-01 | PRD-A / WH-MSK | 5 | U-MGR-A | ACTIVE | Partial fulfil/release and ownership |
| RSV-ACT-02 | PRD-A / WH-MSK | 3 | U-MGR-A2 | ACTIVE | Aggregate reserve and concurrent operations |
| RSV-ACT-03 | PRD-A / WH-SPB | 2 | U-MGR-A | ACTIVE | Warehouse scoping |
| RSV-EXP-01 | PRD-B / WH-MSK | 1 | U-MGR-A | ACTIVE, expiry in past under fixed clock | Expiry worker/transition |
| RSV-TERM-01 | PRD-B / WH-SPB | 2 | U-MGR-A | FULFILLED | Terminal-state mutation rejection |

For clean stock arithmetic, seed RSV-ACT-01 and RSV-ACT-02 together only in a dedicated reservation fixture snapshot whose PRD-A/WH-MSK reserve bucket is 8; do not overlay them on the baseline reserve=5 without adjusting the fixture declaration. The canonical baseline and scenario overlays must each reconcile exactly.

### F-TRANSFER — Internal transfer lifecycle

| Fixture ID | Product | From → To | Quantity | State | Purpose |
|---|---|---|---:|---|---|
| TR-DRAFT-01 | PRD-A | WH-MSK → WH-SPB | 4 | DRAFT / REQUESTED | Approval and no movement before dispatch |
| TR-TRANSIT-01 | PRD-A | WH-MSK → WH-SPB | 4 | IN_TRANSIT | Partial receipt and loss/damage accounting |
| TR-RECEIVED-01 | PRD-B | WH-SPB → WH-ROV | 3 | RECEIVED | Terminal-state protection |
| TR-CANCEL-01 | PRD-A | WH-MSK → WH-ROV | 2 | CANCELLED before dispatch | Cancellation without physical movement |
| TR-SELF-APPROVE-01 | PRD-B | WH-MSK → WH-SPB | 1 | PENDING_APPROVAL | Self-approval negative case |

TR-TRANSIT-01 scenario overlay: subtract 4 from source physical and add 4 to internal transit at destination; receiving 2, then 1, leaves 1 in transit. Received quantity cannot exceed dispatched quantity. A dispatched transfer cancellation must not silently restore source stock; physical return requires a separate measured return receipt.

### F-INBOUND — Supplier review, order, shipment and receipt

| Fixture ID | Stable key | State / quantities | Purpose |
|---|---|---|---|
| SUP-A | `supplier-a` | Active synthetic supplier “Northwind Parts Demo” | Supplier reference |
| REV-01 | `review-01` | REQUIRES_DETAILS; no shipment | CSV review lifecycle |
| REV-02 | `review-02` | CLOSED_WITHOUT_SHIPMENT; reason supplied | Terminal review state |
| ORD-01 | `supplier-order-01` | ORDERED 15 units PRD-A; DISPATCHED 12 | Ordered vs dispatched distinction |
| SHP-01 | `supplier-shipment-01` | IN_TRANSIT; dispatched 12, received 0 | Incoming transit |
| SHP-LINE-01 | `shipment-line-01` | PRD-A dispatched 12, received 0 | Partial receipt |
| SHP-LINE-02 | `shipment-line-02` | PRD-B dispatched 5, received 2 | Receipt cap and remaining transit |

Supplier transit overlay is 12 units of PRD-A and 3 units of PRD-B. Receiving 5 units of PRD-A moves exactly 5 from incoming transit to physical stock; it does not affect internal transfer transit.

### F-COMMERCIAL — Seller, counterparty, quote and artifact

| Fixture ID | Stable key | Synthetic content / purpose |
|---|---|---|
| SELL-A | `seller-a` | Fictional seller entity “Nexora Demo LLC”; valid test-only legal profile |
| SELL-B | `seller-b` | Second fictional seller; used for seller assignment and snapshot changes |
| CP-COMPANY | `counterparty-company-a` | Fictional buyer “Contoso Demo Ltd.” |
| CP-PERSON | `counterparty-person-a` | Fictional contact “Alex Example”; non-real contact details under reserved example domains |
| QTE-DRAFT-01 | `quote-draft-01` | Created by U-MGR-A, assigned to U-MGR-A; editable draft |
| QTE-ASSIGNED-01 | `quote-assigned-01` | Created by U-MGR-A, currently assigned to U-MGR-A2; tests creator ≠ assignee |
| QTE-ISSUED-01 | `quote-issued-01` | Issued revision 1; immutable seller/buyer/terms/totals snapshots |
| QTE-CUSTOM-01 | `quote-custom-line-01` | Custom line with null product_id and immutable product description snapshot |
| ART-PDF-01 | `artifact-pdf-rev1` | Synthetic PDF bound to QTE-ISSUED-01 revision 1; fixed content hash |
| ART-OLD-01 | `artifact-old-rev` | Prior revision artifact; retention and access tests |

Quote fixture totals must be computed by the finance test oracle using the approved rounding/discount/tax policy. Until those owner decisions are finalized, expected monetary totals remain parameterized and must not be hard-coded from an assumed policy.

### F-IMPORT — CSV/import fixtures

| Fixture ID | Source file / job | Rows and purpose |
|---|---|---|
| CSV-VALID-01 | UTF-8 CSV | New product, existing product update, warehouse stock columns; expected preview only |
| CSV-DUPSKU-01 | UTF-8 CSV | Two rows normalize to same SKU; reject or explicit conflict, never arbitrary merge |
| CSV-MALFORMED-01 | CSV | Broken quote/column count/invalid encoding; parser diagnostic |
| CSV-FORMULA-01 | CSV | Cells beginning `=`, `+`, `-`, `@`, tab or CR; export must neutralize spreadsheet formulas |
| CSV-STALE-01 | Import job | Catalog version changes after preview; confirmation rejected as stale |
| CSV-REPLAY-01 | Import job | Same confirmation token submitted twice; second request replay-safe/no duplicate mutation |
| CSV-LARGE-01 | Generated deterministic dataset | Approved volume/performance boundary; exact row count parameter TBD |

The original bytes and SHA-256 of each fixture file must be stored with the test evidence. CSV fixtures must exercise quoted commas, embedded newlines, escaped quotes, BOM policy, duplicate normalized headers, locale-specific decimals and empty optional fields.

### F-SECURITY — Authentication and authorization

| Fixture ID | Actor/session | Purpose |
|---|---|---|
| SEC-ANON | No cookie/token | 401 and no side effects |
| SEC-MGR | U-MGR-A valid session | Manager allow/deny matrix |
| SEC-WH | U-WH-A valid session | Warehousekeeper allow/deny matrix |
| SEC-DIR | U-DIR-A valid session + MFA | Director-only controls |
| SEC-REVOKED | Previously valid, revoked session | Reject after revocation |
| SEC-EXPIRED | Session expired under fixed clock | Reject after absolute/idle expiry |
| SEC-IMPERSONATED | Real Director + represented Manager | Dual actor attribution and safe exit |
| SEC-CROSS-TENANT | TEN-A actor requests TEN-B object | Deny without revealing object existence |
| SEC-DISABLED | U-DISABLED-A with previously issued session | Revoke/deny after deactivation |

For each protected resource/action, assert HTTP status, response shape, database unchanged, no ledger/audit side effects unless a denied-access event is explicitly required by policy, and no data leakage in response/body/export.

### F-OPERATIONS — Migration, backup, readiness and failure cases

| Fixture ID | State | Purpose |
|---|---|---|
| OPS-CLEAN-DB | Empty supported schema | Fresh migration path |
| OPS-LEGACY-DB | Copy of anonymized legacy schema with valid data | Forward migration preservation |
| OPS-CORRUPT-DB | Copy with negative/fractional/orphan/inconsistent rows | Migration stop/report; never silent repair |
| OPS-BACKUP-01 | Known DB + attachment set + checksum manifest | Backup/restore round trip |
| OPS-BACKUP-BAD | Modified backup byte | Checksum rejection |
| OPS-STARTUP-FAIL | DB unavailable or migration failure | Readiness false, no business data leak |
| OPS-SHUTDOWN | In-flight request + SIGTERM | Drain, close DB, bounded shutdown |

Production topology, backup retention, recovery objectives, performance budgets and exact scale thresholds remain TBD and must be supplied by the owner/operations decision; this blueprint does not invent them.

## 4. Family-to-fixture mapping

| Acceptance family | Primary fixture sets | Additional dimensions |
|---|---|---|
| STK | F-IDENTITY, F-WAREHOUSE, F-PRODUCT, F-STOCK, F-RESERVATION, F-TRANSFER | Atomicity, underflow, idempotency, concurrent connections, reconciliation |
| INB | F-INBOUND, F-PRODUCT, F-WAREHOUSE, F-STOCK | Partial receipt, duplicate review mapping, source file hash |
| CSV | F-IMPORT, F-PRODUCT, F-WAREHOUSE, F-IDENTITY | Encoding, malformed input, stale catalog, replay, rollback |
| PRD | F-PRODUCT, F-WAREHOUSE, F-STOCK | Version snapshots, aliases, duplicate SKU, archive blockers |
| FIN | F-PRODUCT, F-COMMERCIAL, F-FINANCE | Fixed decimal oracle, currency, FX snapshot, discount/tax boundary matrices |
| QTE | F-COMMERCIAL, F-IDENTITY, F-SECURITY | Creator/assignee, seller assignment, revision, status, ACL |
| DOC | F-COMMERCIAL, F-DOCUMENT, F-SECURITY, F-OPERATIONS | Artifact hash, exact revision, access, retention/legal hold |
| ACL | F-IDENTITY, F-SECURITY, F-COMMERCIAL, F-STOCK | Role × resource × action, tenant/object/warehouse scope, field projection |
| REG | F-COMMERCIAL, F-IDENTITY, F-SECURITY | Pagination, filters, saved filters, scope leakage |
| OPS | F-OPERATIONS, F-IDENTITY | Migrations, readiness, shutdown, backup/restore, performance |
| SYNC | F-IDENTITY, F-STOCK, F-RESERVATION, F-TRANSFER, F-COMMERCIAL | Version conflicts, retries, idempotency, multi-client race |
| SEC | F-SECURITY, F-IDENTITY | Cookie/CSRF, session lifecycle, XSS/CSP, upload/download |
| AUDIT | F-IDENTITY, F-STOCK, F-TRANSFER, F-INBOUND, F-COMMERCIAL, F-OPERATIONS | Append-only, attribution, retention, tamper evidence, complete export |

## 5. Quantity and finance test oracles

### Quantity oracle

For each product/warehouse:
- `free_qty = physical_qty - reserve_qty`.
- `physical_qty >= 0`, `reserve_qty >= 0`, `reserve_qty <= physical_qty`.
- Internal transit and supplier incoming transit are separately named and never counted as physical/free stock.
- Reservation bucket equals the sum of active reserved quantities under the approved reservation lifecycle.
- Transfer line: `received + lost + damaged <= dispatched`.
- Supplier shipment line: `received <= dispatched`.
- Every operation is checked against before/after bucket snapshots and its linked document/ledger rows.

### Finance oracle

A single deterministic decimal-safe reference calculator is required for tests. It must receive explicit currency, quantity, unit price, discount type/value, tax policy, FX rate/snapshot and rounding stage. It must return line net, discount, taxable base, tax, gross, currency conversion and rounded display values. The exact rounding mode, decimal scale, FX source/freshness and tax treatment remain governed by approved owner decisions; unresolved policies are parameters/TBD, not invented fixture expectations.

## 6. Required reusable harness capabilities (existing ad hoc support is not sufficient)

- Reusable temporary database lifecycle per test/scenario, migration manifest/checksum capture, required pragma assertions and guaranteed cleanup (temporary DBs and HTTP server processes already exist in individual tests, but no shared SPEC-016 lifecycle helper exists).
- Fixed clock with advance-to/advance-by controls and fixture-provided stable IDs (implemented in the current-source harness).
- Explicit fixture loader with dependency validation and named scenario overlays.
- Independent DB connection factory and reusable concurrency barrier (implemented and smoke-tested; domain race scenarios remain separate acceptance work).
- Test-only named fault-injection points inside the fixture seed transaction, guarded from application/production imports; application business write-boundary injection remains a separate future scope.
- HTTP test client with isolated cookie jar, same-origin enforcement, origin/header controls and secret-safe request/response records (implemented and smoke-tested).
- Root-confined non-symlink file fixture loader and SHA-256/byte-length metadata (implemented and smoke-tested).
- Independent BigInt decimal reference oracle with explicit scale and rounding mode (implemented); tax, FX and commercial expected-value policies remain TBD/BLOCKED until owner decisions are approved.
- Snapshot/assertion helpers for rows, stock buckets, documents, ledger and audit, with sensitive values redacted or one-way hashed.
- Evidence collector that records test/criterion IDs, build SHA, migration checksums, environment, command, stdout/stderr, DB snapshots, sanitized request/response data, artifact hashes and reviewer status.

## 7. Readiness status

- Fixture groups defined: 13/13 (F-IDENTITY, F-WAREHOUSE, F-PRODUCT, F-STOCK, F-RESERVATION, F-TRANSFER, F-INBOUND, F-COMMERCIAL, F-IMPORT, F-SECURITY, F-OPERATIONS, F-FINANCE, F-DOCUMENT).
- Stable synthetic actor, warehouse, product, quantity and lifecycle identifiers defined.
- Current-source aliases documented separately from target-only entities.
- Exact legal identifiers, operational thresholds, finance rounding/tax policy and retention periods remain TBD where not already approved.
- Harness implementation: PARTIAL — reusable isolated SQLite lifecycle, migration checksums, current-source fixture loader, fixed clock/IDs, independent DB connection, concurrency barrier, HTTP test client, root-confined file loader/hash, safe DB snapshots, evidence writer, test-only fixture transaction fault injection and independent BigInt decimal oracle are implemented. Application business write-boundary injection and canonical acceptance execution remain outstanding.
- Canonical NEXORA-AT-127 execution: NOT_RUN; harness smoke tests validate infrastructure only and are not an acceptance pass.
- No application business behavior or production data was changed by the harness implementation.


## 8. SPEC-015 v0.2 execution overlays and fixture assignment

SPEC-015 v0.2 assigns every primary acceptance test a deterministic fixture bundle. The family bundle is the minimum dataset; each test must add a scenario overlay keyed by its immutable test ID. The overlay must declare exact IDs, initial persisted rows, quantities, actor/session context, expected transitions, fault point (if any), and cleanup boundary. No test may depend on default startup seed data or wall-clock timestamps.

| Test family | Required fixture bundles | Mandatory scenario overlay |
|---|---|---|
| STK | F-IDENTITY, F-WAREHOUSE, F-PRODUCT, F-STOCK, F-RESERVATION, F-TRANSFER | Before-state bucket snapshot; exact integer quantities; source/destination grants; operation key; expected document, bucket, ledger and audit deltas. |
| INB | F-IDENTITY, F-WAREHOUSE, F-PRODUCT, F-INBOUND, F-STOCK | Supplier/order/shipment identity; ordered/dispatched/received quantities; partial receipts and discrepancy outcomes; immutable source snapshot. |
| CSV | F-IDENTITY, F-WAREHOUSE, F-PRODUCT, F-IMPORT, F-STOCK | Source file bytes + SHA-256; parser profile; preview token; catalog/source version; expiry; row-level validation outcomes; job/checkpoint state. |
| PRD | F-IDENTITY, F-WAREHOUSE, F-PRODUCT, F-STOCK, F-COMMERCIAL | Product lifecycle state, linked operational references, role and tenant, archive blockers, page/filter/cursor values. |
| FIN | F-IDENTITY, F-COMMERCIAL, F-FINANCE, F-DOCUMENT | Decimal input vector, currency, discount/tax/FX snapshots, explicit policy version and independent oracle output. Block until unresolved finance parameters are approved. |
| QTE | F-IDENTITY, F-COMMERCIAL, F-FINANCE, F-DOCUMENT | Quote root/revision, creator/current assignee, seller allowlist, legal snapshot, issue state, generated PDF manifest. |
| DOC | F-IDENTITY, F-COMMERCIAL, F-DOCUMENT, F-OPERATIONS | Revision-bound artifact, content hash, ACL principal, retention/legal-hold state, archive/restore event. |
| ACL | F-IDENTITY plus every resource bundle touched by the route | Actor role, tenant, membership, object owner/assignee, warehouse grants, requested field projection and query/filter/export shape. |
| REG | F-IDENTITY, F-COMMERCIAL, F-DOCUMENT | Legal entity type, synthetic identifiers, field sensitivity, duplicate candidates, seller assignment and immutable issued snapshot. |
| OPS | F-IDENTITY, F-OPERATIONS, F-SECURITY | Deployment profile, migration checksums, backup/archive bytes, restore target, failure injection and monitoring time window. |
| SYNC | F-IDENTITY, F-COMMERCIAL, F-STOCK, F-TRANSFER, F-RESERVATION | Controlled response barrier, session generation, request order, mutation operation ID, version and expected client state. |
| SEC | F-IDENTITY, F-SECURITY, F-COMMERCIAL, F-DOCUMENT | Synthetic attack payloads, cookie jar, Origin/CSRF variants, session/MFA state, browser storage snapshot, upload/download fixture. |
| AUDIT | F-IDENTITY, F-STOCK, F-TRANSFER, F-INBOUND, F-COMMERCIAL, F-OPERATIONS | Ordered event stream, expected chain position/hash, checkpoint manifest, legal hold/retention class and independent verifier input. |

### Fixture invariants

1. Each test starts from a fresh isolated database or a documented immutable baseline plus deterministic reset; tests must not share mutable state.
2. Tenant A and Tenant B have deliberately overlapping business identifiers where relevant, proving tenant scope is based on server-side tenant identity rather than globally unique-looking labels.
3. Director, Manager and Warehousekeeper fixtures include positive and negative warehouse assignments, current and former quote assignees, active/inactive memberships, and separate real/represented identities for impersonation tests.
4. Every quantity fixture includes a before-state snapshot and an independently calculated expected after-state. Transit, physical, reserve and free quantities are distinct fields.
5. Concurrency fixtures use independent database connections/processes synchronized by a barrier. Sequentially replaying requests is not concurrency evidence.
6. Fault injection names the exact transaction boundary and asserts rollback across every affected table, including operation/idempotency record, document, stock bucket, ledger and audit.
7. File fixtures are synthetic and immutable; the manifest stores byte length and SHA-256. Never use real customer documents, personal identifiers, credentials or bank details.
8. Finance tests cannot become READY until the rounding, tax and FX policy version is explicitly approved; a reference calculator must be independent from production code.
9. Target-only entities remain NOT_APPLICABLE_TO_CURRENT_BASELINE for current-source characterization, but are mandatory acceptance fixtures for target implementation.
10. Fixture cleanup must preserve exported evidence and must never erase a production-like audit archive being verified.



## 9. Missing fixture namespaces closed — SPEC-016 v0.2

The v0.1 family map referenced `F-FINANCE` and `F-DOCUMENT` without defining either fixture group, and one overlay used the nonexistent alias `F-CSV` although the canonical import group is `F-IMPORT`. This section closes those catalogue inconsistencies. `F-FINANCE` and `F-DOCUMENT` are additional fixture groups, not new acceptance families.

### F-FINANCE — Deterministic decimal inputs

| Fixture ID | Currency / inputs | Purpose and oracle boundary |
|---|---|---|
| FIN-USD-01 | USD; quantity 3; unit price 12.50; discount 0; tax policy parameter; FX 1.000000 | Exact decimal multiplication and zero-discount baseline; expected unrounded line base is 37.50 |
| FIN-DISCOUNT-01 | USD; quantity 2; unit price 19.99; discount type/value supplied by scenario | Discount boundary; expected result is produced only by the approved independent policy oracle |
| FIN-FX-01 | USD source, EUR target; amount 125.00; synthetic FX rate 0.920000 | FX snapshot binding and conversion path; final rounding remains policy-controlled |
| FIN-SCALE-01 | Decimal values with more fractional digits than the approved storage/display scale | Reject or preserve according to the explicitly approved precision contract; never silently round |
| FIN-TAX-01 | Tax-exclusive and tax-inclusive input variants with named policy version | Tax-base and tax-stage boundary; BLOCKED until jurisdiction/tax policy is approved |
| FIN-ROUND-01 | Halfway and near-halfway decimal vectors (e.g. 1.005, 2.675) | Distinguish rounding modes; expected output parameterized by the approved rounding mode |

All amounts and rates are synthetic. The reference oracle must use an independent decimal implementation (not production helpers), retain unrounded intermediate values, and emit a trace of each arithmetic stage. No expected tax, discount, FX freshness or final rounded amount may be hard-coded until the applicable owner-approved policy version is identified. A test whose output depends on an unresolved policy is BLOCKED, not READY.

### F-DOCUMENT — Revision-bound artifact fixtures

| Fixture ID | Source / binding | Purpose |
|---|---|---|
| DOC-PDF-VALID-01 | Existing ART-PDF-01; QTE-ISSUED-01 revision 1; fixed byte length and SHA-256 in seed manifest | Valid immutable artifact, exact revision binding and authorized download |
| DOC-PDF-OLD-01 | Existing ART-OLD-01; prior quote revision | Historical revision access and immutability |
| DOC-PDF-CORRUPT-01 | Copy of DOC-PDF-VALID-01 with one byte changed | Hash mismatch and integrity rejection |
| DOC-PDF-WRONG-REV-01 | Valid PDF bytes bound to a different revision identifier | Reject mismatched artifact/revision binding |
| DOC-PDF-FOREIGN-01 | Artifact belonging to TEN-B, requested by TEN-A actor | Tenant/object concealment and zero content leakage |
| DOC-PDF-LEGAL-HOLD-01 | Artifact with active synthetic legal-hold marker | Retention/deletion denial while hold is active |

For every document fixture, seed and evidence must record artifact ID, tenant, quote ID, revision ID, media type, byte length, SHA-256, storage key (never a public path), creator membership, ACL principal and retention/legal-hold state. The bytes must be synthetic and stored outside source control if they are generated test artifacts. Never place credentials or real legal/customer documents in the fixture set.

### Canonical fixture namespace and readiness correction

The canonical fixture namespace is now 13 groups: F-IDENTITY, F-WAREHOUSE, F-PRODUCT, F-STOCK, F-RESERVATION, F-TRANSFER, F-INBOUND, F-COMMERCIAL, F-IMPORT, F-SECURITY, F-OPERATIONS, F-FINANCE and F-DOCUMENT. All references in the family mapping and SPEC-015 overlays must use these exact names. F-CSV is not a valid alias.

This catalogue correction does not implement a fixture loader or create executable data. Fixed clock, stable IDs, migration checksums, independent decimal oracle, artifact hashing and isolated storage remain harness requirements.

## 10. Owner approval and implementation boundary — 2026-12-08

The owner explicitly approved implementation of SPEC-016 v0.2 on 2026-12-08. This approval authorizes implementation of the reusable test-data and evidence harness against the **current repository baseline**, using synthetic data and isolated temporary resources only.

Implementation must proceed incrementally and preserve these boundaries:

1. Build reusable temporary SQLite lifecycle, migration manifest/checksum capture, foreign-key assertions, fixed test clock, stable fixture IDs, dependency-validated fixture loading, named overlays, before/after snapshots, sanitized request/response evidence, manifest/hash generation and guaranteed cleanup.
2. Seed only entities and relationships supported by the current schema. Existing tenant/membership support must be exercised with synthetic tenant identities; it must not be described as proof that every target tenant/ACL acceptance criterion passes.
3. Mark target-only fixture entities as `NOT_APPLICABLE_TO_CURRENT_BASELINE` until their corresponding domain implementation exists. In particular, seller/counterparty/quote artifacts, full supplier-shipment aggregates, target-only import jobs and richer reservation/transfer line models must not be fabricated as if they were persisted application records.
4. Finance oracle cases whose expected results depend on unresolved tax, rounding, scale or FX policy remain BLOCKED/TBD; no policy is inferred by the fixture harness.
5. Evidence must not contain plaintext passwords, session tokens, private keys, production identifiers or unredacted secrets. Sensitive database fields are redacted or represented by one-way hashes in snapshots.
6. This approval does not approve production database access, production seed data, schema migrations, deployment, PR merge, or changes to business behavior. PR #32 remains open and requires separate owner approval to merge.
7. SPEC-015 remains a separate test-design artifact; its document-level approval state is not changed by this SPEC-016 decision. A green CI run or a harness commit does not promote AC or test statuses.

The first implementation slice will support current-source identity, warehouse, product, stock, reservation, transfer, inbound-review, FX, ledger and audit data where those tables and fields exist. The harness must explicitly report unsupported fixture namespaces rather than silently omit or emulate them.


### 10.1 First current-source harness slice

The first implementation slice provides reusable isolated SQLite creation and cleanup, ordered migration evidence with SHA-256 checksums derived from the migration definitions, foreign-key/integrity assertions, fixed fixture clock and stable ID generator, deterministic synthetic current-source fixture loading, secret-safe full-table snapshots, fixture-file hashing and an evidence writer for manifest, before/after database state, request/response log, assertions and reviewer status. It deliberately does not implement target-only commercial/import/document entities or unresolved finance policy. Its smoke test is not a NEXORA-AT-127 acceptance run.


### 10.2 HTTP, independent connection and file fixture harness slice

The second implementation slice adds a reusable HTTP client with an isolated cookie jar, same-origin restriction, configurable Origin/Referer/Fetch Metadata, and sanitized request/response records containing body hashes rather than credentials or raw payloads. It also adds an independent SQLite connection factory, a reusable async barrier, and a root-confined regular-file fixture loader with byte length and SHA-256. These helpers are infrastructure-tested against synthetic local resources only; they do not constitute NEXORA-AT-127 acceptance evidence.


### 10.3 Fault-injection and independent decimal oracle slice

The harness now supports named test-only fault points inside the synthetic fixture seeding transaction. A forced failure after a named phase must roll back all fixture writes; these hooks are not imported by application code and do not alter production transaction behavior. A separate BigInt-based decimal oracle supports explicit scale and caller-selected DOWN, UP, HALF_UP or HALF_EVEN rounding for parsing, formatting, multiplication, division and percentage calculations. It does not choose tax, FX, currency or commercial policy; expected values for those policies remain TBD until owner approval.

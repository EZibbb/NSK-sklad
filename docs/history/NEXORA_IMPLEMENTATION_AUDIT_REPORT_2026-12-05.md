# NEXORA implementation audit — baseline 2026-12-05

## Purpose and audit boundary

This is the first static implementation audit against the approved NEXORA Master Technical Specification v1.0 and its 148 primary acceptance criteria. It is a source-code inventory, not a runtime conformance certificate. No application code, database schema, migration, test, build, or deployment was changed or run during this audit.

## Repository snapshot

- Repository: EZibbb/NSK-sklad
- Branch: main
- Audited source files:
  - server.ts — blob SHA 86818ec2f210874361c64f55048c19b3d833da6e
  - server/store.ts — 600328ee5460f9e4b2f28efbacb556a3bb6accb8
  - server/db.ts — b2d40f178b86d065795de6ea1cd0bdc2c2c4cfd1
  - server/csvParser.ts — de93c66c301b896d88a616ab00063ecdfbc7cc82
  - shared/types.ts — 67e517ecda43b548b92925e7b2078eecf9bc6f86
  - src/api.ts — 580367bc22b72976ca1f50526fb64acbb5416811
  - server/store.test.ts — 5316218a98d4bb79956becb22a3bf242244beb4c
  - server/auth.integration.test.ts — edfaf794402a9f5170dad85af76f3565e8d1fc2e

## Verified repository facts

1. The repository contains a React/Vite frontend, an Express server, SQLite persistence, shared TypeScript types, CSV parsing/import code, and a CI workflow.
2. The inspected server source contains 42 declared HTTP route registrations, including authentication/bootstrap, company profile, team, warehouses, FX rate, ledger, reserves, transfers, stock adjustment, products, inbound-transit review/import, and CSV endpoints.
3. The storage test file contains 91 calls to its local test helper and 266 assertion references. The authentication integration test file contains 84 assertion references and 60 request-helper references. These are source counts, not a claim that every requirement is tested.
4. The latest inspected CI run was successful: TypeScript check, tests, and application build all passed. Run: https://github.com/EZibbb/NSK-sklad/actions/runs/47438481713 (commit 710d9d9bfbbcf965269dc316c7f04955d710e7a0).
5. The repository tree contains no dedicated domain source modules with obvious names for quote/CP lifecycle, seller/counterparty management, revision-linked document generation, or a tenant-isolation subsystem. This is an inventory observation only; it does not prove that no partial implementation exists inside generic modules.

## 148-criterion matrix

The accompanying CSV has exactly 148 primary acceptance-criterion rows. Each row records criterion ID and title, canonical requirement source and source requirement IDs, likely code surfaces to inspect, a conservative verification status, and the next evidence required.

All 148 criteria remain NOT_VERIFIED in this baseline. This is deliberate: a route, UI component, type, or test existing is not proof that the full positive and negative acceptance conditions are satisfied. No criterion is promoted to PASS or IMPLEMENTED based solely on symbol/name matching.

CSV: docs/history/NEXORA_IMPLEMENTATION_AUDIT_BASELINE_2026-12-05.csv

## Preliminary risk focus

1. Tenant and record-level authorization — prove tenant scoping and ownership checks on every read/write route, including indirect object references.
2. Stock invariants and concurrency — prove atomic stock bucket updates, reserve ≤ physical stock, no underflow, idempotency, and safe concurrent dispatch/receipt.
3. Reserve and transfer lifecycles — prove partial fulfillment/receipt, cancellation, rollback, and ledger consistency.
4. Supplier inbound lifecycle — distinguish review/import, supplier dispatch confirmation, transit, physical receipt, partial receipt, and reconciliation.
5. Audit integrity — prove append-only behavior and tamper-evident retention/export semantics, not merely the presence of an audit screen or ledger endpoint.
6. CSV safety — prove deterministic mapping, duplicate handling, preview/confirm integrity, atomicity, idempotency, and export safety.
7. Commercial quote/document domains — locate any embedded implementation or confirm the missing domain surface before planning new modules.
8. Operations and release controls — verify deployment, backup/restore, observability, secrets, recovery, and evidence ownership.

## Limitations and next audit action

This baseline has not yet traced every criterion into exact function bodies, SQL statements, middleware branches, and criterion-specific tests. It must not be presented as a completed 148-row behavioral audit. The next pass is a deep trace of the highest-risk families, with exact file/line references and explicit PASS / PARTIAL / GAP / NOT_VERIFIED decisions only where the code evidence supports them. Runtime tests should be executed only under the separately authorized implementation/test phase.

## Detailed source trace — authorization and stock (pass 1, 2026-12-05)

Only this existing report and the existing 148-row CSV are maintained. Before writing, the repository tree was checked; no additional audit files were created. The existing matrix was corrected to populate source requirement IDs from the catalogue and to record the criterion-level findings below. The 148 primary criterion rows remain intact.

### A. Authorization and ownership

**Evidence inspected:** server.ts lines 151–190, 400–510, 515–524, 526–592, 732–891, 893–1037, 1040–1154; shared/types.ts lines 1–100; server/db.ts lines 160–179 and 93–156; server/auth.integration.test.ts lines 364–457 and 463–520.

- Positive implementation found: requireAuth verifies the session and builds server-side role permissions (server.ts:151–174). requirePermission rejects missing permission with 403 (server.ts:176–190). Role permissions are defined for manager/storekeeper/admin (shared/types.ts:20–100). Team/company settings, warehouse management, stock operations, product changes and CSV import have permission middleware on their write routes.
- Positive tests found: manager denied team/company-profile access, ledger actor/export and FX changes (server/auth.integration.test.ts:364–457); cookie CSRF marker and foreign Origin checks (463–498); logout and role-change session revocation (513–548); deactivation/deletion revocation (550–589).
- Concrete ownership/tenant gap: the inspected business schema has no organization_id/tenant_id or owner/assignee columns in products, stock_levels, reservations, transfers, ledger, or team_members (server/db.ts:93–179). The corresponding route/store calls generally select by record ID or product/warehouse ID without a tenant/owner predicate (e.g. server/store.ts:2427–2432; server/store.ts:880–910). This does not prove all possible ACL behavior absent, but it does mean record-level ownership and tenant isolation are not evidenced by this implementation snapshot.
- CSV export is authenticated but does not call requirePermission (server.ts:1087–1093); whether this is a defect depends on the approved role matrix. It must be reconciled against the normative permission catalogue rather than silently treated as acceptable.
- Finding: AC-CR-ACL-002 = PARTIAL (role checks exist, but full route/permission matrix still needs coverage); AC-CR-ACL-001 and AC-CR-ACL-003 = GAP on the inspected schema/path evidence. Other ACL criteria remain NOT_VERIFIED.

### B. Stock quantities, reservations and transfers

**Evidence inspected:** server.ts lines 732–891; server/store.ts lines 2243–2424, 2437–2582, 2640–2709; server/db.ts lines 93–141; server/store.test.ts lines 85–205 and 340–366.

- Positive implementation found: reserve creation checks available stock and performs stock-level update, reservation insert and ledger insert inside one SQLite transaction (store.ts:2255–2326). Release and fulfillment also run transactionally and reject already-closed reservations (2336–2373; 2382–2424). Transfer send/receive/cancel have transaction wrappers and explicit states (2457–2535; 2545–2582; cancellation continues after line 2584).
- Positive tests found: over-reservation rejected, reserve creation, full fulfillment, repeated fulfillment rejection and release (store.test.ts:90–140); transfer send/transit, receive, cancellation and same-warehouse rejection (149–182); cannot write off reserved quantity (192–203).
- Defect against strict integer quantity acceptance: createReserve, createTransfer and adjustStock all call Math.round(params.quantity) before checking finite and >0 (store.ts:2255–2258, 2452–2455, 2651–2654). Thus a fractional quantity is rounded and may be accepted instead of rejected. The current tests inspected do not cover fractional quantities. AC-CR-STK-002 = GAP.
- Missing partial lifecycle: reservation fulfillment accepts only reservationId and consumes res.quantity in full; transfer receipt accepts only transferId and moves order.quantity in full (server.ts:781–791, 829–841; store.ts:2375–2424, 2538–2582). No partial quantity field or remaining-quantity state appears in these paths. AC-CR-STK-006 and AC-CR-STK-009 = PARTIAL.
- Persistence guard gap: stock_levels defines INTEGER NOT NULL columns but no CHECK for nonnegative values or reserve <= stock (db.ts:93–101). reservations and transfers have no quantity-positive/status-enum CHECK and no declared FK for their product/warehouse references in the shown schema (db.ts:103–141). Application checks exist, but DB constraints do not independently preserve the invariants. AC-CR-STK-016 = GAP; AC-CR-STK-004 = PARTIAL.
- Drift masking: release/fulfill/receive/cancel paths use MAX(0, ...) on reserve/transit/stock decrements (store.ts:2345–2348, 2395–2400, 2553–2557, cancellation from 2598 onward). This prevents negative values but can conceal an inconsistent bucket instead of failing and preserving evidence of the inconsistency. This requires reconciliation against AC-CR-STK-004/015.
- Idempotency: closed-status checks block a second reserve fulfillment and completed transfer receipt/cancel, but the inspected HTTP commands do not expose an idempotency key or a replay response contract. AC-CR-STK-007 remains NOT_VERIFIED rather than passed.
- Concurrency: SQLite transactions are present, but the inspected mutation paths read availability and then issue unconditional updates; no conditional UPDATE predicate/version guard was established in this pass. AC-CR-STK-008 remains NOT_VERIFIED pending exact concurrency tests and DB locking analysis.

### C. Ledger integrity

Ledger inserts occur in the same transactions as stock changes (e.g. store.ts:2309–2321, 2516–2530, 2683–2703). The schema has a unique entry_uid and indexed query columns (db.ts:143–158), but no immutability trigger or tamper-evident hash-chain mechanism was found in the inspected schema. Therefore ledger presence and transactional insertion are implemented, but append-only/tamper-evident guarantees are not established. AC-CR-STK-014 and AC-CR-AUDIT-001 are recorded as PARTIAL/GAP respectively, not PASS.

### D. Updated criterion statuses

The CSV has been updated only for criteria with concrete evidence in this pass: AC-CR-ACL-001/002/003, AC-CR-STK-002/003/004/006/007/008/009/014/016, and AC-CR-AUDIT-001. All other criteria remain NOT_VERIFIED. No implementation code was changed and no runtime test suite was executed during this static pass.

### E. Next exact audit slice

Continue in the same report and matrix; do not create another audit document. Next inspect supplier inbound review/import lifecycle, CSV preview/commit atomicity and parser edge cases, then product/pricing and financial semantics. For each criterion, capture exact source lines, existing tests, a conservative status, and the missing test or implementation requirement. Re-fetch the current file SHA before each subsequent update and verify the saved content afterward.
## Detailed source trace — supplier inbound and CSV (pass 2, 2026-12-05)

Maintained in this same report and the existing 148-row matrix. No new audit files were created.

### F. Supplier inbound / incoming transit

**Evidence inspected:** server.ts:1040–1084; server/store.ts:3086–3188; server/db.ts:312–339; server/store.test.ts:1533–1604.

- What exists: preview parses a CSV and extracts nonzero transit rows with SKU/name/quantity/source row; import persists review items in a SQLite transaction (store.ts:3087–3161). The table has source_hash/source_row uniqueness, positive quantity CHECK, and a three-value status CHECK (db.ts:315–339). The API has list, preview and import routes guarded by canImportCsv (server.ts:1040–1084).
- Existing tests prove preview does not change stock, imported rows do not create products/stock, exact same file import does not duplicate rows, fractional inbound quantity is rejected, and data persists after reopening SQLite (store.test.ts:1545–1602).
- Critical boundary: only inbound_transit_review_items is present. Searches across store/schema/API found no supplier_order, supplier_shipment, dispatch-confirmation, receipt, remaining quantity, discrepancy outcome, return, or review-item transition method. Status values exist in the CHECK constraint, but the inspected code only inserts the default requires_details status and reads rows. Therefore a review registry is implemented; supplier shipment lifecycle is not evidenced.
- Audit gap: importInboundTransitSource accepts actorName/actorRole but its INSERT stores neither; no actor/time action ledger event is emitted for those review-row imports. source hash, filename and row are retained, but not actor attribution.
- Duplicate semantics: SHA-256 is computed from exact CSV bytes and UNIQUE(source_hash, source_row) protects exact content replay. Reformatting/renaming changes the hash; semantic duplicates across files are not compared by SKU/product/source identity.
- Statuses: AC-CR-INB-001/003/004/005/006/008/011/012 = GAP; AC-CR-INB-002/007/009/010 = PARTIAL, as recorded in the CSV.

### G. Catalog CSV parser and import

**Evidence inspected:** server.ts:1086–1154; server/csvParser.ts:27–73, 76–81, 180–298, 300–494, 496–543, 558–613; server/store.ts:3191–3425; server/store.test.ts:862–998.

- What exists: parseCsvRows is a stateful quoted-field parser handling commas inside quotes, doubled quotes, CRLF/LF and multiline field content (csvParser.ts:27–73). Warehouse columns can be validated for missing/duplicate columns, SKU/name presence and integer nonnegative stock values (496–543). Export→import round-trip and warehouse distribution strategies are tested (store.test.ts:862–995).
- Destructive mode is exposed: POST /api/csv/import accepts mode=replace_all or defaults to update_prices; the route is available to any authenticated role with canImportCsv (server.ts:1123–1152). The catalogue criterion explicitly says destructive replace_all must not be available through ordinary API/UI (catalogue AC-CR-CSV-001). This is a direct requirement mismatch, not merely an unverified concern.
- Preview/confirm is not a true confirmation protocol: preview returns aggregate counts, detected warehouses and sample SKUs (store.ts:3193–3247). Import reparses the submitted CSV and applies it directly; there is no server-side preview token/digest, bound mode/hash/catalog version, expiry or one-time confirmation record. AC-CR-CSV-006 = GAP.
- Matching/duplicate risk: preview counts a row as matched if SKU+name or SKU exists (3217–3236). Commit first searches exact SKU+name, then falls back to any active product with that SKU (3381–3385). No within-file duplicate/ambiguous conflict list is built. Repeated SKU rows can target the same product in sequence. This conflicts with manual ambiguity resolution and no last-write-wins. AC-CR-CSV-002 = PARTIAL; AC-CR-CSV-003 = GAP.
- Atomicity exists but idempotency does not: both replace_all and update_prices commit inside a DB transaction (3294 onward; 3423–3425). There is no batch ID, payload fingerprint, stored result or replay-safe idempotency key. AC-CR-CSV-007 = PARTIAL.
- Import evidence is aggregate only: a single csv_import ledger row records aggregate counts (3339–3351, 3408–3420). No per-source-row result, source hash, match strategy, skip/conflict reason or typed before/after record is persisted. AC-CR-CSV-008 = GAP.
- Parser caveats: parseCsvRows handles quoted syntax but does not signal an unclosed quote; parseRuNumber returns null for invalid values, while parser paths for summary stock/transit/reserve apply Math.round/Math.max rather than rejecting all invalid/fractional inputs (csvParser.ts:76–81, 396–424). The stricter warehouse-column validator catches fractional per-warehouse stock but does not validate all summary buckets/prices. AC-CR-CSV-004/005 = PARTIAL.
- Export caveats: catalog serializer quotes comma/quote/newline but does not prefix formula-leading cells (csvParser.ts:558–613). It returns a single full catalogue export without an explicit scope/schema version/pagination completion contract (server.ts:1087–1093). A round-trip test exists, but this is not equivalent to the approved export contract. AC-CR-CSV-009/010 = PARTIAL.

### H. Matrix update for this pass

Updated only AC-CR-INB-001–012 and AC-CR-CSV-001–010, plus source requirement IDs across the matrix. The remaining criteria retain their prior statuses. All conclusions are static code findings; no application code or tests were changed or executed.

### I. Next pass

Continue in these same two files. Next trace product identity/lifecycle, pricing and FX calculations, ledger/reporting, and operational requirements. Check each criterion against exact code and tests before changing its matrix status. Re-fetch SHA before each update and read back after every write.
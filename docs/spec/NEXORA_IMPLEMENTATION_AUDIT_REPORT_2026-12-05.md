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

## Detailed source trace — product identity/lifecycle and financial/FX controls (pass 3, 2026-12-05)

Scope: CR-PRD-001–009 and CR-FIN-001–010. Static source trace only; no code, schema, tests, build or deployment changed or run. Source snapshot re-fetched for this pass:
- `server/store.ts`: `600328ee5460f9e4b2f28efbacb556a3bb6accb8`
- `server/db.ts`: `b2d40f178b86d065795de6ea1cd0bdc2c2c4cfd1`
- `server.ts`: `86818ec2f210874361c64f55048c19b3d833da6e`
- `server/store.test.ts`: `5316218a98d4bb79956becb22a3bf242244beb4c`
- Normative Master Specification: `4a89e8af32b919902ea67c3c7735d86506bdcd3c`

### Product identity and lifecycle (CR-PRD)

1. **Identity is not protected to the approved rule — GAP (AC-CR-PRD-001).** Product IDs are generated from timestamp plus a sanitized SKU (`store.ts:2855–2875`), while SKU and name remain mutable through `updateProduct` (`2713–2734`). Duplicate checks compare only exact SKU+name and only active products (`2748–2754`, `2880–2885`); the schema has a non-unique SKU index and explicitly permits duplicate SKUs (`db.ts:72–91`). Thus there is no tenant-scoped SKU uniqueness across active and archived products, no never-reuse protection, and identity generation is coupled to SKU rather than being an independently governed immutable identity. No test establishes archived-SKU non-reuse or rename continuity.
2. **Archive/restore workflow is incomplete — GAP (AC-CR-PRD-002).** `deleteProduct` is a soft archive and increments version (`store.ts:2935–2990)); it blocks active reservations and in-transit transfers (`2945–2968)), but does not check nonzero stock, reserve/transit buckets, completed/history references or other open operational documents. The inspected product routes expose POST and PATCH plus DELETE, but no product restore route (`server.ts:911–954, 981–1040)); no `restoreProduct` implementation was found in the storage module. Archive therefore cannot meet the approved safety gate and restoration contract.
3. **Referential integrity is unsafe — GAP (AC-CR-PRD-003).** The product table has no SKU uniqueness constraint (`db.ts:72–91)). `stock_levels.product_id` references products with `ON DELETE CASCADE` (`93–101`), while reservations, transfers and ledger store product IDs without a product FK in their table definitions (`103–158`). This does not enforce RESTRICT/retention for operational and audit history; a hard delete could cascade stock and leave historical references orphaned.
4. **Document product snapshots are absent from the inspected domain — GAP (AC-CR-PRD-004).** The Master Spec requires historical document snapshots (`Master Specification: 51–55, 71–77`), but the repository inventory and inspected schema expose no quote/revision/document tables or immutable product-line snapshots. Reservations/transfers retain SKU/name fields, but these are not proof of the required issued-document snapshot.
5. **Immutable product version history is missing — GAP (AC-CR-PRD-005).** Product updates increment a mutable `version` integer (`store.ts:2797–2806`); archive also increments it (`2970–2973`). No product-version table or full before/after snapshot writer was found. The ledger diff is a change summary, not a complete reconstructable version record.
6. **History/reconstruction/restore is incomplete — GAP (AC-CR-PRD-006).** The inspected product API has no product-version history or restore endpoint (`server.ts:893–1040`). Ledger query can display events, but the current product update event records selected field diffs, not a full version snapshot sufficient to restore the exact prior product state and stock buckets.
7. **Audit/version storage is not demonstrably immutable — GAP (AC-CR-PRD-007).** The schema defines an ordinary ledger table with a unique entry UID and indexes (`db.ts:143–158)); no append-only trigger, write restriction or immutable product-version store is defined in the inspected migrations. A unique event UID prevents duplicate IDs, not modification/deletion of existing records.
8. **Bulk price change preserves product IDs but not full per-item history — PARTIAL (AC-CR-PRD-008).** `bulkAdjustPrices` updates active product rows in one transaction and increments each product's version (`store.ts:2993–3060)); it records one aggregate `bulk_price_update` ledger event with the count, not a per-product before/after diff or immutable snapshot. The positive test checks selected tiers and updated count (`store.test.ts:700–726`), but not full identity/history continuity.
9. **Lifecycle regression coverage is partial — PARTIAL (AC-CR-PRD-009).** Tests prove archive is blocked by active reservations and in-transit transfers, and then succeeds after those are closed (`store.test.ts:724–765`). They do not test nonzero-stock archive rejection, archived SKU reuse, restore, preservation of ID/history/buckets, hard-delete prevention, or version reconstruction.

### Financial calculations and FX (CR-FIN)

1. **Currency model is incomplete — GAP (AC-CR-FIN-001).** Product prices are stored as USD fields (`db.ts:79–83`), and one USD/RUB effective rate is held in settings (`store.ts:941–955`). No separate company base-currency configuration or explicit currency-per-operation model is present in the inspected domain. The quote/revision domain required by the Master Spec is absent (`Master Specification: 71–77`).
2. **Decimal-safe arithmetic/storage is not implemented — GAP (AC-CR-FIN-002).** Monetary values use SQLite `REAL` and JavaScript `number`; `sanitizePrice` rounds through `toFixed(2)` (`store.ts:306–309`), FX rates use floating-point multiplication and `toFixed` (`952–955`), and bulk price scaling also uses JS floating point (`3035–3037`). No decimal/fixed-point representation or decimal arithmetic library is evidenced.
3. **Rounding exists but is not a complete deterministic policy — PARTIAL (AC-CR-FIN-003).** Two-decimal rounding is applied in price sanitization, FX calculation and bulk price scaling (`store.ts:306–309, 952–955, 3035–3037`), but no end-to-end calculation order, currency-specific precision, intermediate precision or regression matrix for commercial totals is present.
4. **Immutable FX snapshot per issued revision is absent — GAP (AC-CR-FIN-004).** FX settings/history are stored, but no quote/revision entity or issued-revision snapshot exists in the inspected schema/API. A global current rate/history is not an immutable per-document snapshot.
5. **FX source/history exists, lifecycle controls are partial — PARTIAL (AC-CR-FIN-005).** `syncFxRate` attempts CBR then ExchangeRate API, validates positive numeric values, uses a 5-second timeout and persists fetched rate/history (`store.ts:958–1031)); history is queryable (`1122–1146`). However the 30-minute throttle is process-local, there is no durable freshness/expiry state or explicit stale-rate rejection, and fallback data can be unavailable without a surfaced blocked state. The existing test checks manual history rows, not source failure/staleness/recovery (`store.test.ts:1000–1030`).
6. **FX access and audit exist, approval workflow is incomplete — PARTIAL (AC-CR-FIN-006).** PATCH `/api/fx-rate` is guarded by `canManageFx` (`server.ts:601–627`); updates write FX history and an `fx_update` ledger event with actor and diffs when actor context is supplied (`store.ts:1034–1119`), and a test checks this (`store.test.ts:1000–1030`). No separate proposal/approval or dual-control workflow is present in the inspected implementation.
7. **Tax model absent — GAP (AC-CR-FIN-007).** No seller/jurisdiction-specific tax profile, tax rule, calculation or snapshot surface was found in the inspected schema/store/API; the normative spec explicitly rejects assuming one universal tax rate (`Master Specification: 71–72`).
8. **Discount model absent — GAP (AC-CR-FIN-008).** No percentage/fixed, line/document discount entity or calculation path was found in the inspected schema/store/API; no negative-total guard can be established because the quote calculation domain is absent (`Master Specification: 71–77`).
9. **Full immutable financial snapshot absent — GAP (AC-CR-FIN-009).** No issued quote revision exists to freeze seller tax profile, currency, FX, line prices, discount, tax and calculation values. Global FX history and mutable product price columns do not satisfy a revision snapshot (`Master Specification: 71–77`).
10. **Financial regression matrix absent — GAP (AC-CR-FIN-010).** Existing tests verify a sample FX override/markup calculation and history/audit persistence (`store.test.ts:1000–1030`), but no calculation matrix covers decimal edge cases, rounding order, currency precision, discounts, tax, mixed currency or immutable quote revisions.

### Pass 3 disposition

The CSV matrix was updated only for the 19 criteria above. No implementation status is marked `IMPLEMENTED_VERIFIED`: this pass is static source evidence, not a runtime certification. Criteria outside this pass retain their prior status pending their own trace. No new audit document was created.


## Detailed source trace — commercial documents, PDF artifacts and template assets (pass 4, 2026-12-05)

Scope: AC-CR-DOC-001–014. No code, schema, tests, build or deployment changed or run. Freshly re-read source snapshot:
- `server.ts`: `86818ec2f210874361c64f55048c19b3d833da6e`
- `server/db.ts`: `b2d40f178b86d065795de6ea1cd0bdc2c2c4cfd1`
- `shared/types.ts`: `67e517ecda43b548b92925e7b2078eecf9bc6f86`
- `src/App.tsx`: `af64eff69e08f2410ba3ad663b19965c44fc48fa`
- `package.json`: `d10d8b411493c2d4ecaf53b09686388f9f938f08`

### Cross-cutting evidence

- The complete server route source was reviewed. The application exposes warehouse, FX, ledger, reservation, transfer, product, inbound-transit review and CSV endpoints; the product/CSV section is at `server.ts:893–1196`, FX/ledger at `601–730`, and reservations/transfers earlier in the route file. No quote, quote revision, seller/counterparty, document template, brand asset or generated artifact endpoint exists in this route set.
- The inspected database migrations define warehouse/catalog, stock, reservation, transfer, ledger, team/session, FX and inbound-transit review tables (`db.ts:57–339)); no quote/revision, quote line, document artifact, template version, seller asset or export-job tables are defined.
- Shared application types cover warehouse, product, team, reservation, transfer and ledger domains (`shared/types.ts:1–220)); no quote/revision/document/artifact/template types were found.
- The UI navigation is limited to catalog, transfers, reserves, audit and administration (`src/App.tsx:20–26)); the export action is CSV (`226–236`). No commercial document workflow is represented in the current UI.
- Runtime dependencies in `package.json:1–38` are React, Express, SQLite, Vite and tooling; no PDF, DOCX or XLSX generator dependency is declared. Repository code search for `pdf`, `docx`, `xlsx`, `quote`, `template`, `multer`, `upload` and `artifact` returned historical specification/audit references, not implementation modules. This corroborates the direct source inspection; historical documents are not implementation evidence.

### Criterion dispositions

All 14 criteria are **GAP**, not merely NOT_VERIFIED, because the prerequisite commercial-document domain and artifact subsystem are absent from the inspected application surface:

1. **AC-CR-DOC-001 — GAP: print-document structure.** No quote entity, seller/buyer snapshot, quote-line model or print renderer is present in server routes, DB migrations or shared types (`server.ts:893–1196`; `db.ts:57–339`; `shared/types.ts:1–220`).
2. **AC-CR-DOC-002 — GAP: canonical PDF per revision.** No quote revision or PDF generation/storage route, artifact table or PDF generator dependency exists (`server.ts:893–1196`; `db.ts:57–339`; `package.json:1–38`).
3. **AC-CR-DOC-003 — GAP: artifact integrity metadata.** No artifact record exists to persist SHA-256, MIME, size, revision/template/renderer provenance; no artifact metadata schema or route was found (`db.ts:57–339`; `server.ts:893–1196`).
4. **AC-CR-DOC-004 — GAP: immutable template versions/publication.** No template model, version table, publication route or immutable template pinning is present in the inspected schema/routes (`db.ts:57–339`; `server.ts:893–1196`).
5. **AC-CR-DOC-005 — GAP: deterministic rendering, locale and pagination.** No renderer or document output path exists; no PDF/DOCX/XLSX rendering dependency is declared (`package.json:1–38`; `server.ts:893–1196`). No golden PDF/font/A4/pagination fixtures were found in the inspected test set.
6. **AC-CR-DOC-006 — GAP: seller branding and immutable asset versions.** No seller organization/brand profile or asset-version model exists in the inspected shared types/schema/routes (`shared/types.ts:1–220`; `db.ts:57–339`; `server.ts:893–1196`).
7. **AC-CR-DOC-007 — GAP: safe image asset upload.** No brand-asset upload route, upload parser, MIME/signature/dimension validation path or asset storage record was found (`server.ts:1–1196`; `db.ts:57–339`; `package.json:1–38`).
8. **AC-CR-DOC-008 — GAP: DOCX/XLSX derivatives from one snapshot.** No DOCX/XLSX generator dependency, document snapshot model or derivative-export endpoint exists (`package.json:1–38`; `shared/types.ts:1–220`; `server.ts:893–1196`).
9. **AC-CR-DOC-009 — GAP: private artifact storage and per-object authorization.** Generic authentication/permission middleware exists, but there are no artifact IDs, document access routes, private artifact storage keys or per-document ACL checks to apply it to (`server.ts:151–190, 893–1196`; `db.ts:57–339`).
10. **AC-CR-DOC-010 — GAP: atomic document/artifact preparation.** There is no prepare/issue operation, quote revision state or artifact metadata transaction to coordinate. Existing warehouse transactions do not prove document preparation atomicity (`server.ts:893–1196`; `db.ts:57–339`).
11. **AC-CR-DOC-011 — GAP: preview/download distinct from sending.** No document preview/download route, send confirmation workflow or delivery event exists in the inspected route/type/schema surfaces (`server.ts:893–1196`; `shared/types.ts:1–220`; `db.ts:57–339`).
12. **AC-CR-DOC-012 — GAP: settings versioning/audit/concurrency.** No template/branding settings entity, version column/history, publication audit event or optimistic concurrency path is present (`db.ts:57–339`; `server.ts:893–1196`). Generic warehouse/product versioning does not satisfy document-settings versioning.
13. **AC-CR-DOC-013 — GAP: coordinated backup/restore of files.** No document/asset storage subsystem or manifest linking binary artifacts with database metadata exists; the application DB opener configures SQLite WAL and migrations only (`db.ts:345–379`). This does not establish file+DB backup consistency.
14. **AC-CR-DOC-014 — GAP: document generation/storage regression acceptance.** The current test suite is warehouse-store and auth integration oriented; no quote/PDF golden fixtures, document artifact storage, upload-validation, per-artifact ACL, renderer-failure rollback or binary backup/restore tests were found in the inspected test set (`server/store.test.ts`, `server/auth.integration.test.ts`; package test command `package.json:5–17`).

### Pass 4 disposition

The 14 DOC criteria are classified GAP because the necessary feature domain is absent, not because runtime tests failed. Existing authentication, SQLite transactions and CSV export are adjacent capabilities only; none is counted as document implementation. No criterion is marked IMPLEMENTED_VERIFIED. No code or tests were changed or executed, and no new audit file was created.


## Detailed source trace — operations, backup/recovery and release controls (pass 5, 2026-12-05)

Scope: AC-CR-OPS-001–012. Read-only source inspection; no code, DB, CI, deployment or test execution changes. Fresh source SHAs:
- `server.ts`: `86818ec2f210874361c64f55048c19b3d833da6e`
- `server/db.ts`: `b2d40f178b86d065795de6ea1cd0bdc2c2c4cfd1`
- `server/auth.integration.test.ts`: `edfaf794402a9f5170dad85af76f3565e8d1fc2e`
- `server/store.test.ts`: `5316218a98d4bb79956becb22a3bf242244beb4c`
- `.github/workflows/ci.yml`: `bb5fc976c61188433832d04161280ef4d48887d3`
- `package.json`: `d10d8b411493c2d4ecaf53b09686388f9f938f08`

### Criterion dispositions

1. **AC-CR-OPS-001 — GAP: SQLite-consistent backup.** Database initialization enables WAL and foreign keys and sets a busy timeout (`db.ts:345–352`); this is not a backup mechanism. No backup API/job, SQLite online-backup invocation for production, WAL checkpoint/manifest or backup artifact path was found in application code. The `Database.backup` call in `auth.integration.test.ts:166–172` only creates an isolated test database for a race test and is not production backup.
2. **AC-CR-OPS-002 — GAP: backup retention and protection.** No production backup encryption, retention schedule, immutable/offsite copy, access policy or deletion policy is configured in repository code or CI. Production hosting/persistent disk/backup setup is not configured by this repository; retention targets in owner decisions are policy targets, not operational evidence.
3. **AC-CR-OPS-003 — GAP: backup monitoring.** No backup job status, last-success timestamp, alert, backup-age metric or failure notification is present in inspected application/CI source.
4. **AC-CR-OPS-004 — GAP: verified restore and RPO/RTO.** No production restore procedure, integrity verification pipeline, restore drill or measured RPO/RTO evidence is present. SQLite migrations are not a restore mechanism. Test fixtures and test DB backup do not prove recoverability of production data.
5. **AC-CR-OPS-005 — BLOCKED: supported production topology.** Server binds to `0.0.0.0` and a configurable port (`server.ts:1186–1189`), but repository source does not select/prove a hosting platform, persistent volume, TLS ingress, process supervisor, single-writer topology or supported scale topology. This requires an external deployment/platform decision and deployment evidence; do not classify source-code presence as production readiness.
6. **AC-CR-OPS-006 — PARTIAL: runtime/build/release contract.** Scripts exist for dev/start/build/typecheck/test (`package.json:6–13`), and CI runs typecheck, tests and Vite build on Node 22 (`.github/workflows/ci.yml:18–43`). Gaps: CI uses `npm install`, not reproducible `npm ci`; there is no release packaging/deployment/rollback workflow or pinned runtime/container artifact contract. Existing CI is a useful verification gate, not a complete release contract.
7. **AC-CR-OPS-007 — GAP: health/readiness/graceful shutdown.** No liveness/readiness endpoint was found in the route set. Server starts with `app.listen` but does not retain the server handle or register SIGTERM/SIGINT drain/close handlers (`server.ts:1186–1193`). Database open/migration is synchronous at module initialization (`db.ts:345–352`), but no readiness contract or graceful database close sequence is exposed. Auth tests kill child processes with SIGTERM and wait up to a timeout (`auth.integration.test.ts:688–698`); that is test cleanup, not proof of graceful shutdown.
8. **AC-CR-OPS-008 — PARTIAL: migrations and safe upgrade.** A migration registry tracks applied IDs and each migration plus marker is wrapped in a SQLite transaction (`db.ts:355–378`); WAL/foreign keys/busy timeout are configured (`345–352`). Legacy-schema migration tests exist in `store.test.ts` (e.g. `821–843`, `1106–1129`, `1275–1299`). Missing: pre-upgrade backup, explicit migration compatibility/rollback strategy, production upgrade orchestration and verified restore-after-failed-upgrade.
9. **AC-CR-OPS-009 — GAP: production smoke tests/release gate.** CI checks TypeScript, unit/integration tests and build (`.github/workflows/ci.yml:18–43`), but no post-deployment smoke job, production-like deployment test, readiness gate or rollback-on-smoke-failure workflow exists in the inspected workflow.
10. **AC-CR-OPS-010 — GAP: structured diagnostics/monitoring.** Startup emits a plain console message and fatal startup error (`server.ts:1186–1194`); no structured request logs, correlation/request IDs, latency/error metrics, DB-health metrics or monitoring exporter were found in inspected application dependencies/source.
11. **AC-CR-OPS-011 — PARTIAL: network boundary/bootstrap/abuse controls.** Positive controls exist: Express JSON body limit 5 MB and `trust proxy = 1` (`server.ts:211–215`); login rate-limit reservation/completion is implemented (`server.ts:286–317`) and multiprocess login limiter coverage exists (`auth.integration.test.ts:89–164`, `683–684`); cookie CSRF checks compare the Origin host and require a custom request marker (`server.ts:132–148`). Missing or externally unproven: general API rate limits, production TLS/ingress/host allowlist, validated proxy topology, explicit bootstrap exposure policy and production network tests. Therefore PARTIAL, not GAP or VERIFIED.
12. **AC-CR-OPS-012 — GAP: operational acceptance and recovery drills.** No scheduled recovery drill, signed drill report, alert validation, measured RPO/RTO or post-drill corrective-action artifact is present in CI/application source. Existing CI and auth integration tests do not exercise a production backup/restore workflow.

### Pass 5 disposition

This pass distinguishes source-supported controls from external operational dependencies. OPS-005 is BLOCKED because production topology and hosting are not evidenced in the repository; OPS-006/008/011 are PARTIAL for specific implemented controls with material missing requirements; the remaining criteria are GAP based on absent backup, monitoring, health/shutdown, smoke-test and recovery-drill mechanisms. No code or tests were changed or run; no new audit file was created.


## Detailed source trace — authorization boundaries, sessions, browser security and audit evidence (pass 6, 2026-12-05)

Scope: AC-CR-ACL-004–012, AC-CR-SEC-001–010, AC-CR-AUDIT-002–003. Static source inspection only; no code, DB, CI or test changes and no tests executed. Fresh source SHAs:
- `server.ts`: `86818ec2f210874361c64f55048c19b3d833da6e`
- `server/store.ts`: `600328ee5460f9e4b2f28efbacb556a3bb6accb8`
- `server/db.ts`: `b2d40f178b86d065795de6ea1cd0bdc2c2c4cfd1`
- `server/auth.integration.test.ts`: `edfaf794402a9f5170dad85af76f3565e8d1fc2e`
- `src/App.tsx`: `af64eff69e08f2410ba3ad663b19965c44fc48fa`
- `src/api.ts`: `580367bc22b72976ca1f50526fb64acbb5416811`
- `src/components/AuthGate.tsx`: `af64eff69e08f2410ba3ad663b19965c44fc48fa` (same source snapshot family; exact path was separately fetched)
- `src/components/AuditView.tsx`: current source inspected in this pass.

### ACL criteria

1. **AC-CR-ACL-004 — PARTIAL: managerial oversight/delegation.** Admin-only impersonation exists and checks target is active, non-self and non-admin; it logs `auth_impersonate` and replaces the current session (`server.ts:346–385`; `store.ts:1504–1547`). This is supervised profile entry, not a complete delegation model: no delegated scope, expiry/reason/approval workflow or return-to-origin session is established.
2. **AC-CR-ACL-005 — GAP: seller organization scope.** The inspected data model has no seller-organization entity or seller scope on users, products, counterparties or commercial records (`db.ts:57–339`; `shared/types.ts:1–220`). There is no row-level seller authorization predicate to enforce.
3. **AC-CR-ACL-006 — PARTIAL: counterparty data minimization.** The application has no counterparty domain, so there is no demonstrated field-level minimization policy for counterparty personal/contact data. Adjacent minimization is present: non-admin state snapshots omit full team members, and account switch hints expose only id/name (`server.ts:514–519`; `store.ts:1199–1215`; auth test `396–408`). This adjacent control does not satisfy the missing counterparty scope.
4. **AC-CR-ACL-007 — PARTIAL: minimum warehouse permissions.** Server-side permission middleware and role definitions are used on write routes (`server.ts:176–190`; `shared/types.ts:20–100`), and auth tests cover manager denial for selected admin endpoints (`auth.integration.test.ts:364–368, 446–457`). No complete role × warehouse × operation matrix or warehouse-level row scope is proven; warehouse IDs are accepted as request/resource identifiers without tenant ownership constraints.
5. **AC-CR-ACL-008 — PARTIAL: trustworthy actor attribution.** Authenticated route context passes member ID, name, role and impersonator into many writes (`server.ts:45–55`); ledger stores actor and impersonation columns (`db.ts:261–270`); `addLedger` persists them (`store.ts:455–486`). However several system/import operations write synthetic actor labels, team deletion removes the member row while historical attribution remains string/ID-based, and ledger is not immutable (see pass 1); complete non-repudiation is not established.
8. **AC-CR-ACL-009 — PARTIAL: safe impersonation.** Admin-only route, active-target check, actor attribution and session replacement are implemented (`server.ts:346–385`; `store.ts:1504–1547`); UI visibly identifies impersonated profile and requires logout to return (`App.tsx:432–447`). Missing: explicit reason/approval, bounded impersonation duration, separate immutable start/end events, and safe return to the original admin session without re-authentication.
9. **AC-CR-ACL-010 — GAP: revision/artifact access.** There are no quote revisions or document artifacts in the application schema/routes, so per-revision/per-artifact authorization cannot be enforced. Generic `requireAuth` does not create a missing object-level ACL (`server.ts:151–190, 893–1196`; `db.ts:57–339`).
10. **AC-CR-ACL-011 — PARTIAL: offboarding/portfolio transfer.** Deactivation and deletion revoke active sessions; tests verify both (`store.ts:1749–1788`; `auth.integration.test.ts:550–589`). There is no portfolio/ownership model or reassignment workflow; deletion removes the team row and does not transfer assigned records or preserve a dedicated offboarding package.
11. **AC-CR-ACL-012 — PARTIAL: ACL regression matrix.** Integration tests cover selected admin-only endpoints, CSRF, logout, role changes, deactivation/deletion and login throttling (`auth.integration.test.ts:364–590, 591–684`). No exhaustive matrix spans every route, each role, object ownership, warehouse boundary, impersonation state and seller boundary.

### Security criteria

1. **AC-CR-SEC-001 — PARTIAL: safe rendering of user/imported content.** UI renders data through React components (which escape text by default), and audit/catalog CSV serializers use cell escaping helpers (catalog serializer in `csvParser.ts:558–613`; audit serializer in `store.ts:2166–2238`). But no explicit untrusted-HTML sanitizer or security test suite for all user/imported fields is present; formula neutralization is not consistently established for catalog CSV export (pass 2).
2. **AC-CR-SEC-002 — PARTIAL: browser storage allowlist.** Session token is held in module memory, not localStorage/sessionStorage (`src/api.ts:20–37)); cookie is HttpOnly (`server.ts:93–103`). This is a strong baseline, but no automated browser-storage inventory/allowlist test is present, and cookies use SameSite=None/Secure only when HTTPS is detected; deployment proxy/TLS correctness is external.
3. **AC-CR-SEC-003 — PARTIAL: session token and CSRF architecture.** Tokens are 32 random bytes, only SHA-256 hashes are stored, sessions expire and can be revoked (`store.ts:1795–1884)); cookie-authenticated unsafe requests require custom marker and same-origin check (`server.ts:132–149`); integration tests exercise missing marker and foreign Origin rejection (`auth.integration.test.ts:459–504`). No explicit session rotation/absolute-vs-idle policy or production proxy-origin hardening is proven.
4. **AC-CR-SEC-004 — PARTIAL: complete session-scoped client reset.** Unauthorized/logout flow clears in-memory token, authenticated flag, data snapshot and open modals (`App.tsx:110–127`; `api.ts:69–72`). It does not explicitly reset every session-derived state field (e.g. member ID, role, user name, permissions, currency mode and warehouse filter) in the reset callback, so complete cross-session state isolation is not proven.
5. **AC-CR-SEC-005 — GAP: security response headers.** No security-header middleware or explicit CSP/HSTS/X-Content-Type-Options/frame/referrer policy header setup was found in the inspected server bootstrap (`server.ts:1–15, 211–216, 1150–1196`); no such middleware dependency is declared in `package.json`.
6. **AC-CR-SEC-006 — GAP: CSP and external-origin inventory.** No Content-Security-Policy header, nonce/hash strategy or maintained external-origin allowlist was found in server bootstrap or application source. A same-origin API/CSRF check is not a CSP.
7. **AC-CR-SEC-007 — PARTIAL: safe URLs and new windows.** The inspected application does not expose a broad URL/open-window workflow; no general URL allowlist/centralized safe navigation helper was found. Absence of a feature reduces exposure but does not prove the required URL policy or negative tests.
8. **AC-CR-SEC-008 — PARTIAL: safe files and exported content.** CSV cell escaping is present for audit and catalog export, and import parser validates structured rows (pass 2; `store.ts:2166–2238`; `csvParser.ts:558–613`). Formula-leading values are not consistently neutralized on catalog export, and no file-upload validation subsystem exists. Therefore export safety is incomplete.
9. **AC-CR-SEC-009 — GAP: dependency vulnerability management.** CI installs dependencies and runs typecheck/tests/build (`.github/workflows/ci.yml:18–43`), but no automated dependency audit, Dependabot/Renovate policy, SBOM, lockfile vulnerability gate or scheduled security scan was found in the inspected CI/repository config.
10. **AC-CR-SEC-010 — GAP: production-like security acceptance.** Auth integration tests cover meaningful login/session/CSRF/role controls, but no production-like TLS/proxy/header/CSP/browser-storage/object-scope test suite or deployment security gate is present.

### Audit evidence criteria

1. **AC-CR-AUDIT-002 — GAP: evidence retention and verifiable lifecycle.** Ledger rows are persisted with unique IDs, actor, timestamp and optional change JSON (`db.ts:143–158, 261–270`; `store.ts:455–486`), but there is no retention policy, evidence archive, integrity chain/signature, immutable storage control or controlled evidence lifecycle. Unique `entry_uid` is not tamper protection.
2. **AC-CR-AUDIT-003 — GAP: complete unambiguous audit export.** Admin-only CSV export exists (`server.ts:693–730`), but it caps output at 10,000 rows (`store.ts:2166–2184`) with no cursor/continuation or explicit truncation metadata. Export schema omits stable event UID, actor ID, product ID and explicit before/after machine-readable structure; therefore it is not a complete unambiguous evidence export.

### Pass 6 disposition

This pass records implemented security foundations without overstating completeness. No criterion in this pass is classified IMPLEMENTED_VERIFIED. No code/tests/build/deployment were changed or executed. Existing audit report and 148-row matrix remain the only audit artifacts.


## Detailed source trace — client synchronization, request concurrency and server-side list pagination (pass 7, 2026-12-05)

Scope: AC-CR-SYNC-001–013, AC-CR-PRD-011, AC-CR-STK-018–019. Read-only source inspection; no code, database, test, CI or deployment changes and no tests/build executed. Existing report and 148-row CSV baseline are the only audit artifacts.

Fresh source SHAs:
- `src/App.tsx`: `af64eff69e08f2410ba3ad663b19965c44fc48fa`
- `src/api.ts`: `580367bc22b72976ca1f50526fb64acbb5416811`
- `src/components/Modals.tsx`: `353762e11c3e18943b01d5952213560b8127da41`
- `src/components/CatalogView.tsx`: `c871f7e3eba4d2bc22b9502fcde91f9102d2bd36`
- `src/components/TransfersView.tsx`: `1d38f8cbd635f8f0593d7b8f017c957e035b43a9`
- `src/components/ReservesView.tsx`: `1f521ca0b78ffcd0d27d2b0869dd1bba2348cc7a`
- `server.ts`: `86818ec2f210874361c64f55048c19b3d833da6e`
- `server/store.ts`: `600328ee5460f9e4b2f28efbacb556a3bb6accb8`
- `server/db.ts`: `b2d40f178b86d065795de6ea1cd0bdc2c2c4cfd1`
- `server/auth.integration.test.ts`: `edfaf794402a9f5170dad85af76f3565e8d1fc2e`
- `server/store.test.ts`: `5316218a98d4bb79956becb22a3bf242244beb4c`

### Client synchronization and lifecycle

1. **AC-CR-SYNC-001 — PARTIAL: mutation result vs refresh.** API mutation methods return their operation result, and App handlers generally await a separate `loadSnapshot()` after success (`src/api.ts:171–173`; `src/App.tsx:514–556, 581–731`). But most handlers discard the mutation result and depend on a second broad state request; no common typed mutation/refresh contract or reconciliation policy exists.
2. **AC-CR-SYNC-002 — GAP: explicit snapshot freshness.** Client snapshot state is only `snapshot/loading/error` (`App.tsx:65–68)); `loadSnapshot` writes the response without timestamp, stale marker, freshness state or refresh metadata (`App.tsx:136–139`).
3. **AC-CR-SYNC-003 — GAP: stale response protection.** Concurrent `loadSnapshot` calls have no sequence/generation check or AbortController; whichever response resolves last overwrites state (`App.tsx:136–139`; `api.ts:43–76`). No stale-response guard was found.
4. **AC-CR-SYNC-004 — GAP: session-generation isolation.** Login, impersonation and logout update session state and load a snapshot (`App.tsx:100–127, 187–212`), but in-flight requests do not capture/check a session generation (`api.ts:28–76`). A response started under a prior identity can still be applied after a user switch; reset also leaves some identity-derived React state uncleared (see pass 6 / SEC-004).
5. **AC-CR-SYNC-005 — PARTIAL: submitting policy.** Several modal forms maintain local submitting state and disable their submit buttons (`Modals.tsx:130–180, 363–415, 576–618, 760–974, 1005–1135`). This is not a unified policy across all forms, account switching, admin actions and page-level mutations; busy-state behavior varies by component.
6. **AC-CR-SYNC-006 — GAP: unknown mutation outcome.** `apiRequest` throws on fetch/HTTP failure (`api.ts:57–76`); handlers generally show an error toast. No classification of outcome-unknown or forced authoritative reconciliation exists. A committed mutation whose response is lost can leave the UI stale and make a blind retry unsafe.
7. **AC-CR-SYNC-007 — GAP: refresh on business conflict.** HTTP failures are reduced to `Error(message)`, discarding status/code/details (`api.ts:62–75`). A 409 business conflict does not trigger a refresh/reconciliation path in the inspected mutation handlers (`App.tsx:514–556, 581–731`).
8. **AC-CR-SYNC-008 — PARTIAL: API errors and auxiliary resource states.** API errors consistently extract a server `error` string and throw an Error (`api.ts:62–75`); App has global loading/error/retry states (`App.tsx:141–164, 465–483`). Status/code/details are not preserved, and a shared local loading/error/retry model for auxiliary resources is not established.
9. **AC-CR-SYNC-009 — GAP: client concurrency acceptance.** Server initial-setup race tests exist (`auth.integration.test.ts:16–255, 304–311`), and store pagination tests exist (`store.test.ts:1067–1086`), but no client/browser tests cover stale responses, session changes during requests, overlapping mutation refreshes, duplicate submits or unknown outcomes.
10. **AC-CR-SYNC-010 — PARTIAL: accessible modal lifecycle.** Modal shell includes `aria-modal`, a close label and Escape handling (`Modals.tsx:40–73`). Focus trapping, focus restoration and a consistent accessible lifecycle across all modal variants are not established by the inspected implementation.
11. **AC-CR-SYNC-011 — PARTIAL: feedback and clipboard lifecycle.** App displays action toasts (`App.tsx:93–98, 514–556, 581–731`). Catalog clipboard code suppresses `writeText` rejection while showing transient copied state (`CatalogView.tsx:320–322`), so the UI can imply success when copying failed.
12. **AC-CR-SYNC-012 — PARTIAL: screen state contract.** A top-level loading skeleton, error/retry screen and snapshot fallback exist (`App.tsx:141–164, 465–483`); some views also have local busy states. A common contract for empty, stale, partial, retrying and failed states across screens/resources is not present.
13. **AC-CR-SYNC-013 — GAP: bounded bootstrap/resource separation.** Auth bootstrap is a separate endpoint, but authenticated `/api/state` returns an aggregate snapshot with assembled products, all transfers/reservations, warehouses, account hints, FX and optionally team members (`server.ts:515–519`; `store.ts:1889–1907`). Main App consumes that full snapshot (`App.tsx:136–153`); page APIs are not used as the primary data-loading path.

### Catalog and operational list pagination

1. **AC-CR-PRD-011 — GAP: server pagination in primary catalog UI.** A paginated products endpoint and client API method exist (`server.ts:895–909`; `store.ts:1915–2010`; `api.ts:240–253`), but the main catalog receives `snapshot.products` (`App.tsx:498–501`) from the unbounded aggregate snapshot (`store.ts:1889–1907`). The primary UI does not consume the paginated endpoint.
2. **AC-CR-STK-018 — GAP: transfer list pagination/search.** `getSnapshot` selects all transfers ordered by rowid (`store.ts:1893–1895)); App passes the complete array to TransfersView (`App.tsx:514–530)). Inspected transfer routes provide create/receive/cancel mutations (`server.ts:797–844`), not a paginated GET/search endpoint.
3. **AC-CR-STK-019 — GAP: reservation list pagination/search.** `getSnapshot` selects all reservations ordered by rowid (`store.ts:1896–1898)); App passes the complete array to ReservesView (`App.tsx:539–560)). Inspected reserve routes provide mutation operations, not a paginated GET/search endpoint.

### Pass 7 disposition

Pass 7 updates 16 existing matrix rows: 10 GAP and 6 PARTIAL. The previous 49 NOT_VERIFIED count decreases to 33; aggregate matrix counts after this pass are GAP 71, PARTIAL 43, NOT_VERIFIED 33, BLOCKED 1, IMPLEMENTED_VERIFIED 0 (148 total). No criterion is marked IMPLEMENTED_VERIFIED because source inspection alone does not prove full behavior and test acceptance. No tests/build were run and no application code was changed.


## Detailed source trace — commercial proposal domain and quote register (pass 8, 2026-12-05)

Scope: AC-CR-QTE-001–009 and AC-CR-REG-001–012. Read-only source inspection and repository code search; no code, DB, tests, CI or deployment changes and no tests/build executed. Only the existing audit report and 148-row baseline were updated.

Fresh source SHAs:
- `server.ts`: `86818ec2f210874361c64f55048c19b3d833da6e`
- `server/store.ts`: `600328ee5460f9e4b2f28efbacb556a3bb6accb8`
- `server/db.ts`: `b2d40f178b86d065795de6ea1cd0bdc2c2c4cfd1`
- `shared/types.ts`: `67e517ecda43b548b92925e7b2078eecf9bc6f86`
- `src/App.tsx`: `af64eff69e08f2410ba3ad663b19965c44fc48fa`
- `src/api.ts`: `580367bc22b72976ca1f50526fb64acbb5416811`

### Commercial proposal domain

The inspected schema/migrations define warehouse, product, stock, transfer, reservation, ledger, team, session, FX and inbound-transit-review entities; no quote, seller-organization, counterparty or quote-revision tables are present (`server/db.ts:57–339)). Shared application types define product, warehouse, transfer, reservation, ledger, FX and auth models; no quote, quote-line, seller or counterparty domain type is present (`shared/types.ts:1–365)). The server route surface is warehouse/stock/reservation/transfer/product/CSV/FX/audit/auth oriented; no quote CRUD, revision, lifecycle, seller or counterparty routes were found (`server.ts:1–20, 515–1196)). A repository code search for commercial proposal/quote/counterparty/seller terms returned historical requirement/audit documents, but no matching application-code implementation. Historical requirement documents are not implementation evidence.

1. **AC-CR-QTE-001 — GAP: standalone commercial proposal model.** No quote entity or domain service in schema, types, store or routes.
2. **AC-CR-QTE-002 — GAP: seller organizations directory.** No seller-organization entity, CRUD surface or assignment relation. The existing company-profile setting is a singleton profile, not a seller directory.
3. **AC-CR-QTE-003 — GAP: counterparties and historical party identity.** No reusable counterparty entity or immutable buyer/seller snapshot. A reservation's `client_name` is a text field, not a counterparty directory or historical identity model.
4. **AC-CR-QTE-004 — GAP: structured lines and stable references.** No quote line, stable line ID, document-to-product relation or immutable pricing/discount/currency/terms snapshot.
5. **AC-CR-QTE-005 — GAP: atomic unique quote numbering.** No quote sequence, numbering table, allocator or quote creation command.
6. **AC-CR-QTE-006 — GAP: server state machine and immutable revisions.** No quote status enum, transition command, revision table or immutable revision snapshot.
7. **AC-CR-QTE-007 — GAP: transactional draft and concurrent editing.** No quote draft write path, revision/version token or optimistic concurrency condition.
8. **AC-CR-QTE-008 — GAP: quote-linked reservation command.** Reservations exist as a standalone domain (`shared/types.ts`, reservation table in `db.ts)); no quote foreign key or quote-linked reserve command is present.
9. **AC-CR-QTE-009 — GAP: document events, audit and regression acceptance.** No quote-specific events, revision evidence or quote lifecycle regression tests. Generic warehouse ledger behavior does not prove commercial-document acceptance.

### Quote register

The authenticated `GET /api/state` route returns the warehouse snapshot (`server.ts:515–519)). The only inspected paginated list endpoint is product-specific `GET /api/products` with page/limit/search/category/deficit filters (`server.ts:895–909`; `store.ts:1915–2010)). App navigation and rendered content branches include catalog, transfers, reserves, audit and admin; no quote register view is mounted (`App.tsx:24–34, 465–570)). No quote register query, projection, filter, aggregate, API client method or UI state exists in the inspected sources.

1. **AC-CR-REG-001 — GAP: separate quote register and scope.** No quote register endpoint, query or UI; generic warehouse snapshot is not a quote register.
2. **AC-CR-REG-002 — GAP: compact list-row model.** No quote-list projection/DTO or quote row type.
3. **AC-CR-REG-003 — GAP: server search.** No quote search endpoint/query. Product search is a separate resource and does not satisfy quote search.
4. **AC-CR-REG-004 — GAP: register filters.** No quote status/seller/manager/counterparty/date filter parsing or query state.
5. **AC-CR-REG-005 — GAP: stable pagination and sorting.** No quote pagination/sort contract or stable secondary ordering. Product pagination is not quote pagination.
6. **AC-CR-REG-006 — GAP: ACL-scoped totals and facets.** No quote visibility scope, quote totals, status counts or facets; generic role middleware is not object-level quote ACL.
7. **AC-CR-REG-007 — GAP: currency-correct aggregates.** No quote aggregate or per-currency total/FX revision aggregation; global FX history does not provide per-document snapshots.
8. **AC-CR-REG-008 — GAP: status semantics and dashboard.** No quote status model or quote dashboard counters; existing transfer/reservation statuses are separate domains.
9. **AC-CR-REG-009 — GAP: register screen states.** No quote register screen, therefore no implemented loading/empty/no-results/error lifecycle for it.
10. **AC-CR-REG-010 — GAP: stale register requests.** No quote list request or list state exists; generic client stale-response weakness is separately captured by SYNC-003.
11. **AC-CR-REG-011 — GAP: list and analytics security.** No quote register/analytics endpoint on which row-level visibility, aggregate non-disclosure or filter side-channel protections could be enforced.
12. **AC-CR-REG-012 — GAP: register regression matrix.** No quote register fixtures or quote-specific tests were found in the inspected application test surfaces.

### Pass 8 disposition

Pass 8 updates 21 existing matrix rows: all 21 are GAP because the quote domain and register are absent from application code/schema/UI, not merely because tests were not run. The 148-row matrix now contains GAP 92, PARTIAL 43, NOT_VERIFIED 12, BLOCKED 1, IMPLEMENTED_VERIFIED 0. No source code or tests were changed or executed. Implementation of the quote domain remains outside this read-only audit and requires separate implementation authorization.


## Detailed source trace — stock quantity invariants, movement lifecycle and catalog edge criteria (pass 9, 2026-12-05)

Scope: AC-CR-STK-001, 005, 007, 008, 010, 011, 012, 013, 015, 017 and AC-CR-PRD-010, 012. Source-only audit; no application code, DB, tests, CI or deployment changes. Tests/build were not executed. Normative scenario references were cross-checked against the existing acceptance catalogue and executable test inventory; no audit artifacts were created.

Fresh source SHAs:
- `server/store.ts`: `600328ee5460f9e4b2f28efbacb556a3bb6accb8`
- `server.ts`: `86818ec2f210874361c64f55048c19b3d833da6e`
- `server/db.ts`: `b2d40f178b86d065795de6ea1cd0bdc2c2c4cfd1`
- `shared/types.ts`: `67e517ecda43b548b92925e7b2078eecf9bc6f86`
- `server/store.test.ts`: `5316218a98d4bb79956becb22a3bf242244beb4c`
- `src/components/CatalogView.tsx`: `c871f7e3eba4d2bc22b9502fcde91f9102d2bd36`
- `src/App.tsx`: `af64eff69e08f2410ba3ad663b19965c44fc48fa`
- Normative acceptance catalogue: `docs/spec/NEXORA_ACCEPTANCE_CRITERIA_CATALOGUE_DRAFT.md` SHA `7b9ecec64f7f4f43e95f629d46013531b713d9ee`
- Executable test inventory: `docs/spec/NEXORA_EXECUTABLE_TEST_INVENTORY_DRAFT.md` SHA `3c977e98efedddac41e3b8540d456908ab6b98e3`

### Stock model, reservations and quantitative commands

1. **AC-CR-STK-001 — PARTIAL: unified warehouse quantities.** Product buckets represent physical stock, internal transit and reserve separately (`shared/types.ts:102–105`; `server/db.ts:93–101)); Catalog computes free as physical stock minus reserve and keeps transit separate (`CatalogView.tsx:150–175`). But there is no incoming supplier-transit bucket or live supplier dispatch/partial receipt workflow. Inbound review persistence explicitly does not create products or stock (`server/store.test.ts:1549–1578`). The normative test requires supplier dispatch and partial receipt as well as internal movements, per-warehouse buckets and all-warehouse totals. The model is therefore only partially present.
2. **AC-CR-STK-005 — PARTIAL: aggregate reserve consistency.** Reserve creation increments `stock_levels.reserve` and inserts an active reservation in one transaction; release/fulfillment decrement the bucket and close the reservation (`server/store.ts:2260–2454`). Existing tests inspect bucket values across create/fulfill/release (`server/store.test.ts:90–145`). No read-only reconciliation compares reserve bucket with SUM(active reservation quantities), no mismatch guard blocks transitions, and decrements clamp with `MAX(0)`. Partial fulfillment is also absent (pass 1 / STK-006).
3. **AC-CR-STK-007 — GAP: quantitative command idempotency.** Quantitative routes and store commands accept no operation/idempotency key; schema has no persisted idempotency key/payload hash/result table (`server.ts:735–890`; `server/store.ts:2260–2655`; `server/db.ts:93–157, 194–200`). Closed-state checks reject a second completion, but do not replay the original response or protect a retried create/adjust command. Required same-key/same-payload replay and same-key/different-payload conflict are not implemented.
4. **AC-CR-STK-008 — PARTIAL: concurrency safety.** Reserve, transfer and adjustment writes run inside SQLite transactions and check availability before writes (`server/store.ts:2260–2454, 2457–2655, 2656–2740`). But updates are not conditional on available quantity/version, DB has no CHECK for `stock >= 0` or `reserve <= stock`, and stock tests simulate a sequential insufficient-reserve case rather than independent-connection/process races (`server/store.test.ts:110–115`; `server/db.ts:93–140`). Transaction wrappers are evidence of partial protection, not proof of the specified multi-process concurrency acceptance.
5. **AC-CR-STK-010 — GAP: physical transfer cancellation/return.** Transfer creation immediately moves stock from source into destination transit; the lifecycle offers full receipt or full cancellation while `in_transit` (`server/store.ts:2457–2655`; `server.ts:760–850)). There is no pre-dispatch state, separate measured return receipt, partial returned quantity or return movement linked to the original transfer. Current cancel restores the entire original quantity.
6. **AC-CR-STK-011 — GAP: typed stock movements.** Ledger action types cover stock in/out, reserve lifecycle and transfer send/receive/cancel (`shared/types.ts:185–220)). Manual adjustment only supports `in|out` with optional free-text comment (`server/store.ts:2656–2740`; `server.ts:850–890)). Typed supplier receipt, customer return, supplier return, damage and write-off operations with source document/reason are absent.
7. **AC-CR-STK-012 — PARTIAL: manual correction and evidence.** Manual stock in/out creates a ledger event with before/after, actor and timestamp; comment is optional free text (`server/store.ts:2656–2740`; `server.ts:850–890`). Controlled reason codes, mandatory explanation, evidence reference and a linked reversal command are absent.
8. **AC-CR-STK-013 — GAP: inventory and variance approval.** No inventory session/count/variance/approval entities or endpoints exist in schema/routes (`server/db.ts:57–339`; `server.ts:515–1196)); no inventory UI or tests were found. Generic stock adjustment is not a snapshot/count/submit/approve/apply workflow.
9. **AC-CR-STK-015 — GAP: read-only reconciliation and controlled recovery.** No read-only reconciliation query/report or controlled repair workflow was found in store methods, routes, schema or tests (`server/store.ts:1–3510`; `server.ts:515–1196`; `server/db.ts:57–339)). Operational stock reads do not compare buckets with reservation/transfer source records or diagnose drift without mutation.
10. **AC-CR-STK-017 — PARTIAL: safe warehouse archive/restore.** Archive rejects nonzero stock/transit/reserve, open transfers, active reserves and archiving the last active warehouse; it records a ledger event (`server/store.ts:724–805)). Restore reactivates the existing warehouse row/ID and keeps its bucket rows (`server/store.ts:805–850)); tests cover archive guards and restore (`server/store.test.ts:333–390)). But restore is tested only on an emptied warehouse; preservation of nonzero historical bucket rows, all historical relations and post-restore behavior is not proven.

### Product catalog edge criteria

1. **AC-CR-PRD-010 — PARTIAL: deterministic tree order and performance.** Catalog builds categories/subgroups/products from source array order using insertion-ordered Map/arrays, without alphabetically reordering them (`CatalogView.tsx:190–267)). However the UI receives the full snapshot array (`App.tsx:480–501)); no fixed large-fixture benchmark or documented performance budget is implemented. Paginated catalog loading is not wired into the primary UI (pass 7 / PRD-011).
2. **AC-CR-PRD-012 — PARTIAL: preserve classification during edit.** `updateProduct` retains existing category/subgroup/subcategory when the corresponding property is omitted and writes all classification fields transactionally (`server/store.ts:2727–2870)). But empty category silently falls back to the previous value, subgroup/subcategory semantics differ, and no focused test proves UI state, request payload and persistence preserve classification during an unrelated edit. Existing update diff tests do not prove that full acceptance condition (`server/store.test.ts:1169–1197)).

### Pass 9 disposition

Pass 9 resolves the final 12 `NOT_VERIFIED` rows: 7 are classified PARTIAL and 5 GAP. The 148-row matrix now contains GAP 97, PARTIAL 50, NOT_VERIFIED 0, BLOCKED 1, IMPLEMENTED_VERIFIED 0. Zero `NOT_VERIFIED` means all criteria have a source-based disposition; it does not mean all criteria pass. No implementation or runtime tests were performed. Criteria requiring positive/negative acceptance execution remain unverified as behavior until the approved test harness is implemented and run. The one BLOCKED item remains an external hosting/topology decision from pass 5.


## Unified implementation roadmap — consolidated from the 148-criterion baseline (2026-12-05)

### 1. Baseline and planning rules

This roadmap is a sequencing/consolidation of the existing 148 acceptance criteria; it does not create new requirements, change their approved wording, or approve implementation scope beyond the Master Specification. It is a plan, not a delivery estimate. No duration or percentage of implementation is asserted because team capacity, hosting choice and unresolved release decisions are not established.

Verified audit baseline at planning time: 148 criteria; GAP 97, PARTIAL 50, NOT_VERIFIED 0, BLOCKED 1, IMPLEMENTED_VERIFIED 0. Family totals: STK 19; INB 12; CSV 10; PRD 12; FIN 10; QTE 9; DOC 14; ACL 12; REG 12; OPS 12; SYNC 13; SEC 10; AUDIT 3. The family totals sum to 148.

Execution rules:
- Build from the approved Master Specification and criterion-specific positive/negative scenarios. Do not reinterpret a GAP/PARTIAL as an owner-approved scope change.
- A wave is not complete because code exists. Its exit gate requires the AC positive and negative tests, role/tenant tests where applicable, DB/transaction invariants, migration/rollback evidence, and a commit-linked evidence manifest.
- Implement shared foundations once and reuse them. Do not build separate idempotency, authorization, audit, pagination or error conventions for each domain.
- Preserve existing data and stable identities. Migrations must be backward-safe or have a verified backup/rollback path before production rollout.
- Keep all currently unapproved TBDs explicit. Do not invent legal, tax, retention, hosting, numeric-limit or performance defaults.
- Do not start production deployment until OPS-005 topology and the security/operations release gates are closed.
- MVP boundary from Master Specification: quantitative inventory and official quote PDF are in MVP; DOCX/XLSX, mobile/desktop clients, full accounting, invoicing, full CRM, billing/self-service signup, product media upload and FIFO/weighted-average cost accounting are not implied MVP scope. Any criterion whose scope is still a decision must be classified before scheduling as MVP, post-MVP or deferred; do not silently drop it.

### 2. Ordered implementation waves

#### Wave 0 — release decisions and implementation contract (precondition; no feature coding)
Resolve or explicitly carry as release blockers the owner/evidence decisions already listed in Master Specification §9 and the open-decision backlog:
- Hosting, persistent storage, TLS/trusted ingress, secrets, bootstrap, process supervision, rollback and recovery topology (NS-053/218; AC-CR-OPS-005).
- Browser transport/CSRF architecture and secure impersonation exit (NS-233, NS-473).
- Audit tamper-evidence trust boundary (NS-025), retention/anonymization and legal hold (NS-048), rate/alert thresholds (NS-258).
- Reservation expiry/extension (NS-385): remain disabled until approved; never infer automatic release.
- Seller/counterparty jurisdictional legal fields and bank-requisite policy (NS-344/424/425/430); require qualified legal/accounting review.
- Artifact cleanup/retention/legal hold (NS-462).
- Measured performance and payload budgets (NS-181/184), not guessed values.
Exit gate: each decision has owner, evidence class, affected AC IDs, target release gate and closure evidence, or is explicitly marked as a release blocker. OPS-005 remains BLOCKED until hosting/topology is selected and evidenced.

#### Wave 1 — shared platform, identity, authorization, synchronization and audit foundations
Criteria: all AC-CR-ACL-001–012; AC-CR-SEC-001–010; AC-CR-SYNC-001–013; AC-CR-AUDIT-001–003; plus the shared runtime/data prerequisites in AC-CR-OPS-006, 008 and 011.
Build once:
1. Stable tenant, user/actor, owner/assignee and session identity; tenant-scoped data access on every read/write/search/aggregate/export path.
2. Deny-by-default server-side permission and field projection policy, seller allowlist primitives, Director/Manager/Warehousekeeper boundaries, secure impersonation and offboarding/session revocation.
3. Common command envelope: authenticated actor/tenant context, requestId/error envelope, strict schemas, operationId + canonical payload hash, durable idempotency, expectedVersion/If-Match and conflict reconciliation.
4. Append-only attributable audit/domain event conventions and integrity evidence; do not claim tamper-evidence until the approved mechanism is implemented.
5. Client request-generation/stale-response protection, session-generation isolation, mutation-outcome reconciliation, resource-specific loading/error states and bounded DTO conventions.
6. Migration framework/release contract alignment needed by all subsequent waves.
Dependencies: Wave 0 decisions where they affect security/session or hosting; this wave precedes every multi-tenant commercial domain and all sensitive data access.
Exit gate: full positive/negative role × action × field × tenant matrix; cross-tenant IDOR/search/facet/export/download denial tests; replay/conflict/version tests; session/impersonation lifecycle tests; append-only audit tests; browser stale-request/concurrency tests. No role check may rely only on hidden UI controls.

#### Wave 2 — product identity, taxonomy, catalogue and safe CSV
Criteria: AC-CR-PRD-001–012; AC-CR-CSV-001–010.
Build:
1. Stable product identity, tenant-scoped SKU uniqueness across active/archived records, archive/restore and historical reference protection.
2. Controlled category → subcategory → subgroup hierarchy with stable IDs, parent-child validation, explicit alias governance and preserve/clear/invalid field semantics.
3. Product version history and immutable product snapshots for future issued documents; bounded server-side catalogue search/filter/pagination and deterministic tree ordering.
4. CSV contracts: one canonical versioned template; separate initial import vs non-destructive update vs export; preview/validate/confirm token and digest; duplicate/conflict report; atomic idempotent batch; per-row result and audit; formula-injection mitigation and resource limits.
5. Explicitly prohibit ordinary replace_all and protect stock/reserve/transit and historical references from catalogue updates.
Dependencies: Wave 1 tenant/ACL/command/idempotency/audit foundations. Catalogue and identity model precede quotes and document snapshots. CSV stock columns must not be enabled until the stock invariants from Wave 3 are enforced.
Exit gate: active/archived SKU collision and identity preservation tests; taxonomy parent-child and alias negative tests; edit-preserve/clear tests; full import preview/confirm/replay/conflict/rollback tests; round-trip and formula-injection tests; large fixed fixture performance measurement against approved NS-181/184 budgets.

#### Wave 3 — quantitative stock core, reservations, transfers, inventory and ledger
Criteria: AC-CR-STK-001–019.
Build in this internal order:
1. Strict integer/decimal-safe quantity contract and DB constraints; explicit physical stock, supplier/internal transit and reserve semantics; conditional updates and no underflow.
2. Atomic operation primitives, durable idempotency and optimistic version checks shared with Wave 1; transactionally linked immutable ledger/domain events.
3. Complete reservation lifecycle including partial fulfillment/release, mandatory release reason, expiry only after NS-385 approval, and aggregate reserve reconciliation.
4. Internal transfer state machine with dispatch, receipt, measured partial return, damage/loss outcomes and no inferred physical return on cancellation.
5. Typed movement reasons for supplier receipt, customer/supplier returns, damage, write-off and controlled manual adjustment/reversal.
6. Inventory count snapshot → count → variance → submit → Director approval → apply; stale snapshot rejection.
7. Read-only reconciliation first; separately authorized, previewable, audited repair/recovery second. Safe warehouse archive/restore must preserve identity and all historical relations.
Dependencies: Wave 1 transaction/idempotency/audit foundations and Wave 2 stable product identity. Wave 4 supplier receipt must use these same stock posting primitives, not a parallel quantity implementation.
Exit gate: AC-level positive/negative tests for every transition; two-connection/process concurrency tests; underflow and reserve invariants enforced by DB and command layer; idempotent retries across restart; partial quantity and cancellation/return cases; inventory stale-snapshot tests; read-only reconciliation proven not to mutate; recovery proven auditable and reversible.

#### Wave 4 — supplier inbound and transit
Criteria: AC-CR-INB-001–012.
Build:
1. Separate review registry, supplier order/reference and shipment identity; link supplier, product and destination warehouse with stable IDs.
2. Distinct expected, dispatched, received and remaining quantities; explicit dispatch confirmation and shipment lifecycle.
3. Partial receipt with shortage/overage/damage/refusal outcomes, source-row traceability and remaining-quantity calculation.
4. Atomic, idempotent receipt posting through Wave 3 stock/ledger primitives; semantic duplicate detection beyond exact file hash; supplier return as a separate physical event.
5. Separate permissions for commercial Manager, warehouse operator and Director; actor attribution on every review/dispatch/receipt/return transition.
Dependencies: Waves 1–3. CSV review/import remains non-posting; only an explicit authorized physical receipt command changes stock.
Exit gate: duplicate/replay and concurrent receipt tests; partial receipt arithmetic; each discrepancy outcome; wrong supplier/product/warehouse denial; source-row audit trace; rollback without partial stock/ledger mutation.

#### Wave 5 — financial calculation engine and commercial quote domain
Criteria: AC-CR-FIN-001–010; AC-CR-QTE-001–009.
Build:
1. Decimal-safe money model, explicit operation/base currency, deterministic rounding order, FX history and immutable per-revision FX snapshot.
2. Explicit seller/jurisdiction tax and discount models; do not invent tax rates or legal fields; block issue while required legal/accounting decisions remain open.
3. Seller organization and shared counterparty master with stable IDs, field-level sensitivity, manager allowlists and immutable historical party snapshots.
4. Quote and quote-line domain; atomic official numbering at issue; draft optimistic concurrency; server-side state machine, immutable revisions and explicit issue/send/cancel/reassignment semantics.
5. Quote-linked reservation as a separate authorized command that reuses Wave 3 reservation logic; quote cancellation must not auto-release stock.
Dependencies: Waves 1–3; product snapshots from Wave 2; seller/counterparty decisions from Wave 0. Financial engine must pass its independent calculation matrix before quote issue is enabled.
Exit gate: decimal/rounding/FX/tax/discount golden tests; multi-currency negative tests; number uniqueness under concurrency; immutable issued revision snapshots; manager ownership/assignment and seller allowlist matrix; counterparty sensitive-field denial; quote/reservation transaction separation.

#### Wave 6 — official PDF documents and private artifact lifecycle
Criteria: AC-CR-DOC-001–014.
Build:
1. Canonical PDF renderer using immutable quote revision and calculation snapshot; deterministic locale, fonts, page breaks and pagination.
2. Versioned/published templates and seller branding assets; secure upload validation only if asset upload is approved/in scope.
3. Artifact metadata (hash, MIME, size, renderer/template/revision provenance), immutable issued PDF storage and per-artifact server authorization.
4. Separate preview, download and explicit send/delivery event; document preparation and artifact persistence atomic with quote revision lifecycle.
5. Retention/legal hold and coordinated binary+DB backup policy. DOCX/XLSX are derivative/non-MVP unless separately approved; do not let their scope delay canonical PDF.
Dependencies: Wave 5 quote/financial snapshots; Wave 1 ACL/audit; Wave 0 retention/legal decisions and Wave 7 backup topology.
Exit gate: PDF golden files across representative edge cases; repeat render determinism; hash and metadata verification; unauthorized cross-tenant/role download denial; issued artifact immutability; failure/rollback tests; retention/backup restore evidence.

#### Wave 7 — quote registry, search, filters, pagination and dashboard
Criteria: AC-CR-REG-001–012.
Build:
1. Compact quote-list DTO and dedicated server query endpoint; apply ACL before search, suggestions, filters, counts, facets and serialization.
2. Bounded pagination with stable sort and unique tie-breaker; opaque principal/tenant/filter/permission-bound cursor where required by API contract.
3. Search across permitted quote number, counterparty, seller and responsible Manager; status/date/manager/seller/currency/reservation filters.
4. Currency-safe aggregates (never sum unlike currencies without approved conversion), status counters and role-scoped dashboard.
5. Client loading/empty/no-results/error/retry states and stale-request protection reusing Wave 1 primitives.
Dependencies: Wave 5 quote domain and Wave 1 authorization/synchronization; Wave 6 is not required for basic registry, but document status/download links must honor Wave 6 artifact ACL.
Exit gate: pagination stability under concurrent inserts; search/filter correctness; cross-tenant and cross-assignee non-disclosure for rows, counts and facets; mixed-currency aggregation negative tests; UI request race tests.

#### Wave 8 — production operations, backup, recovery and release sign-off
Criteria: AC-CR-OPS-001–012, including closure of AC-CR-OPS-005.
Build:
1. Selected supported hosting topology, persistent storage, TLS/trusted proxy, secrets/bootstrap, process supervision and rollback.
2. Consistent SQLite/WAL backup, encryption, offsite/immutable copy, retention, key separation and backup monitoring/alerts.
3. Measured restore drills for app, DB, documents/assets, stock, reservations and ledger; prove RPO ≤ 1 hour and RTO ≤ 4 hours against the approved Master Specification.
4. Health/readiness, graceful shutdown, structured logs/request correlation, resource/latency/error/backup monitoring and incident runbooks.
5. CI/release gates: reproducible dependency install, typecheck, full tests, build, migrations, post-deploy smoke, rollback verification and signed evidence manifest.
Dependencies: hosting decision Wave 0; all MVP data and artifact domains must exist before full restore drill; Wave 6 artifact storage must be included in backup scope.
Exit gate: OPS-005 no longer BLOCKED; measured RPO/RTO; successful restore and integrity/reconciliation records; verified rollback and smoke; operational alerts tested; security/privacy TBDs closed or explicitly release-blocking.

### 3. Dependency graph and parallel work

Critical dependency chain:
`Wave 0 decisions → Wave 1 shared foundations → Wave 2 product identity → Wave 3 stock core → Wave 4 supplier inbound`.
In parallel after Wave 1/2, Wave 3 can be developed while Wave 2 CSV work proceeds, provided CSV cannot mutate stock before Wave 3 invariants are in force.
Commercial chain:
`Wave 1 ACL/API → Wave 2 product snapshots → Wave 5 finance + seller/counterparty + quotes → Wave 6 PDF`.
Registry chain:
`Wave 1 ACL/query primitives + Wave 5 quote model → Wave 7 registry`.
Production chain:
`Wave 0 topology decisions + Waves 1–7 data/artifact domains → Wave 8 full release/restore sign-off`.
Independent work can run in parallel only behind stable shared contracts: test-fixture/evidence harness, UI design against approved DTOs, operational topology research, and PDF renderer spike after quote snapshot contract is frozen. Do not parallelize competing implementations of auth, idempotency, ledger, quantity arithmetic or financial rounding.

### 4. Definition of done for every criterion and wave

A criterion moves to `IMPLEMENTED_VERIFIED` only when all applicable evidence exists:
1. Exact AC positive scenario passes.
2. Exact AC negative/forbidden scenario passes.
3. Role, tenant, owner/assignee and field boundaries pass where applicable.
4. DB constraints, transaction rollback, concurrency and replay invariants pass where applicable.
5. Automated test result is recorded against exact commit SHA; source references alone are insufficient.
6. Migration, backup/restore and rollback evidence exists for persistent schema/data changes.
7. Evidence manifest links AC ID → test ID/result → source/route/schema → commit SHA → runtime/operational evidence.
8. No unresolved blocker/TBD is silently treated as satisfied.

`PARTIAL` remains until the full criterion passes; a single positive test or static code presence does not close it. `GAP` becomes implementation work only after its dependency wave is ready. `BLOCKED` remains blocked until external decision/evidence is supplied. The 148 criteria remain the sole acceptance denominator; do not add family-level duplicate criteria or create parallel audit trackers.

### 5. Immediate execution order

The next implementation-ready package is **Wave 1**, beginning with a design-to-code contract for tenant/actor ownership, route-to-policy enforcement, command idempotency/versioning and audit events. Before code changes, produce a bounded change set mapped to exact AC IDs and migrations/tests; then request the user's explicit authorization for that specific implementation package. After authorization, implement and verify one coherent package at a time, updating only the existing baseline CSV and report with fresh SHA + post-write verification.

This roadmap does not claim that any implementation has begun. No application code, database, tests, CI or deployment were changed or executed while preparing it.


## 6. Direct traceability links — roadmap wave → Master Specification → AC → test design

This section closes the navigation gap in the roadmap. The links below point to the actual repository documents on `main`; Master Specification section numbers and AC IDs are the controlling references. AC IDs resolve to individual numbered criterion headings in SPEC-002. SPEC-015 resolves each primary AC to a named test, fixture bundle, scenario overlay and evidence-manifest path. SPEC-016 defines the deterministic fixtures. These are design references, not evidence of test execution.

| Roadmap wave | Master Specification sections | Detailed technical specification / reconciliation | Acceptance criteria catalogue (SPEC-002) | Test design and fixtures |
|---|---|---|---|---|
| Wave 0 — decisions and release contract | [§2 MVP boundaries](https://github.com/EZibbb/NSK-sklad/blob/main/docs/history/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md#L23), [§9 residual decisions](https://github.com/EZibbb/NSK-sklad/blob/main/docs/history/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md#L139), [§10 approval gates](https://github.com/EZibbb/NSK-sklad/blob/main/docs/history/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md#L152), [§11 hard completion gates](https://github.com/EZibbb/NSK-sklad/blob/main/docs/history/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md#L172) | [SPEC-009 completion scorecard and gates](https://github.com/EZibbb/NSK-sklad/blob/main/docs/history/NEXORA_SPECIFICATION_COMPLETION_SCORECARD.md); [open decision backlog](https://github.com/EZibbb/NSK-sklad/blob/main/docs/history/NEXORA_OPEN_DECISION_BACKLOG_2026-12-04.md) | [CR-OPS, AC-CR-OPS-005](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_ACCEPTANCE_CRITERIA_CATALOGUE_DRAFT.md#L2077); security/privacy and retention decisions cross-reference [CR-SEC](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_ACCEPTANCE_CRITERIA_CATALOGUE_DRAFT.md#L2537) and [CR-AUDIT](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_ACCEPTANCE_CRITERIA_CATALOGUE_DRAFT.md#L2725) | [SPEC-015 test inventory](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_EXECUTABLE_TEST_INVENTORY_DRAFT.md), [SPEC-016 fixtures](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_TEST_DATA_FIXTURE_BLUEPRINT_DRAFT.md) |
| Wave 1 — identity, ACL, security, API, synchronization, audit | [§3 roles/ownership](https://github.com/EZibbb/NSK-sklad/blob/main/docs/history/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md#L35), [§5 security/audit](https://github.com/EZibbb/NSK-sklad/blob/main/docs/history/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md#L92), [§7 API/sync](https://github.com/EZibbb/NSK-sklad/blob/main/docs/history/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md#L123), [§12 authorization](https://github.com/EZibbb/NSK-sklad/blob/main/docs/history/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md#L208), [§13 API](https://github.com/EZibbb/NSK-sklad/blob/main/docs/history/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md#L224), [§16 security/session](https://github.com/EZibbb/NSK-sklad/blob/main/docs/history/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md#L272), [§17 authorization gaps](https://github.com/EZibbb/NSK-sklad/blob/main/docs/history/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md#L287) | [SPEC-004 role/permission matrix](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_ROLE_PERMISSION_MATRIX_DRAFT.md); [SPEC-006 API contract](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_API_CONTRACT_DRAFT.md); [SPEC-008 security/session architecture](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_SECURITY_SESSION_ARCHITECTURE_DRAFT.md); [SPEC-010 authorization source audit](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_SERVER_AUTHORIZATION_AUDIT_DRAFT.md); [SPEC-018 security source reconciliation](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_SECURITY_SOURCE_RECONCILIATION_DRAFT.md) | [CR-ACL, AC-CR-ACL-001–012](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_ACCEPTANCE_CRITERIA_CATALOGUE_DRAFT.md#L1619); [CR-SEC, AC-CR-SEC-001–010](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_ACCEPTANCE_CRITERIA_CATALOGUE_DRAFT.md#L2537); [CR-SYNC, AC-CR-SYNC-001–013](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_ACCEPTANCE_CRITERIA_CATALOGUE_DRAFT.md#L2315); [CR-AUDIT, AC-CR-AUDIT-001–003](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_ACCEPTANCE_CRITERIA_CATALOGUE_DRAFT.md#L2725) | [SPEC-015](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_EXECUTABLE_TEST_INVENTORY_DRAFT.md); [SPEC-016 F-IDENTITY/F-SECURITY](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_TEST_DATA_FIXTURE_BLUEPRINT_DRAFT.md); [SPEC-017 harness gap analysis](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_TEST_HARNESS_GAP_ANALYSIS_DRAFT.md) |
| Wave 2 — product identity, taxonomy, CSV | [§4.1 product catalogue](https://github.com/EZibbb/NSK-sklad/blob/main/docs/history/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md#L51), [§4.4 CSV](https://github.com/EZibbb/NSK-sklad/blob/main/docs/history/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md#L68), [§14 data model](https://github.com/EZibbb/NSK-sklad/blob/main/docs/history/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md#L240) | [SPEC-007 logical data model](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_DATA_MODEL_DRAFT.md); [SPEC-011 data source reconciliation](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_DATA_MODEL_SOURCE_RECONCILIATION_DRAFT.md); [SPEC-006 API contract](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_API_CONTRACT_DRAFT.md) | [CR-PRD, AC-CR-PRD-001–012](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_ACCEPTANCE_CRITERIA_CATALOGUE_DRAFT.md#L765); [CR-CSV, AC-CR-CSV-001–010](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_ACCEPTANCE_CRITERIA_CATALOGUE_DRAFT.md#L572) | [SPEC-015](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_EXECUTABLE_TEST_INVENTORY_DRAFT.md); [SPEC-016 F-PRODUCT/F-IMPORT](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_TEST_DATA_FIXTURE_BLUEPRINT_DRAFT.md) |
| Wave 3 — stock, reservations, transfers, inventory, ledger | [§4.2 stock/reservations/transfers](https://github.com/EZibbb/NSK-sklad/blob/main/docs/history/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md#L56), [§5.3 audit](https://github.com/EZibbb/NSK-sklad/blob/main/docs/history/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md#L104), [§14 data model](https://github.com/EZibbb/NSK-sklad/blob/main/docs/history/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md#L240), [§15 state machines](https://github.com/EZibbb/NSK-sklad/blob/main/docs/history/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md#L255) | [SPEC-005 domain state machines](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_DOMAIN_STATE_MACHINES_DRAFT.md); [SPEC-007 logical data model](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_DATA_MODEL_DRAFT.md); [SPEC-013 state-machine source reconciliation](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_STATE_MACHINE_SOURCE_RECONCILIATION_DRAFT.md); [SPEC-011 data reconciliation](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_DATA_MODEL_SOURCE_RECONCILIATION_DRAFT.md) | [CR-STK, AC-CR-STK-001–019](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_ACCEPTANCE_CRITERIA_CATALOGUE_DRAFT.md#L5) | [SPEC-015](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_EXECUTABLE_TEST_INVENTORY_DRAFT.md); [SPEC-016 F-STOCK/F-RESERVATION/F-TRANSFER](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_TEST_DATA_FIXTURE_BLUEPRINT_DRAFT.md) |
| Wave 4 — supplier inbound and transit | [§4.3 supplier inbound](https://github.com/EZibbb/NSK-sklad/blob/main/docs/history/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md#L65), [§4.4 CSV boundary](https://github.com/EZibbb/NSK-sklad/blob/main/docs/history/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md#L68), [§15 state machines](https://github.com/EZibbb/NSK-sklad/blob/main/docs/history/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md#L255) | [SPEC-005 domain state machines](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_DOMAIN_STATE_MACHINES_DRAFT.md); [SPEC-006 API contract](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_API_CONTRACT_DRAFT.md); [SPEC-007 data model](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_DATA_MODEL_DRAFT.md); [SPEC-013 state reconciliation](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_STATE_MACHINE_SOURCE_RECONCILIATION_DRAFT.md) | [CR-INB, AC-CR-INB-001–012](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_ACCEPTANCE_CRITERIA_CATALOGUE_DRAFT.md#L339) | [SPEC-015](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_EXECUTABLE_TEST_INVENTORY_DRAFT.md); [SPEC-016 F-INBOUND](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_TEST_DATA_FIXTURE_BLUEPRINT_DRAFT.md) |
| Wave 5 — finance, sellers, counterparties, quotes | [§4.5 finance](https://github.com/EZibbb/NSK-sklad/blob/main/docs/history/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md#L71), [§4.6 quotes](https://github.com/EZibbb/NSK-sklad/blob/main/docs/history/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md#L74), [§4.7 sellers/counterparties](https://github.com/EZibbb/NSK-sklad/blob/main/docs/history/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md#L79) | [SPEC-005 state machines](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_DOMAIN_STATE_MACHINES_DRAFT.md); [SPEC-006 API contract](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_API_CONTRACT_DRAFT.md); [SPEC-007 data model](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_DATA_MODEL_DRAFT.md); [SPEC-004 ACL/field policy](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_ROLE_PERMISSION_MATRIX_DRAFT.md) | [CR-FIN, AC-CR-FIN-001–010](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_ACCEPTANCE_CRITERIA_CATALOGUE_DRAFT.md#L977); [CR-QTE, AC-CR-QTE-001–009](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_ACCEPTANCE_CRITERIA_CATALOGUE_DRAFT.md#L1171); [CR-ACL seller/counterparty boundaries](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_ACCEPTANCE_CRITERIA_CATALOGUE_DRAFT.md#L1619) | [SPEC-015](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_EXECUTABLE_TEST_INVENTORY_DRAFT.md); [SPEC-016 F-FINANCE/F-COMMERCIAL](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_TEST_DATA_FIXTURE_BLUEPRINT_DRAFT.md) |
| Wave 6 — PDF documents and artifacts | [§4.8 documents](https://github.com/EZibbb/NSK-sklad/blob/main/docs/history/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md#L84), [§5.3 audit](https://github.com/EZibbb/NSK-sklad/blob/main/docs/history/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md#L104), [§6 operations/retention](https://github.com/EZibbb/NSK-sklad/blob/main/docs/history/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md#L109) | [SPEC-005 state machines](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_DOMAIN_STATE_MACHINES_DRAFT.md); [SPEC-006 API/artifact contract](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_API_CONTRACT_DRAFT.md); [SPEC-007 data model](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_DATA_MODEL_DRAFT.md) | [CR-DOC, AC-CR-DOC-001–014](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_ACCEPTANCE_CRITERIA_CATALOGUE_DRAFT.md#L1348); [CR-ACL artifact access, AC-CR-ACL-010](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_ACCEPTANCE_CRITERIA_CATALOGUE_DRAFT.md#L1619) | [SPEC-015](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_EXECUTABLE_TEST_INVENTORY_DRAFT.md); [SPEC-016 F-DOCUMENT](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_TEST_DATA_FIXTURE_BLUEPRINT_DRAFT.md) |
| Wave 7 — quote registry and dashboard | [§4.9 quote registry](https://github.com/EZibbb/NSK-sklad/blob/main/docs/history/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md#L87), [§7 API/query](https://github.com/EZibbb/NSK-sklad/blob/main/docs/history/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md#L123) | [SPEC-004 ACL](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_ROLE_PERMISSION_MATRIX_DRAFT.md); [SPEC-006 API/query contract](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_API_CONTRACT_DRAFT.md); [SPEC-012 API source reconciliation](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_API_SOURCE_RECONCILIATION_DRAFT.md) | [CR-REG, AC-CR-REG-001–012](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_ACCEPTANCE_CRITERIA_CATALOGUE_DRAFT.md#L1848) | [SPEC-015](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_EXECUTABLE_TEST_INVENTORY_DRAFT.md); [SPEC-016 F-COMMERCIAL](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_TEST_DATA_FIXTURE_BLUEPRINT_DRAFT.md) |
| Wave 8 — production operations and release | [§6 SaaS operations](https://github.com/EZibbb/NSK-sklad/blob/main/docs/history/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md#L109), [§9 decisions](https://github.com/EZibbb/NSK-sklad/blob/main/docs/history/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md#L139), [§10 approval gates](https://github.com/EZibbb/NSK-sklad/blob/main/docs/history/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md#L152), [§11 hard gates](https://github.com/EZibbb/NSK-sklad/blob/main/docs/history/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md#L172) | [SPEC-009 release/approval scorecard](https://github.com/EZibbb/NSK-sklad/blob/main/docs/history/NEXORA_SPECIFICATION_COMPLETION_SCORECARD.md); [SPEC-008 security/session](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_SECURITY_SESSION_ARCHITECTURE_DRAFT.md); [SPEC-018 security source reconciliation](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_SECURITY_SOURCE_RECONCILIATION_DRAFT.md); [SPEC-017 harness gaps](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_TEST_HARNESS_GAP_ANALYSIS_DRAFT.md) | [CR-OPS, AC-CR-OPS-001–012](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_ACCEPTANCE_CRITERIA_CATALOGUE_DRAFT.md#L2077); [CR-SEC](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_ACCEPTANCE_CRITERIA_CATALOGUE_DRAFT.md#L2537); [CR-AUDIT](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_ACCEPTANCE_CRITERIA_CATALOGUE_DRAFT.md#L2725) | [SPEC-015](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_EXECUTABLE_TEST_INVENTORY_DRAFT.md); [SPEC-016 F-OPERATIONS](https://github.com/EZibbb/NSK-sklad/blob/main/docs/spec/NEXORA_TEST_DATA_FIXTURE_BLUEPRINT_DRAFT.md) |

### 6.1 Traceability rule

For execution tracking, each implementation ticket/change set must carry all four references: (1) roadmap wave, (2) Master Specification section, (3) exact AC-ID(s), and (4) SPEC-015 test ID plus SPEC-016 fixture bundle. For example: `Wave 3 → Master Spec §4.2 → AC-CR-STK-007 → NEXORA-AT-007 → F-STOCK/F-RESERVATION/F-TRANSFER`. A family-only reference is insufficient. If one ticket spans multiple criteria, enumerate each AC-ID and test ID separately. This link table is the navigation index; criterion-specific expected behavior remains in SPEC-002 and test assertions remain in SPEC-015.


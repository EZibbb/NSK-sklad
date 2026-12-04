# NEXORA MASTER TECHNICAL SPECIFICATION v1.0
## Approved specification baseline — 2026-12-05

**Status:** OWNER APPROVED — NEXORA MASTER TECHNICAL SPECIFICATION v1.0 BASELINE. Approval is recorded for the exact normative content SHA-1 `75e2847947d9ec588c7e03269d10161bef052024`. This approval covers the specification only; it does not approve implementation or close retained TBD/release gates.  
**Purpose:** Single normative implementation contract for owner review. Supporting registers, source crosswalks and technical audits remain evidence/provenance artifacts, not competing specifications.  
**Authority:** Source provenance remains in the 568-row tracker and canonical requirements register.

## 1. Document control

### 1.1 Normative language
- **MUST / MUST NOT** — mandatory requirement.
- **SHOULD / SHOULD NOT** — recommended unless an exception is documented.
- **TBD** — parameter or mechanism to resolve before the affected release gate; not permission to invent a default.
- **NOT_VERIFIED** — no claim that current code or deployment satisfies the requirement.

### 1.2 Governing rules
1. Owner approval establishes product policy, not implementation.
2. No implementation claim without code, API/database enforcement, tests and relevant runtime/operational evidence.
3. Every requirement and acceptance criterion retains source-row provenance.
4. Canonical CR identifiers remain stable; this document consolidates but does not delete source definitions.
5. Product code and production data remain out of scope until this specification is reviewed and approved.

## 2. Product, tenancy and MVP boundaries

NEXORA is a multi-tenant SaaS business application operated and hosted by the platform operator. Customers do not deploy or maintain their own application servers.

Initial planning profile: 3 client companies × up to 10 concurrent users per company (30 concurrent users total). This is a benchmark baseline, not a hard platform cap.

All tenant-owned users, products, warehouses, stock, reservations, counterparties, seller organizations, quotes, documents, audit data and exports MUST be isolated. Tenant scoping and authorization MUST be enforced server-side on every read/write path, including search, filters, aggregates, pagination, exports and artifact downloads.

MVP is a web application backed by shared server-side business logic and authentication. Future desktop/mobile clients may use the same APIs. Full accounting, invoicing, full CRM, billing/self-service signup, product media uploads and FIFO/weighted-average cost accounting are not implied MVP scope. Quantitative inventory is MVP. Official quote output is PDF; DOCX/XLSX are not required MVP outputs.

A quote, reservation or fulfillment event is not automatically a sale or revenue posting. Actual sale requires a separate confirmed business event.

## 3. Roles, ownership and authorization

Baseline roles: Director, Manager, Warehousekeeper. Every permission is enforced server-side; hiding UI controls is insufficient.

- **Director:** tenant administration, user/role governance, seller allowlists, shared dictionaries/counterparties, company-wide authorized records, quote lifecycle/reassignment, reservation and warehouse governance, authorized audit/export.
- **Manager:** operates only on quotes and linked records within current ownership/assignment and approved permissions; may add/reuse shared counterparties; may select only assigned sellers; no unrestricted company-wide administrative export.
- **Warehousekeeper:** minimum operational data only (product, quantity, warehouse, reservation/operation status and permitted physical workflow data); no quote access, prices, discounts, commercial terms, bank requisites or unnecessary counterparty personal data.

Multiple active Directors are allowed. An existing active Director authorizes additional Director accounts. The last active Director cannot be deactivated/removed.

Quote creator identity is immutable provenance; current responsible Manager is separate. Director reassignment transfers working access to the new assignee and removes the former assignee's access unless explicitly re-authorized. Director retains full access and reassignment history. Reservation responsibility follows the linked quote's current assignee.

Impersonation requires explicit entry and exit. Every action records both the real Director identity and represented employee identity. The represented identity is never an authentication principal. Secure return grant/reauthentication, expiry and replay protection remain TBD. See the normative role and field authorization baseline in SPEC-004, v0.3.

## 4. Functional domain requirements

### 4.1 Product catalogue and taxonomy — CR-PRD
Products have stable internal identity independent of SKU/display name. SKU is unique within tenant across active and archived products and is never reused. Normal removal is archive. Hard delete is prohibited while operational or historical references exist. Restoration preserves identity/history and does not silently reset stock.

Taxonomy is a controlled category → subcategory → subgroup hierarchy with stable IDs and valid parent-child links. Matching normalizes case and extra whitespace. Aliases require reviewed explicit mappings; similar labels are never auto-merged. Category-dependent typed attributes may be defined with units and validation; concrete attributes require an approved schema and quote visibility is separately controlled. Historical document snapshots are not rewritten by current catalogue changes.

### 4.2 Stock, reservations and transfers — CR-STK
Quantities use strict decimal-safe validation and cannot underflow. Every quantity-changing operation is atomic with its ledger/domain event.

Reservations hold quantity, not price or revenue. Lifecycle: active, partially fulfilled, fulfilled, partially released, released, expired. Release is a separate authorized action with mandatory reason and audit event. Quote cancellation does not silently release a reservation.

Internal transfer is a distinct workflow. Cancellation alone is not proof of physical return. After dispatch, stock returns to source only after physical receipt is confirmed. Partial returns, damage and loss are separate outcomes. Manual adjustment requires a controlled reason code and immutable before/after quantity, actor, timestamp, reason and comment.

Inventory count follows snapshot → count → variance → submit → approve → apply. Director approval is required; stale snapshots are blocked if stock changes. Reconciliation is read-only and reports discrepancies; it never silently repairs quantities.

### 4.3 Supplier inbound and transit — CR-INB
Expected, dispatched and received quantities are distinct. Partial receipt and shortage/overage/damage/refusal are explicit outcomes. Receipt posting is atomic, idempotent and linked to source shipment/review row. Supplier return is a separate physical/business event and is not inferred from cancellation. CSV review/import does not itself authorize physical receipt. Warehouse and Director permissions are separated from commercial Manager permissions.

### 4.4 CSV import/export — CR-CSV
Import is preview → validate → confirm; no silent replace-all. Empty update cell means PRESERVE. Explicit `__CLEAR__` clears only permitted optional fields. One canonical versioned catalog template is used; unknown columns are rejected unless explicitly mapped. Imports are atomic and idempotent; retries do not duplicate stock movements or silently overwrite conflicts. Resource caps are benchmarked. Exports are complete or explicitly indicate truncation, preserve filters/ranges and use stable pagination. CSV formula injection is mitigated.

### 4.5 Financial calculations and commercial terms — CR-FIN
Currency is explicit per operation; company base currency is separately configured. FX rates are snapshotted per issued quote revision; Director-only manual changes are audited. Monetary arithmetic is decimal-safe, deterministic and reproducible. Discounts may be percentage or fixed, line or document level, and cannot produce negative totals. Tax is seller/jurisdiction-specific; no universal rate is assumed. Issued revisions freeze seller tax profile, currency/FX and calculation values.

### 4.6 Commercial quotes — CR-QTE
Quotes are a separate domain with draft, issue, send, cancel and revision lifecycle. Drafts have internal IDs; official quote number is allocated atomically at issue, unique per tenant across sellers and never reused. Revisions retain base number. Issued revisions are immutable snapshots of seller, counterparty, product lines, quantities, prices, discounts, taxes, FX and terms.

Managers create/view/edit drafts/issue/send only quotes they own or are currently assigned. Manager cancellation is a request to Director. Director has full lifecycle/reassignment authority. Quote-linked reservation is a separate authorized command; cancellation does not imply automatic release.

### 4.7 Sellers and counterparties — CR-QTE / CR-ACL
Multiple seller organizations per tenant are supported with stable IDs and independent legal details. Director manages seller registry and manager allowlists; Manager cannot self-authorize a seller. A Director may configure a preferred/default seller for convenience, but the Manager must explicitly select a currently active seller from their assigned allowlist for each quote; no automatic seller substitution or use of an unassigned/inactive default is permitted (NS-426).

One shared corporate counterparty directory supports legal entities, sole proprietors and individuals, typed identifiers, branches, multiple addresses and contacts. Managers may add/reuse; Director administers shared requisites and archive. Quote history follows quote ACL. Bank requisites are sensitive and never visible to Warehousekeeper. Other field-level visibility and quote inclusion require an explicit matrix. Required legal fields depend on subject type/jurisdiction; no unverified legal assumption is permitted.

### 4.8 Documents and artifacts — CR-DOC
Canonical official quote artifact is PDF. Issued revision PDF and calculation snapshot are retained and linked to exact revision. Cancellation does not delete issued history. Historical artifacts are immutable; regeneration must not silently alter an issued artifact. Templates and branding assets are versioned; rendering is deterministic. Per-revision access is server-authorized. Retention/legal hold is coordinated with global policy.

### 4.9 Quote registry and dashboard — CR-REG
Search covers official quote number, counterparty name/identifiers, seller and responsible Manager, subject to ACL before results/suggestions/errors. Filters cover status, created/issued period, Manager, seller, counterparty, currency and active reservation. Lists use bounded server pagination and stable sorting with unique tie-breaker.

Dashboard metrics: created/issued/cancelled quotes, active reservations, partially/fully fulfilled quotes and total issued quote amount. Manager metrics are limited to accessible quotes; Director metrics cover tenant. Mixed-currency sums are prohibited without an approved conversion rule.

## 5. Security, sessions and audit

### 5.1 Password and MFA policy — CR-SEC / CR-ACL
New passwords are at least 12 characters and checked against common/compromised-password lists. Temporary credentials and recovery links are single-use. No arbitrary periodic rotation. Legacy short passwords are phased out through mandatory change. The last five passwords per employee account cannot be reused. Password history is protected; plaintext passwords are never stored. Password change revokes other active sessions.

MFA is mandatory for Directors and optional for Managers/Warehousekeepers in MVP. TOTP is primary MVP method; recovery codes are single-use.

### 5.2 Sessions and account lifecycle
Multiple concurrent device sessions are permitted. Idle timeout is 30 minutes; absolute TTL is 7 days. Employees can inspect/revoke own sessions; Directors can inspect/revoke employee sessions and terminate any session. Termination/block revokes all employee sessions; expired sessions are cleaned automatically.

Cookie/Bearer/CSRF target architecture remains TBD and must be resolved before production security sign-off. Reactivated employees must complete reset/invitation and set a new password before login; previous password cannot authorize reactivation. Unauthenticated account enumeration is prohibited.

### 5.3 Audit
Audit history is append-only in normal application/admin workflows. Events cannot be silently edited/deleted; tampering must be detectable and integrity verifiable. Concrete tamper-evidence mechanism and trust boundary remain TBD.

Every critical stock/document write is transactionally linked to its ledger/domain event. Ledger visibility/export is server-side: Director full authorized tenant scope; Manager own authorized scope; Warehousekeeper necessary warehouse scope only. Preserve stable historical actor identity. Personal data may be anonymized only under approved legal retention policy; exact duration/legal basis remains TBD.

## 6. SaaS operations and deployment — CR-OPS

Platform operator owns hosting, availability, database, backup, recovery, monitoring and incident response.

- Monthly availability target: 99.5%.
- Planned maintenance notice: at least 48 hours except emergency; post-update smoke tests and rollback capability required.
- Automatic backup at least daily, additional DB copies during day, target 30-day retention, off-site encrypted copies and separated keys.
- Target RPO ≤ 1 hour; target RTO ≤ 4 hours.
- Automated integrity checks and monthly minimum test restore, covering app, DB, documents/attachments, stock, reservations and ledger; reconciliation record required.
- Monitor availability, errors, resources, disk, latency and backup failures; log critical incidents/recovery actions.
- Incident response-start targets: P1 30 minutes; P2 4 business hours; P3 1 business day. Response start is not resolution.
- Customer can export own business data and has 30 days to retrieve after termination; active environment deletion follows controlled procedure; backup expiry remains subject to retention/legal hold.
- Deployment topology, persistent storage, TLS/proxy trust, secrets, bootstrap boundary, release gates and runbooks must be specified before production.

## 7. API, synchronization and client behavior — CR-SYNC
Server is the source of truth for business state and authorization. Target API base is `/api/v1` (SPEC-006 v0.3). Mutations use named commands, strict schema validation, tenant/actor context derived from the authenticated session, `operationId` plus canonical payload hash, durable idempotency, and `expectedVersion`/`If-Match`; stock, reservation, transfer, quote, seller and import writes are atomic. Lists apply ACL before filtering, search, counts, facets, sorting, pagination and serialization; cursors are opaque, integrity-protected and principal/tenant/filter/permission bound. Responses use bounded DTOs and a standard requestId/error envelope. Long-running CSV/import/export/document work uses durable jobs. OpenAPI 3.1 (or equivalent machine-readable schema) and server/client parity checks are required before implementation acceptance. Numeric limits, rate thresholds and idempotency/job retention remain operational TBDs under NS-258/NS-181/NS-184.

## 8. Acceptance criteria and evidence model
Every canonical requirement must map to one or more stable acceptance criteria. Each criterion includes:
1. Acceptance ID `AC-CR-<FAMILY>-NNN`.
2. Requirement and observable expected behavior.
3. Positive and negative/forbidden-action tests.
4. Role/tenant boundary where applicable.
5. Data/transaction/ledger invariant where applicable.
6. Source tracker row(s) and canonical CR ID(s).
7. Evidence type: code location, API/DB enforcement, automated test, runtime observation or operational record.
8. Verification status and commit SHA.

Current catalogue: 148 numbered criteria across 13 canonical families; each has criterion-specific positive and negative scenarios. All 148 remain NOT_VERIFIED; 13 family-level compatibility fallbacks are deprecated/unused. Owner approval is not implementation evidence. No test/build/CI result is claimed unless actually run and recorded.

## 9. Controlled residual decision and evidence register
The row-level disposition is maintained in `docs/history/NEXORA_OPEN_DECISION_BACKLOG_2026-12-04.md`. The remaining items are classified; settled MVP permission baselines are not listed as unresolved merely because future extensions remain possible.

- **Security/privacy decisions:** NS-233 transport/CSRF owner approval; NS-473 secure impersonation exit; NS-025 independently verifiable audit integrity/trust boundary; NS-048 legal retention and anonymization; NS-258 rate-limit and alert thresholds.
- **Reservation policy:** NS-385 expiry duration/start event/extension authority. Expiry and extension remain disabled until approval; no automatic release.
- **Legal master data:** NS-344/424/425 jurisdiction-specific counterparty/seller fields and validation; NS-430 exact bank-requisite field/cardinality/display rules. Qualified legal/accounting review is required.
- **Operations and measured limits:** NS-053/218 hosting/topology, trusted ingress/TLS/proxy, operator/rollback and recovery evidence; NS-181/184 benchmark-derived performance and payload budgets.
- **Artifact lifecycle:** NS-462 draft/cancelled artifact cleanup, retention and legal hold. Issued revision-bound artifacts remain immutable and are not purged before policy approval.

MVP policy baselines already specified: NS-266 authorization scope; NS-368 Director-only product master writes; NS-391 shared counterparty master edit restrictions; NS-435 deny-by-default field enforcement; NS-426 explicit selection from active assigned sellers; NS-430 separate sensitive bank-requisite grants; NS-462 immutable issued artifact preservation. These are recorded as closed at policy/design level in the backlog, not as implementation verification.

Every remaining TBD must retain an owner/evidence class, affected CR/AC IDs, target release gate and closure evidence. Legal/accounting matters require qualified review; hosting/performance values require environment decisions or measurements, not assumptions.

## 10. Approval-package status and remaining gates

### Completed specification work
- 63/63 historical audits reviewed.
- 568/568 source tracker rows mapped to numbered acceptance criteria; no family-only mappings, unknown IDs, orphan criteria or duplicate source working keys.
- 148/148 numbered acceptance criteria have criterion-specific positive and negative scenarios across 13 canonical families.
- Approved owner decisions are recorded for A1–A10, B1–B15, C1–C35, S1–S9, T1–T3 and P1–P3.
- Target role/field authorization, API, logical data model, state machines and security/session contracts are consolidated in this specification and their referenced supporting artifacts.
- SPEC-015 contains 148/148 primary test rows mapped one-to-one to the 148 criteria. All are `DESIGN_COMPLETE_BLOCKED`; SPEC-016 defines 13 fixture groups and the evidence-manifest contract. This is test-design progress, not executable readiness or a test pass.

### Remaining items before formal v1.0 approval
1. Complete the final contradiction review of this normative body against SPEC-002–018, owner decisions, Phase 5 reconciliation, tracker, review log and backlog. Resolve every actual contradiction; preserve legitimate source/target differences as explicit implementation gaps.
2. Retain the exact 20 tracker rows still marked `OWNER_DECISION_REQUIRED` with their current safe defaults, evidence class and release consequence. Do not alter tracker statuses without source-row closure evidence.
3. Obtain explicit owner disposition for the proposed NS-233 browser transport/CSRF architecture and NS-473 impersonation exit. These proposals are not approvals.
4. Obtain qualified legal/accounting disposition for NS-048/025 retention and integrity boundaries and NS-344/424/425/430 legal master-data requirements.
5. Obtain operational choices/evidence for NS-053/218 topology and ownership, NS-258 monitoring/rate-limit thresholds, and benchmark-derived NS-181/184 limits. Do not invent values.
6. Record the owner's approval of the exact Master Spec content SHA. Approval of individual decisions A/B/C/S/T/P does not by itself approve this consolidated document.

The approved v1.0 specification is the single normative requirements baseline. It retains explicit TBD items and external release gates; those items must not be silently treated as approved or closed.

## 11. Hard completion and approval gates

The following ten gates are the authoritative readiness checklist and must stay aligned with SPEC-009. A PARTIAL or IN PROGRESS gate is not a pass.

| Gate | Required exit condition | Current state |
|---|---|---|
| G1 — Source coverage | All 568 source rows have numbered acceptance mapping and row-level disposition. | PASS — 568/568 mapped; zero family-only mappings, unknown IDs or orphan criteria. |
| G2 — Owner policy | Approved decisions consistent across register, tracker, review log, Phase 5 and Master Spec; all residual rows dispositioned. | PARTIAL — approved decision sets recorded; 20 residual rows classified, with formal security/legal/operational closure still open. |
| G3 — Functional contract | Every family specifies actors, preconditions, allowed/forbidden actions, validation, state effects, errors and audit. | PARTIAL — integrated domain contracts exist; detailed closure and source parity remain. |
| G4 — Acceptance contract | Every source requirement maps to sufficiently specific positive/negative acceptance criteria; no required family placeholder remains. | PASS — 568/568 source rows map to 148 numbered criteria; all 148 criteria have criterion-specific positive/negative scenarios; no orphan or family-only mappings. Test execution is a separate gate. |
| G5 — Authorization | Route/command × role × tenant × ownership × warehouse × field × export policy is complete and reconciled with server enforcement. | PARTIAL — normative SPEC-004 v0.3 exists; current enforcement and tests remain NOT_VERIFIED. |
| G6 — Technical contracts | State machines, API, data model, transactions, concurrency, idempotency and errors are mutually consistent and source-reconciled. | PARTIAL — target contracts v0.2/v0.3 reconciled; physical DDL and implementation parity remain. |
| G7 — Security and privacy | Auth/session/CSRF/MFA, audit integrity, retention, impersonation and minimization decisions resolved or formally dispositioned. | PARTIAL — S1–S6 and security target recorded; NS-233/473/025/048 remain gates. |
| G8 — Operations | Deployment, TLS/proxy trust, backup/restore, monitoring, incidents, performance and runbooks specified. | PARTIAL — B1–B15 policy recorded; hosting, measured budgets and operator evidence remain. |
| G9 — Verification plan | Every criterion has test method, expected result, role/tenant negative cases, evidence owner and status. | PARTIAL — 148 primary rows map one-to-one to criteria and have scenario/fixture/evidence contracts; route-specific persisted-state assertions, runner/harness and evidence ownership remain BLOCKED. Zero tests executed. |
| G10 — Final consistency and approval | Cross-document contradiction review complete; all changes verified/registered; owner explicitly approves v1.0. | IN PROGRESS — current reconciliation and final approval package remain. |

**Definition of done:** all ten gates PASS or a specific exception is explicitly approved by the owner, the complete v1.0 artifact set is registered with exact SHAs, and the owner approves the exact Master Spec commit. Software implementation and test pass are separate subsequent activities.

## Appendix A. Canonical requirement families
CR-STK (stock/reservations/transfers); CR-INB (supplier inbound/transit); CR-CSV (catalog import/export); CR-PRD (product identity/lifecycle/history); CR-FIN (currency/FX/calculations/discounts/tax); CR-QTE (quote domain/lifecycle); CR-DOC (documents/artifacts); CR-ACL (roles/ownership/tenant/impersonation); CR-REG (quote registry/dashboard); CR-OPS (deployment/operations); CR-SYNC (client synchronization/concurrency); CR-SEC (browser/client security); CR-AUDIT (audit integrity/retention/export).

## Appendix B. Source documents
- `docs/history/NEXORA_REQUIREMENT_REVIEW_TRACKER.csv` — row-level 568-source tracker.
- `docs/history/NEXORA_OWNER_DECISION_REGISTER_PHASE4.md` — owner decisions.
- `docs/history/NEXORA_REQUIREMENT_REVIEW_LOG.md` — chronological review log.
- `docs/history/NEXORA_OWNER_DECISION_RECONCILIATION_PHASE5.md` — row-level reconciliation.
- `docs/history/NEXORA_CANONICAL_REQUIREMENTS_PHASE2.md` — canonical requirements by family.
- `docs/history/NEXORA_UNIFIED_REQUIREMENTS_REGISTER_PHASE3.md` — consolidated register.
- `docs/history/NEXORA_REQUIREMENTS_VERIFICATION_PHASE2.md` — initial evidence crosswalk, not full certification.


## Appendix C. Superseded drafting snapshots

Superseded intermediate scorecards and drafting snapshots have been removed from this normative document to prevent stale statuses and contradictory completion claims. Their historical evidence remains in the dated changelog and supporting audit artifacts listed in Appendix B and the Document Register.

## 12. Consolidated role, object and field authorization contract — 2026-12-05

The detailed normative authorization baseline is maintained in `docs/spec/NEXORA_ROLE_PERMISSION_MATRIX_DRAFT.md` (SPEC-004, v0.3). This section makes its governing rules part of the Master Specification:

1. Authorization is evaluated server-side in the order: session/active employee → server-derived tenant → role capability → tenant ownership → object owner/current assignment → warehouse grants → field projection → resource state → export/artifact grant.
2. Director access is tenant-wide, not platform-wide. Manager access follows own/currently assigned quotes; reassignment transfers working access and removes the former assignee's access unless explicitly restored. Warehousekeeper has no quote/commercial access and is restricted to assigned warehouses and minimum operational fields.
3. Read, write, export, artifact download, audit export and sensitive-field reveal are separate capabilities. ACL is applied before search, autocomplete, counts, facets, aggregates, pagination, error generation and serialization.
4. Unknown fields and unlisted commands are denied by default. Client-supplied tenant, actor, role, owner or warehouse scope is never trusted. Denial must not mutate business state.
5. Director-only baseline applies to product master writes, stock adjustments, shared counterparty legal-master correction/archive, seller administration, transfer approval and reservation policy administration. Manager may create/reuse counterparties and work on own/currently assigned quotes. Warehousekeeper may execute only explicitly assigned physical stock workflows; it cannot access quotes, prices, bank data or perform policy release/extension.
6. Manager reservation release is limited to an explicitly specified quantity on an own/currently assigned quote, with reason and audit. Warehousekeeper may fulfill physical allocation but cannot release or change reservation policy. Reservation expiry/extension remains disabled until the exact approved policy is configured.
7. Exports are separately authorized and projected before serialization. Manager export is restricted to own/currently assigned business scope; Warehousekeeper export to assigned warehouse operational fields. All exports are audited.
8. Legal/operational parameters that remain open are explicitly listed in SPEC-004 and the open-decision backlog. Their unresolved state does not weaken the deny-by-default access baseline.

This is a target specification, not evidence that current source code enforces the rules. The source audit in SPEC-010 records current enforcement gaps. Implementation remains prohibited until v1.0 approval.


## 13. Consolidated API contract — 2026-12-05

The target API contract is maintained in `docs/spec/NEXORA_API_CONTRACT_DRAFT.md` (SPEC-006, v0.3); current-source findings remain separately recorded in SPEC-012. The governing requirements are:

1. Target API version root is `/api/v1`; legacy unversioned routes are not silently treated as conformant. Canonical IDs, UTC instants, business dates, decimal quantities, money and FX representations are explicit; no implicit coercion or financial binary floating-point.
2. All API request context is server-derived. Tenant, actor, role, owner, assignment and warehouse scope cannot be supplied authoritatively by clients. SPEC-004 authorization applies before every read, query, aggregate, pagination, mutation, export and artifact access.
3. Target resource coverage includes authentication/session, employees/roles, warehouses, products/taxonomy, stock/counts, reservations, transfers, supplier inbound, counterparties/sellers, quotes/revisions, documents/artifacts, CSV jobs, exports, audit and operations. The catalogue is a target, not a claim of current route availability.
4. Every route uses explicit request/response DTO schemas, stable error codes, requestId and safe field errors. Unknown fields and generic unrestricted state setters are rejected. OpenAPI 3.1 or equivalent schema source and server/client parity checks are required.
5. Lists use bounded, stable, ACL-bound cursors; cursor scope includes principal/session, tenant, filters, sort and expiry. Broad legacy state snapshot is excluded from target v1 in favor of bounded resources.
6. Side-effect commands use durable operation identity and payload hash, atomic replay outcomes and expected-version concurrency. Stock/ledger, reservation/transfer, quote issue and import confirmation effects are atomic; stale writes and conflicting replay do not mutate.
7. CSV preview/confirmation is durable and version-bound; imports/exports/artifact generation use observable jobs. Export and artifact access are separately authorized, rechecked at download and audited.
8. NS-233 transport/CSRF, MFA policy, impersonation return grant, rate/size limits, idempotency/job retention and legal/audit retention remain explicit linked TBDs; SPEC-008 and owner-decision records remain authoritative.

SPEC-012 v0.3 maps the ten source-to-target API gap groups to these contract provisions. Current routes remain materially incomplete; no code changed, no tests were run, and implementation status remains NOT_VERIFIED. Implementation work remains prohibited until explicit Master Specification v1.0 approval.


## 14. Consolidated logical data model — 2026-12-05

The target logical persistence contract is maintained in `docs/spec/NEXORA_DATA_MODEL_DRAFT.md` (SPEC-007 v0.3); current SQLite source findings remain separately recorded in SPEC-011. The normative model includes:

1. Tenant-owned aggregate roots with tenant-consistent composite references and scoped uniqueness; User identity is separated conceptually from tenant Membership. Tenant context is server-derived and cross-tenant references must be structurally impossible.
2. Stable product/taxonomy identities and append-only product versions; warehouse stock buckets with physical/reserved invariants; explicit reservation and transfer headers/lines; separate supplier order/shipment/receipt operations.
3. Immutable quote root identity/creator, current assignee, seller and counterparty master data, separately protected bank requisites, quote revisions/lines/events and immutable revision-bound document artifacts.
4. Exact decimal-safe quantities, money and FX; immutable quote calculation snapshots. No authoritative financial arithmetic in binary floating-point. Currency scales and rounding remain governed by finance decisions.
5. Separate append-only stock ledger and audit events; real and represented actors; transactionally linked domain events, audit, idempotency and stock changes.
6. Explicit foreign-key, CHECK, uniqueness, index, trigger, RESTRICT/archive and no-cascade-history rules; migration ledger and reconciliation requirements.
7. Physical schema acceptance requires table dictionary, DDL review, source-to-target data map, backup/restore gate, disposable-copy rehearsal, failure injection, invariant queries and exact evidence SHA.

SPEC-011 v0.3 maps DATA-01–DATA-10 to the expanded target model. This remains logical design only. No DDL, migration, application code or tests were changed/run; implementation status remains NOT_VERIFIED. Migration work remains blocked until Master Specification v1.0 is formally approved.


## 15. Consolidated domain state-machine contract — 2026-12-05

The normative target lifecycle contract is maintained in `docs/spec/NEXORA_DOMAIN_STATE_MACHINES_DRAFT.md` (SPEC-005 v0.2). Current-source observations remain separately documented in SPEC-013. The Master Specification adopts these mandatory rules:

1. Product lifecycle and commercial availability are independent. Archive is guarded by all operational dependencies; stable identity, historical snapshots and SKU non-reuse are preserved; hard delete is prohibited while references/history exist (P3).
2. Reservation state is derived from line-level requested/reserved/fulfilled/released quantities. Partial fulfillment and release are supported; reserve bucket totals must equal remaining active reservation quantities. Expiry and extension remain disabled until NS-385 policy is resolved (C24, S9).
3. Transfer approval, dispatch, receipt, return and discrepancy are distinct physical/business events. Cancellation after dispatch never restores stock by itself. Only separately confirmed and measured return receipt can restore source physical quantity (P1).
4. Supplier order is not dispatch. Incoming transit is created only by explicit dispatch confirmation; partial receipts and loss/damage/shortage outcomes are separately measured and reconciled.
5. Stock adjustment uses Director-administered controlled reason codes and immutable before/after evidence; stocktake observations require review/approval before posting (P2).
6. Quote creator identity is immutable; current assignee is separate. Issue creates immutable revision snapshots and a unique non-reusable quote number; reissue creates a new revision. Manager cancellation is a request; Director performs cancellation/reassignment (C25–C29, S7–S8).
7. CSV import uses immutable source/version-bound preview, single-use confirmation and observable durable job semantics; exact partial outcome is mandatory.
8. Every side-effect command uses operation ID, payload hash and expected version. Business aggregate, stock buckets, ledger, audit and idempotency outcome commit atomically. No quantity rounding, no MAX(0) clamping and no client-authoritative state mutation.
9. All transfer/shipment and reservation quantities obey conservation equations; rejected commands leave all persistent values unchanged. Full positive/negative acceptance coverage is specified in SPEC-005 §11.

Unresolved policy/operational values (NS-385, NS-258, NS-025, NS-048, NS-053, NS-218, NS-266, NS-462, finance and CSV limits) remain explicit TBDs and do not weaken the invariants above. SPEC-013 v0.2 maps all six source gap groups to these target provisions. This is a target specification only: no source code, DB, migrations or tests were changed/run; implementation remains NOT_VERIFIED and blocked until Master Specification v1.0 approval.


## 16. Consolidated security, identity and session contract — 2026-12-05

SPEC-008 v0.3 is the detailed target contract; SPEC-018 is the source-inspected reconciliation. The Master Specification incorporates these approved policies:

1. S1–S3: role-based read/export controls and personal-data minimization; username login with no unauthenticated account enumeration; multiple active Directors permitted and last active Director protected.
2. S4 / NS-164: password minimum 12 characters, common/compromised-password screening, single-use temporary/recovery credentials, no arbitrary periodic rotation, legacy short-password sunset, and prevention of reuse of the last five passwords. Plaintext password history is prohibited.
3. S5 / NS-165: TOTP MFA mandatory for Directors, optional for other roles; recovery codes are single-use; WebAuthn is future scope.
4. S6 / NS-166/171: 30-minute idle timeout, seven-day absolute session lifetime, own-session inventory/revocation, Director session administration, automatic cleanup and expiry-boundary tests.
5. Session validation includes active membership, role freshness, idle/absolute expiry and revocation. Credentials, MFA secrets and recovery values are never logged or exposed in ordinary API responses.
6. Security events preserve real and represented identities for impersonation; role/field/tenant authorization is server-enforced and data-minimized.

Explicit gates remain: NS-233 browser cookie-only vs alternative transport; NS-473 impersonation exit/return mechanism; NS-258 rate-limit thresholds/storage; NS-053/218 trusted ingress/TLS/proxy topology; NS-025/048/266 audit integrity/retention/access; password-reset TTL, TOTP drift/key custody and device metadata retention.

Current source remains NOT_VERIFIED. Known gaps include dual cookie/Bearer transport and raw token JSON exposure, missing-Origin acceptance in current CSRF helper, no observed idle timeout, and password minimum below approved policy. No implementation, tests, migrations or deployment changes were performed. The approval gate remains unchanged.

## 17. Consolidated authorization enforcement and source-gap disposition — 2026-12-05

SPEC-004 v0.3 is the normative role × resource × action × field × scope baseline. SPEC-010 remains the source-inspected audit of the current legacy routes. These documents serve different purposes: SPEC-004 defines required target behavior; SPEC-010 records what the inspected code currently does and does not enforce.

The Master Specification adopts the following non-bypassable rules:

1. Effective access is the intersection of authenticated active membership, server-derived tenant, role capability, resource tenant, current object/quote assignment, all affected warehouse grants, field allowlist, valid resource state and operation-specific export/artifact/sensitive-field grant. Missing scope is deny, never wildcard. Director access remains tenant-scoped and separate from platform-operator access.
2. ACL must be applied before search, autocomplete, sort, counts, facets, aggregates, cursor generation, pagination, errors and serialization. DTO projections are enforced in service/repository boundaries; unknown fields are denied by default.
3. For mutations, authorization is re-evaluated transactionally against current assignment and resource version. Concurrent quote reassignment, employee deactivation or warehouse-grant change cannot leave stale write authority. Denial produces no business, stock, reservation, transfer, idempotency or ledger mutation.
4. Manager quote access follows immutable creator provenance plus current assignee access: reassignment transfers working access and removes the former assignee unless explicitly reassigned back. Linked revisions, artifacts and quote-linked reservations follow the current quote ACL.
5. Manager may create/reuse counterparties but cannot change shared legal identity, registration identifiers, global archive/merge state or shared bank requisites. Until a non-sensitive quote-local contact edit allowlist is finalized, shared contact mutation is denied. Manager seller selection is limited to the assigned allowlist; seller administration is Director-only.
6. Warehousekeeper access is restricted to assigned warehouses and enumerated physical workflows. It never implies quote, price, FX, seller, bank, margin, unrestricted ledger or policy-release access. Transfer commands require grants for both source and destination; approval is separate from physical execution.
7. Product master writes, shared legal-master correction/archive, seller administration, transfer approval and stock adjustment remain Director-only in the MVP baseline. A future Manager write grant requires an explicit approved action/field policy; no implicit capability is inferred.
8. Read does not imply export, artifact download, audit export or sensitive-field reveal. Each is separately authorized, projected before output and rechecked at execution/download. All exports and sensitive reveals are audited.
9. Impersonation remains Director-only and must preserve real and represented actor identities. NS-473 return-grant/reauthentication, expiry and replay protection remain a release-blocking TBD; no acceptance may infer a safe exit flow from the existing entry route.

### 17.1 Current-source enforcement gaps and release disposition

SPEC-010 records the inspected legacy-source gaps: tenant isolation absent from the inspected route/store/type model; Warehousekeeper commercial-field exposure through broad state/product/FX reads; authenticated-only full catalogue CSV export; shared ledger reads without actor/warehouse visibility predicates; Manager reservation release without owner/current-assignee checks; physical operations without warehouse assignment checks; no explicit impersonation exit route; and no current quote/seller/counterparty/artifact routes.

These are NOT_VERIFIED implementation requirements and release blockers for the corresponding NEXORA capabilities. They are not resolved by this specification update. The route-to-policy crosswalk in SPEC-004 §7 identifies the required disposition for each current route family and future domain endpoint. Every endpoint must have a method/schema/role/tenant/owner/warehouse/field/state/export/audit/test mapping before implementation acceptance.

**Verification boundary:** This update changes specification documents only. No application code, database schema, migrations, test harness, tests, build or deployment were changed or run. No implementation status is promoted. This document records the owner-approved v1.0 specification baseline. The approval applies to the normative content SHA-1 recorded above; this administrative status notation does not alter normative requirements. Implementation remains subject to the retained release gates and separate implementation authorization.

## 18. API and persistence contract consistency closure — 2026-12-05

SPEC-006 v0.3 and SPEC-007 v0.3 have been reconciled against each other and against the authorization/state-machine baseline. The following decisions now govern both contracts:

1. **Version boundary:** `/api/v1` is the target public API root. Existing unversioned `/api` routes are legacy only and are not treated as v1 conformance.
2. **Quantity representation:** integer base units are the default for stock operations. Fractional quantity is allowed only where an explicit product/UOM precision contract permits it; API values and persistence arithmetic remain exact, with no implicit rounding, truncation or binary floating point. Money/FX remain exact decimal or scaled-integer values with the finance scale/rounding policy still TBD.
3. **Identity and tenant authority:** global User is authentication identity; tenant-scoped Membership is the authorization principal. Sessions carry an active membership and every tenant-scoped creator/assignee/requester/approver/ledger/audit/idempotency actor reference resolves to a membership. Tenant scope is never inferred from a bare user ID or client field.
4. **Reservation responsibility:** immutable creator provenance and mutable current responsible membership are separate fields. Quote-linked working access follows the current quote assignment; physical fulfilment remains separately warehouse-scoped.
5. **Transfer conservation:** transfer lines account separately for destination receipt, confirmed physical return to source, loss and damage. The sum cannot exceed dispatched quantity. Cancellation after dispatch never restores stock; only a separately recorded, physically confirmed return operation restores source stock.
6. **Quote identity:** quote root number is an explicit tenant-unique persisted field, allocated atomically at first issue and never reused. Revisions remain immutable snapshots.
7. **Idempotency and concurrency:** every externally retriable side-effect command carries operation identity and canonical payload hash; all business effects and replay outcome commit atomically. Mutable aggregate commands require expectedVersion/If-Match where stale preconditions are possible.
8. **Explicit unresolved policy:** finance precision/rounding, legal-form-specific seller/counterparty fields, retention, physical SQLite DDL and operational limits remain TBD. These do not weaken tenant isolation, exact arithmetic, immutable history, authorization or transaction invariants.

The changes close identified drafting inconsistencies in SPEC-006 §1/§4/§11/§15 and SPEC-007 §1/§2/§4/§7/§9/§11/§14. They do not establish implementation conformance. Current source reconciliations SPEC-011 and SPEC-012 remain authoritative for implementation gaps. No code, DDL, migration, tests, build or deployment were changed or run. Master Spec v1.0 is owner-approved as a specification baseline for the exact normative content SHA-1 recorded above. This approval does not establish implementation conformance or close any retained release gate.

## 19. Residual decision closure and external evidence classification — 2026-12-05

The 20 source rows still marked OWNER_DECISION_REQUIRED are not 20 unanswered product questions. Following the consolidated authorization/API/data-model review, the backlog now distinguishes three outcomes:

1. **MVP policy baseline closed:** NS-266, NS-368, NS-391, NS-435, NS-426, NS-430 and NS-462 have safe, enforceable target behavior recorded in SPEC-004/006/007. Their remaining legal or retention detail is separately identified; no permissive behavior is inferred.
2. **Safe deny/hold default fixed, explicit value still open:** NS-385 expiry/extension stays disabled; NS-473 impersonation is not release-acceptable without secure exit; NS-233 cookie-only remains a proposal pending owner approval; NS-025 requires independently verifiable audit integrity; NS-048 preserves stable actor attribution pending legal retention rules.
3. **External evidence required:** NS-344/424/425 need qualified legal/accounting review; NS-053/218 need hosting/topology and named operational ownership; NS-181/184 need measured benchmarks; NS-258 needs operations-owned thresholds and escalation.

The detailed row-level disposition is maintained in the existing open-decision backlog. The source tracker statuses remain unchanged; this classification is not an owner vote and does not claim implementation. The Master Spec can proceed to final assembly with these items shown as explicit approval/release gates rather than blocking the completeness of the normative requirements.

**Phase 2 boundary:** no unresolved legal, hosting, performance or security decision is silently guessed. Every remaining item has a safe default where possible, a named evidence class and a release consequence. No code, DDL, migration, tests, build or deployment were changed/run.

## 20. Proposed security architecture dispositions — 2026-12-05

SPEC-008 v0.3 and SPEC-018 v0.2 record concrete technical recommendations for four residual security/privacy items. They are intentionally marked as proposals, not owner approvals:

1. **NS-233 browser transport:** recommended cookie-only same-origin browser authentication, no raw token in JSON/JavaScript, exact Origin allowlist and CSRF/Fetch Metadata enforcement; machine-client authentication is a separate contract. Owner approval and deployed-origin/trusted-ingress evidence remain required.
2. **NS-473 impersonation exit:** recommended explicit exit requiring fresh Director password and TOTP, preserving real/represented identities, atomically closing the impersonation instance and rotating the session. A reusable implicit return token is prohibited. Owner disposition remains required.
3. **NS-025 audit integrity:** recommended canonical append-only events, tenant/platform hash chains and signed checkpoints in independently administered immutable storage, with a verifier for tampering and truncation. Custody, key management, cadence, event taxonomy and retention remain open.
4. **NS-048 actor privacy:** preserve stable actor attribution while minimizing personal profile data. Legal basis, retention, exceptions and anonymization schedule require qualified legal review.

These recommendations reduce technical ambiguity but do not close owner-decision tracker rows, establish implementation conformance or authorize code changes. The corresponding acceptance overlays are target scenarios only. SPEC-015 v0.3 already defines 148 primary test rows, 13 fixture groups and the evidence-manifest contract; route-specific request/response and persisted-state assertions, harness implementation and evidence execution remain blocked prerequisites. No test result or implementation conformance is claimed. No code, DDL, migrations, tests, build or deployment were changed/run.


## 21. Acceptance test design and execution boundary — 2026-12-05

SPEC-015 v0.3 contains 148/148 primary acceptance tests mapped one-to-one to the 148 numbered criteria. Each row has a named SPEC-016 fixture bundle, deterministic scenario-overlay key, required test layer, family-specific persisted-state oracle and unique evidence-manifest destination. The existing criterion-specific positive and negative scenarios remain in the same row and are the scenario-level input/boundary definition.

The 148 rows are classified DESIGN_COMPLETE_BLOCKED, not READY: design completeness does not authorize execution. The test harness and fixture loader are not implemented; test commands, CI environment and reviewers therefore remain unassigned. All execution is blocked until formal Master Spec v1.0 approval, harness implementation, deterministic fixture loading and any required external policy approval.

The evidence contract requires a per-test manifest with criterion/test IDs, source and spec versions, repository/build SHA, migration checksums, fixture seed, runner/command, environment, fixed clock, timestamps, outcome, assertion summary, hashes/links to request logs and before/after DB snapshots, applicable browser traces/files/verifier output, deviations and reviewer sign-off. Secrets and real personal data are prohibited in evidence.

A test is PASS only when positive and negative assertions pass, forbidden side effects are absent, evidence is complete and a reviewer signs. Missing evidence, unresolved policy or unavailable target capability is BLOCKED; a reproducible assertion mismatch is FAIL. No test execution or implementation conformance is claimed by this design update. SPEC-016 v0.2 defines family fixture overlays and isolation invariants. No application code, DB, migrations, harness, tests, build or deployment were changed/run.


### 21.1 HTTP status and error-code oracle

SPEC-015 also adopts the SPEC-006 v0.3 response contract as a mandatory test oracle: 200/201/202/204 success semantics; 400 VALIDATION_ERROR; 401 AUTH_REQUIRED; 403 FORBIDDEN; 404 NOT_FOUND for absent or intentionally concealed resources; 409 STATE_CONFLICT/VERSION_CONFLICT/IDEMPOTENCY_CONFLICT; 413 PAYLOAD_TOO_LARGE; 415 UNSUPPORTED_MEDIA_TYPE; 422 BUSINESS_RULE_VIOLATION; 429 RATE_LIMITED with Retry-After; 500 INTERNAL_ERROR; and 503 SERVICE_UNAVAILABLE. Every negative subcase must assert its own status and stable code, plus zero forbidden persisted side effects. Endpoint-specific error classification remains a prerequisite to READY where not yet explicit.


### 21.2 Deterministic fixture namespace and evidence-manifest contract — 2026-12-05

SPEC-016 v0.2 now defines all 13 canonical fixture groups used by SPEC-015: F-IDENTITY, F-WAREHOUSE, F-PRODUCT, F-STOCK, F-RESERVATION, F-TRANSFER, F-INBOUND, F-COMMERCIAL, F-IMPORT, F-SECURITY, F-OPERATIONS, F-FINANCE and F-DOCUMENT. The previously referenced but undefined F-FINANCE and F-DOCUMENT groups are now specified; the inconsistent F-CSV alias is replaced with canonical F-IMPORT. Finance inputs are synthetic and deterministic, but final expected values remain parameterized until rounding/tax/discount/FX policy is approved. Document fixtures bind exact bytes/hash to tenant, quote revision and ACL.

SPEC-015 v0.3 defines the minimum canonical JSON evidence manifest, assertion categories (precondition, request, response, persisted-state delta, side effects, replay/race/fault and evidence integrity), and strict status transitions. Route-specific request/response and row-delta assertions remain a READY prerequisite; unresolved policy values or missing endpoint contracts remain BLOCKED rather than guessed. The 148 primary rows remain DESIGN_COMPLETE_BLOCKED and no tests have been run. This closes fixture namespace and evidence-contract drafting gaps, not test harness implementation or application verification.

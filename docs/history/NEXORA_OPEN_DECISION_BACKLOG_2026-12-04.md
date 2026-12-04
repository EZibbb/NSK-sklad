# NEXORA — Open Decision / Specification Backlog

**Snapshot:** 2026-12-04  
**Source:** `docs/history/NEXORA_REQUIREMENT_REVIEW_TRACKER.csv`  
**Scope:** Exact 20 rows whose current `review_status` is `OWNER_DECISION_REQUIRED`.  
**Important:** This is a decision/specification backlog, not a claim that all 20 require a fresh owner vote. Several rows contain partial or full policy decisions but retain unresolved technical, legal, field-level or evidence details. Implementation status remains NOT_VERIFIED unless separately proven.

| Review row | Legacy ID | Family | Settled / partially settled | Remaining work |
|---:|---|---|---|---|
| 005 | NS-048 | CR-ACL / CR-AUDIT | Preserve stable actor identity and immutable action history; restrict personal-data access; B14 governs customer export/deletion and legal hold boundaries. | Legal basis, exact retention duration, exceptions and anonymization schedule; reconcile actor identity with personal-data minimization. |
| 012 | NS-025 | CR-AUDIT | Append-only history and detectable tampering/integrity verification required. | Select mechanism, trust boundary, event classes, archive and retention schedule; verify threat model. |
| 016 | NS-053 | CR-OPS | Production gate and scalable 3×10 initial profile; B15 requires safe expansion/migration. | Choose hosting/topology; persistent storage, TLS/proxy, secrets/bootstrap, smoke/rollback, named operator and runbook. |
| 155 | NS-181 | CR-OPS | Initial profile: 3 tenants × 10 concurrent users. | Benchmark realistic datasets and set measured p50/p95, memory, throughput and CI budgets; do not invent thresholds. |
| 158 | NS-184 | CR-SYNC | Bounded snapshots/responses required for initial 3×10 profile. | Measure and set per-resource byte/serialization limits and monitoring thresholds. |
| 192 | NS-218 | CR-OPS | Scale beyond 3×10 without data loss, tenant-isolation or history breach. | Select topology; define capacity triggers, DB/infrastructure migration, rollback and evidence. Consolidates NS-053 and backup/recovery decisions. |
| 207 | NS-233 | CR-SEC / CR-ACL | Security/session lifecycle requirements exist. | Approve cookie-only, bearer-only or deliberate dual model; specify attributes, exposure, rotation/revocation, CSRF and proxy/TLS dependency. |
| 232 | NS-258 | CR-OPS | 99.5% monthly availability target; maintenance notice, rollback and incident response-start targets B11–B13. | Define measurement/exclusions, alert thresholds, support coverage, severity, escalation, ownership and safe log retention. |
| 240 | NS-266 | CR-ACL / CR-AUDIT | Director full audit visibility/export; manager limited to own authorized scope; warehousekeeper warehouse-operation scope. | Complete role × event × field × filter × export matrix; test alternate query parameters and impersonation metadata. |
| 318 | NS-344 | CR-QTE / CR-ACL / CR-DOC | Counterparty types and shared profile concepts approved (C27). | Exact required fields by legal form/jurisdiction, field-level ACL and validation/legal review. |
| 342 | NS-368 | CR-ACL / CR-PRD / CR-AUDIT | Product lifecycle permissions must be separated by action and field. | Approve/finalize role × action × field matrix for create/edit/archive/restore, prices, attributes, media, taxonomy and bulk actions. |
| 359 | NS-385 | CR-STK | Reservation lifecycle states approved (C24). | Expiry duration/start event, extension authority, expiry transition, quote-status interaction and audit evidence. No unapproved auto-release. |
| 365 | NS-391 | CR-ACL | Shared corporate counterparty directory; manager may add/reuse; director administers; quote history follows quote ACL (A7). | Field-level edit rights, personal/contact data visibility and exact read/update/archive boundaries. |
| 398 | NS-424 | CR-QTE | Multiple seller organizations supported; legal details are type-dependent (C26). | Approve supported legal forms and conditional field rules with qualified legal/accounting review. |
| 399 | NS-425 | CR-QTE / CR-FIN / CR-DOC / CR-ACL | Seller legal details and quote revision snapshots required. | Exact requisites and requiredness by legal form/document; sensitive-field ACL and legal validation. |
| 400 | NS-426 | CR-QTE / CR-ACL | Multiple sellers; director-managed allowlists; manager cannot self-authorize; seller snapshot on issued quote. | Finalize default seller selection, exception and change workflow; archive dependency rules. |
| 404 | NS-430 | CR-QTE / CR-ACL / CR-DOC | Bank requisites sensitive; warehousekeeper must not see them (C27). | Exact stored/displayed fields, role visibility, account cardinality and versioning; quote snapshot policy. |
| 409 | NS-435 | CR-QTE / CR-ACL / CR-AUDIT | Server-side validation, role enforcement and negative tests required. | Finalize field × role × action matrix after seller/counterparty decisions; test duplicates, archive, snapshots and forbidden access. |
| 436 | NS-462 | CR-DOC / CR-ACL / CR-OPS | Issued revisions and official PDFs preserved; cancellation does not delete history (C30). | Draft/cancelled artifact cleanup, archive and retention timing under B14, backup cycle and legal hold. |
| 447 | NS-473 | CR-ACL / CR-SEC | Explicit impersonation exit and dual actor attribution required (A10). | Choose reauthentication vs short-lived scoped return grant; expiry, scope and replay protections. |

## Work sequencing

1. **Security foundations:** NS-233, NS-025, NS-266, NS-473, NS-048.
2. **Role and master-data policy:** NS-368, NS-344, NS-391, NS-424, NS-425, NS-426, NS-430, NS-435.
3. **Stock and document lifecycle:** NS-385, NS-462.
4. **Production and capacity:** NS-053, NS-181, NS-184, NS-218, NS-258.

## Control rules

- Do not change tracker review status merely because this backlog was created.
- Do not convert owner approval into implementation verification.
- Legal retention, jurisdiction-specific seller fields and session architecture remain explicit decisions/TBD until properly resolved.
- When a decision is settled, update the source tracker row, Owner Decision Register, review log, Phase 5 reconciliation and this backlog as applicable; verify all saved contents.

## Disposition after SPEC-004 / SPEC-006 / SPEC-007 reconciliation — 2026-12-05

This disposition separates specification closure from external decisions and implementation evidence. It does not rewrite source tracker review_status or manufacture owner approval.

### Closed at MVP specification level (no additional owner vote needed for the baseline)

| Legacy ID | Disposition now governing the MVP specification | Residual boundary |
|---|---|---|
| NS-266 | Role/event/field/filter/export visibility follows SPEC-004 deny-by-default scope: Director tenant scope, Manager own/current assignment, Warehousekeeper assigned warehouse operations; ACL precedes search/count/facets/export. | Exact event taxonomy, retention and tamper-evidence remain under NS-025/048. |
| NS-368 | Director-only product master create/edit/archive/restore/bulk writes. Manager and Warehousekeeper read-only for product master in MVP; any future write grant needs explicit approval. | Future role expansion is out of MVP. |
| NS-391 | Manager may create/reuse counterparties but shared legal/contact master edits, merge and archive are denied; Director administers shared master. | A non-sensitive quote-local contact edit allowlist may be added only when required and approved. |
| NS-435 | Server-side field allowlists and deny-by-default apply to every route; hidden fields cannot leak through query, errors, aggregates or exports. | Jurisdiction-specific legal fields remain under NS-344/424/425. |
| NS-426 | Manager explicitly selects a currently assigned active seller; no automatic default seller is inferred. Director administers seller records and allowlists; issued quote snapshots the selected seller. | Exception workflow and seller archive dependencies remain subject to explicit Director action; no self-authorization. |
| NS-430 | Bank requisites are separate sensitive records, absent from ordinary DTOs and entirely unavailable to Warehousekeeper; reveal/use requires a separate audited grant in the authorized quote issue/document workflow. | Exact fields, account cardinality, jurisdictional format and legal display rules require qualified review. |
| NS-462 | Issued revision-bound artifacts and history are immutable; no artifact purge is permitted until retention/legal-hold rules are approved. | Draft/cancelled artifact cleanup and retention duration remain open. |

### Safe deny/hold defaults fixed; values still require explicit closure

| Legacy ID | Safe default now specified | What remains genuinely open |
|---|---|---|
| NS-385 | Reservation expiry and extension remain disabled; no automatic release. Existing approved partial fulfil/release states remain valid. | Expiry duration/start event, extension authority and quote-status interaction. |
| NS-473 | Impersonation is not release-acceptable without a separately specified secure exit; real and represented actors remain distinct in every event. | Select reauthentication or scoped one-time return grant, with expiry and replay protection. |
| NS-233 | Current SPEC-008 proposal is cookie-only with strict CSRF/origin controls; do not treat the proposal as approved or implement dual transport by assumption. | Explicit owner approval of transport and final cookie/CSRF/proxy attributes. |
| NS-025 | Append-only audit plus independently verifiable tamper evidence is mandatory; application-level append-only alone is insufficient. | Mechanism, trust boundary, archive, event classes and retention. |
| NS-048 | Preserve stable actor identity; anonymization/purge cannot silently destroy audit attribution. | Legal basis, retention duration, exceptions and anonymization schedule. |

### Requires external/legal/operational evidence; do not invent values

| Legacy ID(s) | Required evidence before numeric/configuration closure |
|---|---|
| NS-344, NS-424, NS-425 | Qualified legal/accounting review of supported counterparty/seller legal forms and conditional required fields by jurisdiction and document. |
| NS-053, NS-218 | Hosting/deployment environment decision, trusted ingress/TLS/proxy, persistent storage, secrets/bootstrap, backup/restore and rollback ownership. |
| NS-181, NS-184 | Reproducible benchmark against approved representative datasets and the 3-tenant × 10-user initial profile; derive p50/p95, memory, throughput and payload budgets from measurements. |
| NS-258 | Operations owner must define alert thresholds, support coverage, escalation, rate-limit storage and log/retention controls against the 99.5% availability target. |

**Accounting:** the original 20 tracker rows remain visible and retain their source review status. Seven rows are closed at MVP policy/design level; several more have safe deny/hold defaults; the remaining values require owner, legal, hosting or measured evidence. None of these entries proves implementation.


## Proposed security mechanics for owner/operations disposition — 2026-12-05

The following are engineering recommendations, not approvals and not changes to source tracker status:

- **NS-233:** retain the SPEC-008 cookie-only same-origin proposal. Browser token must not be returned in JSON or held in JavaScript. Require exact allowlisted Origin, custom CSRF header and Fetch Metadata checks for mutations. Keep machine-client authentication separate. Owner approval and deployment-origin evidence remain required.
- **NS-473:** recommend explicit impersonation exit with fresh Director password + TOTP, atomic closure of the impersonation instance and session rotation. Do not issue a reusable return token. If owner selects a return grant instead, require hash-only storage, one-use atomic consumption, binding to Director session + impersonation instance, expiry and replay denial. Owner selection remains open.
- **NS-025:** recommend canonical append-only events, a hash chain per tenant plus platform-security chain, signed periodic checkpoints in independently administered immutable storage, and a verifier for modification/deletion/reordering/truncation. Independent custodian, key custody, cadence, event taxonomy and retention remain open.
- **NS-048:** preserve stable actor attribution while minimizing personal profile data; no anonymization/purge that destroys required audit attribution until qualified legal review establishes basis, retention and exceptions.

The detailed target and negative acceptance overlays are in SPEC-008 v0.3 and SPEC-018 v0.2. These recommendations do not change the 20 source tracker statuses and do not represent owner approval.

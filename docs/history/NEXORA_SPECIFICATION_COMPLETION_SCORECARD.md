# NEXORA — Specification Completion Scorecard

**Baseline date:** 2026-12-05  
**Specification:** NEXORA Master Technical Specification v1.0 (working draft)  
**Overall drafting/readiness estimate:** **76.35% (76.4% to one decimal)**  
**Status:** IN PROGRESS — NOT READY FOR v1.0 APPROVAL  
**Important:** This is a weighted assessment of specification work, not software implementation progress, test pass rate, or owner approval.

## 1. Measurement method

The score measures how far the required specification deliverables have progressed from an identified scope to a reviewable, internally consistent, evidence-linked and approval-ready contract.

For each workstream:
- **100%** means its defined specification deliverable is complete, reconciled and reviewed.
- **75%** means a substantial draft exists, but material refinements or reconciliation remain.
- **50%** means a useful partial draft exists, but important contract details remain.
- **25%** means the scope/backlog is identified, with little completed specification detail.
- **0%** means work has not started.

The overall percentage is the weighted sum of workstream scores. Current total recalculated from the weighted rows: 76.35 / 100. Scores are deliberately conservative and are not inferred from the number of files or pages. The current assessment credits verified closure of all 568 source mappings, deprecation of unused family fallbacks, a 148-row test inventory linked to family-specific fixture sets, and a source-inspected harness gap analysis. It does not credit unimplemented harness capabilities or unexecuted tests.

## 2. Baseline score

| Workstream | Weight | Current score | Weighted points | Evidence / reason |
|---|---:|---:|---:|---|
| Source audit and requirement inventory | 15 | 100% | 15.00 | 63/63 historical audits complete; 568/568 tracker rows semantically reviewed/mapped. |
| Owner decisions and reconciliation | 10 | 75% | 7.50 | A/B/C/S/T/P decision sets recorded; 20 tracker rows retain OWNER_DECISION_REQUIRED, with seven MVP policy/design closures and remaining legal/security/operational evidence gates classified in CTRL-003. |
| Functional domain specification | 15 | 80% | 12.00 | Main functional families consolidated; edge cases, field rules and remaining backlog still require closure. |
| Acceptance criteria and source crosswalk | 15 | 92% | 13.80 | All 568 source rows map to numbered criteria; zero family-only mappings, unknown IDs or orphan criteria. All 148 numbered criteria have specific positive/negative scenarios; 13 family fallbacks are deprecated. SPEC-015 indexes all 148 tests and links family-specific SPEC-016 fixtures. Remaining gap: scenario-level overlays, exact assertions, runner/evidence assignment and harness execution readiness. |
| Role, ownership and field authorization | 10 | 65% | 6.50 | Normative role/object/warehouse/field authorization baseline and legacy-route crosswalk consolidated in SPEC-004 v0.3 and Master Spec sections 27/32; current implementation gaps, legal field parameters and executable test evidence remain open. |
| Domain state machines | 8 | 70% | 5.60 | Core lifecycle draft v0.2 reconciled with reservation, transfer, stock, inbound, CSV and product source paths; critical conflicts and invariants documented. Detailed test overlays and implementation evidence remain. |
| API contract | 8 | 75% | 6.00 | SPEC-006 v0.3 defines /api/v1 boundary, exact quantity representation, operation identity/concurrency, domain endpoint catalogue, standard errors, ACL-bound cursors, CSV jobs, export/artifact grants and OpenAPI/parity gates; SPEC-012 maps all ten current-source gap groups. Exact field schemas, NS-233 and operational parameters remain. |
| Data model and persistence | 7 | 75% | 5.25 | SPEC-007 v0.3 defines global User vs tenant Membership, membership-bound sessions/actors, normalized commercial records, reservation responsibility, transfer return operations, quote numbering, exact quantity/finance representation, append-only audit/ledger and transaction/idempotency invariants; SPEC-011 maps DATA-01–10. Exact DDL, legal/finance/retention policy and migration rehearsal remain. |
| Security and session architecture | 5 | 65% | 3.25 | SPEC-008 v0.2 defines approved S1–S6 policy, password history, Director TOTP MFA, recovery, session lifecycle, CSRF target, impersonation controls and 12 security acceptance cases; SPEC-018 maps 12 current-source gap groups. NS-233/473, rate-limit values, ingress and retention remain open. |
| Operations, deployment and performance | 4 | 25% | 1.00 | Targets/backlog captured; topology, measured budgets, runbooks and restore/deployment evidence remain. |
| Final verification and consistency review | 3 | 15% | 0.45 | Control package now includes crosswalk closure, test inventory, fixture blueprint and harness gap analysis; however full cross-domain contradiction review, residual owner/TBD disposition and approval package remain open. |
| **Total** | **100** |  | **76.35 / 100** | **Planning estimate: 76.4% (76% rounded to whole percent).** |

### Interpretation

The project has completed broad source discovery and requirements consolidation. Source-to-target SQLite, API and state-machine reconciliations are documented. All 568 source rows map to numbered criteria; zero family-only mappings, duplicate keys, missing mappings, unknown IDs or orphan criteria remain. The 13 family-level fallback entries are deprecated and unused. SPEC-015 indexes all 148 tests; SPEC-016 defines family fixture sets; SPEC-017 documents current harness foundations and 12 gaps. Per-scenario overlays, exact assertions, runner/environment and evidence ownership remain open. The 76.35% figure is a planning estimate, not implementation progress or a claim that this percentage of requirements is implemented.

## 3. Hard completion gates

The specification cannot be declared ready for owner approval until every gate below is PASS or has an explicitly approved exception. An open TBD is not automatically a failure if it is formally dispositioned, but no release-critical ambiguity may be silently carried forward.

| Gate | Required evidence | Current status |
|---|---|---|
| G1 — Source coverage | All 568 source rows accounted for; every row has a traceable disposition and canonical mapping. | PASS — all 568 rows mapped to numbered criteria; zero family-only mappings, unknown IDs or orphan criteria. |
| G2 — Owner policy | All required owner decisions recorded consistently in register, review log, Phase 5 reconciliation and master spec; residual rows dispositioned. | PARTIAL — approved decision sets are recorded and all 20 residual rows now have row-level disposition; formal owner/security/legal/operational approvals remain for the explicitly open items. |
| G3 — Functional contract | Each canonical family specifies actors, preconditions, permitted/forbidden actions, validations, state effects, errors and audit requirements. | PARTIAL |
| G4 — Acceptance contract | Every source requirement maps to sufficiently specific positive and negative acceptance criteria; no family-level placeholder remains where a detailed criterion is required. | PARTIAL |
| G5 — Authorization | Route/command × role × tenant × ownership × field × export matrix is complete and reconciled with actual server enforcement. | PARTIAL — normative baseline exists; endpoint enforcement and tests remain. |
| G6 — Technical contracts | State machines, API schemas, data model, transaction boundaries, concurrency, idempotency and error contracts agree with each other and current source. | PARTIAL |
| G7 — Security and privacy | Threat model, auth/session/CSRF, MFA, audit integrity, retention, impersonation and data minimization decisions are resolved or formally dispositioned. | PARTIAL |
| G8 — Operations | Deployment topology, TLS/proxy trust, backup/restore, monitoring, incident response, capacity/performance budgets and runbooks are specified. | PARTIAL |
| G9 — Verification plan | Each acceptance criterion has test method, expected result, role/tenant negative cases, evidence owner and status field. | PARTIAL |
| G10 — Final consistency and approval | Cross-document contradiction review completed; all changes verified and registered; owner explicitly approves v1.0. | IN PROGRESS — API/data-model/authorization/backlog reconciliations integrated; full source/control-record consistency and final approval package remain. |

## 4. Definition of “finished”

The Master Specification v1.0 is **READY FOR OWNER APPROVAL** only when:
1. G1–G9 are PASS or have a documented, explicitly approved exception.
2. All remaining TBDs have an owner, rationale, affected requirement/criterion, release gate and closure evidence; legal/accounting items receive qualified review where required.
3. No untracked requirement, decision or material contradiction remains.
4. The master spec, acceptance catalogue, crosswalk, role matrix, state machines, API contract, data model, security/operations specifications and control registers agree.
5. Every material specification file is registered and every change has a verified post-write record.
6. The final approval record identifies version, date, approver and exact commit SHA.

After owner approval, the document status may become **APPROVED BASELINE v1.0**. This does not certify implementation. Implementation verification is a separate later stage requiring code, database, automated test, runtime and operational evidence.

## 5. Next work sequence

1. Complete the final cross-document contradiction review and reconcile Master Spec, criteria/crosswalk, SPEC-004–018 and all control records.
2. Reconcile the 20 residual source rows across tracker, owner register, review log and Phase 5 record without changing status absent evidence/approval.
3. Complete scenario-level test overlays, exact API/UI/database assertions, runner/environment and evidence ownership for SPEC-015; do not execute tests before v1.0 approval.
4. Obtain required security-owner and qualified legal/accounting decisions; retain safe deny/hold defaults until closure.
5. Record hosting/operator choices and benchmark-derived performance, payload and rate-limit values.
6. Prepare final v1.0 approval package and obtain explicit owner approval with exact commit SHA.

## 6. Progress update rules

- Update this scorecard only when a deliverable has materially changed and its evidence has been inspected.
- Recalculate weighted points using the same weights and scoring definitions; explain every score change.
- Never increase a score solely because a document was created. A draft earns progress only for the content it actually completes.
- Never use this score as implementation status, test coverage or product readiness.
- Record every scorecard revision in the Specification Change Log and Document Register, and link it from the Master Specification.
- A score of 100% means the specification package is complete and ready for approval review; only explicit owner approval makes it the approved v1.0 baseline.


### Acceptance criteria reassessment — Batch 017

148/148 numbered criteria have criterion-specific positive and negative scenarios across all 13 families. All 568 source rows map to numbered criteria; zero family-only mappings, duplicate keys, missing mappings, unknown IDs or orphan numbered criteria remain. The 13 family-level fallback entries are deprecated and unused. SPEC-015 indexes all 148 tests; SPEC-016 defines family fixture sets; SPEC-017 documents current harness foundations and 12 gaps. Per-scenario overlays, exact assertions, runner/environment and evidence ownership remain open. All criteria remain NOT_VERIFIED and no application tests were run.


## 7. Reassessment — CHG-2026-12-04-022 (supersedes prior 70.60 baseline)

Verified evidence since the previous scorecard revision:
- G1 source coverage is now PASS: tracker 568/568 unique rows; crosswalk 568/568 unique rows; all map to numbered criteria; zero family-only mappings, unknown IDs or orphan numbered criteria; 13 legacy family fallbacks deprecated.
- Acceptance workstream increases from 88% to 92% (+4 points × 15% weight = +0.60 overall). This credits semantic traceability closure plus the complete 148-row test inventory and family-linked fixture blueprint. It does not credit uninstantiated fixtures, missing per-scenario overlays, unassigned runners/evidence or test execution.
- Final verification increases from 10% to 15% (+5 points × 3% weight = +0.15 overall) because the test inventory, fixture blueprint and harness gap analysis are now indexed and reconciled into the master draft; full package consistency review is still open.
- All other workstream scores remain unchanged. The current row sum is **72.85 / 100**. The previously published 70.60 total was arithmetically inconsistent with the earlier row values; see CHG-023 for the correction. Display to one decimal: **72.9%**; whole-percent display: **73%**.
- This is specification drafting/readiness only. No code changed, no application tests ran, all 148 test inventory rows remain NOT_DESIGNED, and implementation status remains NOT_VERIFIED.


### Arithmetic integrity correction — CHG-2026-12-04-023

A final independent sum of all 11 weighted workstream rows found that the former published total of 70.60 did not equal the row sum. The prior row values sum to 72.10. The current rows sum to **72.85** after the +0.60 acceptance and +0.15 final-verification adjustments. The corrected score is therefore 72.85/100 (72.9% to one decimal; 73% whole-number rounded). No workstream values or weights other than the two documented adjustments were changed. This correction fixes arithmetic, not a new deliverable or implementation claim.


### Authorization baseline reassessment — CHG-2026-12-04-026

The Role, ownership and field authorization workstream increases from 50% to 65% (+15 percentage points × 10% weight = +1.50 weighted points). Evidence: SPEC-003 v0.2 now defines normative evaluation order, Director/Manager/Warehousekeeper object scopes, field classifications, command-specific restrictions, export/audit rules and negative-test dimensions; Master Specification section 27 incorporates the contract. Endpoint-by-endpoint route enforcement mapping, unresolved legal/retention/expiry parameters and executable tests remain open. All other workstream scores are unchanged. Corrected total: **74.35/100 (74.4%; 74% whole-percent rounded)**. Documentation readiness only; no code changed, no tests run and implementation status remains NOT_VERIFIED.


### API contract reassessment — CHG-2026-12-04-027

SPEC-006 increases from 65% to 75% (+10 percentage points × 8% weight = +0.80 weighted points). Evidence: v0.2 now contains the target versioning and canonical representation rules, domain endpoint catalogue, standard request/error envelope, ACL-bound cursor/snapshot rules, durable idempotency and optimistic concurrency, durable CSV/job/export/artifact behavior, and OpenAPI/route-client parity acceptance gates. SPEC-012 v0.2 maps all ten source gap groups to the new target provisions.

The remaining 25% reflects absent field-level schemas and generated OpenAPI, unresolved NS-233 transport/CSRF, operational limit/retention values, endpoint-by-endpoint authorization implementation mapping, and executable contract tests. Other workstream scores and weights are unchanged. Overall score increases by 0.80: 74.35 → **75.15/100 (75.2%; 75% rounded)**. Documentation readiness only; no code changed, no tests run and implementation remains NOT_VERIFIED.


### Data model reassessment — CHG-2026-12-05-028

SPEC-007 increases from 65% to 75% (+10 percentage points × 7% weight = +0.70 weighted points). Evidence: v0.2 expands the tenant/composite-reference and membership model; normalized commercial entities and immutable quote snapshots; stock/reservation/transfer/inbound aggregate decomposition; exact finance representation; append-only audit/ledger; FK/CHECK/uniqueness/transaction/idempotency rules; and a concrete physical-schema acceptance checklist. SPEC-011 v0.2 maps all ten source gap groups to these provisions.

The remaining 25% reflects absent exact DDL/table dictionary, unresolved tenant cardinality and legal/finance/retention parameters, SQLite compatibility review, source-to-target row mapping, migration/restore rehearsal and executable integrity/concurrency evidence. Overall increases by 0.70: 75.15 → **75.85/100 (75.9%; 76% rounded)**. Documentation readiness only; no code, DB, migration or tests changed/run; implementation remains NOT_VERIFIED.


### Security/session architecture reassessment — CHG-2026-12-05-031

Security and session architecture increases from 55% to 65% (+10 percentage points × 5% weight = +0.50 weighted points). Evidence: SPEC-008 v0.2 separates approved S1–S6 policy from open architecture choices; defines password minimum/history and compromised-password controls, mandatory Director TOTP MFA and single-use recovery codes, 30-minute idle/seven-day absolute session lifecycle, session inventory/revocation, CSRF/browser transport target, impersonation dual-identity controls and 12 positive/negative security acceptance cases. SPEC-018 maps 12 source gap groups to target provisions.

The remaining 35% reflects unresolved NS-233 and NS-473 owner choices, NS-258 rate-limit parameters, trusted ingress/TLS topology, audit/privacy retention, key custody and absence of executable security evidence. Overall increases by 0.50: 75.85 → **76.35/100 (76.4%; 76% rounded)**. Specification readiness only. No code, DB, migrations, build or tests changed/run; implementation remains NOT_VERIFIED.

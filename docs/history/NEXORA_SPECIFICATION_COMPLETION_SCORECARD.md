# NEXORA — Specification Completion Scorecard

**Baseline date:** 2026-12-04  
**Specification:** NEXORA Master Technical Specification v1.0 (working draft 0.1)  
**Overall drafting/readiness estimate:** **71%**  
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

The overall percentage is the weighted sum of workstream scores. Current total recalculated from the weighted rows: 70.60 / 100. Weights total 100. Scores are deliberately conservative and are not inferred from the number of files or pages. The current assessment reflects successive evidence-based refinements, not loss or rollback of completed work: 148 of 148 numbered criteria now have criterion-specific scenarios; 13 family-level fallbacks and 30 family-only mappings remain for semantic disposition. Structural audit of all 568 tracker/crosswalk rows is complete with no duplicate source keys, missing mappings or unknown criterion IDs; the crosswalk filename/content mismatch and family-only mappings remain open.

## 2. Baseline score

| Workstream | Weight | Current score | Weighted points | Evidence / reason |
|---|---:|---:|---:|---|
| Source audit and requirement inventory | 15 | 100% | 15.00 | 63/63 historical audits complete; 568/568 tracker rows semantically reviewed/mapped. |
| Owner decisions and reconciliation | 10 | 75% | 7.50 | A/B/C/S/T/P decision sets recorded; 20 tracker rows still retain OWNER_DECISION_REQUIRED for residual details/disposition. |
| Functional domain specification | 15 | 80% | 12.00 | Main functional families consolidated; edge cases, field rules and remaining backlog still require closure. |
| Acceptance criteria and source crosswalk | 15 | 88% | 13.20 | 148 of 148 numbered criteria now have criterion-specific positive/negative scenarios across all 13 families. Thirteen family-level fallbacks and 30 family-only source mappings remain for semantic disposition; the crosswalk file extension/content mismatch also needs correction. |
| Role, ownership and field authorization | 10 | 50% | 5.00 | Current route × role inventory and source-gap audit completed; tenant, object ownership, warehouse scope and field-level policy remain unresolved. |
| Domain state machines | 8 | 70% | 5.60 | Core lifecycle draft reconciled with current reservation, transfer, stock, inbound, CSV and product source paths; critical conflicts and gaps documented. Detailed design and negative acceptance tests remain. |
| API contract | 8 | 65% | 5.20 | Logical API contract compared with current Express routes and browser client; 10 source-to-target gap groups documented. Endpoint schemas, tenant/ownership scope, idempotency, errors and missing target domains remain. |
| Data model and persistence | 7 | 65% | 4.55 | Logical entities/invariants compared with all current SQLite migrations and store paths; 10 source-to-target gap groups documented. Tenant model, schema design, migration/data-preservation plan and physical constraints remain unresolved. |
| Security and session architecture | 5 | 55% | 2.75 | Source-inspected draft and target proposal exist; NS-233, threat model, proxy/TLS and implementation reconciliation remain. |
| Operations, deployment and performance | 4 | 25% | 1.00 | Targets/backlog captured; topology, measured budgets, runbooks and restore/deployment evidence remain. |
| Final verification and consistency review | 3 | 10% | 0.30 | No full-package consistency/sign-off review yet; no implementation conformance is certified. |
| **Total** | **100** |  | **70.60 / 100** | **Rounded planning estimate: 71%.** |

### Interpretation

The project has completed the broad source-discovery and requirements-consolidation phase. Source-to-target SQLite, API and state-machine reconciliations are documented. Acceptance criteria quality audit identified generic test templates; 148 of 148 numbered criteria now have concrete scenarios; 13 family-level fallbacks and 30 family-only source mappings remain. The 568-row structural integrity audit is complete; semantic disposition of 30 family-only mappings and normalization of the crosswalk file format remain open. The 71% figure is a planning estimate, not a claim that 71% of the application is built or that 71% of requirements are implemented.

## 3. Hard completion gates

The specification cannot be declared ready for owner approval until every gate below is PASS or has an explicitly approved exception. An open TBD is not automatically a failure if it is formally dispositioned, but no release-critical ambiguity may be silently carried forward.

| Gate | Required evidence | Current status |
|---|---|---|
| G1 — Source coverage | All 568 source rows accounted for; every row has a traceable disposition and canonical mapping. | PARTIAL — all rows mapped; family-level mappings need refinement. |
| G2 — Owner policy | All required owner decisions recorded consistently in register, review log, Phase 5 reconciliation and master spec; residual rows dispositioned. | PARTIAL — decision sets approved; 20 residual rows remain in backlog. |
| G3 — Functional contract | Each canonical family specifies actors, preconditions, permitted/forbidden actions, validations, state effects, errors and audit requirements. | PARTIAL |
| G4 — Acceptance contract | Every source requirement maps to sufficiently specific positive and negative acceptance criteria; no family-level placeholder remains where a detailed criterion is required. | PARTIAL |
| G5 — Authorization | Route/command × role × tenant × ownership × field × export matrix is complete and reconciled with actual server enforcement. | NOT STARTED / IN PROGRESS |
| G6 — Technical contracts | State machines, API schemas, data model, transaction boundaries, concurrency, idempotency and error contracts agree with each other and current source. | PARTIAL |
| G7 — Security and privacy | Threat model, auth/session/CSRF, MFA, audit integrity, retention, impersonation and data minimization decisions are resolved or formally dispositioned. | PARTIAL |
| G8 — Operations | Deployment topology, TLS/proxy trust, backup/restore, monitoring, incident response, capacity/performance budgets and runbooks are specified. | PARTIAL |
| G9 — Verification plan | Each acceptance criterion has test method, expected result, role/tenant negative cases, evidence owner and status field. | PARTIAL |
| G10 — Final consistency and approval | Cross-document contradiction review completed; all changes verified and registered; owner explicitly approves v1.0. | NOT STARTED |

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

1. Server-side authorization audit: inspect actual routes and direct HTTP access, compare with role/ownership matrix and S1–S9/A6–A10.
2. Replace generic positive/negative templates in the remaining 76 numbered criteria; disposition 13 family-level mappings and validate all 568 source rows.
3. Complete state-machine design and negative acceptance tests for all identified source conflicts; then complete tenant, migration and persistence design.
4. Resolve/disposition the 20 residual owner-decision rows, prioritizing security, authorization, legal data handling and operational blockers.
5. Complete security threat model and deployment/operations contract.
6. Run cross-document consistency review and prepare the v1.0 approval package.

## 6. Progress update rules

- Update this scorecard only when a deliverable has materially changed and its evidence has been inspected.
- Recalculate weighted points using the same weights and scoring definitions; explain every score change.
- Never increase a score solely because a document was created. A draft earns progress only for the content it actually completes.
- Never use this score as implementation status, test coverage or product readiness.
- Record every scorecard revision in the Specification Change Log and Document Register, and link it from the Master Specification.
- A score of 100% means the specification package is complete and ready for approval review; only explicit owner approval makes it the approved v1.0 baseline.


### Acceptance criteria reassessment — Batch 017

148/148 numbered criteria (100%) now have criterion-specific positive and negative scenarios across all 13 families. The 13 family-level fallback criteria and 30 family-only source mappings remain for semantic disposition. Structural audit: tracker 568/568 unique source keys; crosswalk 568 rows, no duplicate source keys, no missing mappings and no unknown acceptance IDs. The crosswalk file extension/content mismatch (.csv path containing Markdown table) must be normalized. Acceptance workstream remains 88% pending traceability closure; weighted overall readiness remains 70.60/100 (71% rounded). This is specification quality only: all criteria remain NOT_VERIFIED and no application tests were run.

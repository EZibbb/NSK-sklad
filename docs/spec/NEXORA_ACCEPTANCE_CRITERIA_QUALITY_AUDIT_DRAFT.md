# NEXORA — Acceptance Criteria Quality Audit

**Version:** 0.1  
**Date:** 2026-12-04  
**Status:** WORKING DRAFT — NOT APPROVED FOR IMPLEMENTATION  
**Scope:** Structural and content-quality review of the current acceptance catalogue and source-to-acceptance crosswalk.  
**Implementation impact:** Documentation only. No application code or database changed; no tests were executed.

## 1. Executive result

The catalogue contains 161 criteria: 148 numbered criteria across 13 canonical families and 13 family-level traceability criteria. The source crosswalk contains 568 source rows and maps each row to one or more criteria/family criteria.

The audit found a material quality issue: all 148 numbered criteria used the same generic positive and negative test templates, despite containing requirement-specific normative detail. The generic negative template refers universally to tenant access, duplicate replay and stale updates even where those dimensions are not relevant to a particular criterion. The positive template does not state concrete input, action, expected persisted result or observable evidence.

This means the catalogue had broad requirement text and traceability, but the test scenarios were not yet sufficiently executable as written. A criterion heading and canonical detail do not by themselves constitute a test case.

## 2. Quantified baseline and work completed

| Measure | Before this pass | After this pass |
|---|---:|---:|
| Numbered criteria | 148 | 148 |
| Numbered criteria with generic positive/negative templates | 148 | 13 |
| Numbered criteria with criterion-specific positive and negative scenarios | 0 | 135 |
| Family-level criteria | 13 | 13 |
| Source rows in crosswalk | 568 | 568 |

The 135 criteria with specific scenarios span 11 families: STK (19), INB (12), CSV (10), PRD (12), FIN (10), QTE (9), DOC (14), ACL (12), REG (12), OPS (12) and SYNC (13). The scenarios now include explicit data fixtures, user actions, observable outcomes and negative cases for their respective domains. The remaining SEC criteria cover browser/client security and session behavior; AUDIT criteria cover tamper evidence, retention and export completeness.

The remaining 13 numbered criteria and 13 family-level criteria still require a criterion-by-criterion quality pass. No test has been marked passed.

## 3. Quality rules for every acceptance criterion

Each numbered criterion must ultimately contain:

1. **Preconditions and fixture:** tenant/company, role, warehouse, product/document state and starting quantities/versions.
2. **Positive scenario:** exact input, actor, endpoint/UI action and permitted transition.
3. **Expected result:** HTTP/UI result, persisted rows, bucket deltas, linked document/ledger events and visible history.
4. **Negative scenarios:** concrete forbidden action/value/state/role, expected error code/status and proof of no partial writes.
5. **Concurrency/replay:** only where the requirement is stateful or non-repeatable; define the exact race/replay and expected outcome.
6. **Evidence:** test ID, fixture/seed, test runner, output/artifact and reviewer. Until executed, status remains NOT_VERIFIED.

Generic phrases such as “test all forbidden transitions” are not sufficient. A generic test matrix may supplement, but never replace, the criterion-specific scenarios.

## 4. Family-level criteria

The 13 family-level criteria are traceability fallbacks for legacy/family-only source mappings. They must not be treated as substitutes for detailed numbered criteria when a source row expresses a distinct normative behavior. The crosswalk must be refined so every such source row points to a numbered criterion or a justified, explicitly scoped family-level coverage record. Any uncovered distinct behavior must receive a new numbered criterion.

## 5. Crosswalk quality checks still required

- Parse the 568-row source tracker and crosswalk with a standards-compliant CSV parser.
- Confirm each source working key appears exactly once in the crosswalk and maps to an existing criterion ID.
- Identify mappings that point only to family-level criteria despite a distinct testable rule.
- Identify criteria with no source-row references and justify derived/system-level criteria.
- Verify source disposition, owner decision, canonical key, acceptance criterion and implementation status remain consistent.
- Keep implementation status NOT_VERIFIED until actual test evidence exists.

## 6. Current limitations

- This pass is a content review and drafting update, not test execution.
- No API, UI, database or multi-process tests were run.
- The 135 stock, inbound, CSV, product, finance, quote, document, ACL, registry, operations and synchronization scenarios are test specifications; they are not evidence that the current application passes. Existing source reconciliation reports document known implementation gaps and conflicts.
- The 13 remaining numbered criteria (SEC 001–010 and AUDIT 001–003) still use generic templates and are not yet ready as criterion-specific executable scenarios.

## 7. Next sequence

1. Complete the remaining 13 numbered criteria (security/session and audit domains) with concrete positive/negative scenarios.
2. Refine the 13 family-level traceability criteria so they point to distinct numbered criteria where required.
3. Parse and reconcile all 568 source rows against detailed criteria; disposition every family-only mapping and orphan.
4. Produce an executable test inventory with fixtures, test IDs, expected results and evidence owners.


## 8. Batch 016 — Registry, operations and synchronization scenarios

Replaced generic test templates for AC-CR-REG-001–012 (12), AC-CR-OPS-001–012 (12) and AC-CR-SYNC-001–013 (13). Each now contains criterion-specific positive and negative scenarios with concrete fixtures/actions and expected outcomes. Catalogue coverage is 135/148 numbered criteria (91.2%); 13 numbered criteria and 13 family-level criteria remain. The 568-row crosswalk integrity audit is still pending. All 135 remain NOT_VERIFIED: no application tests were run and no implementation conformance is claimed. Acceptance workstream readiness is reassessed from 78% to 88%; with 15% weight, overall score increases by 1.50 points from 69.10 to 70.60/100 (rounded 71%).

# NEXORA — Specification Change Log

**Purpose:** Durable chronological record of every specification artifact added or materially updated.  
**Repository:** `EZibbb/NSK-sklad`  
**Date of this register entry:** 2026-12-04  
**Rule:** An item is recorded as saved only after a fresh fetch confirms exact post-write content. Blob SHA below identifies the fetched file content at registration time; it is not a test or implementation status.

## CHG-2026-12-04-001 — Start of traceable technical specification package

**Change type:** New draft artifacts and master specification index update.  
**Scope:** Convert the previously reviewed canonical requirements into a structured, traceable technical specification package.  
**Implementation impact:** Documentation only. No application code, production database, or customer data changed.  
**Approval:** Drafts are not approved for implementation. Owner decisions remain governed by the Owner Decision Register and Phase 5 reconciliation.

### Files added / registered
| Artifact ID | Path | What was added | Verified blob SHA |
|---|---|---|---|
| SPEC-001 | `docs/history/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md` | Master scope, 13 canonical families, TBDs, approval gates and subordinate artifact index. | `3d1e05ba93e8545955a8113f8c9e9e6a55d3541a` |
| SPEC-002 | `docs/spec/NEXORA_ACCEPTANCE_CRITERIA_CATALOGUE_DRAFT.md` | 148 numbered criteria plus 13 family-level criteria; all NOT_VERIFIED. | `77d0bec6c78e81408dfa90dfdaa9e4d85acbd96f` |
| SPEC-003 | `docs/history/NEXORA_SOURCE_TO_ACCEPTANCE_CROSSWALK.csv` | All 568 source working keys mapped; family-level mappings require refinement. | `7c0ccfeff15932ca4a88dc599817ae760a2b1575` |
| SPEC-004 | `docs/spec/NEXORA_ROLE_PERMISSION_MATRIX_DRAFT.md` | Director, Manager and Warehousekeeper resource/action baseline. | `68d9e9a14ed460c1e9d2f48b52bd559ce572a76a` |
| SPEC-005 | `docs/spec/NEXORA_DOMAIN_STATE_MACHINES_DRAFT.md` | Product, reservation, transfer, inbound, quote, CSV and audit lifecycles. | `55cfbe033ed807c6aa2ad5f4497806bd02224042` |
| SPEC-006 | `docs/spec/NEXORA_API_CONTRACT_DRAFT.md` | Logical commands, auth, errors, idempotency, concurrency and exports. | `2815cb9a27624266e03ba5f435961b57223880a7` |
| SPEC-007 | `docs/spec/NEXORA_DATA_MODEL_DRAFT.md` | Entities, relationships and persistence invariants; not a migration. | `a04992be92ab8358e4a8ca322a9bb7037f566441` |

### Validation performed
- Each of the seven paths was fetched from the repository immediately before registration.
- File sizes and blob SHAs were captured from those fetches.
- Previous writes to the three state/API/data drafts and master index were separately post-write exact-content checked.
- No claim is made that application behavior, tests, database schema or deployment satisfy these drafts.

### Outstanding follow-up
- Refine family-level mappings into numbered requirement-level criteria where possible.
- Reconcile logical data model and API contract against actual source code, migrations and tests.
- Add detailed field-level authorization matrix and legal/security retention decisions.
- Add executable acceptance tests and evidence references; criteria remain NOT_VERIFIED.
- Maintain a new change-log entry for every subsequent document addition or material revision.

## Change control convention
Use monotonically increasing `CHG-YYYY-MM-DD-NNN` identifiers. Each entry must state paths, exact change summary, decision/source links, verification method, resulting blob SHA, implementation impact and remaining work. Never silently overwrite a draft or imply that a document revision constitutes owner approval.

### Control-document additions within CHG-2026-12-04-001
- Added `docs/history/NEXORA_SPECIFICATION_CHANGELOG.md` to hold chronological change entries.
- Added `docs/history/NEXORA_SPECIFICATION_DOCUMENT_REGISTER.md` as the specification artifact index.
- Both files were fetched after creation and matched their complete authored content exactly.

## CHG-2026-12-04-002 — Consolidated remaining owner-decision backlog

- Added `docs/history/NEXORA_OPEN_DECISION_BACKLOG_2026-12-04.md` from a fresh CSV parse of the tracker.
- Exact tracker population at snapshot: 568 rows total; 20 rows with `OWNER_DECISION_REQUIRED`.
- The backlog separates already approved/partially approved policy from unresolved legal, technical, field-level and operational detail.
- Registered as CTRL-003; both backlog and updated register were fetched after write and matched exact authored content.
- No tracker statuses were changed and no implementation status was promoted.
- Backlog blob SHA: `307ac289841a35b1b2a949aa661a4c92e9a0b2da`.
- Document register blob SHA after update: `ba189ea020560ee2d2bdd6555d93a6554ebcaef5`.

## CHG-2026-12-04-003 — Security and session architecture source reconciliation

- Added `docs/spec/NEXORA_SECURITY_SESSION_ARCHITECTURE_DRAFT.md` after read-only inspection of current `server.ts`, `server/store.ts`, `src/api.ts` and `server/auth.integration.test.ts`.
- Verified source findings include dual cookie/Bearer transport, raw token in auth JSON, cookie CSRF behavior, SHA-256 session-token storage, 7-day absolute expiry, session revocation hooks, and absence of observed 30-minute idle enforcement in the inspected session path.
- Recorded a cookie-only same-origin architecture as a recommendation, not an approved implementation decision. NS-233 remains open pending owner decision; deployment/proxy and impersonation-return dependencies remain open.
- Added explicit acceptance test matrix and source-to-target gap table. No application code, schema, credentials or tests were changed/run.
- Draft blob SHA: `c8ca013658b0a54ba6f682d94a9e694fe83a3b3e`; post-write exact content verified.
- Document register blob SHA after update: `4fddc133684b6941479cb333be3db0421dccb6b8`; post-write exact content verified.

## CHG-2026-12-04-004 — Specification completion scorecard and definition of done

- Added `docs/history/NEXORA_SPECIFICATION_COMPLETION_SCORECARD.md` with a weighted baseline estimate of 65%, workstream weights/scores, ten hard approval gates, a definition of “finished” and evidence-based update rules.
- The 65% is a planning estimate of specification drafting/readiness only; it is not implementation progress, test coverage or compliance certification. The scorecard explains the scoring method and remaining work.
- Linked the scorecard from Master Specification section 17 and registered it as SPEC-009.
- No application code, database schema, production data or tests were changed/run.
- Scorecard blob SHA: `78850a48263a9b0d83d6f405cdb99d3bb80e2ff2`; post-write exact content verified.
- Master specification blob SHA after section 17: `263a99485ddc016efb74393a9d65352ca9f737e2`; post-write exact content verified.
- Document register blob SHA after SPEC-009: `b8b5bfaaded8ea1b30bbeab1018233c1b4734ea9`; post-write exact content verified.
- Scorecard creation commit: `1c556d5e6debc741554f7475fae49e023799a6b1`.
- Master index update commit: `e5d6e854c2ff95c20e07505e4ccdbdad6bbc2620`.
- Document register update commit: `8720ffbbaacbbf415462c298527b58e2e54ebe75`.
- Implementation status remains NOT_VERIFIED; Master Specification v1.0 remains NOT APPROVED FOR IMPLEMENTATION.

## CHG-2026-12-04-005 — Server-side authorization audit and readiness score update

- Added `docs/spec/NEXORA_SERVER_AUTHORIZATION_AUDIT_DRAFT.md` (SPEC-010) after read-only inspection of `server.ts`, `server/store.ts`, `shared/types.ts` and `server/auth.integration.test.ts`.
- Recorded the current route × role matrix and eight source-inspected gap groups: absent tenant isolation in the inspected model; warehousekeeper commercial-field exposure; unrestricted authenticated CSV export; broad non-Director ledger reads; reservation release without creator/current-assignee check; fulfilment/transfer/adjustment without warehouse assignment checks; no explicit impersonation exit route; and missing quote/seller/counterparty routes in the inspected server.
- These are specification-to-code gaps, not code changes. Existing test assertions were inspected only; no tests were run.
- Updated SPEC-009 scorecard: role/ownership/field-authorization workstream raised from 35% to 50% because route inventory and source-gap reconciliation are now documented; overall weighted estimate updated from 65.25% (65%) to 66.75% (67%). The score remains a specification drafting/readiness estimate, not implementation progress.
- Updated Master Specification section 17 to 67% and added section 18 indexing the authorization audit.
- Audit draft blob SHA: `620a60807da228fd3ff35fbbd8ac1de976434954`; post-write exact content verified.
- Scorecard blob SHA: `d6fb17fa3a0260a5537753a82520b2292f19a300`; post-write exact content verified.
- Master specification blob SHA: `4351663c1d8db88d96748fb250737aabae67799c`; post-write exact content verified.
- Document register blob SHA after final 67% status refresh: `4386d03127376522357cb9ad5bbe5a50d17d41ed`; post-write exact content verified.
- No application code, schema, production data or tests were changed/run. Implementation status remains NOT_VERIFIED and Master Specification v1.0 remains NOT APPROVED FOR IMPLEMENTATION.
- Final document register status refresh commit: `9bcb1d94f2860fe1e76ecbc07574ded3e8abf0d4`.


## CHG-2026-12-04-006 — SQLite data model source reconciliation

- Added docs/spec/NEXORA_DATA_MODEL_SOURCE_RECONCILIATION_DRAFT.md (SPEC-011), comparing target logical entities/invariants with migrations 0001–0008 and current store paths.
- Documented ten source-to-target gap groups: tenant isolation, product identity/lifecycle, stock constraints, reservation ownership/lifecycle, transfer/inbound decomposition, ledger immutability, absent quote/seller/counterparty/artifact entities, session/MFA persistence, exact money/FX and migration/index design.
- Updated scorecard data-model workstream from 55% to 65% based on inspected migration/store reconciliation; overall weighted estimate is 67.45/100, rounded to 67%. This is specification drafting/readiness only.
- Indexed the reconciliation in Master Specification section 19 and registered SPEC-011.
- Source snapshots: server/db.ts b2d40f178b86d065795de6ea1cd0bdc2c2c4cfd1; server/store.ts 600328ee5460f9e4b2f28efbacb556a3bb6accb8; shared/types.ts 67e517ecda43b548b92925e7b2078eecf9bc6f86.
- Post-write exact-content fetch verification: audit 41e34daa0087b40d83012da9ed852e360bfc714f; scorecard 608249945c2df6a42436944609a8a9b959995ed2; master specification 1fc55f9a559ae8c323ac15dfd85b6c56fe96deca. Register refreshed to include verified audit/scorecard blob SHAs.
- No code, database, customer data, migrations or tests changed/run. All implementation states remain NOT_VERIFIED; Master Specification v1.0 remains NOT APPROVED FOR IMPLEMENTATION.


## CHG-2026-12-04-007 — Current HTTP API source reconciliation

- Added docs/spec/NEXORA_API_SOURCE_RECONCILIATION_DRAFT.md (SPEC-012), comparing logical API contract with current Express routes, browser client and called store paths.
- Documented ten gap groups: tenant/object scope, cursor pagination, idempotency/concurrency, request validation, normalized errors/correlation, auth transport, export scope, missing commercial/session/MFA domains, state transitions and route/client contract drift.
- Updated scorecard API workstream from 55% to 65% based on source inspection; weighted overall estimate is 68.25/100, rounded to 68%. This is specification drafting/readiness only.
- Indexed the report in Master Specification section 20 and registered SPEC-012.
- Source snapshots: server.ts 86818ec2f210874361c64f55048c19b3d833da6e; src/api.ts 580367bc22b72976ca1f50526fb64acbb5416811; server/store.ts 600328ee5460f9e4b2f28efbacb556a3bb6accb8.
- Post-write exact-content fetch verification: API audit 92bddd697d9316f7f38154d61bccce3e1b477220; scorecard f054df59957fa587e7d2aaa581e432d6d96f83be; master specification f6735771a4971a5d890681322702c0ddceee3c57. Register refreshed to include verified audit/scorecard blob SHAs.
- No code, database, customer data, migrations or tests changed/run. All implementation states remain NOT_VERIFIED; Master Specification v1.0 remains NOT APPROVED FOR IMPLEMENTATION.


## CHG-2026-12-04-008 — Domain state-machine source reconciliation

- Added docs/spec/NEXORA_STATE_MACHINE_SOURCE_RECONCILIATION_DRAFT.md (SPEC-013), comparing target lifecycles with current reservation, transfer, stock adjustment, inbound review, CSV and product source paths.
- Recorded material gaps/conflicts: transfer cancellation restores source stock contrary to P1 physical-return semantics; quantity inputs are rounded; MAX(0,...) clamps can hide bucket/document mismatch; no partial reservation/transfer/receipt, full supplier shipment lifecycle, durable CSV confirmation, general idempotency or expected-version command contract.
- Raised domain state-machine workstream from 65% to 70% based on source reconciliation. Recalculated weighted score from the actual scorecard rows: 67.15/100, rounded to 67%.
- **Score correction:** prior CHG-006/CHG-007 prose and the interim chat estimate cited 67.45/68.25. Those figures did not match the weighted rows in the scorecard. This entry corrects the baseline to the verified row sum 66.75 before this update and 67.15 after the +0.40 state-machine workstream change. Current rounded score remains 67%.
- Indexed the reconciliation in Master Specification section 21 and registered SPEC-013.
- Source snapshots: server.ts 86818ec2f210874361c64f55048c19b3d833da6e; server/store.ts 600328ee5460f9e4b2f28efbacb556a3bb6accb8; shared/types.ts 67e517ecda43b548b92925e7b2078eecf9bc6f86; state-machine draft 55cfbe033ed807c6aa2ad5f4497806bd02224042.
- Post-write exact-content fetch verification: state-machine audit 802a0bd5e13abc483e4b5775686c2d3dc10ca82f; scorecard 1866a3bc69654d3ee02618784d096c3ffc7ddb81; master specification 79755f09e2dc4924cbc3543953f8789824d13c30. Register refreshed to include verified audit/scorecard blob SHAs.
- No code, database, customer data, migrations or tests changed/run. All implementation states remain NOT_VERIFIED; Master Specification v1.0 remains NOT APPROVED FOR IMPLEMENTATION.


## CHG-2026-12-04-009 — Acceptance criteria quality audit and stock scenario refinement

- Audited docs/spec/NEXORA_ACCEPTANCE_CRITERIA_CATALOGUE_DRAFT.md: 161 total entries (148 numbered + 13 family-level); all 148 numbered criteria previously used generic positive and negative test templates.
- Replaced generic positive/negative test paragraphs for AC-CR-STK-001 through AC-CR-STK-019 with criterion-specific scenarios, exact workflows, boundary cases and expected no-partial-write behavior.
- Added docs/spec/NEXORA_ACCEPTANCE_CRITERIA_QUALITY_AUDIT_DRAFT.md (SPEC-014). It records remaining 129 numbered criteria and 13 family-level criteria requiring refinement, plus parser-based 568-row crosswalk checks still pending.
- Recalibrated acceptance criteria workstream from 65% to 60%; weighted score is now 66.40/100, rounded to 66%. This is specification readiness only.
- Indexed work in Master Specification section 22 and registered SPEC-014.
- Post-write exact-content fetch verification: catalogue e14f78cc7f01b80df49903eb0d2794f29ccdf5d4; quality audit 29c83517f88fbe29daeb2a351c1b548908ea6c54; scorecard 71c4bf653a9b6e5e284f2d02bf1a4b876e5ea615; master specification a0e1ceb98a2bc5b31a0f8cf7b1a74968e54caec3. Register refreshed with verified artifact hashes.
- No code or database changed; no tests executed; all acceptance criteria remain NOT_VERIFIED.


## CHG-2026-12-04-010 — Clarify acceptance-readiness score reassessment

- Corrected the scorecard headline from 67% to 66% so it agrees with the weighted row total of 66.40/100.
- Explicitly documented that the movement from 67.15 to 66.40 is a quality reassessment, not lost work or a rollback: the acceptance-criteria workstream was reassessed from 65% to 60% after inspection found generic test templates across all 148 numbered criteria. Nineteen now have concrete scenarios; 129 remain.
- No completed audits, decisions, tracker rows or specification artifacts were removed or reverted.
- Scorecard post-write verified blob SHA: 2ff98b301ebb4dcbb98ce141410e98a62b57191e.
- No code or tests changed/run.


## CHG-2026-12-04-011 — Supplier inbound acceptance scenarios

- Replaced generic positive/negative templates for AC-CR-INB-001 through AC-CR-INB-012 with concrete supplier-inbound test scenarios.
- Coverage includes review/order/shipment separation, review lifecycle, supplier/product snapshots, dispatch confirmation, partial receipt, atomic bucket/ledger changes, idempotency and concurrency, discrepancies, source traceability, duplicate-source handling, role separation and supplier returns.
- Updated SPEC-014: 31 of 148 numbered criteria now have criterion-specific positive/negative scenarios (19 stock + 12 inbound); 117 numbered criteria and 13 family-level criteria remain. Corrected quantified audit table and coverage description.
- Updated scorecard evidence and Master Specification section 22. Overall score remains 66.40/100 (66%); this increment is not sufficient to change the conservative acceptance-workstream rating while most criteria and crosswalk validation remain open.
- Updated SPEC-014 register entry.
- Post-write exact-content fetch verification: catalogue 0883833711b84fd411cee24c70fac13df36be099; quality audit c03e7bbd81e4342941c3878e365bbd13e587da5c; scorecard 617e015205a7eeda9187b89e5340b5cc9c67c9c4; master specification dcd1886fe3f4d5d8d911bf668efd57f26ddebc53; register 939b1876b82549661e841b20716124ba291f36c2. Quality audit subsequently received a final limitations/next-sequence wording update; its final blob SHA is recorded in the document register. No code or tests changed/run.


## CHG-2026-12-04-012 — CSV and product lifecycle acceptance scenarios

- Replaced generic positive/negative templates for AC-CR-CSV-001 through AC-CR-CSV-010 and AC-CR-PRD-001 through AC-CR-PRD-012 with concrete, criterion-specific scenarios.
- CSV coverage: initial vs non-destructive update, deterministic product matching, duplicate/conflict preview, field/warehouse semantics, strict CSV parsing, preview-token integrity, atomic/idempotent batch, row-level audit, complete export/round-trip, formula injection and resource limits.
- Product coverage: stable identity, guarded archive/restore, referential integrity, immutable document snapshots, atomic version history, historical reconstruction, audit immutability, bulk operations, regression suite, deterministic tree order/performance, server pagination and classification preservation.
- Acceptance catalogue now has 53/148 numbered criteria with concrete positive/negative scenarios: 19 stock, 12 inbound, 10 CSV and 12 product. Remaining: 95 numbered criteria and 13 family-level criteria.
- Updated SPEC-014, scorecard, Master Specification section 22 and SPEC-014 Document Register entry. Overall weighted estimate remains 66.40/100 (66%); no score increase was applied.
- Post-write exact-content fetch verification: catalogue a6e255faf18a7ad96a53a3be4c8d77f72661c452; quality audit f194ffec0fd92b1339430814dd3e4a5cad21c723; scorecard b13e3c42f7cdfdc5f26c458620d302494c5f9501; master specification 19768272f406842a2efd0c7cf4d9c07134733f54; register 6c6cc81033540f2f5637ab9aa894bf43b3c29492; changelog entry fetched and confirmed at prior blob 2a1ec0862ad5a59e9410ee62754a05071f620718 before this verification line was added. Documentation only; no code or tests changed/run.


## CHG-2026-12-04-013 — Finance and quote acceptance scenarios

- Replaced generic positive/negative templates for AC-CR-FIN-001 through AC-CR-FIN-010 and AC-CR-QTE-001 through AC-CR-QTE-009 with concrete criterion-specific scenarios.
- Finance coverage: currency separation, decimal-safe arithmetic, common rounding policy, immutable FX revision snapshot, stale/fallback/history and refresh controls, override/approval, tax policy snapshots, discount policy, complete financial snapshot and regression vectors. Scenarios deliberately use approved policy fixtures; they do not invent tax rates, currency scales, FX freshness thresholds or override authority.
- Quote coverage: independent quote domain entity, seller registry, counterparty identity/history, structured product/custom lines, atomic numbering, server-side lifecycle and immutable revisions, transactional draft save/concurrency, explicit reservation command and document audit.
- Acceptance catalogue now has 72/148 numbered criteria with concrete positive/negative scenarios: 19 stock, 12 inbound, 10 CSV, 12 product, 10 finance and 9 quote. Remaining: 76 numbered criteria and 13 family-level criteria.
- Updated SPEC-014, scorecard, Master Specification section 22 and SPEC-014 Document Register entry. Overall weighted estimate remains 66.40/100 (66%); no score increase applied.
- Post-write exact-content fetch verification: catalogue 6061c755008ec80a14a02be71069de9a79cc8824; quality audit dd26c8382918a95c185e745c04d45a0215c267b4; scorecard 236cd9b8b7d7b9022291f14a0b4cba47b0f75046; master specification 31580cc69dd7f3f9bf7d95de04347ec5a2aa3a3d; register b34c81d1eae3dff143cea1e50b1d3e462a852330; this changelog entry was fetched and confirmed at blob 04ff338fd00b092167ade6b74f3c787b729f8f6b before this verification line was added. Documentation only; no code or tests changed/run.


## CHG-2026-12-04-014 — Recalibrated completion score after acceptance-criteria progress

- Corrected a stale scorecard assessment: the acceptance workstream had remained at 60% even after criterion-specific scenarios increased from 19 to 72 of 148 numbered criteria. The previous decision not to raise the workstream score was overly conservative and caused the headline progress to remain frozen.
- Acceptance criteria/source-crosswalk workstream raised from 60% to 70%. Rationale: 72/148 (48.6%) numbered criteria now have criterion-specific positive and negative scenarios across six families; 76 numbered criteria and 13 family-level criteria remain, and the 568-row crosswalk integrity audit is still pending. This is a documentation-quality assessment only, not test execution or implementation conformance.
- Weighted contribution increases by 1.50 points (15% workstream weight × 10 percentage-point increase). Overall estimate recalculated from 66.40 to 67.90/100, rounded from 66% to 68%.
- Corrected stale scorecard narrative (19/129) and next-sequence count (129 remaining) to 72/76; aligned Master Specification current score statements and refreshed Document Register.
- Post-write verification: scorecard fe09698b4c68150bde98269f92ac492079c2211b; master specification 7a9d16fcf855e48c30f4ae372644181216e9a501; register 0bfd7bed110ef255e82113a73c3773c1791ce9cd. This changelog entry is being finalized; exact final blob SHA will be recorded in the Document Register.
- No application code changed and no implementation tests were run.


## CHG-2026-12-04-015 — Document and access-control acceptance scenarios

- Replaced generic positive/negative templates for AC-CR-DOC-001 through AC-CR-DOC-014 and AC-CR-ACL-001 through AC-CR-ACL-012 with 26 criterion-specific positive and negative scenarios.
- Document coverage includes structured quote print form, immutable canonical PDF, checksums/metadata, template versioning/publication, deterministic rendering/localization/pagination, seller-owned branding assets, secure image upload, DOCX/XLSX derivatives, private storage and per-object authorization, atomic artifact publication, preview/download vs send events, concurrent configuration changes, backup/restore integrity and regression tests.
- ACL coverage includes stable actor/owner IDs, server-side authorization/IDOR, manager portfolio isolation, director oversight, seller allowlists, counterparty data minimization, warehouse least privilege, actor attribution, impersonation scope/exit, revision/artifact access, offboarding/reassignment and direct-API regression matrix.
- Acceptance catalogue now has 98/148 numbered criteria with concrete positive/negative scenarios: 19 stock, 12 inbound, 10 CSV, 12 product, 10 finance, 9 quote, 14 document and 12 ACL. Remaining: 50 numbered criteria and 13 family-level criteria.
- Raised acceptance-criteria workstream from 70% to 78% (+8 points); weighted overall estimate from 67.90 to 69.10/100, rounded 69% (+1.20 points). The 568-row crosswalk integrity audit remains pending.
- Updated SPEC-014, scorecard, Master Specification section 22 and Document Register. Documentation only; no application code changed and no implementation tests were run.
- Post-write exact-content fetch verification: catalogue f9348e04768d7f33974acb3e4d1b269dd40a77ab; quality audit ad4456e0cae8cad9711c37ee372ff85dbb4ab958; scorecard 1f4d1094c589e6ef51e83a104839bf7f03ee3a16; master specification 003fd743e1b45a2d8cb9a935cec951c672cd5f27; register d28e0a99d2172d8c5f043c259b31a9d756d26fcd; changelog entry fetched and confirmed at blob d2acbfd79d035352d637b5d3864d77efc8dc72e3 before this verification line was added. Documentation only; no application code changed and no implementation tests were run.


## CHG-2026-12-04-016 — Registry, operations and synchronization acceptance scenarios

- Replaced generic positive/negative templates for AC-CR-REG-001 through AC-CR-REG-012 (12), AC-CR-OPS-001 through AC-CR-OPS-012 (12) and AC-CR-SYNC-001 through AC-CR-SYNC-013 (13): 37 criterion-specific scenario pairs.
- Registry coverage: server-side ACL scope, compact DTOs, exact/text search, filters, stable pagination/sorting, ACL-scoped totals/facets, currency-safe aggregates, dashboard semantics, screen states, stale response protection and regression matrix.
- Operations coverage: WAL-consistent backup, retention/encryption, backup monitoring, restore/RPO/RTO, production topology, build/runtime contract, health/readiness/shutdown, migrations, release smoke gates, structured diagnostics, network/abuse boundaries and recovery drills.
- Synchronization coverage: mutation result vs refresh, snapshot freshness, stale response generations, session-generation isolation, submitting/double-submit, unknown mutation outcome, conflict refresh, API error states, concurrency tests, modal accessibility, clipboard feedback, screen states and bounded bootstrap.
- Acceptance catalogue now has 135/148 numbered criteria with concrete positive/negative scenarios (91.2%); 13 numbered criteria and 13 family-level criteria remain. The parser-based 568-row crosswalk audit remains pending.
- Acceptance workstream score raised from 78% to 88%; weighted overall readiness recalculated from 69.10 to 70.60/100 (rounded 71%). Documentation-quality estimate only; all criteria remain NOT_VERIFIED. No application tests were run and no code changed.
- Post-write exact-content verification: catalogue ab9f42f50b5571784ac65e90b3832d1592167c79; quality audit 7dd91564d3116fb6e475f654e3d74741e09a067b; scorecard da65c6da143b991e6211be2afb49975b511ee951; master 2d9b2a218aacd0065f64b8cc31e926a798c7edb0; register c56f10c09177250f9fac09923ca40ffe705b3a30.

- Follow-up consistency correction for CHG-016: narrowed the remaining generic-template list to AC-CR-SEC-001–010 and AC-CR-AUDIT-001–003; refreshed scorecard narrative and register hashes. No change to counts or score.


## CHG-2026-12-04-017 — Security/audit scenarios and 568-row mapping audit

- Replaced generic test templates for AC-CR-SEC-001–010 and AC-CR-AUDIT-001–003: 13 criterion-specific positive/negative scenario pairs. All 148/148 numbered criteria now have detailed scenarios across 13 families.
- Parsed tracker with RFC 4180-compliant CSV handling: 568 data rows and 568 unique NEXORA-REQ keys.
- Crosswalk structural review: 568 Markdown table data rows, 568 unique source keys, zero duplicate keys, zero missing acceptance mappings and zero unknown AC IDs. Thirty rows map only to family-level criteria and require semantic disposition; family fallback criteria remain generic.
- Format defect: file path ends in .csv but content is a Markdown pipe table. Do not describe it as CSV or silently parse as CSV; normalize format/path and document register references before closure.
- No tests run; all 148 criteria remain NOT_VERIFIED; no code or implementation status changed. Acceptance workstream remains 88% and overall score remains 70.60/100 (71% rounded) because family mapping and format closure are outstanding.
- Post-write verification: catalogue d77fb82ce39e9281edd18052d53224785394f430; quality audit 52b0c9214ac6f3c70e4cf5158918382e1781c316; master ea5f0e1b136948c3e1d67ebbc39c172c2fef66e8; scorecard dd6ffa8bef87164e48e718a56a7b49d019fee620; register 427ba0900da7f276c79cdefd9346d05c9cbc602b.

- Batch 017 follow-up consistency correction: Master Specification section 22 and Scorecard now explicitly state 148/148 numbered criteria detailed, 13 family-level fallbacks and 30 family-only mappings open, and the .csv/Markdown crosswalk format mismatch. Scorecard remains 70.60/100; no implementation evidence or test status was changed. Final master SHA b13a9663243ba1eca1d93d93a00bd42e0970b880; scorecard SHA 7c2f3a6c96f30bbac14fd102a57e531576d9c20d; register SHA 4175986202ca8bccd92cd43e65f9fa4b8d647b1b.

- Final scorecard consistency check: corrected stale Batch 016 narrative to reflect 148/148 detailed numbered criteria and completed structural 568-row audit; score remains 70.60/100. Updated Document Register scorecard SHA to 0189f7c1c76e8a4664bd957e1d9acf88681b1312; latest register SHA c44493c3c348641588bcb80201781f4343d0e231.


## CHG-2026-12-04-018 — Semantic disposition of family-only source mappings

- Reviewed all 30 rows previously mapped only to generic family criteria. Replaced those mappings with specific numbered acceptance criteria, preserving source working keys and implementation status.
- Confirmed all 568 source rows now map to one or more numbered criteria; all 148 numbered criteria are referenced; zero family-only mappings and zero orphan numbered criteria remain.
- Deprecated all 13 generic family-level fallback entries for traceability (retained only for backward compatibility); no active crosswalk row references them.
- Normalized crosswalk filename/content: created and exact-content verified `docs/history/NEXORA_SOURCE_TO_ACCEPTANCE_CROSSWALK.md`, then deleted the mislabeled `.csv` file after verifying replacement.
- No code changed and no application tests run. All implementation statuses remain NOT_VERIFIED. Acceptance workstream remains 88% pending executable test inventory and final cross-domain reconciliation; overall score remains 70.60/100 (71% rounded).
- Post-write verified SHAs: crosswalk f32f9cdfdd1e9d3a5f8bf99f7ab0d01c0c6c4865; catalogue b43fe2b848db44ca5771b83e90b18291625699fe; audit bacd985fe3eea762782e93c16b9ca92f203c6f60; master 3a06aacf70057b6a9fd1e1652a1bbc66dc4a2461; register 7e4975aae2d0abf53fa4a01001ba1a7894c3c8ef.

- CHG-018 follow-up: all 13 family-level fallback entries are now explicitly marked DEPRECATED_FOR_TRACEABILITY / NOT_APPLICABLE (no active crosswalk rows reference them); acceptance audit next steps updated. Final catalogue SHA 7b9ecec64f7f4f43e95f629d46013531b713d9ee; audit SHA 1c1e49e297dc99c19b27cb7ce13f04b15cc28865; register SHA f3d847ed255e140094adfbac75b76cd9174325ab. No score or implementation status changed.


## CHG-2026-12-04-019 — Executable acceptance test inventory created

- Created `docs/spec/NEXORA_EXECUTABLE_TEST_INVENTORY_DRAFT.md` with 148 primary test IDs (NEXORA-AT-001–148), one per numbered acceptance criterion.
- Each row carries family, criterion title, criterion-specific positive/negative scenario, and explicit TBD fixture, runner/environment and evidence fields.
- All 148 statuses are NOT_DESIGNED; no tests were executed and no PASS/FAIL evidence is claimed. Child tests remain required for role/action matrices, endpoints, concurrency and fault-injection where applicable.
- Master Specification section 23 and Document Register SPEC-015 updated. No application code changed; implementation statuses remain NOT_VERIFIED; overall score remains 70.60/100 (71% rounded).
- Post-write verified SHAs: inventory 27cbe4c87dca8d20fe1cb56f6ec11caf2c6cc441; master 3edea9c8f17958b3237b1a4f8c639b06740d5c7e; register 3e352938bd1c1c4bcb470d58ddc2a72fa2ce0c32.


## CHG-2026-12-04-020 — Deterministic test fixture blueprint

- Created `docs/spec/NEXORA_TEST_DATA_FIXTURE_BLUEPRINT_DRAFT.md` (SPEC-016): synthetic identity/tenant, role, warehouse, product, stock, reservation, transfer, inbound, commercial, import, security and operations fixtures.
- Defined fixed-clock/stable-ID/isolated-database execution contract, current-source aliases versus target-only entities, quantity invariants and finance oracle requirements; unresolved tax/rounding/legal/retention/operations values remain explicit TBD.
- Updated all 148 SPEC-015 inventory rows with family-relevant SPEC-016 fixture set references. Scenario-specific overlays, harness, runner/environment and evidence remain TBD; all statuses remain NOT_DESIGNED.
- Master Specification section 24 and Document Register SPEC-016 updated. No code changed; no tests run; overall score remains 70.60/100 (71% rounded).
- Post-write verified SHAs: fixture blueprint d5280c54a9a0556e5a12a3d45ed4fac2481d8282; inventory c014dc9dbdc35510e6d5b028ba5205376de351ae; master 255e7d041d80db7a49a028ebaac89312a7676757; register 4dd8394b50f595f682897ed85c6073680cef1dee.


## CHG-2026-12-04-021 — Test harness architecture and gap analysis

- Source-inspected `package.json`, `server/store.test.ts`, `server/auth.integration.test.ts`, `server/db.ts` and `server.ts` without running tests.
- Created `docs/spec/NEXORA_TEST_HARNESS_GAP_ANALYSIS_DRAFT.md` (SPEC-017), documenting existing temporary SQLite and spawned HTTP test-server foundations, current npm test chain, limitations and 12 explicit harness gaps HG-01–HG-12.
- Defined target harness requirements H-01–H-09: environment isolation, migrations, fixed clock/IDs, fixture loader, HTTP authorization, multi-process concurrency/idempotency, fault injection, independent finance oracle and evidence reporting. Browser and operations layers also specified.
- Master Specification section 25 and Document Register SPEC-017 updated. Static inspection only; no tests run, no code changed, implementation statuses remain NOT_VERIFIED and overall score remains 70.60/100 (71% rounded).
- Post-write verified SHAs: harness analysis 40b13bf43eca6527e698b9fb0c84f589a59a33bc; master 7b86925c42b357e41a6f0191f4f68ab5d8058590; register c8c49e0dfda469ed605b58ba82fbd24d93159c20.


## CHG-2026-12-04-022 — Evidence-based score reassessment

- Corrected the stale scorecard narrative and recalculated all weighted rows using the original weights.
- Acceptance criteria/source crosswalk: 88% → 92% (+0.60 weighted points), reflecting 568/568 semantic mappings closed, 13 family fallbacks deprecated, 148/148 numbered scenarios, a 148-row test inventory and family-linked deterministic fixture blueprint. Runner, exact assertions, scenario overlays and evidence ownership remain open.
- Final verification: 10% → 15% (+0.15 weighted points), reflecting registered inventory, fixture blueprint and source-inspected harness gap analysis. Full cross-document consistency and approval remain open.
- Overall: 70.60 → **71.35/100** (+0.75); 71.4% to one decimal (71% rounded to whole percent). Other workstream scores unchanged.
- No code changed; no tests run; all 148 tests remain NOT_DESIGNED and implementation remains NOT_VERIFIED.
- Post-write verified SHAs: scorecard 9f8a280490ceb01786a42121321169774901cfe7; master d90de8a1b375dfbd68c39067b66ab1e4b59eadd0; register fb720cfdbb1d434d9968aefdaece1062d8a029f7.


## CHG-2026-12-04-023 — Weighted score arithmetic correction

- Independent summation of all 11 weighted scorecard rows found the previously published total 70.60 was inconsistent with the row values. The prior-row values sum to 72.10.
- The documented acceptance (+0.60) and final verification (+0.15) changes produce a corrected current total of **72.85/100** (72.9% to one decimal; 73% rounded).
- No workstream weights or other scores changed in this correction. This fixes an arithmetic/reporting error; it is not additional project progress and does not imply implementation or test completion.
- Updated scorecard, Master Specification and Document Register. Post-write verified SHAs: scorecard 66cb7ab30f91e2430f95ebc716c055c3ebe1fdfe; master 1015a80883e87c9bd64a3588a218eaa4f0876a70; register 74c577c32e395185bf65e57348a20b92067bc11d.


## CHG-2026-12-04-024 — Scorecard narrative consistency correction

- Removed obsolete narrative statements that still described the 30 family-only mappings and crosswalk-format mismatch as open after their verified closure.
- Corrected the scorecard's historic calculation explanation: the former 70.60 published figure did not equal the weighted row sum; the earlier row sum was 72.10 and the current row sum is 72.85. Current display is 72.9% (73% whole-percent rounded).
- No score components changed in this cleanup; no implementation or test status changed.
- Post-write verified scorecard SHA 8865c2b404a7bcf773e7f7c6502b25e27644a28a; register SHA 020c3590866190aee2608963f665855aa5d74cda.


## CHG-2026-12-04-025 — Consolidated role, object and field authorization baseline

- Advanced SPEC-003 Role × Resource × Action Permission Matrix from draft 0.1 to v0.2.
- Replaced ambiguous access TBDs with conservative deny-by-default baselines where existing approved decisions support them: Director-only product master writes and stock adjustments; Manager counterparty create/reuse and own/currently assigned quote scope; Warehousekeeper physical workflow only, with no quote/commercial access or reservation policy release/extension.
- Added normative evaluation order, tenant/object/assignment/warehouse scoping, field classifications/projections, command-specific rules, export/audit boundaries and required negative-test dimensions.
- Integrated the authorization contract into Master Specification section 27 and clarified section 3. Legal/jurisdictional/retention/expiry/impersonation parameters remain explicit TBDs and do not grant access.
- Documentation only. No code changed, no tests run, and no implementation status was raised.
- Post-write exact-content verification: SPEC-003 bd98cf53d3395830b46a64af741bcc37654c78f4; Master Specification fd8a68ab22b319cc82874ac61504f33fd6dc452b; Document Register 7e0b0f735427144278cda3e6794c60129c25947d.


## CHG-2026-12-04-026 — Authorization workstream score reassessment

- Raised role/ownership/field authorization from 50% to 65% after SPEC-003 v0.2 and Master Specification section 27 established the normative role/object/warehouse/field contract, command restrictions, export/audit boundaries and test dimensions.
- Weighted contribution: +1.50 points (15 percentage points × 10% weight). Other workstream scores unchanged. Overall drafting/readiness score: 72.85 → **74.35/100 (74.4%; 74% rounded)**.
- Endpoint-by-endpoint enforcement mapping, remaining legal/operational TBDs and executable tests remain open. No code changed; no tests run; implementation status remains NOT_VERIFIED.
- Post-write exact-content verification: scorecard 44d2aecca770264bcb37be06e2497fc46f62fc89; Master Specification 71568ed72a50db30400961d679a9cf4ff0867ab3; Document Register e0d1df7925801caeeaa3ce2c67c234ce9ee5920b.


## CHG-2026-12-04-027 — API contract v0.2 and score reassessment

- Advanced SPEC-006 from logical draft 0.1 to target contract v0.2: target API versioning/canonical representations; endpoint catalogue across core domains; standard request/response/error contract; ACL-bound cursor and snapshot rules; durable operation identity, payload hashing, idempotency and optimistic concurrency; durable CSV preview/jobs; scoped export/artifact grants; OpenAPI 3.1 and server/client parity gates.
- Updated SPEC-012 to map API-01–API-10 source gaps to the new target provisions. Current-source findings remain unchanged; no claim of implementation was added.
- Integrated the target API contract into Master Specification section 28. Updated Document Register and scorecard.
- API contract score: 65% → 75% (+0.80 weighted points). Overall: 74.35 → **75.15/100 (75.2%; 75% rounded)**. Remaining gaps include exact schemas/OpenAPI, NS-233, operational limits/retention, endpoint enforcement mapping and executable tests.
- Documentation only. No code changed, no tests run, implementation status remains NOT_VERIFIED.
- Post-write exact-content verification: API contract v0.2 `9262ca0780712f53f20f7806d42727de89e6776d`; API reconciliation v0.2 `21d8f203a376e51ca3e865c124372054be7bbce7`; Master Specification `0d62b97cdda32288c8af2e3ef02f2d4580a000db`; scorecard `696aa14e3546943b57a55a8bee3c756778f60e89`. Document Register refreshed after these writes; see its current self-reference and SPEC/CTRL entries.


## CHG-2026-12-05-028 — Logical data model v0.2 and score reassessment

- Advanced SPEC-007 to v0.2 with tenant-consistent composite references and membership model; normalized counterparty/seller/legal/contact/bank data; immutable quote revisions, lines and artifacts; stock/reservation/transfer/inbound aggregate decomposition; exact money/FX representation; append-only audit and stock ledger; FK/CHECK/unique/index/trigger rules; atomic transaction/idempotency persistence; and a physical schema/migration acceptance checklist.
- Updated SPEC-011 v0.2 to map all DATA-01–DATA-10 source gaps to target provisions while preserving current-source findings and explicit implementation limits.
- Integrated the target model into Master Specification section 29 and corrected its weighted score summary. Updated scorecard and Document Register.
- Data model score: 65% → 75% (+0.70 weighted points). Overall: 75.15 → **75.85/100 (75.9%; 76% rounded)**. Remaining work: exact DDL, tenant cardinality, legal/finance/retention inputs, SQLite compatibility, source data map, migration rehearsal and executable integrity/concurrency evidence.
- Documentation only. No code, DB, migration or tests changed/run; implementation remains NOT_VERIFIED.
- Post-write exact-content verification: SPEC-007 v0.2 `b539a0244d6e261f3d75c906dd46f93e8a9f005e`; SPEC-011 v0.2 `562e6b361017154547b3a5d6858b268f433727fa`; Master Specification `076cc68137f9df1c59c02f4ff8acbb98605b4971`; scorecard `47f7eef485c776328cbbeaa778dff798ba097cf0`. Document Register refreshed after dependent writes.


## CHG-2026-12-05-029 — Control-register integrity correction

- Re-fetched the live Master Specification, state-machine draft, document register and changelog from the default branch after identifying stale register metadata.
- Corrected the SPEC-001 Master Specification blob SHA and scope description; corrected SPEC-003 crosswalk path and its obsolete statement that family-only mappings still require refinement; corrected SPEC-005 path/description and refreshed the register snapshot date.
- SPEC-003's current blob SHA was not re-fetched in this repair pass and is explicitly marked as not re-fetched rather than presenting an unverified SHA as current. It must be refreshed during the final register reconciliation.
- This is a documentation-control correction only. No source code, database, migrations or tests were changed/run. No completion score increase is claimed.


## CHG-2026-12-05-030 — Domain state-machine contract v0.2

- Replaced the abbreviated lifecycle outline with a normative command/state contract covering product availability/archive, line-level reservation quantities, transfer approval/dispatch/receipt/return/discrepancy, supplier shipment/receipt, controlled stock adjustments and stocktake, quote revision/assignment, durable CSV import and append-only audit.
- Added explicit quantity conservation equations, state derivation rules, operationId/payload-hash replay behavior, expectedVersion concurrency, transaction atomicity and hard rejection of rounding/clamping as invariant repair.
- Carried approved P1/P2/P3, C24–C29 and S7–S9 policy into the lifecycle contract; left NS-385, retention, finance, topology and operational limits as explicit TBDs.
- Updated SPEC-013 with a six-group source-to-target reconciliation matrix and acceptance evidence requirements. Updated Master Specification section 30 and Document Register. Post-write exact-content verified blob SHAs: SPEC-005 `12726b7c27c4678a2a29103bbc4dcc9ecbf5ac0a`; SPEC-013 `069333b26afd4e64367f9529a2afd852ecb13039`; Master Specification `ffbf459ce547a155e494d94a4c9f8b4dd6965cf6`; Document Register `9d7f45b9ac594fde29fa5470640889925730850c`.
- This is documentation-only. No code, database, migration, build or test was changed/run. Implementation remains NOT_VERIFIED. No score increase is claimed.


## CHG-2026-12-05-031 — Security and session architecture v0.2

- Expanded SPEC-008 to cover approved S1–S6 policy, password minimum/history, compromised-password screening, mandatory Director TOTP MFA, single-use recovery codes, session inventory/revocation, 30-minute idle and seven-day absolute expiry, credential redaction, impersonation dual identity, CSRF/browser transport and security acceptance cases.
- Kept NS-233 and NS-473 as owner decisions; NS-258, NS-053/218, NS-025/048/266, key custody and reset parameters remain open gates.
- Created SPEC-018 with 12 source-to-target security gap groups based on the existing source-inspection baseline; test sources were not executed.
- Added Master Specification section 31 and updated Document Register and scorecard. Security workstream 55%→65%, +0.50 weighted points; total 75.85→76.35.
- Documentation only. No source code, DB, migration, build, test or deployment changed/run; implementation remains NOT_VERIFIED.
- Exact post-write verified blob SHAs: SPEC-008 4941f58ca517fc3ef982f5e9f0247dc9082873cf; SPEC-018 c7f32f455be32c317159ca9bdec9b3c337ab6095; Master Specification 93d01cc5163d3945ab500c8b4790b26f4e851696; Scorecard 740c7c5a9d8d3fe9abf4456f8d88478b38194588; Document Register b2b9fd4148c52d6f993b7a9389fc21f4b7fc665c.
## CHG-2026-12-05-032 — Authorization matrix and Master Spec enforcement consolidation

- Updated SPEC-004 (docs/spec/NEXORA_ROLE_PERMISSION_MATRIX_DRAFT.md) to v0.3. Consolidated the existing role/resource/action matrix with a route-to-policy crosswalk for the inspected legacy endpoints and future NEXORA domains; fixed the deny-by-default predicate, transactional re-authorization, field projection, current-assignee behavior, warehouse scope, separate export/artifact grants and release-blocking negative test dimensions.
- Updated SPEC-001 (docs/history/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md) with section 32. It distinguishes target authorization policy from the source-inspected current implementation and explicitly carries the eight SPEC-010 source gaps as NOT_VERIFIED/release blockers for affected capabilities.
- No new document was created. Existing SPEC-010 remains the source evidence; its findings were not represented as fixed. No scorecard increase was applied because this package consolidated design/enforcement mapping and did not verify implementation or execute tests.
- Post-write exact-content verification: SPEC-004 blob SHA be62b6e35b5942ddb56565e584b14d64a4a0eeb5; SPEC-001 blob SHA 6f4b0d21326918730102bab3879809e85886142c; Document Register rows refreshed and post-write fetched.
- Implementation boundary: documentation only. No source code, database, migration, tests, build or deployment were changed/run. Master Spec v1.0 remains WORKING DRAFT / NOT APPROVED FOR IMPLEMENTATION; implementation remains NOT_VERIFIED.
## CHG-2026-12-05-033 — API and persistence consistency reconciliation

- Updated SPEC-006 (docs/spec/NEXORA_API_CONTRACT_DRAFT.md): clarified /api/v1 as the sole target version root while unversioned /api remains legacy; reconciled quantity representation (integer base units by default, explicit exact fractional UOM only); made operationId mandatory for every externally retriable side-effect and critical business/job command; clarified expectedVersion/If-Match.
- Updated SPEC-007 (docs/spec/NEXORA_DATA_MODEL_DRAFT.md): separated global User from tenant Membership; bound sessions and tenant-scoped actors to Membership; separated immutable reservation creator from current responsible membership; added explicit transfer return operation and return quantity to conserve dispatched stock; made tenant-unique quote root number explicit; aligned quantity precision and idempotency scope.
- Updated SPEC-001 Master Specification with section 33, recording the reconciled cross-document contract and explicitly preserving unresolved finance/legal/retention/physical-schema/operations parameters as TBD.
- No implementation status was promoted and no scorecard increase was applied. Current-source reconciliations SPEC-011/SPEC-012 remain authoritative; no code, DDL, migrations, tests, build or deployment were changed/run.
- Exact post-write blob SHAs: SPEC-006 5998e3235837f54f27cd99882be4968883be4e77; SPEC-007 045bbd8548cdf41b2aa788e6c000e9b1e727264d; SPEC-001 77d9f22e65ebaea2ac3e8903ec5054b95be5bc06. Each file was fetched after its write.
- Master Spec remains WORKING DRAFT / NOT APPROVED FOR IMPLEMENTATION. No implementation work is authorized before formal v1.0 approval.
## CHG-2026-12-05-034 — Residual decision classification and safe MVP defaults

- Updated the existing open-decision backlog (CTRL-003) with a row-level disposition: seven items closed at MVP policy/design level (NS-266, NS-368, NS-391, NS-435, NS-426, NS-430, NS-462); safe deny/hold defaults for NS-385/473/233/025/048; and external/legal/operational evidence requirements for NS-344/424/425, NS-053/218, NS-181/184 and NS-258.
- Updated Master Specification section 34 to distinguish normative requirements completeness from owner approval, legal review, hosting decisions and measured operating limits. Source tracker review_status values were not changed; no owner vote or implementation proof was fabricated.
- No scorecard increase was applied. No code, DDL, migration, tests, build or deployment were changed/run.
- Post-write exact-content verification: CTRL-003 blob SHA 91543755865d22ba3ded96299781f431994993c0; SPEC-001 blob SHA 1f8c92065f27ac1acda3ebb845621401463a5dea.
- Remaining values are explicit release/approval gates, not grounds for inventing legal, security or performance parameters. Master Spec remains a draft pending formal owner approval.
## CHG-2026-12-05-035 — Master Spec final-assembly cleanup and scorecard reconciliation

- Updated Master Spec sections 9–10 to remove stale TBD/unfinished-work lists and distinguish completed foundations from remaining approval-package tasks. Corrected the role-matrix artifact reference to SPEC-004 v0.3, updated API/data-model references to v0.3 and corrected the embedded score from 75.85 to the authoritative 76.35/100.
- Updated the scorecard narrative to 76.35/100 throughout, corrected stale workstream descriptions and residual-row language, and moved G10 to IN PROGRESS. The weighted workstream values and total were not changed; no new progress points were claimed.
- Remaining deliverables are now final consistency/control-record reconciliation, exact test overlays/evidence planning, explicit owner/legal/operational gates and final v1.0 approval. Tests and implementation remain prohibited until formal approval.
- Post-write verification: Master Spec blob SHA 71cea23274a450a325a29563813c375f9a831ea0; scorecard blob SHA c5022f8746ae72dc6c8ca3f69bfc3aa6907ab471. Both were fetched after update.
- No code, DDL, migrations, tests, build or deployment were changed/run. Score remains specification readiness only; implementation remains NOT_VERIFIED.
## CHG-2026-12-05-036 — Crosswalk path and superseded acceptance-history cleanup

- Confirmed the canonical crosswalk is `docs/history/NEXORA_SOURCE_TO_ACCEPTANCE_CROSSWALK.md` (Markdown pipe table); the old `.csv` path is absent. Refreshed SPEC-003 in the Document Register to the actual Markdown path and current blob SHA.
- Replaced duplicated and contradictory historical acceptance-quality paragraphs in Master Spec section 22 with one current verified statement: 568/568 source rows mapped to numbered criteria; zero family-only mappings, duplicate keys, unknown/missing IDs or orphan criteria; 13 family fallbacks deprecated/unused; all 148 criteria remain NOT_VERIFIED and no tests were run.
- Corrected stale historical source-audit score language by explicitly marking earlier API/data-model/authorization/state-machine scores as historical snapshots superseded by the current scorecard. Master Spec references now distinguish current status from history.
- Post-write verification: Master Spec blob SHA 3c3c1f6700d50c9c8abbe4595611b9d63c3b0234; crosswalk blob SHA f32f9cdfdd1e9d3a5f8bf99f7ab0d01c0c6c4865; Document Register blob SHA 378790ea27adb6da0d1ccb21962e2ce5e7abe158. All were fetched after the corresponding update/read.
- No source code, data, migrations, tests, build or deployment were changed/run. Traceability closure remains distinct from implementation verification.
## CHG-2026-12-05-037 — Full Document Register path and SHA audit

- Parsed all 15 artifact/control paths in the Document Register and fetched each from the repository. All 15 registered paths exist. One stale artifact SHA was found: SPEC-002 acceptance catalogue; its register row is now refreshed to the current blob SHA and its description reflects 148 numbered criteria with criterion-specific scenarios and 13 deprecated/unused family fallbacks.
- CTRL-002 is the register's intentional self-reference and is marked as such; all other registered file SHAs were compared to fresh fetches.
- SPEC-003 crosswalk path is confirmed as the existing Markdown file `docs/history/NEXORA_SOURCE_TO_ACCEPTANCE_CROSSWALK.md`; no `.csv` file exists at the old path.
- No source code, data, migrations, tests, build or deployment were changed/run. This is control-register integrity verification only.
## CHG-2026-12-05-038 — Authorization reference and source-reconciliation version alignment

- Corrected the API contract's route catalogue to require SPEC-004 authorization (SPEC-003 is the source-to-acceptance crosswalk, not the role matrix).
- Updated SPEC-012 to reference API contract v0.3 and SPEC-004 authorization; updated SPEC-011 to reference data model v0.3 and SPEC-004 as the authorization baseline.
- Post-write verification: SPEC-006 blob SHA 1f673fa68cb628087ec7a05d52dda2fb32bee897; SPEC-012 blob SHA d5c5ec6c053ab76fd60557826dfa734a72218a42; SPEC-011 blob SHA 59cd28ad80ce23397e27e3909750e1f315b3e3a6.
- Documentation-only correction. No code, database, migrations, tests, build or deployment changed/run.
## CHG-2026-12-05-039 — Document Register normalization and complete artifact inventory

- Rebuilt the Document Register as one normalized 21-row table (SPEC-001–018 and CTRL-001–003), removing duplicated entries and malformed row fragments introduced during the prior incremental SHA refresh.
- Re-fetched all 18 specification artifacts and both external control files before rebuilding. All registered artifact paths exist. The register now carries current verified SHAs, including refreshed SPEC-002 and SPEC-015; CTRL-002 is explicitly identified as a self-reference.
- Updated SPEC-006, SPEC-011 and SPEC-012 register rows to their current reconciled versions. Governing source review records remain listed separately and are not misrepresented as specification artifacts.
- Post-write exact-content verification of the normalized register succeeded; blob SHA at that verification: f3306407643b122eee8fcf632ad12f90ce6ca8cf.
- No application code, data, migrations, tests, build or deployment were changed/run.
## CHG-2026-12-05-040 — Tenant-scoped actor identity made explicit in logical model

- Refined SPEC-007 actor-reference fields so reservation creator, transfer requester/approver, product version actor, supplier shipment/receipt actor, stock ledger actor, counterparty version actor, quote revision/event actor, artifact creator, import actor and transfer-return actor explicitly reference tenant Membership rather than ambiguous bare actor IDs.
- This makes the entity dictionary consistent with the global User / tenant Membership separation and the Master Spec authorization predicate. No lifecycle or owner policy changed.
- Post-write verification: SPEC-007 blob SHA 93cacd669a4e2ba5e68ba151073cfbf4666c6fb4.
- Documentation-only. No DDL, code, data, migrations, tests, build or deployment were changed/run.
## CHG-2026-12-05-041 — Primary-source reconciliation and Master Spec approval-gate consolidation

- Revalidated the 568-row tracker with an RFC4180 CSV parser: 547 `SEMANTIC_REVIEWED`, 1 `REVIEW_COMPLETE`, 20 `OWNER_DECISION_REQUIRED`. The 20 open rows match the backlog exactly by review number and legacy NS ID; no tracker status was changed.
- Reconciled Phase 5 with the current tracker snapshot and appended exact 20-row residual classification. Updated the owner decision register header so it no longer presents the approved decision sets as a draft awaiting blanket approval; historic introductory counts remain explicitly historical.
- Corrected the crosswalk integrity summary: 568/568 source rows map to numbered criteria; all 148 numbered criteria are mapped; zero family-only mappings, unknown IDs, orphan criteria or duplicate source keys; 13 family-level compatibility fallbacks are deprecated/unused.
- Independently counted 148 unique numbered criteria, each with positive and negative scenarios; SPEC-015 has 148 unique primary test rows and all 148 remain `NOT_DESIGNED`.
- Consolidated Master Spec §§2–11 with the current `/api/v1` contract, exact acceptance ID format, seller selection guard, 10 hard completion gates and explicit definition of done. Historical sections are marked non-normative where superseded by current sections. The overall score remains 76.35/100; no score increase claimed.
- Post-write blob SHAs: Master Spec `8f2b269bdaec566e44761331bd89ff60be7ffc85`; crosswalk `30de89d9ed7482b20769f5c19917e236af4ca880`; Phase 5 `da380ccf07ed9ede2344a59ad3552c3b85902419`; Owner Decision Register `b15744fcde089b8ddc2d6642a9a72ef81c97cee1`.
- No application code, database, migrations, tests, build or deployment were changed/run. Implementation remains `NOT_VERIFIED`; test execution remains prohibited pending formal v1.0 approval.
## CHG-2026-12-05-042 — Final acceptance traceability and test-inventory cross-check

- Cross-checked the 148 catalogue criteria against SPEC-015: 148 unique criterion IDs in the catalogue, 148 unique primary test rows, exact one-to-one coverage, no missing or unknown criterion IDs. Each numbered criterion has both a positive and negative scenario.
- Confirmed all 148 primary test rows remain `NOT_DESIGNED`; no PASS/FAIL implementation claim was inferred. Fixture blueprint defines 10/10 fixture families; harness remains not implemented and test execution remains not run.
- Aligned Master Spec sections 27 and 28 dates with the current SPEC-004 v0.3 and SPEC-006 v0.3 contracts. No score increase claimed; total remains 76.35/100.
- Post-write verification: Master Spec blob SHA `53ea3c329e627d5b24f6911beb5fa1e7510ee22e`.
- No code, DB, migrations, tests, build or deployment were changed/run.


## CHG-2026-12-05-043 — Security residuals translated into concrete technical proposals

- Expanded SPEC-008 to v0.3 with a recommended explicit impersonation exit requiring fresh Director password + TOTP, atomic closure/session rotation, and a tamper-evident audit model using canonical events, hash chains and independently administered signed checkpoints.
- Updated SPEC-018 to v0.2 with a proposal/approval/evidence matrix for NS-233, NS-473, NS-025 and NS-048. Added positive and negative target acceptance overlays without claiming executable tests.
- Added corresponding non-normative proposal dispositions to the existing open-decision backlog and Master Spec §35. Owner approval, legal retention, independent checkpoint custody, key management, deployment topology and operational cadence remain open; source tracker statuses were not changed.
- No score increase claimed. No code, DDL, migrations, tests, build or deployment were changed/run. Master Spec remains WORKING DRAFT / NOT APPROVED FOR IMPLEMENTATION.
- Exact post-write content verification and SHA refresh are recorded in the Document Register.


## CHG-2026-12-05-044 — Full acceptance test design mapping (148/148)

- Upgraded SPEC-015 to v0.2. Every one of the 148 primary test rows now has a named fixture bundle, deterministic scenario-overlay key, required test layer, family-specific persisted-state oracle and unique evidence-manifest path. Existing criterion-specific positive/negative scenarios remain authoritative.
- Added a complete per-family oracle matrix covering stock conservation, inbound reconciliation, CSV preview/job idempotency, product lifecycle, decimal finance, quote/revision snapshots, document artifact integrity, ACL zero-side-effect denial, master-data controls, operational recovery, client synchronization, security and audit verification.
- Added a per-run evidence manifest contract and strict PASS/FAIL/BLOCKED rules. All 148 rows are now DESIGN_COMPLETE_BLOCKED; no test is marked READY/PASS and no test was run.
- Updated SPEC-016 with concrete per-family fixture overlays and isolation/concurrency/fault-injection/privacy invariants.
- Updated Master Spec §36 to make design completeness and execution prohibition explicit.
- Verified post-write content and refreshed Document Register. No source code, DB, migrations, harness, tests, build or deployment were changed/run. No score increase claimed; total remains 76.35/100.


## CHG-2026-12-05-045 — HTTP status and stable error-code oracle

- Extended SPEC-015 with the exact shared HTTP status/error-code mapping from SPEC-006 v0.3, including safe 404 concealment, 409 conflict classes, 422 domain violations, 429 Retry-After and 500/503 safe envelopes.
- Added a rule that every negative subcase asserts its own status/code and zero forbidden persisted side effects. Endpoint-specific classifications not yet defined remain BLOCKED rather than guessed.
- Bound this response oracle into Master Spec §36.1. No test was run and no code/harness was changed.


## CHG-2026-12-05-046 — Fixture namespace integrity and machine-readable evidence contract

- Reconciled SPEC-016 fixture references: defined the previously referenced F-FINANCE and F-DOCUMENT groups, normalized the invalid F-CSV alias to canonical F-IMPORT, and corrected the fixture catalogue count to 13 groups. Added deterministic synthetic finance input vectors without inventing tax/rounding/FX outputs, plus revision-bound document fixtures with hash/ACL/tenant metadata.
- Upgraded SPEC-015 to v0.3: added a canonical JSON evidence-manifest schema, mandatory assertion categories for preconditions/request/response/persisted deltas/side effects/replay-race-fault/evidence, and strict status transition rules. Tests with unresolved endpoint mappings or policy inputs remain BLOCKED.
- Updated Master Spec §36.2 to bind the fixture and evidence contracts. The 148 primary test rows remain DESIGN_COMPLETE_BLOCKED; no tests or harness were executed/implemented.
- No application code, DDL, migrations, build or deployment were changed. All modified files were fetched after writing and exact content was compared.


## CHG-2026-12-05-001 — Master Specification consolidated into one approval candidate

**Date:** 2026-12-05

**Changed:** `docs/history/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md`

- Rebuilt the normative document sequence as §§1–21 and removed superseded intermediate drafting snapshots and embedded scorecard arithmetic from the Master Spec body.
- Reconciled the approval-package status with the current source artifacts: 568 tracker rows; 148 numbered criteria with positive/negative scenarios; 148 primary test rows mapped one-to-one and classified `DESIGN_COMPLETE_BLOCKED`; 13 fixture groups and a defined evidence-manifest contract.
- Corrected stale statements that described the 148 test rows as `NOT_DESIGNED`, and corrected supporting-document version references to SPEC-008 v0.3 and SPEC-015 v0.3.
- Preserved all 20 tracker rows still marked `OWNER_DECISION_REQUIRED`; no tracker status was changed. Security recommendations remain proposals, and legal/operational items remain explicit approval or release gates.
- The Master Spec is now an **approval candidate**, not an approved implementation baseline. Individual A/B/C/S/T/P decisions do not constitute approval of this exact consolidated document.

**Verification:** The Master Spec was fetched after write and its exact blob SHA verified as `76d01b2aa7f5c8b8479f63f4066fc11892ec3ba4`.

**Not performed:** No application code, database, migration, test harness, tests, build, CI or deployment was changed or run. No implementation status was promoted.


## CHG-2026-12-05-002 — Normalize missing verification status in source traceability

**Date:** 2026-12-05

A final RFC4180 CSV audit found one reviewed source row with an empty `implementation_status`: review row 262 / `NEXORA-REQ-0262` / NS-288. No implementation evidence existed to support any positive status. The blank was therefore normalized conservatively to `NOT_VERIFIED` in the source tracker and the matching crosswalk row.

- Tracker: `docs/history/NEXORA_REQUIREMENT_REVIEW_TRACKER.csv` — row 262 now explicitly `NOT_VERIFIED`.
- Crosswalk: `docs/history/NEXORA_SOURCE_TO_ACCEPTANCE_CROSSWALK.md` — matching row aligned.
- Both files were fetched after write and exact blob SHAs verified.
- Review status was not changed; no owner decision was inferred; no implementation status was promoted.

**Verified blobs:** tracker `f6715a0c9a6fa256b44196a7ba7fcd1f22552282`; crosswalk `2830a231e5975913218873db4702f5b5ff4f5957`.

No code, database, migration, tests, build or deployment were changed or run.


## CHG-2026-12-05-003 — Final internal consistency pass on Master Spec

**Date:** 2026-12-05

A final internal review of the normative body §§1–21 found stale wording in the historical source-gap and proposed-security sections: the document was still called a "working draft" in places despite being classified at the top as an approval candidate, and §20 described test fixtures/evidence paths as wholly unfinished despite SPEC-015 v0.3 and SPEC-016 v0.2 already defining the 148-row inventory, 13 fixture groups and evidence-manifest contract.

**Corrections:**
- Harmonized all remaining Master Spec status wording to **v1.0 approval candidate; owner sign-off required; not approved for implementation**.
- Clarified the actual verification boundary: route-specific request/response and persisted-state assertions, harness implementation and execution evidence remain blocked; test inventory, fixture groups and evidence-manifest contract are already defined.
- No owner decision was inferred and no implementation status was promoted.

**Verified Master Spec blob:** `75e2847947d9ec588c7e03269d10161bef052024`.

**Not performed:** No application code, database, migrations, tests, build, CI or deployment were changed or run.

## CHG-2026-12-05-004 — Owner approval of Master Spec v1.0 baseline

- Owner decision: APPROVED.
- Approved artifact: `docs/history/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md`.
- Exact approved content SHA-1: `75e2847947d9ec588c7e03269d10161bef052024`.
- Approval scope: the exact Master Spec content identified by that SHA, including its explicitly retained TBD items, external review requirements, and release gates.
- This approval establishes the v1.0 specification baseline only. It does not assert implementation completion, test execution, operational readiness, or closure of any external/legal/accounting/operations release gate.
- No Master Spec content was changed as part of recording this approval.

## CHG-2026-12-05-005 — Master Spec approval status synchronized

- Synchronized the Master Spec status text with the owner-approval record in CHG-2026-12-05-004 and the Document Register.
- The owner-approved normative content SHA-1 remains: `75e2847947d9ec588c7e03269d10161bef052024`.
- The current Master Spec file SHA-1 after this administrative status-only synchronization is: `4a89e8af32b919902ea67c3c7735d86506bdcd3c`.
- No normative requirements, acceptance criteria, owner decisions, TBD items, or release gates were changed. The approval remains limited to the specification baseline; implementation and test execution are not approved or claimed.

**Current controlling status (2026-12-05): OWNER APPROVED — NEXORA MASTER TECHNICAL SPECIFICATION v1.0 specification baseline.** The approved normative content SHA-1 is `75e2847947d9ec588c7e03269d10161bef052024`; the current Master Spec file SHA-1, including administrative approval-status notation, is `4a89e8af32b919902ea67c3c7735d86506bdcd3c`. Earlier entries describing the document as a candidate are historical records of its pre-approval state and are superseded by CHG-2026-12-05-004 and CHG-2026-12-05-005.

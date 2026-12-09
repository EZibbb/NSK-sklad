# NEXORA — OWNER DECISION RECONCILIATION (PHASE 5)

Дата: 2026-12-04  
Статус: WORKING RECONCILIATION — не Master Specification и не подтверждение реализации.

## 1. Назначение

Сверить утверждённые владельцем решения A1–A10, B1–B15, C1–C35 с row-level Tracker и рабочими canonical/unified registers до подготовки NEXORA MASTER TECHNICAL SPECIFICATION v1.0. Документ фиксирует границы согласованного и остаточные вопросы; он не создаёт новых продуктовых решений.

## 2. Источники, проверенные на 2026-12-04

- `NEXORA_OWNER_DECISION_REGISTER_PHASE4.md` — owner decision register.
- `NEXORA_REQUIREMENT_REVIEW_TRACKER.csv` — 568 исходных строк.
- `NEXORA_REQUIREMENT_REVIEW_LOG.md` — история решений.
- `NEXORA_CANONICAL_REQUIREMENTS_PHASE2.md` — canonical requirement families.
- `NEXORA_REQUIREMENTS_VERIFICATION_PHASE2.md` — initial code/evidence crosswalk.
- `NEXORA_UNIFIED_REQUIREMENTS_REGISTER_PHASE3.md` — consolidation map.
- `NEXORA_REQUIREMENTS_SOURCE_INVENTORY.csv` — source inventory.
- `NEXORA_AUDIT_REVIEW_LEDGER.md` — 63/63 historical audits.

## 3. Состояние row-level Tracker

Проверено 568 строк.

| Поле | Текущее значение | Интерпретация |
|---|---:|---|
| review_status = SEMANTIC_REVIEWED | 477 | Семантический разбор выполнен |
| review_status = REVIEW_COMPLETE | 1 | Строка завершена |
| review_status = OWNER_DECISION_REQUIRED | 90 | Требует row-level reconciliation, не автоматически 90 новых вопросов владельцу |
| owner_decision заполнено среди этих 90 | 89 | Есть зафиксированный текст решения/частичного решения, но требуется сверить остаточные части |
| owner_decision пусто среди этих 90 | 1 | NS-384 — права на создание, просмотр, изменение и освобождение резервов |
| implementation_status = NOT_VERIFIED | 471 | Реализация не подтверждена адресной проверкой |
| implementation_status = NEEDS_OWNER_DECISION | 96 | Текущий маркер решения/политики; не доказательство отсутствия реализации |

**Правило:** не менять implementation_status на VERIFIED/IMPLEMENTED по факту утверждения требований. Не снимать OWNER_DECISION_REQUIRED механически: сначала проверить, покрывает ли owner decision весь исходный вопрос или только его часть. Обновлять row-level status только после сверки каждого источника и сохранения provenance.

## 4. Утверждённые группы решений

- A1–A10: безопасность, роли, владение и аудит; часть решений утверждена частично и содержит открытые технические/политические детали.
- B1–B15: SaaS-направление, capacity target 3 tenants × 10 concurrent users, backup/restore, RPO ≤ 1h, RTO ≤ 4h, backup retention target 30 days, monthly restore test, availability target 99.5%, maintenance/incident targets, export and termination, scalability. Целевые параметры не являются evidence текущей инфраструктуры.
- C1–C35: товарная идентичность/архивирование, UOM, склад и inventory, supplier inbound, CSV, валюты/округление/скидки/налоги, reservations, quote numbering, sellers/counterparties, commercial terms, document formats/retention, quote register/search/filter/pagination/dashboard.
- C31–C35 закрыли согласование search, filter set, bounded pagination/sorting, KPI set и разграничение quote/reservation/fulfilment/actual sale.

## 5. Подтверждённые остаточные вопросы владельца / уточнения

NS-384 больше не является открытым вопросом владельца: политика резервов утверждена и зафиксирована в Tracker/Log. Остальные детали ACL перечислены ниже как спецификационные задачи.

Следующие вопросы явно остаются открытыми в owner register или не полностью покрыты решениями пакетов. Они должны быть либо вынесены владельцу отдельным коротким вопросом, либо зафиксированы как параметр/решение для Master Spec только если это чисто техническая детализация и не меняет бизнес-политику.

### 5.1 Access, ownership and reservations
- NS-384 — **решено владельцем 2026-12-04 на уровне политики**: менеджер создаёт и управляет резервами только в рамках доступных ему КП; директор видит и администрирует все резервы компании; кладовщик видит только необходимые складские сведения и выполняет явно разрешённые физические операции, но не меняет коммерческие условия резерва. Освобождение — отдельное действие с причиной и audit trail; server-side ACL обязателен независимо от UI. В Master Spec остаются точная матрица role × action × ownership × field, права после переназначения КП и допустимые складские переходы. Реализация остаётся NOT_VERIFIED.
- A5: creator vs current assignee semantics после reassignment; отдельные quote lifecycle permissions.
- A9: полная role × event × field × filter × export matrix для ledger.
- A10: impersonation return mechanism, expiry and replay protection.
- Offboarding/reassignment policy and active quote/portfolio transfer.

### 5.2 Security, identity and audit
- A2: legal basis, exact retention periods, exceptions and anonymization schedule for employee/actor personal data.
- A3: concrete tamper-evidence mechanism, trust boundary, event classes and audit retention/archive.
- A4: absolute session TTL, session inventory/revoke UX, cleanup/clock skew, MFA and cookie/Bearer/CSRF architecture.
- Sensitive counterparty/bank/contact field-level ACL and detailed edit authority (C27).
- Seller legal-form and mandatory-requisite validation by jurisdiction; qualified legal/accounting review (C26).

### 5.3 Commercial and document policy
- C18: FX source, validity/staleness thresholds and no-rate behavior.
- C19: currency scales, rounding mode/tie-break and exact calculation stages.
- C20: discount limits, approval thresholds, allocation/distribution order and tax interaction.
- C21/C26: jurisdiction-specific tax and seller requisite validation; never assume universal tax/legal fields.
- C28: actual standard payment/delivery catalogue values and requiredness by quote type.
- C30: exact retention schedule and deletion/legal-hold procedure, reconciled with B14 and backup lifecycle.
- CR-DOC: canonical document composition, mandatory legal wording/fields, template baseline and publication workflow, branding asset formats/limits/retention, preview/download/print audit events, and reproducibility expectations. C29 confirms PDF canonical and DOCX/XLSX not mandatory MVP; it does not approve every template/branding detail.

### 5.4 SaaS operations and API
- B1/B5: provider/topology, tenant isolation enforcement, DB/storage partitioning, API contract/versioning/auth/idempotency and compatibility.
- B2/B6–B10: business backup destinations, technical backup cadence/consistency, encryption/key management, monitoring thresholds, runbooks, restore evidence and accountable roles.
- B11–B13: SLA calculation window/exclusions, maintenance exception details, severity definitions/coverage/escalation measurement.
- B14: export formats/completeness, deletion evidence, legal hold and backup expiry coordination.
- B15: capacity thresholds, growth triggers, migration/rollback plan.
- CR-OPS: deployment/runtime/release contract, ingress/TLS/proxy, persistent storage, bootstrap/network boundaries, operational monitoring and release gates.

### 5.5 Registry and dashboard beyond C31–C35
- CR-REG columns/actions per role, compact list row model, ACL-scoped totals/facets, currency aggregation rules, empty/loading/error states, stale request handling and regression matrix.
- C33 requires bounded server pagination and stable sorting; exact API contract and numeric maximum page size remain technical specification parameters.
- C34 requires documented formulas and FX presentation; exact date boundary/timezone rules and FX aggregation method must be specified without inventing business policy.

## 6. Canonical family coverage and Master Spec outline

The canonical register currently includes at least these families:
- CR-PRD — product identity/catalogue lifecycle.
- CR-STK — stock, reservations, transfers, inventory and ledger.
- CR-INB — supplier inbound and transit.
- CR-CSV — safe import/export.
- CR-FIN — currency, FX, decimal arithmetic, discounts and tax.
- CR-QTE — quote domain model and lifecycle.
- CR-DOC — quote artifacts/templates/files.
- CR-ACL — role, ownership, tenant and record access.
- CR-REG — quote registry and dashboard.
- CR-OPS — deployment, backup, restore and operations.
- CR-SYNC — client freshness/concurrency.
- CR-SEC — browser/client security.
- CR-AUDIT — audit integrity, retention and export.

Master Spec must preserve family boundaries and cross-family invariants; it must not flatten distinct domains into generic CRUD requirements.

## 7. Evidence status and implementation verification

The current verification document is explicitly an initial/sample crosswalk, not complete certification. The canonical register itself states that several families have not had address-specific code/test crosswalks. Therefore:
- No implementation claim may be inferred from semantic review or owner approval.
- Each canonical requirement needs evidence: code location, API/DB enforcement, tests, runtime behavior where relevant, and negative/role-boundary tests.
- Evidence must be tied to the current default branch/main commit and recorded with commit SHA.
- Where no evidence exists, retain NOT_VERIFIED; distinguish NOT_IMPLEMENTED, NOT_FOUND and NOT_VERIFIED only after repository inspection.
- Tests/build/CI are not claimed as run unless actually executed and their results recorded.

## 8. Required next sequence

1. Row-level owner-decision reconciliation: all 90 OWNER_DECISION_REQUIRED rows, beginning with NS-384; split fully decided, partially decided and still open.
2. Refresh unified requirements register and canonical open-decision sections so superseded questions are not presented as unresolved, while retaining genuinely open details.
3. Build Master Spec v1.0 from approved policies + canonical families + explicit TBD decisions.
4. Build requirement-to-acceptance-criteria matrix with stable IDs and source provenance.
5. Conduct repository-wide implementation/evidence verification family by family.
6. Publish gap register and Master Spec review draft; do not modify product code until Master Spec approval.

## 9. Non-goals / safety rails

- No code, database, SQLite, catalogue, stock or customer data changes during this reconciliation.
- No implementation status upgrades without direct evidence.
- No invented legal/tax rules, FX providers, retention periods or operational capabilities.
- No deletion or collapse of source provenance.
- The Master Spec remains a proposed design contract until owner approval.


## 10. Owner approval update — NS-384 (2026-12-04)

Владелец утвердил матрицу политики резервов: менеджер управляет резервами только в рамках доступных ему КП; директор видит и администрирует все резервы компании; кладовщик видит только складскую информацию, необходимую для работы, и выполняет разрешённые физические операции, не меняя коммерческие условия. Освобождение резерва — отдельное действие с причиной и audit trail. Каждая операция защищена server-side ACL независимо от UI. Точные действия/поля, reassignment semantics и warehouse execution transitions будут формализованы в Master Spec. NS-384 переведён из OWNER_DECISION_REQUIRED в SEMANTIC_REVIEWED; implementation_status установлен NOT_VERIFIED, поскольку одобрение политики не является доказательством реализации.


## 11. Phase 5 row-level reconciliation batch 1 — 2026-12-04

A row-level cross-check against the approved Owner Decision Register identified source rows whose owner-policy question was already fully answered by existing decisions. The following were moved to `SEMANTIC_REVIEWED` without changing `implementation_status`: NS-108, NS-109, NS-294, NS-313, NS-319, NS-320, NS-339, NS-340, NS-357, NS-365, NS-366, NS-372, NS-439, NS-440, NS-460, NS-480, NS-481, NS-482, NS-485, NS-495, NS-522. This is not a claim of implementation. Technical details, acceptance criteria, and evidence verification remain separate work items. Partially decided items and genuine open questions remain `OWNER_DECISION_REQUIRED` pending further reconciliation.


## 12. Phase 5 row-level reconciliation batch 2 — 2026-12-04

Rows reconciled against previously approved Owner Decisions and moved to `SEMANTIC_REVIEWED`: NS-154, NS-155, NS-245, NS-341, NS-342, NS-355, NS-369. Decision coverage: B6–B9 (backup/recovery), B8 (numeric RPO/RTO), C1 (archive guard), C2 (restore/reconciliation), C7 (product media scope and optional attributes), C24 (quote cancellation/reservation release), C28 (payment and commercial delivery terms). These are policy-level closures only; implementation_status remains unchanged and all technical/evidence verification remains outstanding.


## Phase 5 row-level reconciliation batch 3 — 2026-12-04

The following six source rows were reconciled against already-approved owner decisions and moved from `OWNER_DECISION_REQUIRED` to `SEMANTIC_REVIEWED`: NS-052 (B6–B10), NS-054 (C1), NS-100 (C1), NS-431 (C21), NS-459 (C24), NS-499 (C21). This closes only the source-level owner-policy questions. SQLite-consistent backup/document consistency, archive blocker previews and transactional checks, jurisdiction-specific tax configuration, exact reservation transition mechanics and implementation evidence remain technical/legal follow-up. `implementation_status` was deliberately not changed.


## Phase 5 row-level reconciliation batch 4 — 2026-12-04

The following nine source rows were reconciled against approved owner decisions and moved from `OWNER_DECISION_REQUIRED` to `SEMANTIC_REVIEWED`: NS-415 (C21), NS-427 (C27), NS-428 (C27), NS-429 (C27), NS-392 (A6/C26), NS-401 (C25), NS-469 (A6/C26), NS-470 (A7/C27), NS-475 (A8/C17). This closes only the owner-policy question expressed by each source row. Field-level ACL, exact workflows/configuration and implementation evidence remain follow-up work. `implementation_status` was deliberately not changed.


## Phase 5 row-level reconciliation batch 5 — 2026-12-04

Moved three fully covered source rows to `SEMANTIC_REVIEWED`: NS-326 (C25), NS-450 (C25), NS-346 (approved company timezone/locale policy). This closes only the owner-level policy choice. Numbering format configuration, tenant timezone configuration, UTC persistence/display boundaries and DST verification remain technical specification/evidence work. `implementation_status` was deliberately not changed.


## Phase 5 row-level reconciliation batch 6 — 2026-12-04

Moved two source rows to `SEMANTIC_REVIEWED` based on B6–B10: NS-145 and NS-242. Owner policy now covers cadence, retention, off-site encrypted copies, key/access controls, RPO/RTO, restore testing, monitoring and SaaS operator accountability. SQLite/WAL consistency, automation, deletion and restore evidence remain technical/operational verification tasks. `implementation_status` was deliberately not changed.


## Owner approval S1–S6 — security package — 2026-12-04

Approved and recorded in the owner decision register:
- S1 / NS-160: role-based read/export access and personal-data minimization.
- S2 / NS-161: no unauthenticated employee/account enumeration; username-based login.
- S3 / NS-162: multiple active directors permitted; last active director protected.
- S4 / NS-164: password minimum 12 characters, common/compromised-password checks, single-use temporary/recovery credentials, no arbitrary periodic rotation, legacy short-password sunset. Password reuse/history policy remains open; NS-164 stays `OWNER_DECISION_REQUIRED`.
- S5 / NS-165: mandatory TOTP MFA for directors, optional for other roles, single-use recovery codes; WebAuthn future option.
- S6 / NS-166 and NS-171: 30-minute idle timeout, 7-day absolute TTL, own-session inventory/revocation, director session administration, automatic cleanup and boundary tests; A4 revocation triggers remain in force.

Tracker rows NS-160, NS-161, NS-162, NS-165, NS-166 and NS-171 moved to `SEMANTIC_REVIEWED` with `implementation_status=NOT_VERIFIED`. NS-164 retains `OWNER_DECISION_REQUIRED` only for password reuse/history. Cookie/Bearer/CSRF architecture (NS-233), clock-skew tolerance, cleanup mechanics and actual implementation evidence remain separate technical work. This records policy approval, not implementation completion.


## Owner approval S7–S9 — quote and reservation access package — 2026-12-04

Approved policies:
- S7: immutable quote creator identity; current assignee is separate; reassignment transfers working access and revision-artifact access to the new assignee and removes the former assignee's access unless explicitly restored; director retains full access and reassignment history.
- S8: managers create/view/edit drafts/issue/send only own or currently assigned quotes; manager cancellation is a request to director; director has full quote lifecycle and reassignment authority; warehousekeeper has no quote access. Server-side checks and actor/time audit are mandatory.
- S9: reservations retain immutable creator identity and separate current responsible manager; responsibility follows linked quote reassignment; manager scope follows accessible quotes; director administers all; warehousekeeper has necessary warehouse-only access and no commercial/expiry/release-policy authority; release is a separate reasoned/audited action.

Rows NS-118, NS-336, NS-388, NS-393 and NS-467 moved to `SEMANTIC_REVIEWED`, all with `implementation_status=NOT_VERIFIED`. NS-384 had already been closed at policy level and is not recounted. Exact role × action × ownership × field/API/artifact matrices, warehouse transitions and direct HTTP negative tests remain specification/evidence work. Approval is not implementation evidence.


## Owner approval T1–T3 — taxonomy and product attributes — 2026-12-04

Approved decisions:
- T1: controlled category→subcategory→subgroup hierarchy, stable IDs and parent-child integrity; referenced taxonomy values cannot be physically deleted without controlled reassignment/archive; renames do not rewrite historical documents; legacy values are preserved pending reviewed mapping.
- T2: normalize case and extra whitespace for matching; explicit reviewed alias mappings only; no automatic merge of similar strings; retain raw CSV values for traceability.
- T3: permit category-dependent typed attributes with explicit units/validation and separately controlled catalog/quote visibility. This is conditional: concrete attributes require assortment evidence and a separate approved schema; empty optional attributes do not block save.

Rows NS-060, NS-349, NS-350 and NS-356 moved to `SEMANTIC_REVIEWED` with `implementation_status=NOT_VERIFIED`. Legacy mapping/migration, CSV compatibility, detailed taxonomy lifecycle and concrete attribute schema remain technical/specification work. NS-368 and NS-371 remain `OWNER_DECISION_REQUIRED`; they are not covered by T1–T3. No code or data migration was performed. Approval is not implementation evidence.


## Phase 5 owner approval P1–P3 — physical stock controls and product retention — 2026-12-04

Approved:
- P1: after dispatch, cancellation does not restore stock. Only physically confirmed received quantity is returned to stock; partial return, damage and loss are separate auditable outcomes. Record actor, timestamp and source transfer/document reference.
- P2: manual adjustment requires a controlled director-administered reason code and immutable before/after quantity, actor, timestamp, reason and comment. Write-off, damage, loss and surplus discovery are distinct types.
- P3: archive is the normal product removal action; hard delete is prohibited while any operational or historical reference exists. Exceptional deletion requires director authorization and documented proof of no references. Preserve audit/actor history, never reuse SKU, and prohibit cascade deletion/orphaning of cross-domain references.

Exact tracker source rows 019 (NS-056), 052 (NS-089), 056 (NS-093), 065 (NS-091) and 345 (NS-371) moved to `SEMANTIC_REVIEWED`, all with `implementation_status=NOT_VERIFIED`. Confirming roles/evidence types, reason-code catalogue, legal retention controls and FK/RESTRICT/reference-integrity verification remain technical/specification work. Duplicate legacy IDs with different source definitions were deliberately not changed. No code or business data was changed. Approval is not implementation evidence.


## Phase 5 owner approval — NS-164 password history — 2026-12-04

NS-164 was the sole remaining detail in S4. The owner approved prevention of reuse of the last five passwords per employee account. Password history must be protected and plaintext passwords must never be stored. Tracker row NS-164 moved from OWNER_DECISION_REQUIRED to SEMANTIC_REVIEWED; implementation_status remains NOT_VERIFIED. Secure history storage/checking, password lifecycle tests and evidence verification remain technical follow-up. No code or business data was changed.
## Current reconciliation snapshot — 2026-12-05

This section supersedes the historical 2026-12-04 row counts above; earlier counts are retained as a dated audit trail, not current status.

- Tracker rows parsed with an RFC4180-compliant CSV parser: 568 data rows, 568 unique source working keys.
- Current review_status: 547 `SEMANTIC_REVIEWED`, 1 `REVIEW_COMPLETE`, 20 `OWNER_DECISION_REQUIRED`.
- The 20 currently open rows are exactly: NS-048, NS-025, NS-053, NS-181, NS-184, NS-218, NS-233, NS-258, NS-266, NS-344, NS-368, NS-385, NS-391, NS-424, NS-425, NS-426, NS-430, NS-435, NS-462, NS-473.
- The 20-row list matches `NEXORA_OPEN_DECISION_BACKLOG_2026-12-04.md` row-for-row by review number and legacy ID. The tracker remains authoritative; backlog classification does not change tracker statuses.
- The crosswalk contains 568 source rows and maps every source row to one or more of 148 numbered acceptance criteria. All 148 numbered criteria are referenced; zero family-only mappings, unknown IDs, orphan criteria or duplicate source keys. Thirteen family-level catalogue fallbacks are deprecated/unused.
- Approved owner policy remains A1–A10, B1–B15, C1–C35, S1–S9, T1–T3 and P1–P3, with NS-164 password-history detail approved. The approved register and dated approval records remain authoritative; this summary does not create new decisions.
- Implementation status was not changed by this reconciliation. Owner approval, semantic review, crosswalk completeness and specification drafting are not implementation evidence.

### Current residual-row disposition

| Legacy ID | Current classification | Required closure / release consequence |
|---|---|---|
| NS-266, NS-368, NS-391, NS-435, NS-426, NS-430, NS-462 | MVP policy/design baseline specified; tracker status deliberately retained pending full source-row closure | Complete technical/legal field rules and evidence; do not infer implementation. |
| NS-385, NS-473, NS-233, NS-025, NS-048 | Safe deny/hold or preservation rule specified; final policy/mechanism still open | Expiry remains disabled; impersonation blocked for release without secure exit; cookie-only proposal not approved; tamper evidence and retention require closure. |
| NS-344, NS-424, NS-425 | Qualified legal/accounting review required | No invented jurisdictional legal forms or mandatory fields; affected quote/seller release gate remains open. |
| NS-053, NS-218 | Hosting/operations owner decision required | Production deployment gate remains open until topology, ingress, storage, backup/restore and operator are evidenced. |
| NS-181, NS-184 | Measurement required | Performance/payload budgets remain TBD until reproducible benchmark at 3 tenants × 10 concurrent users. |
| NS-258 | Operations owner decision required | Rate-limit thresholds/storage, monitoring, support coverage and escalation remain TBD. |

No source tracker status was changed in this snapshot. Any later closure must update tracker, owner register, review log, Phase 5 and backlog together, with exact post-save verification.

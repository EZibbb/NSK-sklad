# NEXORA — журнал текущего исполнения

**Репозиторий:** `EZibbb/NSK-sklad`  
**Основная ветка:** `main`  
**Последний закрытый пакет:** `W1-P1 PLATFORM / RUNTIME + MIGRATION GATE`; bounded scope DONE_VERIFIED по §5.95, PR #35 merged commit `b2a694b58f5b654c79c715e55e09c1c4f6f2339d`, post-merge CI #1363 SUCCESS. **Текущий пакет:** `W1-P2 ACL / DATA ACCESS MATRIX` — AC-CR-ACL-001–012 / AT-084–095; статус IN_PROGRESS.  
**Регламент:** [PROJECT_WORK_PROTOCOL.md](PROJECT_WORK_PROTOCOL_OLD.md) — обязателен перед каждым действием  
**Roadmap и прямые ссылки на ТЗ:** [Implementation audit report, разделы 5–6](../spec/NEXORA_IMPLEMENTATION_AUDIT_REPORT_2026-12-05.md)  
**Нормативное ТЗ:** [Master Technical Specification v1.0](../spec/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md)

> Этот файл — единственный источник текущего состояния работ. Не создавать параллельные execution tracker или статусные документы. История ниже дополняется после каждого шага; текущая задача всегда одна.

## 1. Текущее положение

- **Общий этап:** Wave 1 — shared platform, identity, authorization, synchronization and audit foundations; W1-ID-FOUNDATION-01 = DONE_VERIFIED; W1-TENANT-DATA-01 = DONE_VERIFIED в границах утверждённого bounded package §5.21.
- **Текущая Wave:** Wave 1. Активный execution bundle — `W1-P2 ACL / DATA ACCESS MATRIX` (AC-CR-ACL-001–012, AT-084–095); единица планирования — крупные функциональные пакеты, AT являются внутренними проверками.
- **Последний закрытый пакет:** `W1-P1 PLATFORM / RUNTIME + MIGRATION GATE` — DONE_VERIFIED только в границах bounded package §5.95; PR #35 merged, post-merge CI #1363 SUCCESS на точном merge commit `b2a694b58f5b654c79c715e55e09c1c4f6f2339d`. Предыдущие bounded пакеты остаются закрытыми только в своих scope; PR #34 объединён, post-merge CI #1348 SUCCESS на точном merge commit. Предыдущие bounded пакеты `W1-MODAL-ACCESSIBILITY-AT129`, `W1-SYNC-AUX-RESOURCE-STATES-01`, `W1-API-ERROR-CONTRACT-01` и `W1-SNAPSHOT-REQUEST-ORDER-01` закрыты только в своих scope. `AC-CR-SYNC-011` остаётся NOT_VERIFIED; SPEC-015 AT-130 row остаётся READY, не PASS. Следующий пакет после завершения bounded W1-P1 scope и его merge — `W1-P2 ACL / DATA ACCESS MATRIX` (AC-CR-ACL-001–012 / AT-084–095); AT-131 остаётся внутренним тестом W1-P3, а не самостоятельным следующим owner-facing этапом.
- **Статус:** W1-MODAL-ACCESSIBILITY-AT129 = DONE_VERIFIED строго для bounded §5.86; PR #33 merged; post-merge CI #1340 SUCCESS; W1-SYNC-AUX-RESOURCE-STATES-01 = DONE_VERIFIED (bounded §5.48 package; PR #32 squash merged; post-merge CI #1333 SUCCESS on exact main merge commit); W1-TENANT-DATA-01 = DONE_VERIFIED (bounded §5.21 package; SKU uniqueness remains deferred to Wave 2); W1-WH-GRANTS-01 = DONE_VERIFIED for exact bounded §5.24 package (PR #26 merged; post-merge CI #1178 SUCCESS); W1-WH-PROJECTION-01 = DONE_VERIFIED for exact bounded §5.27 package (PR #27 merged; post-merge CI #1192 SUCCESS; no production clearance); W1-CSV-EXPORT-ACL-01 = merged PR #28; W1-STOCK-ADJUST-DIRECTOR-ACL-01 = DONE_VERIFIED для bounded authorization package (PR #29 merged; PR-head CI #1245 SUCCESS; main CI #1247 SUCCESS); W1-PREP-05 = DONE_VERIFIED; W1-ID-FOUNDATION-01 = DONE_VERIFIED (§5.20); W1-PREP-03 = DONE_VERIFIED (§5.18); W1-PREP-04 = DONE_VERIFIED (§5.19); W1-F-CLIENT-01 = DONE_VERIFIED; W1-AUTHZ-FXHIST-01 = DONE_VERIFIED в ограниченном route slice (§5.17). Последние bounded пакеты W1-API-ERROR-CONTRACT-01 (PR #31) и W1-SYNC-AUX-RESOURCE-STATES-01 (PR #32) = DONE_VERIFIED; PR #32 merged. Bounded `AC-CR-SYNC-010` / `NEXORA-AT-129` shared ModalShell keyboard lifecycle merged in PR #33; post-merge CI #1340 SUCCESS; full AC remains NOT_VERIFIED. `AC-CR-SYNC-003` / `NEXORA-AT-122` remains closed only for bounded snapshot-read scope §5.36–5.40; full AC remains NOT_VERIFIED.
- **Код:** PR #25 merged squash commit `fe372a37981981bf37682947d44681ca54407a63`; предыдущие Wave 1 merges: PR #22 `613a29d262eacf70ad7e8b2eb154c4e141e04e0e`, PR #23 `a570dadb395c3f7d7312161f6c76ef10d83d95cd`, PR #24 `e560c8be14902f0976f1fce2e5890932b4b090d0`.
- **Проверки:** CI #1171 / run `47791501582` SUCCESS на journal commit `28b3216aae4cd1fb3deda3040a63a96d164aa1c9` (документация-only после merge PR #25): TypeScript, 110 server/store tests, HTTP auth integration, multi-process setup race, login rate limit, 7/7 Playwright, production build и artifact upload прошли.
- **Артефакт CI:** `w1-f-client-session-isolation-playwright`, ID `16046058522`, SHA-256 `28661e64c1a20a5764b11afc6cb2e77da68b5f4599680440f3617cb13b1cb4e7`, срок хранения до 2026-12-21.
- **Код W1-WH-GRANTS-01:** PR #26 merged squash; merge commit `e6b6354f9719a1b3c78e97640f560ea19f3ea579` on `main`; implementation CI #1174 and post-merge CI #1178 SUCCESS. PR #27 merged squash commit `c7a774a22bc79d3070996972bdfc1876c441e0ad`; post-merge CI #1192 SUCCESS.
- **PR:** #26 CLOSED / MERGED at `2026-12-07T10:01:57Z`; post-merge CI #1178 / run `47795994253` SUCCESS on exact `main` merge commit.

## 2. Подтверждённая исходная база

| Объект | Состояние / ссылка |
|---|---|
| Master Technical Specification v1.0 | Утверждена владельцем как нормативное ТЗ; утверждение не доказывает реализацию |
| Acceptance criteria | 148 основных AC в [SPEC-002](../spec/NEXORA_ACCEPTANCE_CRITERIA_CATALOGUE_DRAFT.md) |
| Implementation baseline | [CSV, 148 строк](../spec/NEXORA_IMPLEMENTATION_AUDIT_BASELINE_2026-12-05.csv) |
| Detailed audit and roadmap | [Audit report + Wave 0–8 + direct traceability](../spec/NEXORA_IMPLEMENTATION_AUDIT_REPORT_2026-12-05.md) |
| Test design | [SPEC-015](../spec/NEXORA_EXECUTABLE_TEST_INVENTORY_DRAFT.md) |
| Fixture blueprint | [SPEC-016](../spec/NEXORA_TEST_DATA_FIXTURE_BLUEPRINT_DRAFT.md) |
| Baseline statuses | GAP 97; PARTIAL 50; NOT_VERIFIED 0; BLOCKED 1; IMPLEMENTED_VERIFIED 0 |

Статусы baseline относятся к оценке реализации на дату аудита. Их нельзя трактовать как процент готовности документации или как подтверждение завершённой реализации.

## 3. Завершённая задача подготовки — W1-PREP-01

**Статус:** DONE — read-only обследование завершено, первый bounded implementation package подготовлен и утверждён владельцем.

### Цель

Подготовить один ограниченный, технически исполнимый пакет первой части Wave 1. Он должен показать, какие конкретно существующие файлы и схемы затрагиваются, почему, какие AC закрываются, какие тесты подтверждают результат, как провести миграцию и как безопасно откатить изменения.

### Нормативная трассировка

- Roadmap: Wave 1.
- Master Specification: §3 (roles/ownership), §5 (security/audit), §7 (API/synchronization), §12 (authorization), §13 (API contract), §16 (security/session), §17 (authorization gaps).
- Acceptance criteria: `AC-CR-ACL-001–012`, `AC-CR-SEC-001–010`, `AC-CR-SYNC-001–013`, `AC-CR-AUDIT-001–003`; общие OPS зависимости — только если конкретный пакет их затрагивает.
- Test design: соответствующие test IDs из SPEC-015.
- Fixtures: соответствующие F-IDENTITY / F-SECURITY и другие точные bundles из SPEC-016.

Точные AC и test IDs должны быть выбраны после read-only проверки исходников и требований. Не считать все перечисленные критерии scope одного пакета автоматически.

### План подготовки

1. Прочитать регламент и этот журнал.
2. Повторно получить актуальные SHA и содержимое Master Spec, roadmap, SPEC-002, SPEC-015, SPEC-016 и audit baseline/report.
3. Read-only изучить актуальные файлы реализации Wave 1: серверные маршруты/middleware, store/db/schema/migrations, shared types, клиентский API/session state и относящиеся тесты/CI.
4. Составить матрицу фактов: требование → текущий код и file:line → имеющийся тест → конкретный gap → предлагаемое изменение.
5. Разбить Wave 1 на небольшие пакеты с минимальными зависимостями (например, identity/data migration; server authorization; idempotency/version contract; audit attribution/integrity; client session/race isolation), только если это подтверждается исходниками.
6. Для первого пакета указать точные файлы, миграции, API/schema changes, AC-ID, test IDs, fixtures, rollout/backfill/rollback risks и Definition of Done.
7. Проверить, что пакет не дублирует уже реализованные механизмы и не нарушает scope MVP.
8. Обновить этот журнал и, если требуется, существующий implementation report; после записи выполнить fetch и проверку.
9. Запросить у владельца отдельное разрешение на конкретные изменения кода. До разрешения код не менять.

### Definition of Done для W1-PREP-01

- Есть точный bounded package, а не абстрактный перечень пожеланий.
- Каждый заявленный AC-ID имеет ссылку на нормативное условие.
- Для каждого AC указаны конкретные source file:line и текущее доказательное состояние.
- Для каждого AC назначены существующие или явно требуемые test IDs и fixture bundles; отсутствующие тесты названы как gap, а не выдуманы.
- Указаны точные файлы/таблицы/миграции и API поверхности, подлежащие изменению.
- Описаны негативные сценарии, tenant/role/ownership boundaries, concurrency/replay cases там, где применимо.
- Определены миграция, backfill, совместимость, rollback и release risks.
- Указан один следующий пакет и его зависимости.
- Все выводы основаны на актуальной версии репозитория и повторно проверены.
- Код, схема, тесты и build не изменялись/не запускались без разрешения.

## 4. Правило завершения каждой последующей задачи

После выполнения любой задачи в этом журнале обновить:
- текущий активный task ID и статус;
- краткое описание результата;
- список изменённых файлов и commit/blob SHA;
- результат post-write fetch;
- результаты тестов/build только если их запуск был разрешён и реально выполнен;
- AC-ID и доказательства, которые действительно закрыты;
- открытые вопросы/блокеры;
- следующий конкретный шаг и его разрешённый scope.

Задача получает `DONE_VERIFIED` только после выполнения своего Definition of Done. Следующая задача не становится активной автоматически: сначала закрывается текущая и фиксируется переход.

## 5.1. Read-only обследование Wave 1 — checkpoint 1

**Дата:** 2026-12-06  
**Task:** W1-PREP-01  
**Статус задачи:** IN_PROGRESS — обследование начато, bounded implementation package ещё не готов.

### Проверенные актуальные исходники и факты

| Файл | Blob SHA | Подтверждённый факт / ориентир |
|---|---|---|
| `server.ts` | `86818ec2f210874361c64f55048c19b3d833da6e` | `requireAuth` восстанавливает member/role/permissions из сессии (стр. 151–174); `requirePermission` проверяет role permission (176–190). Пример защищённого snapshot route — 515–519; ledger actors/export — 684–730. |
| `server/db.ts` | `b2d40f178b86d065795de6ea1cd0bdc2c2c4cfd1` | `team_members` хранит member identity/role (160–169), `sessions` — member_id/role/user_name и expiry/revocation (171–179). В схеме нет tenant membership в этих таблицах. Миграции нумеруются и применяются транзакционно (355–378). |
| `shared/types.ts` | `67e517ecda43b548b92925e7b2078eecf9bc6f86` | TeamMember содержит member ID/name/login/role (129–138); LedgerEntry хранит actorId/name/role/impersonatedBy (239–254); AuthSessionResponse — memberId/login/role/userName/permissions/impersonatedBy (266–274). |
| `src/api.ts` | `580367bc22b72976ca1f50526fb64acbb5416811` | Общий fetch wrapper использует in-memory bearer token, credentials include и общий unauthorized callback (28–76); отдельный export fetch реализован отдельно (301–324). |
| `src/App.tsx` | `af64eff69e08f2410ba3ad663b19965c44fc48fa` | Сессионные UI поля и snapshot — отдельные React state (55–68); reset очищает token/snapshot/часть UI state (110–127); loadSnapshot без request/session generation guard применяет любой пришедший ответ (136–139); login/impersonation затем загружают snapshot (187–210). |
| `server/auth.integration.test.ts` | `edfaf794402a9f5170dad85af76f3565e8d1fc2e` | Есть проверки role denial, CSRF marker/Origin, logout, role-change и deactivation session revocation (364–569). Проверки tenant isolation/record owner matrix в найденном диапазоне не представлены. |
| `server/store.test.ts` | `5316218a98d4bb79956becb22a3bf242244beb4c` | Есть тесты session persistence/revocation/expiry и impersonation (404–636), но наличие этих тестов не подтверждает tenant scoping или request idempotency. |
| `package.json` | `d10d8b411493c2d4ecaf53b09686388f9f938f08` | Скрипты test/build определены; тесты не запускались. |
| `.github/workflows/ci.yml` | `bb5fc976c61188433832d04161280ef4d48887d3` | CI workflow включает lint, tests и build; workflow не запускался в рамках этого обследования. |

### Первичная привязка требований и тест-дизайна

- `AC-CR-ACL-001` → `NEXORA-AT-084`, fixtures `F-IDENTITY` + resource bundles; baseline GAP.
- `AC-CR-ACL-002` → `NEXORA-AT-085`; baseline PARTIAL: role middleware есть, но resource-level и полный route matrix не доказаны.
- `AC-CR-ACL-003` → `NEXORA-AT-086`; baseline GAP: owner/manager portfolio scoping не представлен.
- `AC-CR-SYNC-003` → `NEXORA-AT-122`; baseline GAP: отсутствует защита от out-of-order response.
- `AC-CR-SYNC-004` → `NEXORA-AT-123`; baseline GAP: отсутствует session-generation isolation.
- `AC-CR-SEC-004` → `NEXORA-AT-135`; baseline PARTIAL: reset очищает часть состояния, но не всю identity/session-derived state.
- `AC-CR-SEC-003` → `NEXORA-AT-134`; baseline PARTIAL: cookie/CSRF и revocation имеются, полный session/proxy lifecycle не доказан.
- `AC-CR-AUDIT-001` → `NEXORA-AT-142`; baseline GAP: tamper-evident chain/append-only boundary отсутствует.
- Fixture contract: SPEC-016 §F-IDENTITY (строка 35), §F-SECURITY (строка 162); ACL mapping в строках 203/265, SYNC 206/268, SEC 207/269, AUDIT 208/270.

### Промежуточный вывод — не финальный дизайн

1. В текущей модели есть стабильный member ID и role-based authorization; это существующая база, которую нельзя заменять новым механизмом без причины.
2. Tenant membership и per-record owner/assignee scope не подтверждены в текущей схеме и типах. Их модель и backfill нельзя проектировать до полного просмотра всех затрагиваемых таблиц/маршрутов и нормативных правил.
3. Client stale-response/session-generation gap подтверждён первичными source locations; эти задачи логически отделимы от серверной tenant migration.
4. Существующие session/CSRF механизмы частично покрывают SEC-003; пакет не должен переписывать их целиком без отдельного доказанного gap.
5. Никакие код, миграции, тесты или конфигурация не менялись; тесты/build не запускались.

### Следующий разрешённый шаг

Продолжить read-only route-by-route матрицу всех API endpoint и связанных store queries: отметить authentication, role permission, tenant/owner predicate, field projection, audit actor и mutation semantics. Затем сверить точные требования SPEC-004/006/008/010/018 и полные test/fixture contracts для кандидатов первого пакета. Не выбирать миграционный scope до завершения этой матрицы.

---

## 5.2. Read-only обследование Wave 1 — checkpoint 2: route coverage и release gates

**Дата:** 2026-12-06  
**Task:** W1-PREP-01  
**Статус:** IN_PROGRESS.

### Подтверждённая route-level картина

- В `server.ts` обнаружено 42 регистрации `app.get/post/patch/delete` (включая fallback route); бизнес-маршруты в основном используют `requireAuth`, многие write/admin endpoints дополнительно используют `requirePermission`.
- Это не эквивалентно целевой ACL: в текущем auth context присутствуют memberId/role/permissions/impersonatedBy, но tenant context, object owner/current assignee predicate и warehouse grant predicate в middleware не представлены (`server.ts:151–174)).
- В частности, `GET /api/state` возвращает store snapshot после role-based projection (`server.ts:515–519)); `GET /api/warehouses` защищён только authentication (`522–524)); `GET /api/ledger` также использует только authentication (`634+)); ledger actors/export имеют дополнительный Director permission (`684–730)). Это требует полного route-by-route crosswalk, а не общего заявления «маршруты защищены».
- SPEC-010 фиксирует конкретные object/warehouse gaps: reservation release без owner/current-assignee check; fulfilment/transfer/adjust без warehouse assignment check; impersonation без явного exit route; отсутствуют quote/seller/counterparty/artifact routes. Это source-inspected supporting evidence, а не новая повторная audit wave.
- SPEC-004 задаёт deny-by-default порядок: session/active employee → server-derived tenant → role capability → tenant ownership → owner/current assignment → warehouse grants → field projection → resource state → export/artifact grant (SPEC-004:159). Master Spec §12:212–218 закрепляет этот порядок нормативно.
- SPEC-006:13 запрещает доверять client-supplied tenant ID; SPEC-006:187 требует route-level contract для operationId, schema, tenant predicate, role/action, owner, warehouse, field projection, state, idempotency, expectedVersion, audit и тестов.

### Архитектурные зависимости и ограничения

1. **Tenant/ownership foundation** — блокирующая предпосылка для полноценного multi-tenant ACL и коммерческих доменов. До выбора миграции требуется полный inventory всех business tables, всех store query paths и однозначная стратегия backfill существующих записей в tenant.
2. **Authorization enforcement** должен быть сквозным: list/detail/search/count/facets/export/download и mutation; middleware-only или UI-only исправление недостаточно.
3. **Session transport нельзя самовольно перепроектировать:** Master Spec §5:102 оставляет cookie/Bearer/CSRF TBD; SPEC-008 имеет статус NOT APPROVED FOR IMPLEMENTATION; SPEC-018:59 требует owner approval и ingress decision для cookie-only proposal (NS-233). Существующий механизм не переписывать в рамках первого identity package.
4. **Impersonation return нельзя додумывать:** NS-473 остаётся открытым; SPEC-018:60 — recommendation only. Двусторонний lifecycle зависит от явного решения владельца.
5. **Tamper-evident audit нельзя объявить готовым по обычному ledger:** Master Spec §5:105 оставляет механизм/trust boundary TBD; SPEC-018:61 требует owner/operations approval checkpoint custodian, cadence/key custody/retention (NS-025). Обычный ledger и actor fields не равны immutable tamper-evident evidence.
6. **Retention/privacy** зависит от NS-048 и qualified legal disposition; не закладывать сроки или anonymization semantics по предположению.

### Кандидат на разбиение Wave 1 (предварительно, не утверждённый implementation scope)

- **W1-A — tenant/actor/ownership data foundation:** каноническая tenant identity, membership, stable actor/creator/assignee references, warehouse grants, backfill и integrity constraints. Зависит от полного schema/query inventory; нельзя выпускать как изолированную миграцию с незакрытыми data access paths.
- **W1-B — server-side ACL enforcement:** route/store query predicates, field projections, deny-by-default and non-disclosing errors; включает прямые API и alternate/export paths. Зависит от W1-A.
- **W1-C — command contract:** requestId/error envelope, strict schemas, operationId/payload hash/idempotency, expectedVersion/conflict. Сначала определить общую инфраструктуру, затем подключать мутации по доменам; stock-specific adoption координировать с Wave 3.
- **W1-D — audit attribution/integrity:** stable dual actor attribution и append-only event contract; tamper-evidence/checkpoint implementation остаётся заблокированной до закрытия NS-025/048 trust/retention gates.
- **W1-E — session/impersonation lifecycle:** approved S1–S6 policy implementation; транспорт и return-grant details отдельно gated NS-233/473.
- **W1-F — client synchronization/session isolation:** request-generation guards, session-generation guards, complete teardown and mutation reconciliation; частично независимо от серверной tenant migration, но интеграция зависит от API identity semantics.

Это предварительная декомпозиция roadmap, а не создание новых Wave или новых acceptance criteria. Точные пакеты и AC coverage будут закреплены после завершения route/store/test crosswalk.

### Проверенные supporting specs

- Master Spec v1.0 blob SHA: `4a89e8af32b919902ea67c3c7735d86506bdcd3c`; ключевые sections §3 (стр. 35–47), §5 (92–107), §7 (123–124), §12 (208–218), §13, §16, §17.
- SPEC-004 SHA: `be62b6e35b5942ddb56565e584b14d64a4a0eeb5`.
- SPEC-006 SHA: `1f673fa68cb628087ec7a05d52dda2fb32bee897`.
- SPEC-008 SHA: `d1a7ec4a6b27aea3618bbeab7ef8a16d26cb41c9` — proposal, NOT APPROVED FOR IMPLEMENTATION.
- SPEC-010 SHA: `620a60807da228fd3ff35fbbd8ac1de976434954` — source-inspected route authorization audit.
- SPEC-018 SHA: `e861c9db28433fe97984c9eb3b22fb3fa0ec3525` — recommendations only, owner/operations disposition pending.
- Unified roadmap report SHA at inspection: `5878159346a5793d7ad22bc2d1c16462b459dc7b`.

### Следующий разрешённый шаг

Закончить read-only inventory таблиц и store methods: для каждой сущности зафиксировать tenant/owner/assignee/warehouse/actor columns, query methods, все вызывающие routes и mutation transaction boundaries. Затем проверить соответствующие AC/test rows по всем выбранным Wave 1 slices и определить один минимальный, безопасный первый implementation package. Код/миграции/тесты/build не менять/не запускать.

---

## 5.3. Read-only обследование Wave 1 — checkpoint 3: persistence inventory

**Дата:** 2026-12-06  
**Task:** W1-PREP-01  
**Статус:** IN_PROGRESS.

### Текущая SQLite schema inventory

Подтверждённый `server/db.ts` SHA: `b2d40f178b86d065795de6ea1cd0bdc2c2c4cfd1`.

| Таблица | Создание / ориентир | Первичная роль | Что требуется проверить для Wave 1 |
|---|---:|---|---|
| `warehouses` | 61 | Справочник складов | tenant ownership, assigned warehouse grants |
| `products` | 72 | Каталог | tenant scope, creator/owner если требуется, SKU uniqueness scope |
| `stock_levels` | 93 | Остатки товара по складу | tenant derivation через product/warehouse, tenant consistency |
| `transfers` | 103 | Внутренние перемещения | tenant, actor, source/destination warehouse scope, lifecycle owner |
| `reservations` | 123 | Резервы | tenant, creator/owner/assignee, linked quote future FK |
| `ledger` | 143 | Журнал операций | tenant, stable actor reference, append-only/integrity boundary |
| `team_members` | 160 | Сотрудники | tenant membership, stable subject identity |
| `sessions` | 171 | Сессии | tenant-bound session context, membership state, lifecycle |
| `settings` | 181 | Настройки | tenant vs platform settings distinction |
| `fx_rates` | 186 | История курсов | tenant/company scope and actor attribution |
| `sequences` | 194 | Счётчики документов | tenant-scoped sequence keys where required |
| `login_rate_limits` | 276 | Ограничение входа | account/IP namespace and tenant enumeration safety |
| `login_rate_limit_reservations` | 290 | Резервирование лимитов | linkage to rate-limit scope |
| `inbound_transit_review_items` | 315 | Черновой импорт транзита | tenant/source/actor provenance |

В текущем инвентаре таблиц нет явных tenant_id / organization_id / owner_member_id / assignee_member_id / warehouse_grant relations как общей модели. Это предварительный schema-level факт; tenant может выводиться через связи в отдельных запросах только если это подтверждено query inspection. Нельзя делать backfill design только по списку CREATE TABLE.

### Подтверждённые store surface

`server/store.ts` SHA: `600328ee5460f9e4b2f28efbacb556a3bb6accb8`.

- Identity/session methods: `getTeamMembers` 1166, `getAuthBootstrapState` 1199, `authenticateWithPassword` 1469, `impersonateMember` 1504, `issueSession` 1799, `verifySessionToken` 1835, `revokeSessionByToken` 1868, `revokeAllSessionsForMember` 1880.
- Query/read methods: `getSnapshot` 1889, `queryProductsPaginated` 1912, `buildLedgerWhere` 2012, `queryLedgerPaginated` 2086, `getLedgerActors` 2127, `exportLedgerCsv` 2166.
- Record mutation methods: `createReserve` 2243, `releaseReserve` 2329, `fulfillReserve` 2375, `requireReservation` 2427, `createTransfer` 2437, `receiveTransfer` 2538, `cancelTransfer` 2584, `requireTransfer` 2630, `adjustStock` 2640, product mutations 2713–3087, inbound/CSV methods 3087–3300.
- Presence of a method does not establish tenant/owner authorization. Each method's SQL predicates and every calling route must be paired before designing changes.

### Schema/migration risk

- Existing migration runner applies each numbered migration in a SQLite transaction (`server/db.ts:355–378`).
- The current database is single-company legacy shape. A future tenant migration must specify one deterministic legacy tenant, backfill every business row and relation, add tenant-consistency constraints/indexes, bind every session to a tenant membership, and prevent cross-tenant FK combinations.
- A tenant_id column added without converting all store reads/writes and route projections would create a false sense of isolation and must not be treated as a releasable partial implementation.
- Do not use a nullable tenant column or trust a client-supplied tenant ID as a temporary compatibility shortcut without a documented, enforced transition design.
- Migration, data backfill, rollback and production DB changes remain outside the current read-only task.

### Следующий разрешённый шаг

Проверить SQL и вызывающие маршруты для ключевых shared-store read/write methods, затем сверить все 42 route registrations с auth, role permission, tenant/owner/warehouse predicate, field projection и actor context. После этого выбрать минимальный cohesive first package and its acceptance/test coverage. Код, миграции, тесты/build не менять/не запускать.

---

## 5. Журнал изменений состояния

| Дата | Task ID | Событие | Подтверждение | Статус после события |
|---|---|---|---|---|
| 2026-12-06 | PROJECT-CONTROL-01 | Созданы обязательный регламент и единый журнал исполнения; добавлены ссылки в индекс документов. | GitHub create/update + последующий fetch и проверка содержания; commit/blob SHA фиксируются после записи. | DONE_VERIFIED |
| 2026-12-06 | W1-PREP-01 | Назначена следующая задача: read-only подготовка точного Wave 1 implementation package. Код и тесты не трогать. | Текущая запись в разделах 1 и 3 этого файла. | PLANNED |

## 6. Изменения, которые запрещено считать выполненными заранее

- Wave 1 implementation — не начата.
- Ни один AC не повышен до `IMPLEMENTED_VERIFIED` этой записью.
- Никакие миграции, код, тесты или deployment не изменены и не выполнены этой записью.
- Подготовка implementation package не равна реализации.


## 5.4. Read-only обследование Wave 1 — checkpoint 4: client session isolation package

**Дата:** 2026-12-06  
**Task:** W1-PREP-01  
**Статус:** IN_PROGRESS — candidate package bounded; browser acceptance runner is an implementation prerequisite.

### Основание выбора первого узкого пакета

Вместо преждевременной tenant/ACL migration выбран независимый клиентский срез Wave 1: session-generation isolation + complete session-scoped UI reset. Он закрывает конкретный подтверждённый риск утечки старого snapshot между пользователями и не требует менять server session transport, tenant schema или impersonation return policy.

### Подтверждённые source findings

- `src/api.ts` SHA `580367bc22b72976ca1f50526fb64acbb5416811`: общий `apiRequest` добавляет текущий in-memory Bearer token, выполняет fetch и вызывает unauthorized handler на 401 (28–76); ответа/ошибки не связывает с generation запроса или сессии. Два export-метода выполняют отдельный raw `fetch` и также не имеют generation guard (около 301–355; второй export path найден поиском в том же файле).
- `src/App.tsx` SHA `af64eff69e08f2410ba3ad663b19965c44fc48fa`: `applyAuthenticatedSession` задаёт token/member/role/name/permissions/impersonator (около 100–108); `resetToAuthGate` очищает token, authenticated, snapshot и часть модальных состояний, но не сбрасывает memberId, role, userName, permissions, currencyMode, warehouseFilter и некоторые transient UI flags (110–127); `loadSnapshot` безусловно применяет любой завершившийся ответ (136–139); bootstrap/login/setup/impersonation вызывают snapshot load (141–210).
- `src/api.ts` не показывает общего response cache; поэтому не планировать выдуманное cache invalidation subsystem. Но все API response callbacks, включая raw export paths, должны быть привязаны к сессии.
- `package.json` SHA `d10d8b411493c2d4ecaf53b09686388f9f938f08`: `npm test` запускает только `server/store.test.ts` и `server/auth.integration.test.ts`; browser/UI runner отсутствует.
- `.github/workflows/ci.yml` SHA `bb5fc976c61188433832d04161280ef4d48887d3`: CI выполняет typecheck, существующие тесты и build, но browser acceptance suite не настроен.
- SPEC-017 SHA `40b13bf43eca6527e698b9fb0c84f589a59a33bc`: L4 browser/UI automation = NOT_CONFIGURED; HG-10 OPEN; SPEC-017 прямо не предписывает конкретный browser automation продукт.

### Точная нормативная трассировка кандидата

- Wave 1 → Master Spec §7 (API/synchronization), §16 (security/session); client session isolation не меняет нерешённые server transport decisions.
- `AC-CR-SYNC-003` → `NEXORA-AT-122`: request generation/out-of-order response; только если в пределах реализации затрагивается общий read-response guard.
- `AC-CR-SYNC-004` → `NEXORA-AT-123`: session-generation isolation after logout/login/expiry/impersonation.
- `AC-CR-SEC-004` → `NEXORA-AT-135`: reset actor/role/permissions/snapshot/forms/filters/selected IDs and reject delayed prior-session callbacks.
- Fixture bundles: SPEC-016 `F-IDENTITY` + `F-SECURITY`; `F-COMMERCIAL`/`F-DOCUMENT` target-only overlays only where the fixture scenario requires them. Current source has no quote domain; do not pretend quote detail exists in the legacy app.
- The test inventory rows for AT-122, AT-123 and AT-135 are `DESIGN_COMPLETE_BLOCKED`, not executed.

### Bounded implementation candidate: W1-F-CLIENT-01

**Goal:** no response or asynchronous callback created under session generation N can mutate/render state after the client has transitioned to generation N+1; logout/expiry/login/impersonation switch clears all session-scoped state before the next identity is rendered.

**Candidate files (only):**
1. `src/api.ts` — centralized session-generation token/capture/check; ensure both raw export fetch paths participate; prevent stale 401 from invalidating a newer session; provide deterministic test seam without exposing session token.
2. `src/App.tsx` — advance generation at identity boundary; guard snapshot/bootstrap and async handlers before state writes/toasts; reset all identity-derived and session-scoped UI state; initialize the new identity from a fresh authoritative snapshot.
3. Browser acceptance test file(s) under the existing test convention, plus minimal runner configuration/dependency and CI invocation only if owner approves the runner.
4. `package.json` and lockfile / CI workflow only to wire the approved runner; no unrelated dependency upgrades.

**Acceptance gate:**
- AT-123: A starts request → logout/login B → resolve A; no A response, callback, toast, selected resource or data becomes visible under B.
- AT-135: logout/expiry/login/impersonation reset actor identity, role, permissions, snapshot, modal/form state, selected IDs and session-scoped filters; new identity receives only its own fresh snapshot.
- AT-122 (only if request-generation guard is included): response 2 resolves before response 1; response 1 cannot overwrite response 2. Search/filter/page response ordering must be exercised only for list surfaces actually included in this package.
- Include positive and negative cases, controlled delayed network responses, and assert no stale side effects. Test evidence must include commit SHA and browser runner output; no status promotion from source presence.

**Out of scope / blockers retained:**
- No server cookie/Bearer redesign, no CSRF/Origin changes: NS-233 and SPEC-008 remain separate owner/ingress gates.
- No impersonation exit/return grant design: NS-473 remains open.
- No tenant/owner/warehouse ACL or database migration in this client-only slice.
- No quote/detail/cache implementation invented where current source has none.
- No code, tests, package manifest, lockfile, CI or build changed/run during preparation.

### Test-runner prerequisite

The acceptance contract explicitly requires browser/UI behavior. Existing test command has no browser runner; SPEC-017 HG-10 is OPEN and L4 is NOT_CONFIGURED. A browser runner must be selected and added to this bounded package before AT-123/135 can be marked executable. Do not claim that current HTTP auth tests substitute for browser session-isolation evidence. Candidate Playwright is not yet owner-approved and is not silently selected.

### Next permitted action

The client session-isolation package is now bounded at the requirement/file level, but is not READY_FOR_REVIEW until the route-wide async callback inventory and browser-runner decision are closed. Continue read-only enumeration of all async state-writing handlers/raw fetch callsites in `src/App.tsx` and `src/api.ts`; then present the final package and ask explicit authorization for code changes and the browser runner choice.

## 5.5. Read-only обследование Wave 1 — checkpoint 5: async callback and export coverage

**Дата:** 2026-12-06  
**Task:** W1-PREP-01  
**Статус:** IN_PROGRESS.

### Дополнение к source inventory

- `src/App.tsx` SHA `af64eff69e08f2410ba3ad663b19965c44fc48fa`, lines 215–900: async state-changing callbacks находятся не только в `loadSnapshot`, но и в FX refresh/export, transfer receive/cancel, reservation release/fulfill, admin warehouse/product/team/FX/CSV operations и modal submit handlers (примерные диапазоны 215–245, 514–670, 670–760). Большинство callback после await вызывает `loadSnapshot` и/или `showToast`; эти continuations также должны быть привязаны к generation, иначе только защита самого GET не предотвращает поздний toast/закрытие/локальный state write.
- `src/api.ts` SHA `580367bc22b72976ca1f50526fb64acbb5416811`, lines 95–390: login, setup, impersonation, logout и все API методы используют `apiRequest`, кроме двух отдельных download/export paths. Один путь — `downloadExportLedgerCsv` (около 283–340); второй — `downloadExportCsv` (поиск raw `fetch('/api/csv/export'` в том же файле). Оба напрямую создают Blob/object URL и запускают download, поэтому должны проверять session generation до обработки тела и до запуска browser download.
- API helper currently has no shared response cache; no cache purge layer should be invented as part of this package.
- Legacy app has no quote-detail screen or quote forms; target-only quote scenarios in AT-135 must be represented by analogous existing private UI state in current-source tests, while future quote UI remains outside this first slice.
- Existing `npm test` is only store + HTTP integration tests. SPEC-017 (SHA `40b13bf43eca6527e698b9fb0c84f589a59a33bc`) explicitly records L4 browser automation NOT_CONFIGURED and HG-10 OPEN. A unit-only test of a generation helper cannot close the browser UI acceptance gate.

### Refined package boundary

W1-F-CLIENT-01 must cover all in-scope asynchronous continuations in `src/App.tsx` and all three API response transport shapes:
1. shared JSON `apiRequest`;
2. ledger CSV raw fetch;
3. catalogue CSV raw fetch.

Session generation advances on every identity boundary: initial authenticated bootstrap, successful login/setup, impersonation switch, logout, unauthorized/expiry reset. A request captures its generation and actor context at dispatch; before parsing/applying a response, invoking unauthorized callbacks, returning data to a state-writing continuation, or triggering download, it must prove that generation is still current. A stale 401 from generation N must not clear generation N+1 credentials. All App async continuations must no-op on stale generation before setState/showToast/modal-side effects. AbortController may reduce wasted work, but cancellation alone is not the correctness proof because a response can race with abort.

### Remaining readiness gap

The exact source scope and AC/test mapping are now bounded, but the browser test runner decision remains unresolved. SPEC-017 intentionally leaves runner choice open. Before code changes, package review must explicitly settle:
- whether to adopt Playwright (new dev dependency + lockfile + browser install in CI), or another owner-approved browser runner;
- CI runtime/browser setup and artifact retention for AT-123/135;
- whether AT-122 is included in this first package or retained for the subsequent list-query slice. It is not necessary to claim AT-122 closed merely because session generation is implemented.

No test, build, package install, source edit or CI change was performed.

## 5.6. W1-F-CLIENT-01 — финальная граница первого implementation package

**Дата:** 2026-12-06  
**Task:** W1-PREP-01  
**Статус:** IN_PROGRESS — package bounded; waiting for explicit implementation/runner approval.

### Решение по объёму

Первый пакет ограничен только двумя критериями:
- `AC-CR-SYNC-004` → `NEXORA-AT-123`;
- `AC-CR-SEC-004` → `NEXORA-AT-135`.

`AC-CR-SYNC-003` / `NEXORA-AT-122` исключён из этого пакета: защита от out-of-order запросов внутри одной и той же сессии — отдельный механизм и отдельная acceptance задача. Не засчитывать её закрытой за счёт session-generation guard.

### Final scope

**Цель:** обеспечить полную изоляцию client state между поколениями сессии; поздние ответы и callbacks предыдущей идентичности не должны менять UI, выполнять download или влиять на новую сессию.

**Файлы, разрешённые к изменению после отдельного одобрения:**
1. `src/api.ts` — generation capture/check для JSON API и обоих raw export fetch paths; stale 401 не сбрасывает новую сессию.
2. `src/App.tsx` — generation boundaries и guards на всех асинхронных state-writing continuations; полный reset identity/session state; безопасная повторная загрузка snapshot.
3. `e2e/session-isolation.spec.ts` (новый) — browser acceptance tests для AT-123 и AT-135.
4. `playwright.config.ts` (новый) — isolated local server/browser test config.
5. `package.json`, `package-lock.json`, `.github/workflows/ci.yml` — только минимальная настройка и запуск browser suite; никаких unrelated upgrades.

**Runner proposal:** Playwright. Причина: SPEC-015 требует browser/UI доказательства, а SPEC-017 фиксирует L4 NOT_CONFIGURED/HG-10 OPEN; текущие HTTP integration tests не могут проверить отображение старого состояния в React UI. Playwright — предложение для данного пакета, не существующее установленное решение.

**Positive / negative acceptance:**
- A login → задержать защищённый response → logout/login B → разрешить response A: response A не меняет UI, snapshot, actor, permissions, selected resource, forms, filters, toast или скачивание.
- Тот же сценарий для impersonation switch и 401/expiry старой сессии.
- Logout полностью очищает memberId, role, userName, permissions, impersonatedBy, snapshot, active section, mobile menu, account/modal/form state, warehouse filter, currency selection и transient operation flags; затем B получает только новый snapshot.
- Login/setup/impersonation успешного нового поколения не блокируется завершением старых запросов.
- Негативная проверка: stale 401 от A не очищает token/session B; stale export response не запускает browser download.

**Fixtures:** SPEC-016 `F-IDENTITY` + `F-SECURITY`; синтетические два actor contexts, fixed IDs/time where relevant. Quote-specific target-only UI assertions не включать, пока quote UI отсутствует в legacy source; использовать имеющиеся session-scoped screens/forms as current-source equivalent.

**Definition of Done:**
1. Все async API transports и App continuations, перечисленные в checkpoint 5, защищены от смены generation.
2. AT-123 и AT-135 browser tests существуют и покрывают positive/negative scenarios.
3. `npm run lint`, полный `npm test`, browser suite и `npm run build` проходят на одном commit; каждый результат записан с commit SHA.
4. CI запускает browser suite и сохраняет evidence artifacts без credentials/tokens.
5. После logout/expiry/switch нет state/data leakage между актёрами; нет незавершённых stale callbacks.
6. Никакой статус AC не меняется до воспроизводимого test evidence/review.

**Out of scope:** AT-122, tenant schema/ACL, server-side session transport/CSRF, NS-233, impersonation exit/return policy NS-473, server session semantics, stock/ledger/idempotency, quote domain, any production data/migration/deployment.

**Baseline files fetched:** `package.json` SHA `d10d8b411493c2d4ecaf53b09686388f9f938f08`; `package-lock.json` SHA `c7f8626719b99ef935a8794af9176bbb670200f7`; `.github/workflows/ci.yml` SHA `bb5fc976c61188433832d04161280ef4d48887d3`. All must be fetched again immediately before any approved update.

### Разрешение

До отдельного явного подтверждения не менять перечисленные файлы, не устанавливать Playwright, не запускать тесты/build и не менять CI. Следующий шаг после подтверждения — реализовать только W1-F-CLIENT-01, выполнить его Definition of Done и зафиксировать доказательства в этом журнале.

## 5.7. W1-F-CLIENT-01 — implementation checkpoint 1

**Дата:** 2026-12-06  
**Task:** W1-F-CLIENT-01  
**Статус:** IN_PROGRESS.

### Разрешение владельца
Пользователь ответил «го» на прямой запрос разрешения реализовать W1-F-CLIENT-01 вместе с Playwright, browser tests и CI. Изменения выполняются только в feature branch; merge в main не выполнялся.

### Реализованные изменения в branch
- `src/api.ts`: session generation counter; generation/token snapshot per request; stale response rejection before JSON parsing/result delivery; stale 401 cannot clear newer token or invoke unauthorized handler; both CSV export paths share guarded downloader and re-check generation before Blob processing and before triggering download.
- `src/App.tsx`: generation advances on authenticated identity application and auth-gate reset; identity/session reset clears member, role, display name, permissions, impersonation, snapshot, modals, active section, mobile menu, currency mode, warehouse filter, operation flags and toast; snapshot load is generation-bound and hides old snapshot while next identity loads; stale request errors are suppressed in app-level error/toast paths.
- `e2e/session-isolation.spec.ts`: synthetic A/B actor browser scenarios for delayed old successful state response, stale old 401, role/snapshot reset after logout/login, impersonation switch, currency reset and stale CSV download suppression.
- `playwright.config.ts`: Chromium browser runner against isolated Vite dev server.
- `package.json` + `package-lock.json`: pinned `@playwright/test@1.57.0` and `test:e2e` script.
- `.github/workflows/ci.yml`: npm ci, Playwright Chromium install, typecheck, server tests, browser acceptance tests, build and 14-day artifact upload. Runner pinned to `ubuntu-24.04` after first run showed Playwright 1.57.0 cannot install on the then-selected `ubuntu-26.04`.

### Git / PR
- Branch: `feature/w1-f-client-session-isolation`
- PR: [#21](https://github.com/EZibbb/NSK-sklad/pull/21)
- Latest branch commit at this checkpoint: `d06180832d455d76a49410d3c753c6685e9e9cc8`
- PR is open and ready for review; not merged.
- Changed files: 7; scope remains bounded to the approved package.

### CI evidence so far
- Run `47681199983`, job `146182402483`.
- `npm ci --no-audit --no-fund`: PASS (168 packages installed).
- Initial `npx playwright install --with-deps chromium`: FAIL before typecheck/tests/build because GitHub runner resolved `ubuntu-latest` to `ubuntu-26.04`, unsupported by Playwright 1.57.0.
- Corrective change: `.github/workflows/ci.yml` now uses `ubuntu-24.04`; post-write fetch confirmed.
- No typecheck, server tests, browser tests or build have passed yet. Awaiting new CI run after runner pin.

### AC / test status
- Scope: `AC-CR-SYNC-004` / `NEXORA-AT-123`; `AC-CR-SEC-004` / `NEXORA-AT-135`.
- Fixtures: SPEC-016 `F-IDENTITY` + `F-SECURITY`.
- `AC-CR-SYNC-003` / `NEXORA-AT-122` remains explicitly out of scope.
- No AC status promoted; no test status promoted to PASS. Initial CI environment failure is not an application test result.

### Remaining work
1. Confirm the new PR CI run uses ubuntu-24.04.
2. Resolve any typecheck, server-test, browser-test or build failures.
3. Verify Playwright report/artifacts are uploaded.
4. Review actual source diff and acceptance coverage; only then set READY_FOR_REVIEW or DONE_VERIFIED as warranted.
5. Keep PR unmerged until review/acceptance is complete.

## 5.8. W1-F-CLIENT-01 — CI checkpoint 2: browser fixture correction

**Дата:** 2026-12-06  
**Task:** W1-F-CLIENT-01  
**Статус:** IN_PROGRESS — first full CI reached browser tests; fixture corrected, rerun required.

### CI run 977
- Run: `47681405895`; job: `146183117116`; tested merge commit: `a7d4a42477ac395e1329cdde5a5d63e11e04a67b`.
- Runner: Ubuntu 24.04.5 LTS.
- `npm ci --no-audit --no-fund`: PASS (168 packages).
- Playwright Chromium installation: PASS.
- `npm run lint`: PASS.
- `npm test`: PASS — store suite reported 91 tests passed; HTTP auth integration and multi-process auth tests passed.
- `npm run test:e2e`: FAIL — all 3 scenarios stopped at visibility assertions for synthetic product names. Source inspection confirmed CatalogView intentionally collapses zero-stock categories on initial render; the test fixture had stock zero and therefore the product row was correctly hidden. This was a test-fixture visibility error, not evidence of stale session leakage or an application runtime error.
- Build was skipped because browser tests failed.
- Browser failure artifacts uploaded: artifact ID `16000933801`, SHA256 `868f705b580c0e6c30f46385095c6b263eff54678691ed24aaedbca97f9cdb25`.

### Corrective action
- Updated only `e2e/session-isolation.spec.ts`: synthetic products now carry one fixture stock unit so their category is expanded by the existing default UI behavior.
- Post-write fetch confirmed `warehouses: { fixture: { stock: 1, transit: 0, reserve: 0 } }`.
- New test commit: `2dfdb73cd041185e019b670c0248582b60360f00`.
- No production source changes made in this corrective action.

### Next step
Trigger a fresh PR CI run on the latest branch head. Review browser assertions and traces; if the tests reach actual session checks, fix only demonstrated issues. Build remains unverified until the browser suite passes. Do not promote AC or test statuses yet.

## 5.9. W1-F-CLIENT-01 — final verification checkpoint

**Дата:** 2026-12-06  
**Task:** W1-F-CLIENT-01  
**Статус:** READY_FOR_REVIEW — package CI-verified; owner review/merge pending.

### Final source review
- `src/api.ts`: all JSON API responses and both raw CSV export paths capture request generation and token; `awaitSessionResult` converts stale HTTP and network-level failures into `StaleSessionRequestError`; 401 handling only runs while the captured generation/token remain current; CSV download checks generation before Blob processing and before triggering the browser download.
- `src/App.tsx`: identity boundaries advance generation; prior snapshot is cleared before rendering the new identity; identity, role, permissions, impersonation, active section, mobile menu, currency/filter state, modal state, transient flags and toast are reset; snapshot application and stale operation feedback are generation guarded.
- No server session transport, tenant/ACL migration, database schema, production deployment or unrelated Wave 1 work changed.
- Browser suite is synthetic and deterministic; it verifies the client boundary and does not claim production tenant isolation or server-side mutation cancellation.

### Final CI evidence — run 995
- Run: `47682581593`; job: `146186904096`; event: pull_request.
- Branch head / tested commit: `be8c6ca3d3eb3f874e9bd04c54e625bb7a5c8e73`.
- Runner: Ubuntu 24.04.5; Node 22.
- `npm ci --no-audit --no-fund`: PASS.
- Playwright Chromium install: PASS.
- `npm run lint`: PASS.
- `npm test`: PASS — 91 store tests; HTTP auth integration tests passed, including multi-process auth checks.
- `npm run test:e2e`: PASS — 6 tests, 1 worker, 12.4 seconds.
- `npm run build`: PASS — Vite production build completed.
- GitHub Actions evidence artifact: ID `16002055536`; name `w1-f-client-session-isolation-playwright`; SHA256 `8be5a2cdea43cbc7ac67c4719d907cba90c921fa1d526388ab1fa29eb0dd1a27`; expires 2026-12-20.

### Browser scenarios executed
1. AT-123 — delayed successful response from A after logout/login B cannot overwrite B.
2. AT-123 — stale network failure from A cannot affect B.
3. AT-123 / AT-135 — delayed reserve mutation callback from A cannot write into B.
4. AT-135 — session expiry during reserve form submission clears the open modal before next login.
5. AT-135 — stale 401 from A cannot clear B or restore A permissions.
6. AT-123 / AT-135 — impersonation switch resets UI/currency state and blocks a delayed CSV download from the previous session.

### Acceptance and traceability limitation — intentionally not overstated
- Bounded implementation evidence is complete for the current legacy client session boundary.
- SPEC-015 remains `TEST DESIGN v0.2 — NOT APPROVED FOR IMPLEMENTATION`; its full AT-123/AT-135 definitions include additional fixtures/layers and, for AT-135, quote-detail state that does not exist in the current legacy application. Its rows remain `DESIGN_COMPLETE_BLOCKED`; this package does not silently rewrite the approved test design or mark the full criteria PASS.
- `AC-CR-SYNC-004` and `AC-CR-SEC-004` baseline dispositions are unchanged. No `IMPLEMENTED_VERIFIED` promotion is made. The test suite demonstrates this bounded client slice, not the entirety of future NEXORA acceptance behavior.
- `AC-CR-SYNC-003` / `NEXORA-AT-122` remains out of scope.

### Git / review state
- Branch: `feature/w1-f-client-session-isolation`.
- PR: [#21 — client session isolation](https://github.com/EZibbb/NSK-sklad/pull/21).
- Latest commit: `5ca496a5a7b77a9b900ae2b263b4f9438a3d9594`.
- PR is open and ready for owner review; not merged. Main branch remains unchanged by this package.
- Next: owner reviews PR #21 and explicitly authorizes merge. After merge, select the next bounded Wave 1 package from the existing roadmap; do not create a new audit or new AC.
## 5.10. W1-F-CLIENT-01 — review checkpoint: follow-up snapshot race

**Дата:** 2026-12-06  
**Task:** W1-F-CLIENT-01  
**Статус:** IN_PROGRESS — CI зелёный, но review обнаружил дополнительный race; merge заблокирован до исправления.

### Последняя CI-проверка
- Run #997: `47682904754`; job `146187818920`.
- Tested head: `a0bfdc679d698d746f7dd755c257a00d59027e41`.
- Результат: PASS — dependency install, Chromium, TypeScript, server tests (91 store tests + HTTP auth integration), Playwright 6/6, production build.
- Evidence artifact: `16001777646`, SHA256 `290a32c1e23b9621f9463d0deb398eea5f19b3e7eabf8203ec946e6df11d1ba6`.

### Найденный дефект review
- `src/App.tsx` текущий blob SHA: `7754ac21d47aa6dcfa608f9e8c395ca6121838fc`.
- `loadSnapshot()` возвращает `false`, если generation устарел во время follow-up `/api/state`.
- Ряд mutation handlers делает `await api.<mutation>(); await loadSnapshot(); showToast(...)` и игнорирует результат `loadSnapshot()`.
- Сценарий: mutation A успешно завершилась в generation A; follow-up snapshot A задержан; пользователь переключается на B; snapshot guard корректно возвращает `false`, но вызывающий callback продолжает выполнение и может показать toast/вернуть результат из A в сессии B.
- Затрагивает повторяющиеся transfer/reserve/admin/modal continuations. Это не доказывает утечку snapshot data, но нарушает DoD о запрете stale callbacks/side effects.

### Review action
- PR #21 review comment опубликован: review ID `6212277066`, commit `a0bfdc679d698d746f7dd755c257a00d59027e41`.
- Inline comment: `src/App.tsx:609`.
- Требование исправления: сохранять initiating generation и прекращать continuation после каждого await, если generation изменилась; либо gate side effects/result on successful current-generation snapshot reload. Применить ко всем повторяющимся handlers.
- Добавить browser regression: A mutation returns success → hold its follow-up `/api/state` → switch/login B → release A snapshot → assert no A toast/result/state appears under B.
- После исправления выполнить полный CI и повторный source review.

### Ограничения
- PR остаётся открытым и не слитым; `main` не менялся.
- AC baseline, SPEC-015 statuses и scope пакета не изменять.
- Следующий пакет Wave 1 не начинать до закрытия W1-F-CLIENT-01.

## 5.11. W1-F-CLIENT-01 — regression test correction after CI #1005

**Дата:** 2026-12-06  
**Task:** W1-F-CLIENT-01  
**Статус:** IN_PROGRESS — test-only correction committed; full CI rerun pending.

### CI #1005 result
- Run: `47683501124`; job: `146189771681`; tested PR head: `3032d2b29aa883000856f7085ebf9a6a4961c360`.
- TypeScript: PASS.
- Server tests: PASS — 91 store tests; HTTP auth integration and multi-process auth checks passed.
- Browser suite: FAIL — 6/7 passed. The seventh follow-up-snapshot race scenario timed out clicking `Выйти` because the still-open reserve modal correctly intercepted pointer events. This was a test interaction issue; the held mutation continuation remained pending as intended. Production build was skipped after the browser failure.
- Failure artifact: `16001164815`, SHA256 `b2c807658203d2e2107c21680153dc01d3a07dad4e7b40328158ae23bd05e4f1`.

### Corrective test-only change
- File: `e2e/session-isolation.spec.ts`.
- Before logout in the pending follow-up-snapshot scenario, explicitly close the reserve modal using its accessible `Закрыть окно` button; then switch identity while the follow-up snapshot remains held.
- No production source, scope, AC disposition, or SPEC-015 status changed.
- Commit: `65b2c2dce267061acee4e93b595d9e895a34359f`.
- Blob SHA after post-write fetch: `1b7dae47d8bb45c6a97ec3f72fa39e91818cdc39`; exact replacement verified.

### Next step
- Wait for and inspect the full CI run on head `65b2c2dce267061acee4e93b595d9e895a34359f`.
- Require all browser scenarios and production build to pass; then repeat focused source review of stale mutation continuations.
- Keep PR #21 open and unmerged. Do not start another Wave 1 package.


## 5.12. W1-F-CLIENT-01 — correction after CI #1009

**Дата:** 2026-12-06  
**Task:** W1-F-CLIENT-01  
**Статус:** IN_PROGRESS — test interaction corrected; full CI rerun pending.

### CI #1009
- PR run: `47683912793`; push run: `47683908310`; tested PR merge commit: `1c84d8751ea19df6d615d2251e973454ad70c065`; head commit at run: `7552286ffa4b7b758b3e5a803bd138654b99c912`.
- TypeScript: PASS.
- Server tests: PASS — 91 store tests; HTTP auth integration and multi-process auth checks passed.
- Browser suite: FAIL — 5/7 passed. Both failures were test interaction timeouts around the reserve modal, not assertion failures showing cross-session state leakage:
  1. First reserve scenario clicked `Отмена`, which already closes/unmounts the modal, then incorrectly waited for a second `Закрыть окно` button that no longer existed.
  2. Follow-up snapshot scenario left the reserve modal open, so its dialog overlay intercepted the logout click.
- Production build: SKIPPED because browser tests failed.
- Evidence artifact: `16002198695`; SHA256 `cc0fbd00d8bd799055d67457af98f5a9b9f5f143c8cac69b7a828d79d25dbfbd`.

### Corrective test-only change
- File: `e2e/session-isolation.spec.ts`.
- First scenario: retain user-like `Отмена` action and assert the reserve dialog is gone; remove the redundant close-button click.
- Follow-up snapshot scenario: explicitly close the still-open reserve modal with its accessible `Закрыть окно` control before logout, while keeping the follow-up snapshot held.
- No application source, package scope, AC disposition, or SPEC-015 status changed.
- Code commit: `19b5a2af28a2eb4f7fcfb4c73370fa102d69bfa7`.
- Pre-write blob SHA: `1b7dae47d8bb45c6a97ec3f72fa39e91818cdc39`.
- Post-write blob SHA: `6c0a9529e07818e576261eecc66392a9a2d38e6c`; exact replacement verified by fresh fetch.

### Next step
- Inspect CI on the latest branch head after this test-only correction.
- Require all 7 browser tests and production build to pass; then perform the focused source review of stale mutation continuations.
- Keep PR #21 open and unmerged. Do not start another Wave 1 package.


## 5.13. W1-F-CLIENT-01 — stale continuation review and final CI checkpoint

**Дата:** 2026-12-06  
**Task:** W1-F-CLIENT-01  
**Статус:** READY_FOR_REVIEW — bounded implementation и проверки завершены; ожидается owner review/решение о merge.

### CI на актуальном PR HEAD
- PR workflow run: `47684422477`; job: `146192728662`.
- Tested HEAD: `3476f52dd9ce7afd61ed19bf841d33376f67720d`.
- Итог: SUCCESS.
- TypeScript check: PASS.
- Server tests: PASS — 91 store tests; HTTP auth integration и multi-process auth race/rate-limit checks прошли.
- Browser acceptance: PASS — 7/7 Playwright tests.
- Production build: PASS.
- Browser evidence artifact: `16002561615`; SHA256 `49f4a74a35d78f86bbc11def3dc036b928a7e647591f27f39286edba86df6759`.

### Focused source review после исправления
- `src/App.tsx`, blob SHA `b33dae305bfc89dfd4decf9adb1ac439f14e7dc5`: повторно просмотрены все mutation callbacks, затронутые review. Каждый callback фиксирует initiating generation, проверяет её после mutation await и прекращает выполнение, если `reloadSnapshotForGeneration(generation)` возвращает false. Success toast/result не публикуются после смены сессии.
- Проверены также auth/setup/login/impersonation continuations: generation проверяется после сетевых await; snapshot reload не даёт устаревшей сессии записать данные; post-await toast дополнительно gated текущей generation.
- `src/api.ts`, blob SHA `544d601ea7924c4e8faac3a564670904c534f863`: API response, JSON body, обе CSV export ветки, blob и фактический download защищены captured generation; stale 401 не сбрасывает token новой сессии.
- `e2e/session-isolation.spec.ts`, blob SHA `6c0a9529e07818e576261eecc66392a9a2d38e6c`: добавлен точный regression timing — mutation A успешно завершается, follow-up snapshot A удерживается, пользователь переключается на B, snapshot A отпускается; тест проверяет отсутствие toast A и данных A в B. Весь набор 7/7 прошёл в CI.
- Review comment `4818067842` / review `6212277066` на `src/App.tsx` остаётся в истории PR; исправление и regression test подтверждены на текущем HEAD. Сам факт наличия comment не трактуется как автоматическое formal resolution.

### Границы и остаточные ограничения
- PR #21 остаётся OPEN, NOT MERGED; base `main` не менялся.
- Полные AC baseline dispositions не повышались. Это закрывает только bounded client slice пакета; SPEC-015 full AT-123/AT-135 остаётся за пределами этой приёмки, в частности отсутствующий в legacy UI quote-detail слой.
- `AC-CR-SYNC-003` / `NEXORA-AT-122`, серверный session transport/CSRF, impersonation exit policy и tenant/ACL work остаются out of scope.
- Следующий Wave 1 package не начинать до merge/закрытия W1-F-CLIENT-01.

### Git
- Branch HEAD: `3476f52dd9ce7afd61ed19bf841d33376f67720d`.
- Journal pre-write blob SHA: `63fe9eab0375905a484cb39cc6eb3b6ced1545ae`.


## 5.14. W1-F-CLIENT-01 — owner-approved squash merge

**Дата:** 2026-12-06  
**Task:** W1-F-CLIENT-01  
**Статус:** MERGED_PENDING_MAIN_CI.

- Владелец подтвердил: «ЕСЛИ ВСЕ ОК, ТО ДА» после проверки зелёного CI и готовности пакета.
- Перед merge повторно проверены актуальный protocol и execution state, PR #21, точный head SHA и PR checks.
- PR #21: CLOSED, MERGED; merge timestamp `2026-12-06T18:27:19Z`.
- Merge method: squash.
- Source HEAD: `954e3c79ad09cd1698bb1ab1860c8f3e00930056`.
- Merge commit в `main`: `c17c8bf4b1016a1be12c4dbc9ca101a9c3d72076`.
- PR CI run #1015 (`47685016244`) на source HEAD: SUCCESS.
- Push CI run #1014 (`47685010019`) на source HEAD: SUCCESS.
- После merge обнаружен post-merge main push CI run #1016 (`47685368014`) на merge commit; на момент записи QUEUED. Не объявлять пакет DONE_VERIFIED до его завершения.
- Исторический review comment `4818067842` фиксировал stale continuation race; исправление подтверждено source review и 7/7 browser regression tests до merge.
- Scope не расширялся; другие AC и Wave 1 пакеты не закрывались этим merge.

### Git / журнал
- Main journal pre-write blob SHA: `73d47c12a401127346790314d773ac46c0bc3e11`.


## 5.15. W1-F-CLIENT-01 — post-merge verification and closure

**Дата:** 2026-12-06  
**Task:** W1-F-CLIENT-01  
**Статус:** DONE_VERIFIED.

- Post-merge push run #1016 (`47685368014`) был автоматически отменён следующим push, не трактуется как PASS или FAIL.
- Следующий main push run #1017 (`47685418006`) выполнен на commit `19e7e66e0ef7167ada6c5f9fb2392210370e0ca5`, являющемся прямым потомком merge commit `c17c8bf4b1016a1be12c4dbc9ca101a9c3d72076`.
- Run #1017: SUCCESS. Единственный CI job `Typecheck, tests and build` и все его шаги завершились SUCCESS: dependency install, Chromium setup, TypeScript, server tests, browser acceptance tests, production build, upload browser evidence.
- PR #21 подтверждён как CLOSED / MERGED; merge commit `c17c8bf4b1016a1be12c4dbc9ca101a9c3d72076`.
- Поэтому пакет W1-F-CLIENT-01 закрыт как DONE_VERIFIED в пределах утверждённого bounded scope.
- Не повышать baseline dispositions AC-CR-SYNC-004 / AC-CR-SEC-004 автоматически: full AC / SPEC-015 coverage и отсутствующий quote-detail layer остаются за пределами этого bounded package.

### Следующий шаг — Wave 1 package selection (без изменения кода)
- Roadmap Wave 1 остаётся источником очередности: ACL-001–012, SEC-001–010, SYNC-001–013, AUDIT-001–003 и shared OPS-006/008/011.
- Audit report прямо предписывает начать Wave 1 с bounded design-to-code contract для tenant/actor ownership, route-to-policy enforcement, command idempotency/versioning и audit events; перед кодом требуется пакет с точными AC IDs, миграциями и тестами, затем отдельное разрешение владельца.
- Текущий источник показывает, что приложение остаётся legacy single-company baseline без tenant entity/context; server authorization audit фиксирует отсутствие tenant isolation, object-level ownership и role-based data projections. Это нельзя маскировать узким UI-only исправлением.
- Кандидат для следующего package: сначала выбрать один server-side authorization vertical slice с прямыми HTTP positive/negative tests; точные route/AC boundaries должны быть установлены по актуальному коду и нормативным документам до запроса owner approval.
- Запрещено начинать implementation, миграции или менять тесты/CI до явного согласования следующего package. Повторный общий аудит не требуется.

### Git / evidence
- Merge commit: `c17c8bf4b1016a1be12c4dbc9ca101a9c3d72076`.
- Post-merge verification commit: `19e7e66e0ef7167ada6c5f9fb2392210370e0ca5`.
- CI run #1017: `47685418006`, SUCCESS.
- Main journal pre-write blob SHA: `e6e69d132d0f14072a6a10003cba64d4913ada20`.


## 5.16. Wave 1 — bounded server authorization package proposal

**Дата:** 2026-12-06  
**Preparation task:** W1-PREP-02  
**Proposed implementation task:** W1-AUTHZ-FXHIST-01  
**Status:** DONE_VERIFIED — owner-approved route guard and HTTP regression tests committed; CI #1023 SUCCESS on current implementation and journal state.

### Основание и source evidence

- `GET /api/fx-rate/history` is registered with `requireAuth` only in `server.ts` (blob SHA `86818ec2f210874361c64f55048c19b3d833da6e`). The handler returns `warehouseStore.getFxHistory(limit)` without a role-specific authorization check.
- `ROLE_DEFINITIONS` in `shared/types.ts` (SHA `67e517ecda43b548b92925e7b2078eecf9bc6f86`) already defines `canManageFx`: true for Director/admin, false for Manager and Warehousekeeper.
- The adjacent `PATCH /api/fx-rate` already uses `requirePermission('canManageFx')`; this proposal reuses the existing permission rather than inventing a new capability.
- Owner decision S1 in `NEXORA_OWNER_DECISION_REGISTER_PHASE4.md` (SHA `b15744fcde089b8ddc2d6642a9a72ef81c97cee1`) grants Director full company-level FX history and limits other roles to their authorized operational/business data. The same document explicitly leaves the full role × endpoint × field × filter × export matrix open; this proposal is deliberately limited to the unfiltered FX-history endpoint.
- Existing `server/auth.integration.test.ts` (SHA `edfaf794402a9f5170dad85af76f3565e8d1fc2e`) tests that Manager cannot PATCH FX settings, but has no direct HTTP assertion for `GET /api/fx-rate/history`.
- Normative traceability: Wave 1 → Master Spec §3 and §12 → `AC-CR-ACL-002` (bounded route-level slice only) → `NEXORA-AT-085` (target-specific direct HTTP scenario; full matrix remains blocked). Fixtures: SPEC-016 `F-IDENTITY` + `F-SECURITY` (`SEC-DIR`, `SEC-MGR`, `SEC-WH`, `SEC-ANON`).

### Exact proposed scope

**Goal:** restrict the complete FX-history response to Director/admin using the existing server-derived permission.

**Allowed files after approval:**
1. `server.ts` — add `requirePermission('canManageFx')` to `GET /api/fx-rate/history`.
2. `server/auth.integration.test.ts` — direct HTTP positive/negative authorization assertions.

**Required tests:**
- Director/admin with a valid session receives HTTP 200 and the expected history response shape.
- Manager receives HTTP 403.
- Warehousekeeper receives HTTP 403.
- Anonymous request receives HTTP 401.
- Repeat denied requests with ordinary `limit` query values; query parameters must not bypass authorization.
- Existing FX update authorization tests remain passing; this package must not change `GET /api/fx-rate` or `PATCH /api/fx-rate` behavior.

**Definition of Done:**
1. The route enforces `canManageFx` before reading/serializing history.
2. All four actor cases above pass through direct HTTP integration tests.
3. `npm run lint`, `npm test` and `npm run build` pass on the same commit; CI result is recorded.
4. Source diff contains only the two approved implementation/test files plus this execution journal.
5. No AC baseline status is promoted; the package proves only this route-specific slice, not full `AC-CR-ACL-002` / `NEXORA-AT-085`.

### Explicitly out of scope

- `GET /api/ledger` and ledger export/actor visibility matrix.
- Warehousekeeper DTO projection, `/api/state`, product/catalogue, FX current-rate and CSV export permissions.
- Tenant isolation, manager ownership/assignee checks, warehouse grants and any schema/migration.
- Reservation/transfer/stock mutation authorization.
- Impersonation return policy, session transport/CSRF, audit integrity and all unrelated Wave 1 work.
- No code, tests, package files, CI, database or build changed/run during preparation.

### Readiness and next step

This is a cohesive, low-dependency server-side authorization slice using an already-approved role permission and an existing HTTP test harness. It does not resolve the larger tenant/ownership/warehouse ACL blockers. The package is ready for owner review; implementation is prohibited until explicit approval of this exact scope.


### Implementation evidence (in progress)

- Owner approved the exact package scope in conversation on 2026-12-06.
- `server.ts`: added `requirePermission('canManageFx')` to `GET /api/fx-rate/history`. Commit `9f1403278f2af912cb3033dcbf5cbbc90672efb2`; verified post-write blob SHA `06df35f0b0fa13fe7572e3a7d197572f5c63a7cd`.
- `server/auth.integration.test.ts`: added Director 200 + array-shape, Manager 403, Warehousekeeper 403, anonymous 401 assertions, including `limit=10`. Commit `227a98f4e735cee869cdf213a71f51c585b9f3e0`; verified post-write blob SHA `0112da4909b0a07873431adca0c2e55dabaa1c4f`.
- GitHub Actions CI run #1021 (`47687714533`) on test commit `227a98f4e735cee869cdf213a71f51c585b9f3e0` was cancelled by subsequent pushes before TypeScript/tests/build completed (not a test failure and not a pass). The replacement run #1023 (`47687843316`) completed SUCCESS on commit `996787978017cdce0df131ff912cbcc8b9a8816b`; TypeScript check (`npm run lint`), server tests (`npm test`), browser acceptance (`npm run test:e2e`), production build (`npm run build`) and evidence upload all PASS.
- No migrations or other implementation files were changed.


### Verification closure

- Package status: `DONE_VERIFIED` for the exact bounded route slice only.
- CI run #1023: `47687843316`, SUCCESS; run URL: https://github.com/EZibbb/NSK-sklad/actions/runs/47687843316.
- Verified on commit `996787978017cdce0df131ff912cbcc8b9a8816b`, which contains the approved route/test changes and the execution journal; no implementation changes followed the test commit.
- No migrations, no additional endpoints, and no AC baseline promotion. Full `AC-CR-ACL-002` / `NEXORA-AT-085` remain NOT_VERIFIED beyond this bounded route proof.
- Next Wave 1 package remains unselected; do not start another implementation scope without fresh journal review and explicit owner approval.


## 5.16. Проверка одобренного пакета W1-AUTHZ-FXHIST-01 — scope уже присутствует в main

**Дата проверки:** 2026-12-06.

Владелец одобрил пакет W1-AUTHZ-FXHIST-01 для GET /api/fx-rate/history. Перед изменением кода выполнена обязательная повторная сверка актуального main и нормативной трассировки. Обнаружено, что исходная предпосылка предложения была неверной: требуемая проверка доступа уже присутствует в main.

- `server.ts`, blob SHA `06df35f0b0fa13fe7572e3a7d197572f5c63a7cd`, строка 628: маршрут уже использует `requireAuth` и `requirePermission('canManageFx')`.
- `server/auth.integration.test.ts`, blob SHA `0112da4909b0a07873431adca0c2e55dabaa1c4f`, строки 451–466: уже есть HTTP assertions: Director получает 200, Manager получает 403, anonymous получает 401.
- `AC-CR-ACL-002` и `NEXORA-AT-085` задают общую матрицу авторизации по операциям/записям/ролям. FX-history slice сам по себе не закрывает этот AC целиком.

**Решение по пакету:** не вносить дублирующие изменения и не создавать фиктивный diff. W1-AUTHZ-FXHIST-01 закрывается как `CANCELLED` (no-op: требуемая узкая реализация и три HTTP-проверки уже находятся в main); это НЕ означает свежий запуск тестов, статус `DONE_VERIFIED` или закрытие AC-CR-ACL-002. Пакет не засчитывается как новый implementation increment.

**Проверка:** выполнен read-only fetch актуальных файлов main; код, тесты, CI и конфигурация не менялись; тесты/build в рамках этой проверки не запускались.

**Следующий шаг:** выбрать следующий действительно отсутствующий bounded server-authorization slice из Wave 1, сначала подтвердив gap по нормативному AC, route и существующим HTTP-тестам; отдельное одобрение потребуется только если следующий scope выходит за уже данное разрешение.


## 5.17. Исправление статуса FX-history package и следующий ACL blocker

**Дата:** 2026-12-06.

### Коррекция записи 5.16

Предыдущая запись 5.16, добавленная после повторного fetch, ошибочно трактовала уже реализованный результат как исходное состояние и присвоила пакету CANCELLED. Это неверно и отменяется настоящей записью.

Каноническая история исполнения в предшествующей части раздела 5.16 подтверждает:
- До реализации маршрут был только с `requireAuth` (исходный blob `server.ts` SHA `86818ec2f210874361c64f55048c19b3d833da6e`), тестов FX-history authorization не было (исходный test blob SHA `edfaf794402a9f5170dad85af76f3565e8d1fc2e`).
- После одобрения владельца были внесены route guard и HTTP assertions; итоговые blobs: `server.ts` `06df35f0b0fa13fe7572e3a7d197572f5c63a7cd`, `server/auth.integration.test.ts` `0112da4909b0a07873431adca0c2e55dabaa1c4f`.
- CI #1023 / run `47687843316` завершился SUCCESS на commit `996787978017cdce0df131ff912cbcc8b9a8816b`; этот результат уже зафиксирован в исходной implementation evidence и verification closure.

**Правильный статус:** `W1-AUTHZ-FXHIST-01 = DONE_VERIFIED` в границах узкого route slice. Поздняя формулировка `CANCELLED / no-op` в конце предыдущей записи 5.16 ошибочна и не должна использоваться. Полный `AC-CR-ACL-002` / `NEXORA-AT-085` остаётся NOT_VERIFIED.

### Следующий найденный пробел и блокирующая зависимость

- `server.ts:1087`: `GET /api/csv/export` защищён только `requireAuth` и сериализует полный каталог и активные складские данные без role/warehouse projection.
- Master Spec §3 и §17.1 прямо фиксирует Warehousekeeper commercial-field exposure и authenticated-only full catalogue CSV export как текущие source gaps.
- Master Spec §12 и SPEC-004 (blob SHA `be62b6e35b5942ddb56565e584b14d64a4a0eeb5`, строки 49–50) требуют отдельной export authorization: Director — full tenant scope; Manager — assigned/owned business records; Warehousekeeper — assigned-warehouse operational fields only; export ACL применяется до serialization и audit.
- `AC-CR-ACL-007` / `NEXORA-AT-090` требуют исключить цены/скидки/маржу и лишние поля, включая прямой HTTP и export.
- Текущая модель не содержит warehouse assignment principal: `shared/types.ts` (SHA `67e517ecda43b548b92925e7b2078eecf9bc6f86`) Product описывает коммерческие price tiers и warehouse stock buckets, но не user-to-warehouse grants; `server/store.ts` (SHA `600328ee5460f9e4b2f28efbacb556a3bb6accb8`) `getProducts()` и `getSnapshot()` возвращают общий каталог/снимок. Поэтому нельзя безопасно реализовать требуемую Warehousekeeper export projection простым удалением нескольких CSV columns: неизвестно, какие склады и строки разрешены конкретному сотруднику.

**Решение:** не начинать CSV export code slice до определения и реализации warehouse assignment/authorization source of truth. Это не отменяет подтверждённый gap. Не придумывать назначение склада, не возвращать полный экспорт кладовщику и не подменять требование простым blanket-deny, если это противоречит целевой роли ограниченного экспорта.

**Следующий разрешённый шаг:** read-only определить минимальный нормативно согласованный vertical slice для server-derived warehouse grants (membership/user assignment, grant lifecycle, endpoint policy, positive/negative direct HTTP tests) и проверить существующие DB/migration patterns. Затем зафиксировать bounded proposal в этом журнале. Никаких изменений кода/схемы/тестов/build до отдельного owner approval.

**Проверка:** read-only fetch protocol/state/spec/source выполнен; код, тесты и CI не менялись и не запускались.


## 5.18. W1-PREP-03 — read-only сверка tenant/membership prerequisites для warehouse grants

**Дата:** 2026-12-06.  
**Задача:** W1-PREP-03.  
**Статус:** DONE_VERIFIED — read-only source/spec reconciliation завершена; implementation package пока BLOCKED на архитектурной зависимости.

### Цель и граница

Определить, можно ли безопасно реализовать следующий найденный ACL gap — назначение складов сотрудникам и ограничение Warehousekeeper — поверх текущей SQLite-модели. Проверка ограничена существующими нормативными документами, migration patterns, team/warehouse persistence и API. Код, схема, тесты, build и CI не менялись и не запускались.

### Свежие источники и доказательства

- Обязательный регламент: `docs/PROJECT_WORK_PROTOCOL.md`, blob SHA `c3c85dd74634c02a5d0f9e806e484011010f44d6`.
- Журнал до этой записи: `docs/PROJECT_EXECUTION_STATE.md`, blob SHA `8aaa48f87eb829c608236f77e221a355a8036166`.
- Индекс истории: `docs/history/README.md`, blob SHA `3610329248b74f8e3affa51fd3177fb9647fb943`.
- Нормативный Master Spec: `docs/history/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md`, blob SHA `4a89e8af32b919902ea67c3c7735d86506bdcd3c`.
- Roadmap/source audit: `docs/history/NEXORA_IMPLEMENTATION_AUDIT_REPORT_2026-12-05.md`, blob SHA `5878159346a5793d7ad22bc2d1c16462b459dc7b`.
- Role matrix SPEC-004: blob SHA `be62b6e35b5942ddb56565e584b14d64a4a0eeb5`.
- Acceptance catalogue SPEC-002, test inventory SPEC-015 and fixture blueprint SPEC-016 inspected. Exact relevant test IDs: `NEXORA-AT-085`, `NEXORA-AT-090`, `NEXORA-AT-094`, `NEXORA-AT-095`.
- Logical data model SPEC-011: `docs/spec/NEXORA_DATA_MODEL_DRAFT.md`, blob SHA `93cacd669a4e2ba5e68ba151073cfbf4666c6fb4`; source reconciliation: `docs/spec/NEXORA_DATA_MODEL_SOURCE_RECONCILIATION_DRAFT.md`, blob SHA `59cd28ad80ce23397e27e3909750e1f315b3e3a6`; server authorization audit: `docs/spec/NEXORA_SERVER_AUTHORIZATION_AUDIT_DRAFT.md`, blob SHA `620a60807da228fd3ff35fbbd8ac1de976434954`.
- Current source snapshots: `server/db.ts` SHA `b2d40f178b86d065795de6ea1cd0bdc2c2c4cfd1`; `server/store.ts` SHA `600328ee5460f9e4b2f28efbacb556a3bb6accb8`; `server.ts` SHA `06df35f0b0fa13fe7572e3a7d197572f5c63a7cd`; `shared/types.ts` SHA `67e517ecda43b548b92925e7b2078eecf9bc6f86`.

### Подтверждённая нормативная трассировка

- Master Spec §2–3: NEXORA — multi-tenant SaaS; tenant-owned users, warehouses, stock and exports are isolated server-side; Director governs employee/warehouse access; Warehousekeeper sees minimum operational data.
- Master Spec §12: effective authorization order is active membership → server-derived tenant → role → tenant/resource ownership → warehouse grants → field projection → resource state/export grant. Missing scope is deny, never wildcard. Transfer requires authorization for both source and destination warehouses.
- SPEC-004: Warehouse directory administration is Director-only; Warehouse operational export is limited for Manager/Warehousekeeper; Customer business export is separately scoped and audited.
- SPEC-002 `AC-CR-ACL-007` / SPEC-015 `NEXORA-AT-090`: positive operational DTO fields (product/warehouse/quantity/action) and negative direct endpoint/query/export attempts for prices, discounts, margin and unnecessary requisites.
- `AC-CR-ACL-012` / `NEXORA-AT-095`: warehouse least privilege must regress across direct HTTP, IDOR, field overfetch, stale/replayed grant and disabled-user cases.
- `AC-CR-ACL-011` / `NEXORA-AT-094`: employee offboarding must preserve author identity and assignment history; this matters because current employee deletion physically removes the team row.
- `AC-CR-ACL-002` / `NEXORA-AT-085`: direct HTTP authorization across operations and denied-side-effect assertions. None of these full ACs can be promoted by a grant-table-only change.

### Что реально существует в коде и миграциях

1. `server/db.ts` has migrations `0001_init`–`0008_inbound_transit_review_registry` and a transactional migration runner using `_migrations`. This is a usable migration mechanism.
2. Migration `0001_init` creates global `warehouses` and `team_members`; there is no `tenants`, `users`, `memberships` or user-to-warehouse grant relation in migrations 0001–0008.
3. `team_members` is currently a single-company employee/credential record. `sessions.member_id` references it only by value; the target Membership model in SPEC-011 separates global User from tenant Membership.
4. `addTeamMember` and `updateTeamMember` persist actor context in the existing ledger. `removeTeamMember` revokes sessions and then physically deletes the employee row; there is no preserved membership/offboarding record or grant history.
5. `GET/POST/PATCH/DELETE /api/team` are Director-gated through `canManageTeam`; warehouse create/update/archive/restore are Director-gated through `canManageWarehouses`. The API contract already lists employee warehouse assignment as a target warehouse operation, but no such endpoint exists.
6. The existing current role map has coarse role capabilities only; it does not carry tenant membership or warehouse-grant scope in authenticated request context. `GET /api/csv/export` still returns the full catalogue, and warehouse-scoped operational commands currently do not check assigned warehouses.

### Архитектурный blocker — нельзя добавлять grants поверх глобальных IDs

Нельзя безопасно добавить только таблицу вида `member_id → warehouse_id` и объявить задачу решённой:

- Both referenced entities are global in the current schema, while the approved target is tenant-scoped. Such a relation cannot prove that the member and warehouse belong to the same tenant.
- A grant FK to `team_members` conflicts with the current hard-delete employee path unless offboarding/deactivation and historical retention are designed together.
- The server has no tenant context to derive. Client-supplied tenant IDs or a default/global tenant must not be trusted or silently invented.
- Grant lifecycle needs stable membership identity, Director-only grant/revoke authority, actor/time attribution, active/revoked history and transactional re-checks. A mutable display name or role alone is not a principal.
- A grant record by itself does not implement warehouse authorization: list/read projections, both ends of transfers, reserve fulfilment and export must apply the grant before query/serialization/mutation.

Therefore the CSV export fix remains blocked. Do not substitute a role-only blanket deny, a guessed default warehouse, or a non-tenant-aware grant table.

### Implementation package disposition

**No implementation-ready package is approved by this read-only step.** The dependency is not merely a missing table: the approved target identity model requires Tenant → User → Membership, while the current persistence is a single-company `team_members` model and all current warehouses are global.

Before proposing a code package, prepare one bounded tenant/membership migration design using SPEC-011 as the logical target and explicitly reconcile:
- deterministic mapping of the existing single-company data and current seeded Director/Manager/Warehousekeeper accounts into an initial tenant and memberships;
- tenant ownership and composite FK strategy for warehouses and every resource that the first ACL slice will query or mutate;
- session-to-membership binding and active-membership revalidation on every request;
- employee deactivation/offboarding and stable historical actor retention (no hard-delete cascade);
- Director-only membership and warehouse-grant lifecycle, including grant/revoke actor/time/reason and revocation semantics;
- positive/negative direct HTTP tests and migration/rollback rehearsal, with no client-authoritative tenant/member/warehouse scope.

The first implementation slice after that design must remain narrow and prove one end-to-end warehouse-scoped operation with its positive/negative HTTP tests. CSV export and broad DTO projection stay out of that first slice unless the same complete tenant/field/export policy can be proven without scope expansion.

### Проверки и ограничения

- Read-only fetch/reconciliation of the protocol, state, history index, Master Spec, roadmap, role matrix, AC/test/fixture definitions, logical/source data models, authorization audit and source files completed.
- No source/schema/test/config/documentation other than this execution journal changed; no test/build/CI was run.
- No acceptance baseline status changed; `AC-CR-ACL-007`, `AC-CR-ACL-011`, `AC-CR-ACL-012` and full `AC-CR-ACL-002` remain unpromoted.
- **Next permitted step:** prepare the bounded tenant/membership migration design and its exact file/AC/test/rollback boundary; only then request approval for that implementation scope.


## 5.19. W1-PREP-04 — bounded tenant/membership migration design

**Дата:** 2026-12-06.  
**Задача подготовки:** W1-PREP-04.  
**Статус:** DONE_VERIFIED — design/source reconciliation завершена; implementation package сформирован для owner approval, код не менялся.

### Цель и решение по границам

Подготовить исполнимую последовательность перехода от текущей single-company модели `team_members` к нормативной модели Tenant → User → Membership → Session. Не смешивать identity foundation с полной миграцией всех бизнес-таблиц и warehouse ACL в один пакет.

**Ключевое архитектурное решение:** первым implementation package предлагается только identity foundation с одним legacy tenant, User/Membership, membership-bound sessions и сохранением исторической идентичности. Создание второго tenant, tenant-owned resource queries, warehouse grants, warehouse DTO projection и CSV export остаются закрытыми до следующих отдельных пакетов. Это предотвращает ложное заявление о multi-tenant isolation до появления tenant predicates и composite FK на бизнес-данных.

### Нормативная трассировка

- Wave 1: shared platform / identity / authorization foundations; порядок не меняется.
- Master Spec: §2–3 (tenant и роли), §12 (server-derived tenant, active membership, resource ownership, warehouse grant order), §16 (session validation), §17–18 (authorization and persistence contract).
- SPEC-011 `NEXORA_DATA_MODEL_DRAFT.md`: §2, §7–9 — global User, tenant-scoped Membership, session active membership, composite tenant references, no cascade deletion.
- SPEC-012 `NEXORA_DATA_MODEL_SOURCE_RECONCILIATION_DRAFT.md`: DATA-01 (tenant isolation absent), DATA-08 (session model incomplete), source-to-target identity mapping.
- SPEC-004: tenant-bound role; Director-only employee administration; Warehousekeeper least privilege; grant and export are separate controls.
- Exact AC affected (partial slices only; no full AC closure claimed): `AC-CR-ACL-001` (stable subject identity), `AC-CR-ACL-008` (actor attribution), `AC-CR-ACL-011` (offboarding/history), `AC-CR-SEC-003` (session lifecycle). `AC-CR-ACL-002`, `AC-CR-ACL-007`, `AC-CR-ACL-012` remain blocked/partial until resource/warehouse enforcement exists.
- Exact SPEC-015 target scenarios: `NEXORA-AT-084` (stable membership identity subcase), `NEXORA-AT-091` (server-derived actor subcase), `NEXORA-AT-094` (deactivation/history-retention subcase), `NEXORA-AT-095` (identity/session regression subset). These are subsets only; full scenarios require commercial ownership, warehouse grants and broader ACL coverage.
- Fixtures: SPEC-016 `F-IDENTITY` (TEN-A, TEN-B, U-DIR-A, U-MGR-A, U-WH-A, U-DISABLED-A) and `F-SECURITY` (SEC-DIR, SEC-MGR, SEC-WH, SEC-ANON). Current aliases map U-DIR-A → `usr-director`, U-MGR-A → `usr-manager-1`, U-WH-A → `usr-storekeeper`; TEN-B and multi-membership cases are target-only and must not be enabled in this first package.

### Source facts reconciled

- `server/db.ts` SHA `b2d40f178b86d065795de6ea1cd0bdc2c2c4cfd1`: migrations `0001`–`0008` run transactionally; `team_members` contains login, role, name/title, active flag and password/PIN hashes; `sessions` contains token hash and member ID but no User/Membership FK.
- `server/store.ts` SHA `600328ee5460f9e4b2f28efbacb556a3bb6accb8`: account seed, login, team CRUD, session issue/verify/revoke and active-admin guard all query `team_members`; session verification already reads current role/active state from the employee row.
- `server/legacyImport.ts` SHA `5887b09e9f2afa7f4a7da0705dda2fdd0b3c6824`: legacy JSON import writes `team_members`; this path must be migrated with the primary store, not left as a second identity writer.
- `server.ts` SHA `06df35f0b0fa13fe7572e3a7d197572f5c63a7cd`: auth middleware builds actor context from verified session; team routes expose create/update/delete; `DELETE /api/team/:id` currently invokes physical deletion.
- `shared/types.ts` SHA `67e517ecda43b548b92925e7b2078eecf9bc6f86`: current API/client identity is represented as `memberId`; implementation must preserve the current API field as a compatibility alias for the stable Membership ID during this package, while server authorization derives User, Membership, tenant and role from DB joins.
- `src/api.ts` SHA `544d601ea7924c4e8faac3a564670904c534f863` and `src/components/AdminControlView.tsx` SHA `2bf6e56f8cba4641542ddcb6d8581786ec688518`: team UI currently calls a DELETE-style remove action; the approved package must change its semantics/label to deactivation, not permanent deletion.
- Existing tests: `server/auth.integration.test.ts` SHA `0112da4909b0a07873431adca0c2e55dabaa1c4f`; `server/store.test.ts` SHA `5316218a98d4bb79956becb22a3bf242244beb4c`. Legacy auth tests directly inspect the old table and must be split into pre-migration fixture setup and post-migration assertions.
- Normative data model SPEC-011 SHA `93cacd669a4e2ba5e68ba151073cfbf4666c6fb4`; source reconciliation SPEC-012 SHA `59cd28ad80ce23397e27e3909750e1f315b3e3a6`; role matrix SPEC-004 SHA `be62b6e35b5942ddb56565e584b14d64a4a0eeb5`; SPEC-015 current SHA `3c977e98efedddac41e3b8540d456908ab6b98e3`; SPEC-016 current SHA `67e66ceae393b444982fc553cafea8c0a3e071c2`; Master Spec SHA `4a89e8af32b919902ea67c3c7735d86506bdcd3c`; roadmap report SHA `5878159346a5793d7ad22bc2d1c16462b459dc7b`.

### Proposed implementation package — W1-ID-FOUNDATION-01

**Goal:** move authentication and employee lifecycle from a global employee row to a stable global User plus tenant-scoped Membership; bind every new/verified session to one active Membership; retain historical actor identifiers and remove hard-delete behavior.

**Allowed files (only these, plus this journal):**
1. `server/db.ts` — one additive/transactional migration `0009_tenant_identity_foundation`; create `tenants`, `users`, `memberships`; migrate existing `team_members` and `sessions`; verify counts and references; remove legacy identity tables only after copy/validation inside the migration.
2. `server/store.ts` — seed/authenticate/create/update/deactivate/list team members through User/Membership; issue/verify/revoke sessions by Membership; read current role/status from DB on every verification; preserve last-active-Director rule per tenant; no physical deletion.
3. `server/legacyImport.ts` — route legacy JSON employee imports into User/Membership with deterministic mapping and idempotent conflict behavior.
4. `server.ts` — derive `userId`, `membershipId`, `tenantId`, role and permissions from the verified server session; no tenant/member/role fields accepted as authority from request body/query; make the existing team DELETE behavior a non-destructive deactivation compatibility path.
5. `shared/types.ts` — add explicit server identity context types; preserve public `memberId` as a compatibility alias for Membership ID during this legacy API slice (do not imply that it is a global User ID).
6. `src/api.ts` and `src/components/AdminControlView.tsx` — change the team action from permanent “delete” to explicit “deactivate”; retain the existing route contract only as a compatibility transport if necessary.
7. `server/store.test.ts` and `server/auth.integration.test.ts` — migration, store, auth, direct HTTP and no-side-effect regression coverage.

### Deterministic migration and identity mapping

- Create exactly one initial tenant with a stable migration-owned ID such as `tenant-legacy-default`. This is a technical bootstrap tenant for the current single-company dataset, not a claim about legal company identity. Preserve company profile data in its existing settings record; do not invent legal name/registration values.
- For every existing `team_members` row, create one global User and one Membership in that tenant. Preserve the old employee ID as `membership_id` so existing ledger `actor_id` and impersonation references continue to identify the same actor. Generate a separate deterministic User ID (e.g. namespaced from the old ID); never derive identity from mutable name/title.
- Move login identifier and password/PIN hashes to User without re-hashing or exposing credential material. Keep role, display name, title and active/deactivated state on Membership. Map current `admin` role to the existing Director permission definition; do not invent a new role value.
- Map every existing session's `member_id` to `active_membership_id` and the corresponding `user_id`; preserve token hash, expiry, revocation and impersonation attribution only where the referenced membership is valid. Invalid/orphan session rows are revoked, not rebound to another user.
- Existing legacy actor IDs remain stable. Do not rewrite ledger display-name snapshots, transfer/reservation historical strings, quantities, stock buckets, numbers or business rows as part of identity migration.
- `team_members.is_active=0` maps to inactive Membership. Global User status is distinct; deactivating one membership must not globally disable a User who could later have another tenant membership. In this first single-tenant package, login/session verification requires an active User, active Tenant and exactly one active Membership.
- Replace physical employee deletion with Membership deactivation and session revocation. Preserve User, Membership and actor history. If a future offboarding requires portfolio transfer, that transfer must be atomic and audited; it is not silently simulated by this identity package.

### Schema invariants for this package

- `users.user_id` is globally unique; `authentication_identifier` is normalized and unique globally for the current login contract.
- `memberships.membership_id` is stable; unique `(tenant_id, user_id)`; role/status/display name belong to Membership, not User.
- Enforce tenant consistency for Membership → Tenant and Membership → User with foreign keys; no cascading deletion of User, Membership or historical actors.
- Session stores token hash, User ID and active Membership ID; a composite FK ensures the selected Membership belongs to that User. Tenant is derived by joining the active Membership, never accepted from client input.
- Session verification checks token hash, revocation/expiry, User status, Tenant status and Membership status and obtains current role from Membership; stale role in a token/session row is not authoritative.
- Multiple active memberships per User are a future-capable data-model case, but this first package provisions one membership per legacy user and must fail closed if login resolution is ambiguous. No tenant switch or tenant provisioning endpoint is introduced.

### Migration, backup and rollback boundary

1. Run only against a disposable copy first. Capture row counts and stable-key inventories for `team_members`, `sessions`, `ledger`, warehouses, products, stock levels, reservations, transfers and inbound review rows; capture `PRAGMA integrity_check` and `PRAGMA foreign_key_check`.
2. Take a consistent SQLite backup with WAL checkpoint/backup API; preserve the untouched pre-migration DB and application revision.
3. Apply migration `0009` in the existing transactional migration runner. The migration must be deterministic and safe on restart through the existing `_migrations` marker; no partially copied identity is accepted.
4. Assert one initial tenant; each old employee maps exactly once to one User and one Membership; every retained session maps to the same membership; every ledger actor ID that referenced an employee still resolves to that same Membership; no credential hash is lost; no duplicate normalized login; last active Director invariant holds.
5. Execute `PRAGMA foreign_key_check`, `PRAGMA integrity_check`, count reconciliation and targeted SQL assertions before enabling normal application traffic.
6. **Rollback:** migration transaction rollback handles pre-commit failure. After commit, rollback is restore of the complete pre-migration DB backup plus the matching pre-migration application revision while writes remain frozen. Do not promise a reverse/down migration or restore an old DB over post-cutover writes. If writes have resumed, use a separately reviewed forward-recovery plan; never blind-restore and lose accepted operations.

### Required verification after approval

- Migration tests: empty DB, current seeded DB, populated DB with extra/disabled members, legacy JSON import, valid and revoked/expired sessions, duplicate-login/corrupt-reference negative fixtures; migration twice is a no-op.
- Store tests: create/update/deactivate membership; role change and deactivation revoke membership sessions; current role is re-read; last active Director is protected; User/Membership/actor history remains after deactivation; no hard-delete path.
- Direct HTTP: Director may manage memberships; Manager/Warehousekeeper denied; anonymous 401; disabled membership/session 401; body/query attempts to spoof tenant, user, membership or role do not alter authority; denial leaves DB unchanged.
- Test trace: target subsets of `NEXORA-AT-084`, `NEXORA-AT-091`, `NEXORA-AT-094`, `NEXORA-AT-095` with `F-IDENTITY` + `F-SECURITY`. Full AT/AC results remain unpromoted until their complete cross-domain cases run.
- CI/DoD: typecheck, all server tests, auth integration, browser acceptance and production build pass on the exact commit; post-merge CI must pass before package closure. No AC baseline promotion from this bounded identity package alone.

### Explicitly out of scope for W1-ID-FOUNDATION-01

- Tenant IDs/composite FK rollout across products, warehouses, stock, transfers, reservations, ledger, FX, settings, sequences and inbound review records.
- Tenant provisioning, second tenant, tenant switching and multi-membership UI.
- Warehouse membership grants, assignment/revocation UI/API, warehouse-scoped operational queries and both-end transfer checks.
- Warehousekeeper product/stock DTO projection and commercial-field removal.
- CSV/catalogue export ACL and export jobs.
- Manager ownership/portfolio reassignment, quote/counterparty/seller/artifact domains and full offboarding transfer.
- Session idle-timeout/MFA/impersonation-return policy; this package proves only active Membership binding, not full `AC-CR-SEC-003`.
- Any stock quantity change, business data rewrite, baseline status update or Master Spec modification.

### Required follow-on sequence (not approved by this package)

1. **W1-TENANT-DATA-01:** tenant ownership for every business table, composite tenant FKs/unique constraints, tenant-aware repositories and cross-tenant isolation tests. All existing business rows map to the same initial tenant; orphan references block migration and are not silently repaired.
2. **W1-WH-GRANTS-01:** warehouse grant lifecycle (Director-only grant/revoke, actor/time/reason, retained history, unique active assignment), transactional policy evaluation and one bounded physical workflow with positive/negative direct HTTP tests.
3. **W1-WH-PROJECTION-01:** Warehousekeeper minimum operational DTOs and field allowlists across reads/snapshots.
4. **W1-CSV-EXPORT-ACL-01:** dedicated export authorization, tenant/warehouse/field filtering before serialization and audited direct HTTP tests.

### Остаточные риски и ограничения

- The initial one-tenant bootstrap is a migration compatibility bridge, not evidence of multi-tenant isolation. Second-tenant creation remains prohibited until W1-TENANT-DATA-01 and its cross-tenant tests are complete.
- Full `AC-CR-ACL-001/002/007/008/011/012` and `AC-CR-SEC-003` must not be marked implemented from this package; only the explicitly tested subcases can be evidenced.
- The migration cannot invent missing employee-to-warehouse assignments. Those assignments require explicit Director-managed grants after tenant-aware warehouses exist.
- No production DB copy, migration, code, schema, test, build or CI was executed in this preparation task.

### Следующий разрешённый шаг

Owner review and explicit approval of the exact files, migration, identity mapping, non-destructive deactivation behavior, test boundary and rollback plan for `W1-ID-FOUNDATION-01`. Until then, implementation remains prohibited.


## 5.20. W1-ID-FOUNDATION-01 — реализация identity foundation

**Дата:** 2026-12-06.  
**Основание:** явное одобрение владельца на реализацию точного scope §5.19.  
**Статус:** DONE_VERIFIED — пакет реализован, PR merged, post-merge CI на актуальном main прошёл.

### Scope и нормативная трассировка

Реализация ограничена package boundary §5.19.  
Wave 1 → Master Spec §2–3, §12, §16–18 → AC-CR-ACL-001 / 008 / 011 и AC-CR-SEC-003 (только доказуемые подслучаи) → SPEC-015 NEXORA-AT-084 / 091 / 094 / 095 (identity/session subcases) → SPEC-016 F-IDENTITY + F-SECURITY. Полные AC/AT не закрываются этим пакетом; baseline не повышался.

### Реализованные изменения и актуальные blob SHA в main

- `server/db.ts` — миграция `0009_tenant_identity_foundation`: bootstrap tenant, Users, Memberships, сессии с composite FK, сохранение legacy employee IDs как Membership IDs, отзыв orphan/inactive sessions, compatibility view/triggers, count/FK reconciliation и удаление legacy identity table после проверки. SHA `1c8729430458705ecd6c00ee607a832a597ab6d2`.
- `server/store.ts` — аутентификация и session issue/verify через User + active Membership + active Tenant; роль и имя считываются из текущей Membership; `memberId` остаётся compatibility alias; legacy delete path выполняет soft-deactivation. SHA `5a4a5f1c7fc41438781df405e47afe5c6b794980`.
- `server/legacyImport.ts` — legacy JSON employee import направлен через compatibility view/triggers в canonical Users/Memberships. SHA `9246aca35a5f760c99d42e17d07a66acadd44aef`.
- `server.ts` + `shared/types.ts` — request auth context содержит server-derived `userId`, `membershipId`, `tenantId`; client-supplied identity не становится источником полномочий. SHA `8f16c28aeb2c2e21b02ec458b6e6db5b4b4488e9` и `b598739e9e750afcf4a2b6d4b76b4e88cc8b6d2c`.
- `src/api.ts`, `src/App.tsx`, `src/components/AdminControlView.tsx` — явный PATCH deactivation вместо физического DELETE в UI; старый DELETE route сохранён только как non-destructive compatibility path. SHA `1beae351300396023097c531ec50965123de0710`, `60f63770018bb9447e6aa066516c0b9f730b0405`, `59e45fb5871b34c0ac3ecbec86c0872dd9b92890`.
- `server/store.test.ts` — migration mapping, активные/неактивные Membership, valid/orphan/disabled sessions, composite FK rejection, foreign_key_check/integrity_check, legacy JSON import и повторный idempotent import. SHA `92c9f2faded1a3b1449c60fa7a440f16dc991495`.
- `server/auth.integration.test.ts` — session binding, identity spoof rejection, actor attribution, soft-deactivation HTTP behavior; многопроцессные тестовые серверы используют OS-assigned ephemeral ports вместо PID-derived fixed ports. SHA `74f2fad39b759118dbbaea3391245d7f84d27058`.

### PR и CI доказательства

1. **PR #22** — основная реализация, squash merge `613a29d262eacf70ad7e8b2eb154c4e141e04e0e`. PR CI #1067 / `47691246127` SUCCESS. Первый post-merge CI #1068 / `47691443247` выявил `EADDRINUSE` в PID-derived multi-process test ports; это было устранено отдельным тестовым исправлением, не замаскировано.
2. **PR #23** — ephemeral-port test harness fix, squash merge `a570dadb395c3f7d7312161f6c76ef10d83d95cd`. PR CI #1069 / `47691614819` SUCCESS; post-merge CI #1070 / `47691761037` SUCCESS.
3. **PR #24** — недостающие migration/legacy-import assertions, squash merge `e560c8be14902f0976f1fce2e5890932b4b090d0`. PR CI #1072 / `47692210274` SUCCESS; post-merge CI #1073 / `47692387781` SUCCESS на актуальном main.

### Проверки, фактически выполненные

- TypeScript check — PASS.
- SQLite/store test suite — 91/91 PASS.
- HTTP auth integration — PASS.
- Multi-process initial setup race — PASS: один HTTP 200 и один HTTP 409.
- Multi-process login rate limit — PASS: 10 HTTP 401 и 10 HTTP 429.
- Browser acceptance — 7/7 PASS.
- Production build — PASS.
- Migration 0009 проверена на disposable SQLite DB с populated legacy schema: активные и неактивные сотрудники, существующая валидная сессия, orphan session и сессия неактивного сотрудника.
- Проверены стабильное отображение legacy IDs в Membership IDs, отказ в выпуске сессии неактивному Membership, composite FK rejection, `PRAGMA foreign_key_check` и `PRAGMA integrity_check`.
- Legacy JSON import проверен через canonical Users/Memberships compatibility triggers: credential hash и warehouse stock buckets сохранены; повторный импорт не увеличивает число Users/Memberships/products.
- Все изменения находятся в разрешённом scope §5.19; PR #22, #23 и #24 merged. Рабочая ветка — `main`.

### Ограничения и оставшиеся зависимости

- Production DB не открывалась и не мигрировалась; deployment не выполнялся. Migration 0009 будет применяться штатным transactional migration runner при запуске приложения на соответствующей версии. Перед production rollout требуется согласованный backup/restore window и контроль миграции на копии production DB.
- Bootstrap создаёт ровно один технический tenant. Это не доказывает multi-tenant isolation и не разрешает создание второго tenant.
- Tenant ownership/composite FK на products, warehouses, stock, transfers, reservations, ledger, FX, settings, sequences и inbound review остаются вне этого пакета.
- Warehouse grants, Warehousekeeper field projection и CSV export ACL остаются последующими пакетами.
- AC-CR-ACL-001/002/007/008/011/012 и AC-CR-SEC-003 не повышались до полного IMPLEMENTED_VERIFIED; подтверждены только описанные identity/session subcases.

### Следующая задача

`W1-PREP-05` — read-only bounded design для `W1-TENANT-DATA-01`: построчная инвентаризация tenant-owned business tables, composite FK/unique constraints, server-side tenant query predicates, orphan/cross-tenant data handling, migration/backup/rollback plan, exact AC/test/fixture boundary. До отдельного owner approval не менять код, схему, тесты, build или CI.

## 5.21. W1-PREP-05 — bounded tenant business-data migration design

**Дата:** 2026-12-06.  
**Задача подготовки:** W1-PREP-05.  
**Статус:** DONE_VERIFIED — read-only source/spec/test reconciliation завершена; bounded package W1-TENANT-DATA-01 подготовлен для owner review. Код, схема, тесты, build и CI не менялись/не запускались.

### Цель и нормативное основание

Перевести существующие бизнес-данные с глобальной single-tenant схемы на tenant-owned persistence с tenant-consistent composite references и server-derived tenant predicates. Миграция должна сохранить все существующие строки и исторические идентификаторы, а запросы не должны иметь возможности прочитать или изменить данные другого tenant через ID, фильтр, поиск, агрегат, пагинацию или export.

Трассировка:
- Roadmap: Wave 1 — shared platform, identity, authorization, synchronization and audit foundations; пункт 1 требует tenant-scoped data access на каждом read/write/search/aggregate/export path.
- Master Specification: §2 (tenant isolation); §3 (server-side roles and tenant boundaries); §12, правила 1–4 и 7; §13, правила 2, 5 и 7; §14, правило 1; §16, правило 5; §17, правила 1–3 и 6–8.
- AC: AC-CR-ACL-001, AC-CR-ACL-002, AC-CR-ACL-007, AC-CR-ACL-008, AC-CR-ACL-011, AC-CR-ACL-012 — только затрагиваемые tenant/data slices. Ни один полный AC не повышается этим design или будущим пакетом автоматически.
- SPEC-015: NEXORA-AT-084 (stable actor/tenant identity subcase), NEXORA-AT-085 (cross-tenant direct HTTP subcase), NEXORA-AT-091 (server-derived actor subcase), NEXORA-AT-094 (history retention subcase only), NEXORA-AT-095 (tenant isolation regression subset).
- SPEC-016: F-IDENTITY (TEN-A, TEN-B, U-DIR-A, U-MGR-A, U-WH-A, U-DIR-B, U-DISABLED-A), F-WAREHOUSE, F-PRODUCT, F-STOCK, F-RESERVATION, F-TRANSFER, F-INBOUND, F-SECURITY. Все данные синтетические.

### Актуальные source facts

Исходники повторно получены из main; указаны blob SHA:

| Файл | Blob SHA | Подтверждённое состояние |
|---|---|---|
| server/db.ts | 1c8729430458705ecd6c00ee607a832a597ab6d2 | Migration 0009 создаёт tenants/users/memberships/sessions, но бизнес-таблицы пока не имеют tenant_id. |
| server/store.ts | 5a4a5f1c7fc41438781df405e47afe5c6b794980 | Репозитории читают/пишут business tables глобальными запросами; tenantId не является обязательным параметром операций. |
| server.ts | 8f16c28aeb2c2e21b02ec458b6e6db5b4b4488e9 | Auth context содержит tenantId, но actorCtx (строки 49–56) не передаёт tenantId в store; route handlers вызывают глобальные store methods. |
| server/legacyImport.ts | 9246aca35a5f760c99d42e17d07a66acadd44aef | Legacy JSON import пишет продукты, остатки, резервы, перемещения, ledger, settings и sequences без tenant_id; team import использует compatibility view. |
| shared/types.ts | b598739e9e750afcf4a2b6d4b76b4e88cc8b6d2c | Auth identity уже содержит userId, membershipId и tenantId; tenant scope отсутствует в большинстве store command/query contracts. |
| server/store.test.ts | 92c9f2faded1a3b1449c60fa7a440f16dc991495 | Есть миграционные и identity/session проверки 0009; tenant A/B isolation на business rows не доказана. |
| server/auth.integration.test.ts | 74f2fad39b759118dbbaea3391245d7f84d27058 | Проверяется spoofing tenant/user/membership в body для team creation, но нет полной cross-tenant business HTTP matrix. |

### Инвентаризация таблиц и границ владения

**Tenant-owned business data, включить в migration 0010:**

| Таблица | Основание / требуемая связь |
|---|---|
| warehouses | tenant_id; scoped uniqueness для id/code; tenant-aware reads/writes. |
| products | tenant_id; composite parent key (tenant_id,id); tenant-scoped identity/index policy. |
| stock_levels | tenant_id; composite FK к products и warehouses; ключ (tenant_id,product_id,warehouse_id). |
| transfers | tenant_id; composite references к product и обоим warehouses; tenant-scoped document number; actor identity audited separately from display snapshots. |
| reservations | tenant_id; composite references к product и warehouse; tenant-scoped document number; preserve creator/history snapshots. |
| ledger | tenant_id; product/warehouse references must resolve inside same tenant; retain immutable actor/name/role/time snapshots and existing entry IDs. |
| inbound_transit_review_items | tenant_id; destination_warehouse_id composite FK; UNIQUE(tenant_id,source_hash,source_row). |
| settings | tenant_id; primary/unique key becomes (tenant_id,key), including company_profile and FX configuration. |
| fx_rates | tenant_id; history and manual override/actor attribution are tenant scoped. |
| sequences | tenant_id; key becomes (tenant_id,name), so business numbering is isolated per tenant. |

**Не tenant-owned / оставить без tenant_id в этом пакете:**
- users — global authentication identities;
- tenants — tenant registry;
- memberships — already tenant scoped by migration 0009;
- sessions — tenant derived from active membership, not duplicated as client authority;
- login_rate_limits and login_rate_limit_reservations — platform security/rate-limit state, not business records;
- _migrations — platform schema bookkeeping.

Не создавать в этой миграции отсутствующие домены (supplier shipment aggregates, quotes, sellers, counterparties, revisions, artifacts). Они появятся в своих будущих bounded packages и должны сразу использовать tenant-consistent keys.

### Подтверждённые implementation gaps

1. DDL server/db.ts: warehouses (61), products (72), stock_levels (93), transfers (103), reservations (123), ledger (143), settings (181), fx_rates (186), sequences (194), inbound_transit_review_items (315) не содержат tenant_id. Stock/inbound FK используют только глобальный product/warehouse ID; transfer/reservation references сейчас не имеют tenant-consistent composite FK.
2. Store global reads: getWarehouses/listWarehouses (server/store.ts:567), assembleProducts (845–847), getStockRow/requireProduct/requireWarehouse (887–910), getSnapshot (около 1900), queryProductsPaginated (около 1950–2000), ledger query/filter methods (около 2050–2220), transfer/reservation/inbound methods и CSV import/export. Все должны принимать обязательный server-derived tenantId; отсутствие tenant scope должно завершаться отказом, а не wildcard.
3. Store identity/team access всё ещё обращается к team_members compatibility view: getTeamMembers/public account hints/setup/auth/team CRUD (server/store.ts:1173–1779). View и triggers migration 0009 (server/db.ts:433–535) фиксируют tenant-legacy-default. Для multi-tenant correctness team membership queries и mutations должны работать через memberships/users с tenant predicate; compatibility view/triggers можно удалить только после перевода всех внутренних потребителей.
4. Legacy import использует compatibility view и глобальные INSERT/UPSERT для business rows. Его нужно сделать tenant-aware и идемпотентным без изменения исторических IDs, timestamps, quantities, actor snapshots или credential hashes.
5. server.ts route handlers включают /api/state (519), /api/warehouses (526+), /api/ledger (638), /api/products (898+), /api/inbound-transit/review (1045+), /api/csv/export (1091), import routes (1099+), а также transfer/reservation/FX/team routes. Каждый handler обязан передавать только req.auth.tenantId; tenantId из body/query/header не является authority. actorCtx должен включать tenantId.
6. CSV export в рамках этого пакета получает tenant filter, чтобы не экспортировать чужой tenant. Warehouse/role/field allowlists, warehouse grants и export audit остаются отдельным W1-CSV-EXPORT-ACL-01 scope.
7. Текущие settings и sequences SQL используют ON CONFLICT(key/name); после scoped key migration все чтения/записи/UPSERT должны использовать tenant_id вместе с ключом.

### Предлагаемый bounded implementation package — W1-TENANT-DATA-01

**Цель:** сделать все существующие business rows tenant-owned и обеспечить tenant-consistent references/query scope, сохранив существующее single-tenant поведение для tenant-legacy-default.

**Разрешённые файлы:**
1. server/db.ts — одна transactional migration 0010_tenant_business_data; перестройка перечисленных tenant-owned таблиц, tenant_id backfill для каждой существующей строки, composite UNIQUE/FK и scoped indexes; проверка количества строк, orphan references и integrity до commit.
2. server/store.ts — обязательный tenantId для всех business queries/mutations, team membership access, settings/FX/sequences, imports, aggregates and snapshots; никакого tenant fallback по умолчанию.
3. server/legacyImport.ts — tenant-aware inserts/upserts; замена team_members view usage на canonical User/Membership mapping; deterministic idempotency.
4. server.ts — передача req.auth.tenantId во все store calls; запрет client-supplied tenant scope; tenant-aware state, list/search/count/aggregate, operational commands and CSV data selection.
5. shared/types.ts — обязательный tenant context в server-side store contracts; не добавлять tenantId как доверяемое клиентское поле.
6. server/store.test.ts и server/auth.integration.test.ts — migration, composite FK, tenant A/B direct HTTP positive/negative tests, query/aggregate/search/pagination and no-side-effect assertions.

UI/src files не требуются: текущий клиент продолжает использовать те же tenant-scoped endpoints и не выбирает tenant самостоятельно.

### Migration 0010 — deterministic backfill and structural invariants

- Все текущие business rows привязать ровно к tenant-legacy-default. Не создавать второй tenant и не менять tenant registry, user credentials или active session membership.
- Перестроить SQLite tables в транзакции там, где нужны composite keys/FKs; использовать parent UNIQUE(tenant_id,id), а для stock/transfer/reservation/inbound references — composite FKs с одинаковым tenant_id на обеих сторонах.
- Для warehouses сохранить текущие IDs/codes; uniqueness сделать tenant-scoped. Для transfer/reservation numbers, settings keys, sequences names и inbound source_hash/source_row обеспечить tenant-scoped uniqueness без потери текущих значений.
- Сохранить ledger entry_uid/ID/timestamps, actor snapshots, all stock buckets, transfer/reservation IDs/numbers/statuses, product IDs/SKUs/versions, FX history, settings JSON, sequence values, inbound source hashes/rows и all foreign business snapshots.
- Сохранить исторические actor IDs как membership IDs. Перед созданием actor FK классифицировать значения created_by/completed_by/actor_id/impersonated_by: FK допустим только для доказанных canonical membership references; legacy display/system snapshots не переписывать и не превращать молча в membership IDs.
- Добавить tenant_id к settings и sequences и изменить все SQL UPSERT conflict targets на composite keys. FX rows и company profile/FX settings не должны пересекаться между tenants.
- Удалить team_members compatibility view/triggers только после перевода store team CRUD/auth/bootstrap и legacyImport на canonical memberships/users. User login остаётся globally unique; неоднозначная аутентификация пользователя с несколькими active memberships fail-closed. Tenant switching/account-selection UI не добавлять.
- Не вводить cascading delete для tenant-owned business roots, stock history, ledger или membership actor references. Архивация/деактивация остаётся non-destructive.
- Migration 0010 должна быть idempotent через существующий _migrations marker и выполняться одним transaction; повторный запуск после marker — no-op.

### Обязательный preflight и migration blockers

Перед миграцией на disposable DB copy собрать row counts и stable-key inventories всех перечисленных таблиц, выполнить PRAGMA integrity_check и foreign_key_check, затем проверить:
- stock_levels: каждый product_id и warehouse_id существует;
- transfers: product, from_warehouse_id и to_warehouse_id существуют; source != destination, если это действующий инвариант текущей модели;
- reservations: product_id и warehouse_id существуют;
- inbound review: destination warehouse существует, если поле не NULL;
- ledger: product/warehouse/target warehouse references и actor IDs классифицированы; неизвестные actor values не перепривязывать;
- every legacy row maps exactly once to tenant-legacy-default; row counts and stable keys remain unchanged;
- unique conflicts on scoped keys, normalized auth identifiers and business numbering;
- SKU collision policy: current products DDL deliberately has a non-unique SKU index (server/db.ts:88–91), while Master Spec §4/§14 requires tenant-unique SKU across active and archived products. Do not silently rewrite SKU or create a constraint that fails on existing duplicates. Preflight must inventory duplicates; if any exist, stop and resolve through an explicitly approved product-identity decision/package before enforcing that unique index. Production duplicate status is unknown because no production DB was accessed.
- orphan/corrupt references or unclassified actor IDs block migration; no automatic reassignment, deletion, zero-fill or synthetic identity generation.

### Backup, rollback and rollout

1. Run migration rehearsal only on a disposable populated DB copy; keep original DB and matching application revision untouched.
2. Capture SQLite online backup using supported backup API/WAL checkpoint; preserve backup checksum, table counts and key inventories.
3. Freeze writes for cutover; apply migration 0010 transactionally; run count/key reconciliation, all composite FK checks, PRAGMA foreign_key_check and integrity_check before reopening writes.
4. Pre-commit failure rolls back transaction. Post-commit rollback requires restoring the complete pre-migration DB backup together with matching application revision while writes remain frozen. No reverse/down migration promise and no blind restore after post-cutover writes.
5. If writes resumed, recovery must be separately reviewed and forward-only; never discard accepted operations with an old backup restore.

### Required tests and Definition of Done after approval

- Migration tests: empty DB, current seeded DB, populated DB with active/archived products, all warehouse buckets, transfers, reservations, ledger, FX/settings/sequences and inbound review; legacy JSON import; missing/orphan product/warehouse/actor references; duplicate scoped keys/SKU negative fixture; migration twice no-op.
- Store tests: for tenant A and tenant B, identical operation patterns cannot read/mutate each other's products, stock, warehouses, reservations, transfers, ledger, FX/settings, sequences or inbound review. Check snapshots, direct detail IDs, search, filters, counts, deficit aggregates, pagination, imports and export data selection.
- Direct HTTP tests: valid session A can access only A rows; session B can access only B rows; guessed foreign IDs return non-disclosing not-found/denial; body/query/header tenant spoofing never changes scope; unauthorized attempts leave all affected tables unchanged.
- Test evidence: scoped subsets of NEXORA-AT-084/085/091/094/095 with F-IDENTITY TEN-A/TEN-B and domain fixtures. Do not claim full AT or AC closure from these slices.
- CI/DoD: TypeScript, all store tests, auth integration, browser acceptance, production build and post-merge CI pass on exact commit; capture migration rehearsal evidence and post-write fetch.
- No baseline AC status is promoted by design or source changes alone; promotion requires all positive/negative assertions for the full AC.

### Explicitly out of scope

- Tenant provisioning/signup, tenant switch or multi-membership selection UI; second-tenant provisioning API.
- Warehouse grant lifecycle and per-warehouse row authorization (W1-WH-GRANTS-01).
- Warehousekeeper field/DTO projection (W1-WH-PROJECTION-01).
- CSV role/warehouse/field ACL, export audit/jobs (W1-CSV-EXPORT-ACL-01); this package only enforces tenant boundary for CSV source data.
- Manager ownership/portfolio transfer and quote/seller/counterparty/revision/artifact domains not present in current schema.
- New supplier shipment/receipt aggregate, taxonomy/product domain redesign, product media, finance redesign, stock workflow changes.
- Production DB access, production migration, deployment or data repair without separate operational approval.

### Residual risks and unresolved constraints

- Migration 0009 created one bootstrap tenant and server auth context carries tenantId, but neither proves business-data isolation; W1-TENANT-DATA-01 must provide structural and behavioral proof.
- team_members compatibility view is fixed to tenant-legacy-default and must not remain an authority path after multi-tenant repository conversion.
- Source allows duplicate SKU values by design, while Master Spec requires tenant uniqueness; production data must be inspected on an authorized disposable copy and any conflict explicitly resolved before constraint enforcement.
- Actor columns have mixed historical semantics (stable IDs versus display/system snapshots); no FK/backfill may assume semantics without row-level classification.
- No production DB copy, migration 0010, source change, test, build or CI was run during W1-PREP-05.

### Следующий разрешённый шаг

Owner review and explicit approval of the exact W1-TENANT-DATA-01 scope above. Until approval, no code, schema, migration, tests, build or CI changes. Full AC/AT statuses remain unchanged.

### Read-only checkpoint — SKU catalogue collision inventory

**Дата:** 2026-12-07.  
**В рамках:** W1-PREP-05 / подготовка W1-TENANT-DATA-01.  
**Статус задачи не меняется:** W1-PREP-05 = DONE_VERIFIED; W1-TENANT-DATA-01 по-прежнему ожидает отдельного owner approval. Это дополнительное source evidence, а не разрешение на implementation или data repair.

**Проверенный файл:** `public/assets/aistudio/__________________-_TDSheet_260fa5ba.csv`, main blob SHA `1885ba7fb915d67c82c9716f71d8ef5a93488086`.

**Повторяемый read-only результат CSV parsing:**
- 539 строк данных после заголовка; 485 строк с непустым SKU; 479 различных точных значений SKU.
- 5 групп повторяющихся SKU, всего 11 строк.
- 54 строки без SKU не классифицировались как товары: файл содержит строки категорий/подкатегорий, и отсутствие артикула само по себе не доказывает дефект.
- Точные значения SKU чувствительны к регистру; ниже приведены значения из CSV без нормализации.

| SKU из CSV | Строки файла | Номенклатура / различие | Поля количества из CSV |
|---|---:|---|---|
| `NSK-SFP-C61-10LC` | 118, 221 | Одинаковое название в обеих строках | количества не заполнены |
| `NSK-SFP+-DAC2m` | 302, 303 | 24AWG толстый кабель / 30AWG тонкий кабель | строка 303: склад 0,00 |
| `NSK-SFP+-DAC5m` | 305–307 | 24AWG толстый / 26AWG / 30AWG тонкий кабель | строка 307: склад 5,00 |
| `NSK-SFP-RJ45` | 489, 490 | Marrvell / обычное исполнение | строка 490: склад 10,00 |
| `NSK-SFP+-RJ45 (30m)` | 493, 494 | Marrvell / обычное исполнение | строка 494: склад 2,00 |

**Source cross-check (main):**
- Master Spec v1.0 §4.1: product identity is independent of SKU/display name; SKU MUST be unique within tenant across active and archived products and never reused.
- `server/db.ts`, blob SHA `1c8729430458705ecd6c00ee607a832a597ab6d2`: `idx_products_sku` is explicitly non-unique.
- `server/store.ts`, blob SHA `5a4a5f1c7fc41438781df405e47afe5c6b794980`: catalogue seed inserts parsed CSV product rows directly; manual creation checks only the active `sku + name` pair, not SKU uniqueness. These are source-level facts, not a runtime test result.
- The CSV is a repository catalogue/seed source. It is not a SQLite database backup and does not prove current production records, active/archive flags, authoritative stock, reservations, transfers, ledger history or document links.

**Interpretation / required handling:**
1. Five collision groups are confirmed in this repository CSV only. They are not confirmed production/database duplicate groups.
2. `NSK-SFP-C61-10LC` is a candidate same-product duplicate; identity still requires owner/product-source confirmation.
3. The DAC and RJ45 groups contain visibly different variants/names; they must not be auto-merged. Each distinct product requires a separately assigned unique SKU under the approved product policy.
4. Numeric stock cells in this CSV are source-file values only; they are not reconciled warehouse balances and must not be used to update stock.
5. No SKU, product row, stock quantity, migration, code, test, build, CI or production data was changed by this checkpoint.

**Blocker remains:** before migration 0010 can add the archived-inclusive tenant SKU uniqueness constraint, the actual authoritative database must be inspected on an authorized disposable copy, all collision identities and references must be reconciled, and a concrete SKU reassignment plan must be separately approved. No automatic merge, deletion, reassignment or production access is authorized by this checkpoint.

**Следующий разрешённый шаг:** owner review/explicit approval of the exact W1-TENANT-DATA-01 implementation scope; obtain an authorized disposable DB copy for row-level duplicate/reference inventory before any SKU repair design is finalized.

### Read-only reconciliation checkpoint — main vs PR #25 execution state

**Дата:** 2026-12-07.  
**Причина повторной сверки:** main execution journal и рабочая ветка содержат разные утверждения о разрешении и статусе W1-TENANT-DATA-01. По обязательному регламенту конфликт не разрешается молча.

**Подтверждённое состояние main до этой записи:**
- PROJECT_EXECUTION_STATE.md main blob перед текущими записями: 98beda1a26495bbe764982681a4afbf614860f46.
- Раздел 1 и §5.21 указывали: W1-TENANT-DATA-01 ожидает owner approval; implementation не начата; следующий шаг — owner review/explicit approval.
- После добавления read-only SKU inventory main journal обновлён commit fa0e1aa8711e97ec98a5a614aaad8cd6540bda61; blob SHA 4859a0139b4be1648840a19aafcd581ade495090.

**Подтверждённое состояние рабочей ветки / PR:**
- PR #25: OPEN, DRAFT, UNMERGED; head d473dc3e0258fd39790d34499c72201dc9db37c2; PR base SHA cc61ec4f3e91899e24ef470067bafe0c68d5a992.
- PR body утверждает, что §5.21 package был approved и implementation выполнена; перечисляет migration 0010, tenant-scoped store/routes/import, regression tests и CI evidence.
- PROJECT_EXECUTION_STATE.md в ветке work/w1-tenant-data-01, blob SHA 47441d29199a19376bd1f1b0c974e971447f18d0, также утверждает owner approval от 2026-12-06 и W1-TENANT-DATA-01 = IN_PROGRESS. Его последние checkpoints фиксируют CI #1141/#1142 SUCCESS, но пакет остаётся IN_PROGRESS pending owner review, SKU identity decision and post-merge CI.
- Сравнение текущего main с рабочей веткой после main journal commit: branch содержит 97 commits ahead и 1 commit behind; PR показывает 8 изменённых файлов (execution journal и 7 implementation/test files). Ветка не синхронизирована с последней записью main.
- PR #25 остаётся Draft и не объединён. Его наличие и зелёный CI не являются разрешением на merge; post-merge CI не выполнен.

**Разрешение конфликта — обновление 2026-12-07:** владелец подтвердил, что approval от 2026-12-06 является его решением. Противоречие в статусе approval разрешено: прежняя запись main об ожидании approval устарела. Main остаётся каноническим журналом; его актуальный статус приведён к подтверждённому решению. Это не разрешает merge или production changes.

**Следующий разрешённый шаг:** продолжить только оставшиеся review gates по §5.21, не повторяя уже подтверждённые CI и source checks без причины.


### Owner approval reconciliation — 2026-12-07

- Владелец подтвердил, что одобрение W1-TENANT-DATA-01 от 2026-12-06, зафиксированное в рабочей ветке `work/w1-tenant-data-01`, действительно является его решением. Прежняя запись в `main` об ожидании owner approval устарела.
- Канонический журнал в `main` синхронизирован с подтверждённым решением: W1-TENANT-DATA-01 имеет статус `IN_PROGRESS`; реализация ведётся в отдельной рабочей ветке и PR #25.
- Подтверждение одобряет bounded scope §5.21, но не является разрешением на merge, production DB access, production migration или deployment.
- Остающиеся gates не закрыты: unresolved tenant-unique SKU/product-identity policy, final owner review of PR diff and required post-merge CI. Не повышать пакет до `DONE_VERIFIED` и не заявлять полное закрытие AC/AT.
- SKU catalogue collision inventory остаётся только каталоговым read-only evidence; он не доказывает наличие дублей в production DB. Не менять SKU, остатки, историю, резервы, перемещения или документы автоматически.
- Изменён только этот существующий execution journal. Код, schema, tests, PR state and production data не изменялись.


### Owner product-identity / SKU policy decision — 2026-12-07

- Владелец явно утвердил принцип разрешения SKU-коллизий: разные технические исполнения/варианты товара должны иметь разные уникальные SKU; записи с одинаковым SKU и названием сначала проверяются на фактическую идентичность, без предположения, что это разные товары или что их можно автоматически объединить.
- Разные варианты DAC по AWG и разные исполнения RJ45 (Marvell / standard) нельзя объединять как один товар. Для каждого подтверждённого отдельного product identity требуется отдельный SKU.
- Если две строки окажутся одной и той же product identity, решение о сохранении/консолидации записей и переносе ссылок должно приниматься только после row-level проверки всех зависимостей. Никаких автоматических удалений, слияний или переназначений SKU.
- Утверждение задаёт policy, но не содержит окончательной таблицы новых SKU и не подтверждает состояние production DB. CSV остаётся только каталоговым источником. Нужна authorized disposable DB copy для сверки products, archived state, stock, reservations, transfers, ledger and document references.
- До завершения такой сверки не включать tenant-unique SKU constraint и не изменять SKU/товары/остатки/историю/ссылки. Production DB не запрашивалась и не затрагивалась.
- Это закрывает owner decision о принципе product identity; технический blocker остаётся на уровне row-level identity/reference reconciliation и утверждения конкретной SKU mapping.
- Изменён только этот существующий execution journal; PR #25, код, миграции, тесты, build и CI не менялись.

### Repository-only data availability and synthetic rehearsal checkpoint — 2026-12-07

- Владелец подтвердил, что приложение нигде не размещено и единственный доступный источник проекта — репозиторий GitHub. Запрос на отдельную копию реальной БД неприменим; повторно запрашивать у владельца отсутствующий файл не требуется.
- Свежая проверка полного дерева `main` (`a7b572f768b019ddf182b394503235a590251d3f`, 123 entries, not truncated) не обнаружила файлов `.db`, `.sqlite`, `.sqlite3`, SQL dump или `data/warehouse-db.json`. В репозитории есть CSV-каталог и исходники/тесты. `.gitignore` исключает каталог `data/`; `.env.example` указывает стандартный путь `data/warehouse.sqlite` через `DB_PATH`. Это объясняет отсутствие DB-файла в Git, но не доказывает, что локальная БД когда-либо создавалась.
- `server/db.ts` задаёт миграции SQLite; `server/store.ts` и `server/legacyImport.ts` умеют создать новую БД и импортировать legacy JSON только если такой файл присутствует. В текущей ветке `work/w1-tenant-data-01` тест инициализации явно подтверждает, что bundled summary CSV без явной складской разбивки не импортируется автоматически как складские остатки; fresh DB остаётся без товаров. Поэтому нельзя считать CSV значениями фактических складских остатков.
- В PR #25 уже существуют изолированные `mkdtemp` SQLite tests. Миграционный тест создаёт синтетическую заполненную legacy DB, сверяет колонки/строки/stable keys, проверяет orphan/actor fail-closed, duplicate SKU preservation, WAL checkpoint backup/restore, `foreign_key_check`, `integrity_check` и повторное открытие. Это synthetic rehearsal, а не проверка реальной базы владельца.
- Каталоговый CSV ранее разобран: 539 data rows, 485 non-empty SKU, 479 unique exact SKU, 5 collision groups / 11 rows. Эти конфликты остаются фактами CSV; они не доказывают реальные DB-дубли. Утверждённая владельцем SKU identity policy применяется к будущему плану mapping, но конкретные новые SKU и product-reference reconciliation нельзя вывести без авторитетных данных о фактических записях.
- Повторная проверка PR #25: OPEN / DRAFT / UNMERGED; head `d473dc3e0258fd39790d34499c72201dc9db37c2`; CI #1142 / run `47715126836` SUCCESS на этом точном head. Сравнение `main...work/w1-tenant-data-01`: diverged, branch ahead by 97 and behind by 6; merge base `cc61ec4f3e91899e24ef470067bafe0c68d5a992`. PR не синхронизирован с актуальным main. Не выполнять merge/rebase автоматически.
- Остаточный функциональный риск `replace_all` подтверждён source review: `server/store.ts` освобождает все активные резервы, отменяет все перемещения `in_transit`, архивирует активные товары и обнуляет все их текущие stock/transit/reserve buckets перед загрузкой CSV; `server/store.test.ts:221–258` прямо закрепляет такое поведение. `server.ts:1102–1158` предоставляет `/api/csv/preview`, но `/api/csv/import` не требует server-issued preview token, отдельного confirmation flag или idempotency key; запрос с `mode: 'replace_all'` сразу вызывает мутацию. Master Spec §4.4 CR-CSV требует preview → validate → confirm и запрещает silent replace-all. Архивирование сохраняет product/history references, но не сохраняет текущую операционную картину склада. Это подтверждённый review gap, а не разрешение менять CSV workflow в рамках W1-TENANT-DATA-01; безопасное решение — не расширять этот PR самовольно, не выполнять/не включать replace_all на реальных данных и вынести защиту импорта в отдельный bounded scope либо получить отдельное решение владельца.
- Изменён только этот существующий execution journal в `main`. Не менялись код, миграции, тесты, PR, база данных или складские данные. Тесты/build не запускались локально; CI #1142 — ранее выполненный CI на PR head, не локальный прогон и не post-merge CI.

**Следующий шаг:** проверить CI и review изменения временной блокировки `replace_all` на PR #25; после зелёных проверок завершить read-only review оставшегося diff. Затем согласовать синхронизацию ветки PR с актуальным `main`; merge/rebase не выполнять без отдельного разрешения.
### Owner-approved temporary CSV replace-all API block — 2026-12-07

- Владелец явно разрешил временно заблокировать `replace_all` на серверном API до реализации безопасного потока `preview → validate → confirm`.
- В рабочей ветке `work/w1-tenant-data-01` в `server.ts` route `/api/csv/import` теперь отвечает HTTP 409 с кодом `CSV_REPLACE_ALL_DISABLED`, если `mode === 'replace_all'`. Проверка расположена до вызова `warehouseStore.importCsv`; следовательно, destructive store branch не вызывается через HTTP. Режим `update_prices` сохраняет прежний путь.
- В `server/auth.integration.test.ts` добавлена HTTP integration проверка: авторизованный admin отправляет `replace_all`, получает ожидаемый 409/error code, а снимок product/stock, active reservations, in-transit transfers и ledger counts до/после остаётся идентичным.
- Изменения: commit `a23465c16997b28946178b1aac038b901c285471` (server guard) и commit `c2d798bd8b86fd4f588dbcc9298cc0c6a64b8530` (HTTP regression test). Текущий PR #25 head — `c2d798bd8b86fd4f588dbcc9298cc0c6a64b8530`.
- На момент фиксации CI runs для нового head не возвращены; локальный test/build не запускался. Поэтому тест пока считается добавленным, но не подтверждённым выполнением.
- PR #25 остаётся OPEN / DRAFT / UNMERGED. Текущее сравнение с `main`: branch ahead by 99, behind by 8; merge base `cc61ec4f3e91899e24ef470067bafe0c68d5a992`. Ветка не синхронизирована с main. Merge/rebase не выполнялись.
- Изменены только `server.ts` и `server/auth.integration.test.ts` в рабочей ветке. В `main` добавлена только эта запись в существующий execution journal. Нет изменений БД, production, SKU, остатков, резервов или истории.

**Следующий шаг:** получить CI result на новом PR head; если проверки зелёные — продолжить final review, отдельно согласовать rebase/merge-base sync, не выполнять merge без отдельного разрешения.

### Recheck after CSV replace-all guard — 2026-12-07

- Повторно проверен PR #25 и точный head рабочей ветки: `c2d798bd8b86fd4f588dbcc9298cc0c6a64b8530`; PR остаётся OPEN / DRAFT / UNMERGED, `mergeable=false`.
- GitHub compare `main...work/w1-tenant-data-01`: статус `diverged`, 99 commits ahead и 9 behind; merge base остаётся `cc61ec4f3e91899e24ef470067bafe0c68d5a992`. Изменённых файлов в PR по-прежнему 8. Предыдущая запись о 8 commits behind устарела; актуальное значение — 9.
- Проверены CI workflow `.github/workflows/ci.yml`: workflow активен, содержит trigger `pull_request` для base branch `main`; ветка PR удовлетворяет этому фильтру. Для точного SHA `c2d798b...` GitHub API возвращает 0 check-runs, 0 commit statuses и 0 workflow runs. Это отсутствие запуска, а не успешная или неуспешная проверка.
- Последний доступный CI run #1142 / `47715126836` завершился SUCCESS, но относится к предыдущему SHA `d473dc3e0258fd39790d34499c72201dc9db37c2`, поэтому не подтверждает два последних изменения (API guard и его integration test) на текущем head.
- PR review submissions, inline review comments и conversation comments по-прежнему отсутствуют. Отсутствие замечаний не считается owner approval.
- Проверены исходники: серверный guard находится до `warehouseStore.importCsv`; integration test отправляет `replace_all`, ожидает HTTP 409 / `CSV_REPLACE_ALL_DISABLED` и сравнивает состояние products/stock/reservations/transfers/ledger до и после. Это статическая проверка исходников; тест не запускался локально и не прошёл CI на текущем SHA.
- В доступных GitHub tools нет действия для `workflow_dispatch`; повторный запуск старого run не может проверить новый SHA. Workflow не изменялся, искусственный commit только ради запуска CI не создавался.
- Ветка рабочая и этот execution journal в ней пока содержит прежнюю отметку 8 commits behind; актуальная каноническая запись находится в `main`. Ветка не синхронизировалась. Merge/rebase не выполнялись; код, миграции, SKU и складские данные не менялись в рамках этой перепроверки.

**Следующий шаг:** сохранить PR #25 Draft и не объявлять новый guard проверенным. Продолжить bounded review §5.21 и выяснить доступный безопасный способ получить CI на точном head; синхронизацию с `main` обсуждать отдельно. Не выполнять merge/rebase без отдельного разрешения.


## 5.22. W1-TENANT-DATA-01 — implementation execution log

> Исторический execution log, сохранённый из рабочей ветки при синхронизации с `main` 2026-12-07. Старые SHA, CI checkpoints и формулировки статуса относятся к датам соответствующих записей; при расхождении текущий статус в разделе 1 и более поздние датированные записи ниже имеют приоритет.

**Дата начала:** 2026-12-06.  
**Статус:** IN_PROGRESS.  
**Owner approval:** получено явное подтверждение реализации exact scope §5.21.  
**Рабочая ветка:** `work/w1-tenant-data-01`; `main` не изменяется.

### Разрешённый scope

Реализация ограничена файлами из §5.21:
- `server/db.ts` — transactional migration 0010 и tenant-consistent composite constraints;
- `server/store.ts` — tenant-scoped business reads/writes, snapshots, filters, pagination, aggregates and commands;
- `server/legacyImport.ts` — tenant-aware deterministic legacy import;
- `server.ts` — tenant scope только из verified `req.auth.tenantId`, без client-supplied authority;
- `shared/types.ts` — server-side tenant context/contracts;
- `server/store.test.ts`, `server/auth.integration.test.ts` — migration, composite FK, cross-tenant and no-side-effect tests.

### Baseline before implementation

- Main baseline commit: `e560c8be14902f0976f1fce2e5890932b4b090d0`.
- Existing migration 0009 establishes one technical tenant and identity/session linkage only; business tables remain global.
- Existing source SHA values and detailed table/path inventory are recorded in §5.21.
- Existing CI baseline: run `47692387781` SUCCESS on main commit above.
- No production database or production records are available to this task; production migration/deployment is out of scope.

### Execution controls

1. Each schema change must be transactional and preserve row counts, stable IDs, quantities, snapshots, timestamps and actor values.
2. Unknown/orphan references and unresolved uniqueness collisions must fail closed; no silent repair, reassignment or deletion.
3. Tenant ID is always derived from the verified session. Request body/query/header values never select tenant scope.
4. Every data path must be checked: direct ID lookup, list/search/filter, pagination/count, aggregate, snapshot, write, import and export selection.
5. Tests must use isolated synthetic TEN-A/TEN-B fixtures and assert unchanged database state after denied cross-tenant operations.
6. No production DB access, deployment, tenant provisioning, warehouse grants, Warehousekeeper projection or CSV role/warehouse ACL.
7. No AC or full AT status is promoted from partial package tests alone.

### Implementation progress (2026-12-06)

- PR #25 opened as draft: https://github.com/EZibbb/NSK-sklad/pull/25. It is intentionally not mergeable/merge-authorized while checks and direct HTTP validation remain incomplete.
- `server/db.ts`: migration `0010_tenant_business_data` added. It preflights orphan product/warehouse references; copies all 10 tenant-owned tables; preserves row counts and stable key inventories; adds tenant FKs, composite product/warehouse FKs and tenant-scoped keys; removes the legacy `team_members` view/triggers after consumers are converted; runs foreign-key and integrity checks before migration completion.
- `server/store.ts`: request-local AsyncLocalStorage tenant context added. Authenticated requests bind only the tenant resolved from the verified session. Business reads/writes, catalogue search/pagination, snapshots, ledger, warehouse/product/document operations, settings, FX, sequences, inbound review and CSV paths use the active tenant scope. Team lifecycle now reads/writes canonical users/memberships; membership deactivation is non-destructive.
- `server/legacyImport.ts`: tenant-aware canonical User/Membership import and business-table writes; deterministic upserts replace destructive REPLACE behavior.
- `server.ts`: authenticated middleware binds `req.auth.tenantId`; actor context carries server-resolved User/Membership/Tenant identifiers. Client-supplied tenant fields/query parameters are ignored as authority.
- `replace_all` no longer hard-deletes products or stock rows that may be referenced by immutable ledger/history. It archives old products, zeroes their current buckets, closes active reservations/in-transit transfers, then imports the new active catalogue.
- Tests added for migration 0010 backfill, stable identity, composite FK rejection, migration idempotency, store-level tenant isolation, no-side-effect foreign-ID rejection, and two-tenant direct HTTP tests covering login, snapshots, search/pagination, stock mutation, CSV export, body/query spoofing and ambiguous membership denial.
- `shared/types.ts`: existing `ServerIdentityContext` already carried `userId`, `membershipId` and `tenantId`; implementation reuses it without introducing a client-trusted tenant field.

### CI feedback and corrections

- Run #1078 initially caught malformed nesting of the stable-key reconciliation code inside the SQL template; moved reconciliation into TypeScript between transactional SQL batches.
- Run #1080: TypeScript passed; server tests caught a foreign-key failure caused by the old CSV replace-all hard-delete behavior. Replaced hard deletion with archive/zero-bucket semantics and added a regression assertion preserving ledger references.
- Run #1086: TypeScript caught a test-only use of the better-sqlite3 namespace as a type; corrected to `ReturnType<typeof openDatabase>`.
- Run #1091: TypeScript passed; server tests caught a missing CSV replace-all insert parameter (`subcategory`). Added the missing value; also converted legacy import REPLACE statements to tenant-safe deterministic upserts with cross-tenant identity collision preflight.
- Run #1092: TypeScript passed; server tests caught the same CSV replace-all parameter issue before the correction landed.
- All tenant-owned tables now require explicit `tenant_id` with no legacy default; migration backfill supplies `tenant-legacy-default` explicitly. Store/legacy-import inserts pass the verified tenant. Added direct HTTP ledger search/count isolation and typed `VerifiedTenantScope` from the existing server identity context.
- Run #1096: TypeScript passed; server tests confirmed migration/FK/store isolation, then caught the new tenant CSV test's invalid hand-written header. Replaced it with `serializeCatalogCsv` output from the tenant's actual catalogue/warehouse metadata.
- Run #1098: TypeScript passed; server tests caught CSV replace-all's duplicate product ID when re-importing an existing SKU. The replace-all insert now upserts the existing same-tenant product and stock bucket instead of attempting a duplicate insert.
- Run #1101 on the preceding source checkpoint passed TypeScript and all 100 store tests, then failed in the pre-existing multi-process initial-setup race: responses were 200/500 instead of 200/409 because the setup transaction was deferred and the losing writer surfaced SQLITE_BUSY.
- Corrective change: `WarehouseStore.completeInitialSetup` now executes its existing transaction with `tx.immediate()`, acquiring the write reservation before the bootstrap-state read. This serializes competing processes so the second process observes the committed setup and returns the intended 409 conflict instead of an internal 500.
- This is within the approved identity/session and tenant foundation store scope; it does not change setup API semantics or database data shape.

### Current source checkpoint

- Branch: `work/w1-tenant-data-01`; PR #25 remains OPEN / DRAFT / not merged.
- Source head verified from PR #25: `f84bacbbb20cabdeaa7b0ad9aae5c2feac5f1a6d`.
- CI #1129 / run `47701756767` on that exact head: SUCCESS. All workflow steps completed: TypeScript, server/store tests, auth integration, Playwright browser acceptance, production build and browser evidence upload.
- CI log confirms 108 store tests passed; multi-process setup race returned one HTTP 200 and one HTTP 409; login rate-limit test returned 10 HTTP 401 and 10 HTTP 429; all 7 browser acceptance tests passed.
- Latest `server/store.ts` blob: `89d8e3a0cbf4df0c3e05cd3d665f5ddb95c2fee4`. Verified that missing AsyncLocalStorage tenant scope throws `Verified tenant scope is required`; constructor bootstrap is explicitly scoped to `LEGACY_TENANT_ID`.
- Latest `server/db.ts` blob: `04aaebe24d8586216bc632f983e2c59b37b14208`. Migration preflight rejects orphan `ledger.actor_id` membership references; ledger now has a composite `(tenant_id, actor_id)` FK to canonical memberships.
- Latest `server/store.test.ts` blob: `df629aaa42f732da68c40fba195c46dbf9319f1b`. Includes fail-closed unscoped-store assertion, orphan actor migration rejection, FK enforcement, duplicate-SKU inventory/preservation and WAL-checkpoint backup/restore rehearsal.
- Startup FX sync and initial setup are explicitly bound to the bootstrap legacy tenant; request operations do not inherit a silent default tenant.
- Duplicate SKU groups are inventoried and reported. The migration deliberately does not enforce tenant-unique SKU while the collision policy remains unresolved; no SKU AC closure is claimed.
- Final bounded source reconciliation checked all 10 tenant-owned table definitions for required tenant_id, request middleware scope from verified session identity, no client tenant authority in server.ts, store list/search/count/aggregate/ledger/stock/document/FX/inbound SQL paths, legacy import collision checks, composite references, compatibility view/trigger removal, migration preflight and repeat-open behavior.
- Relevant test-design references remain scoped subsets of NEXORA-AT-084/085/091/094/095 using TEN-A/TEN-B; their catalogue statuses remain DESIGN_COMPLETE_BLOCKED. No full AC/AT status is promoted by this package.
- No changes to `main`, no production DB access, no production migration or deployment.

### CI #1131 — verified result

- Exact tested source head: `eb8fdbb4356d1b5d40db5802493432f0c4ccad87`.
- TypeScript check: SUCCESS.
- Server/store tests: SUCCESS — 109 tests, including `§5.21 WAL-checkpoint backup restores a populated pre-migration database for a clean rehearsal`.
- Auth integration: SUCCESS, including multi-process initial setup (one HTTP 200 / one HTTP 409) and login rate-limit (10 HTTP 401 / 10 HTTP 429).
- Browser acceptance: SUCCESS — 7/7.
- Production build: SUCCESS.
- Browser evidence artifact uploaded: `w1-f-client-session-isolation-playwright`, artifact ID `16010141072`.
- All workflow steps completed successfully. No failed steps.

### Remaining DoD / next action

1. Complete the final PR diff/review against §5.21 and record any residual gap without changing normative requirements.
2. Keep PR #25 draft pending owner review. Do not merge, provision a second tenant, access production data or claim full AC/AT completion without the separate review/authorization and required post-merge CI.
3. Keep the unresolved tenant-unique SKU policy visible: preserve duplicate identities; do not silently rewrite SKUs or enforce the unique index until the explicitly approved product-identity decision is made.


### Follow-up hardening — mandatory tenant argument for legacy import

- PR diff reconciliation found one remaining implicit fallback in `server/legacyImport.ts`: `tenantId = 'tenant-legacy-default'`. This contradicted the §5.21 no-fallback rule even though the main store getter already failed closed.
- Removed the default argument. `importLegacyJsonIfPresent` now requires an explicit tenant ID and throws `Verified tenant scope is required for legacy import` for a missing/blank value, before checking whether the JSON file exists.
- Updated all legacy import test call sites to pass an explicit tenant; added a regression assertion for a missing tenant. The production caller passes `this.tenantId` while constructor bootstrap is explicitly inside `runWithTenantScope(LEGACY_TENANT_ID, ...)`.
- `server/legacyImport.ts` latest blob: `184d158f84d1905db5a6461d4cc6d8a89e9e1838` (mandatory tenant signature, runtime guard and explanatory contract comment).
- `server/store.test.ts` latest blob: `48c89e12815e11e8131d2b5f7843f13a1939edf2`.
- CI #1134 / run `47703243627` failed at TypeScript only: one second idempotency-test call still used the old two-argument signature. Server tests, browser tests and build were skipped; this is recorded as a failed check, not a pass.
- Corrected that final call in commit `3f11f504ca809b003ae24ed93bf220ce56416c41`; post-write fetch confirmed every import call site now passes an explicit tenant except the deliberate negative test that passes undefined to assert rejection.
- CI #1135 / run `47703397753` passed TypeScript and 109 server tests but was cancelled during browser acceptance after 5/7 tests when the branch was updated with the execution-log checkpoint. It is not counted as a full pass.
- CI #1137 / run `47703567188` SUCCESS on source head `4ea01880be7800792d264c1a4263d0e865eeaea4`: TypeScript SUCCESS; 109 store tests SUCCESS; auth integration SUCCESS; browser acceptance 7/7 SUCCESS; production build SUCCESS; browser evidence uploaded (artifact ID `16010725287`).
- CI #1137 log explicitly confirms the §5.21 WAL-checkpoint backup/restore test, multi-process setup race (HTTP 200/409), and login rate limit (10 HTTP 401 / 10 HTTP 429).
- Current package status remains `IN_PROGRESS`; PR #25 remains draft and unmerged. Technical CI is green on the current source head; final owner review and post-merge CI remain outstanding. Do not close the package or promote full AC/AT statuses based only on this bounded implementation.

### Pause checkpoint — 2026-12-06

- User requested to pause work and preserve the current state for a later continuation.
- Active package: `W1-TENANT-DATA-01`, approved §5.21; branch `work/w1-tenant-data-01`; PR #25 remains OPEN / DRAFT / UNMERGED.
- Latest PR head after execution-log update: `49ef5f5beb976a2034bbed280a0941e20c9511bc`. The code tested by CI #1137 is `4ea01880be7800792d264c1a4263d0e865eeaea4`; the subsequent head change only updates `docs/PROJECT_EXECUTION_STATE.md`.
- CI #1137 / run `47703567188` on the code commit: SUCCESS — TypeScript, 109 server/store tests, auth integration, browser acceptance 7/7, production build, browser evidence artifact `16010725287`.
- Mandatory tenant argument for legacy JSON import is implemented; missing/blank tenant scope fails closed. WAL-checkpoint backup/restore rehearsal is included in the 109 passing tests.
- PR description was refreshed with CI #1137 evidence and remaining review gates.
- No merge, no changes to `main`, no production database access, no production migration or deployment.
- Outstanding work on resume: (1) final PR diff review against §5.21 and its DoD; (2) reconcile only the relevant AC/AT traceability without promoting catalogue statuses; (3) preserve unresolved duplicate-SKU/product-identity policy; (4) keep PR draft until owner review/authorization; (5) after authorized merge, verify post-merge CI.
- Resume from this checkpoint. Do not repeat completed audits or create another status document; continue updating this execution-state file and existing trackers only.


### Final PR diff review checkpoint — 2026-12-07

- Revalidated the active branch and PR #25 against current GitHub state. Branch `work/w1-tenant-data-01`; PR #25 is OPEN / DRAFT / unmerged. Head is `cc961ccd68671de9afee394f8d6f36da92ad37b9`; base `main` is `cc61ec4f3e91899e24ef470067bafe0c68d5a992`. Compare: 94 commits ahead, 0 behind. PR diff contains 8 files only: this execution-state journal plus `server.ts`, `server/auth.integration.test.ts`, `server/db.ts`, `server/legacyImport.ts`, `server/store.test.ts`, `server/store.ts`, `shared/types.ts`. No new audit/spec/tracker document was added.
- CI #1139 / run `47703920175` ran on the exact current PR head `cc961ccd68671de9afee394f8d6f36da92ad37b9`: SUCCESS. All steps completed successfully: dependency install, Chromium setup, TypeScript check, server tests, browser acceptance, production build and browser evidence upload. Artifact `w1-f-client-session-isolation-playwright` exists and is not expired.
- Read the current `PROJECT_WORK_PROTOCOL.md`, the normative §5.21 package in the main execution journal, Master Specification v1.0, data model, AC catalogue and SPEC-015 test inventory. §5.21 scope maps to the 10 tenant-owned tables and seven implementation/test files listed above. AC/AT catalogue statuses remain unchanged; bounded package tests are not full AC/AT acceptance.
- Targeted source review reconfirmed tenant predicates on warehouse/product/stock access, snapshots, product search/pagination, ledger filtering/count/pagination/export, tenant-scoped settings and sequences; tenant context is server-derived from verified session identity. The apparent unscoped SQL candidates reviewed in `store.ts` are global identity/session or platform login-rate-limit operations, not tenant-owned business-table access. Legacy JSON import requires explicit tenant scope and rejects missing/blank scope.
- SKU exception remains explicit: migration inventories duplicate SKU groups, preserves original identities and deliberately does not create the tenant-unique SKU index. The populated migration fixture includes duplicate active/archived SKU values and asserts preservation/non-unique index. This does not close the Master Spec SKU uniqueness criterion; keep it as an unresolved product-identity decision and do not rewrite values or silently claim SKU AC completion.
- GitHub PR review API currently shows no submitted reviews and no inline review comments. Owner review remains outstanding. Post-merge CI cannot be claimed before an authorized merge.
- No change to `main`; no merge; no production DB access, migration or deployment. Package remains `IN_PROGRESS` pending owner review and the required post-merge gate.
- Next action: continue only the remaining bounded §5.21 review/reconciliation; preserve PR #25 as Draft until owner review/authorization. Do not repeat completed migration, isolation or CI checks absent a concrete regression or changed source.


### CI #1140 — current head verification (2026-12-07)

- PR #25 current head rechecked: `d0308cfa2c5e963d1cf3297d81742f4d56ee1832`; base `main` remains `cc61ec4f3e91899e24ef470067bafe0c68d5a992`. PR remains OPEN / DRAFT / UNMERGED.
- CI #1140 / run `47714286772` completed SUCCESS on that exact head (not merely on a previous code commit). The single workflow job completed every step successfully: dependency install, Chromium setup, TypeScript check, server tests, browser acceptance, production build and browser evidence upload.
- Browser evidence artifact `w1-f-client-session-isolation-playwright`, artifact ID `16015180170`, is present and not expired.
- PR review submissions, inline review threads and conversation comments were checked again: none are present. Owner review remains an external gate; no approval is inferred from CI.
- Compare `main...${branch}`: 95 commits ahead, 0 behind; the bounded PR diff remains 8 files (execution-state journal plus the seven §5.21 implementation/test files). No additional audit/spec/tracker document was created.
- The earlier final diff review remains applicable. Duplicate-SKU identity policy is still unresolved and deliberately not enforced; this package does not claim full AC/AT closure. No change to `main`, no merge, and no production DB access/migration/deployment.
- Next permitted step: hold PR #25 as Draft for owner review; if owner review identifies concrete findings, address only those within §5.21 and rerun checks. Do not merge without explicit authorization.


### CI #1141 and final bounded reconciliation — 2026-12-07

- PR #25 head verified as `ffd4fdcb8dd1c1b86f8f396692677913fd4b080e`; base `main` remains `cc61ec4f3e91899e24ef470067bafe0c68d5a992`. PR remains OPEN / DRAFT / UNMERGED.
- CI #1141 / run `47714769382` completed SUCCESS on that exact head. Job `Typecheck, tests and build`: dependency install, Chromium setup, TypeScript, server tests, browser acceptance, production build and evidence upload all SUCCESS. Browser artifact `w1-f-client-session-isolation-playwright`, artifact ID `16014803181`, is present and not expired.
- Final bounded PR comparison: 96 commits ahead, 0 behind; diff remains exactly 8 files (this execution journal plus `server.ts`, `server/auth.integration.test.ts`, `server/db.ts`, `server/legacyImport.ts`, `server/store.test.ts`, `server/store.ts`, `shared/types.ts`). No new audit/spec/tracker document was created.
- PR review submissions, inline review comments and conversation comments are empty. This confirms no review feedback is currently recorded; it is not owner approval.
- Re-read mandatory `PROJECT_WORK_PROTOCOL.md`, §5.21–5.22, Master Specification v1.0, SPEC-002, SPEC-015 and SPEC-016. The implementation evidence remains limited to the approved tenant-data package and synthetic TEN-A/TEN-B subsets of `NEXORA-AT-084/085/091/094/095`. Full AC/AT statuses remain unchanged; SPEC-015 rows remain `DESIGN_COMPLETE_BLOCKED` and no full ACL criterion is promoted.
- Concrete normative residual: Master Specification §4/§14 requires tenant-unique SKU across active and archived products, while migration 0010 intentionally preserves existing duplicate SKU identities and leaves the SKU index non-unique. This is a genuine unresolved product-identity decision, not a CI failure. Do not rewrite SKU values or claim the uniqueness criterion closed without an explicit owner decision and approved follow-up.
- Package status remains `IN_PROGRESS`, not `DONE_VERIFIED`: CI is green, but owner review/authorization, the explicit SKU policy decision and the post-merge CI gate remain outstanding. No change to `main`, no merge, no production DB access/migration/deployment.
- Next permitted step: hold PR #25 as Draft pending owner review and SKU identity decision. If concrete review findings arrive, address only those within approved scope; do not repeat already-green checks without source changes.


### PR #25 CI clarification — 2026-12-07

- Повторно прочитаны все последние Actions runs ветки `work/w1-tenant-data-01` и job steps. Последний зелёный запуск — run #1142 (`47715126836`), commit `d473dc3e0258fd39790d34499c72201dc9db37c2`; job `Typecheck, tests and build` завершился SUCCESS, включая TypeScript check, server tests, browser acceptance tests и build.
- Этот зелёный запуск предшествует двум последним коммитам: `a23465c` (блокировка CSV replace-all) и `c2d798b` (новый HTTP regression test). На актуальном PR head `c2d798bd8b86fd4f588dbcc9298cc0c6a64b8530` по-прежнему 0 check-runs, 0 commit statuses и 0 workflow runs. Следовательно, базовый CI-пакет зелёный на предшествующем SHA, но именно новый тест/изменения на текущем SHA ещё не подтверждены CI.
- Текущий PR #25 остаётся OPEN / DRAFT / UNMERGED, `mergeable=false`; 99 commits ahead / 10 behind от `main` при том же merge base. Предыдущая отметка 9 behind также устарела; актуально 10.
- Не следует говорить, что весь PR не имеет зелёного CI: зелёный CI есть на предыдущем commit. Не следует и утверждать, что последний коммит проверен: это не подтверждается GitHub checks.


### Branch synchronization completed — 2026-12-07

- По отдельному подтверждению владельца выполнено слияние актуального `main` в рабочую ветку `work/w1-tenant-data-01`; PR #25 в `main` не сливался.
- Merge commit: `c7b9542834102d549bf5ba9cc30d7ebd144aae55`; parents: prior PR head `c2d798bd8b86fd4f588dbcc9298cc0c6a64b8530` and main head `c8c957a63a4abe09c7723aaa4bc2f7369c753416`.
- Конфликтующий execution journal разрешён сохранением актуального canonical main content и добавлением исторического §5.22 execution log из рабочей ветки. Исторические checkpoints помечены; актуальный статус определяется разделом 1 и более поздними датированными записями.
- Post-write fetch подтвердил journal blob `75e5730df51e1ea0cf8e562f68decb14dc432a94` в merge commit. Compare `main...work/w1-tenant-data-01`: 100 ahead / 0 behind; GitHub `mergeable=true`.
- PR #25 остаётся OPEN / DRAFT / UNMERGED. Не было merge PR в main, production DB access, migration или deployment.
- На момент фиксации merge commit ещё не имел отдельного CI run/status. CI #1142 остаётся зелёным на более раннем SHA `d473dc3e0258fd39790d34499c72201dc9db37c2`; guard/test commits и merge commit не объявляются проверенными.
- Следующий шаг: получить и проверить CI на актуальном head; затем завершить bounded review оставшихся §5.21 gates без повторного аудита уже проверенных областей.


### CI #1156 — current PR head verified — 2026-12-07

- GitHub Actions run [47770884345](https://github.com/EZibbb/NSK-sklad/actions/runs/47770884345) completed SUCCESS for exact PR head `c66466817e5cf69fe6dd2c07529a2475e0bcfba8` (pull_request event).
- Verified steps: TypeScript `npm run lint`; `npm test` (109 store/migration tests passed, then HTTP auth integration suite passed); Playwright `npm run test:e2e` (7/7 passed); `npm run build` succeeded. Browser test evidence artifact uploaded.
- The HTTP integration source includes the approved `replace_all` guard regression: POST `/api/csv/import` returns 409 / `CSV_REPLACE_ALL_DISABLED`, then asserts unchanged products/stock, active reservations, in-transit transfers and ledger counts. The CI log reports the HTTP auth integration suite passed; this individual assertion is not separately named in the console output.
- Important scope boundary: existing store-level `replace_all` tests still pass and the store operation itself remains available. The approved safety block is at the HTTP API boundary only. Do not describe the internal store path as disabled.
- CI #1156 verifies the synchronized branch and all code changes on the tested SHA. A documentation-only follow-up commit, if made, will have a different SHA and requires its own CI result before that newer head can be called verified.
- Existing warnings are non-fatal: Vite config `__dirname` / future native config-loader compatibility, Node `punycode` and `url.parse()` deprecations, and GitHub Actions Node 20 action-runtime deprecation notices. No step failed.


### CI #1157 and bounded §5.21 review — 2026-12-07

- Актуальный PR head: `06290bcdd558816de35c13ed6e7056a63deb9a5a`; base `main`: `c8c957a63a4abe09c7723aaa4bc2f7369c753416`. Compare: 103 commits ahead / 0 behind; 8 changed files (execution journal plus the seven approved §5.21 implementation/test files); GitHub reports `mergeable=true`.
- CI #1157 / run `47771109637` completed SUCCESS for this PR head. GitHub Actions executed the pull-request merge ref `acd54e3f881130bc305acec2b05c1c74b6f988b3`; all steps passed: dependency install, Chromium setup, TypeScript, 109 server/store/migration tests, HTTP auth integration, Playwright 7/7, production build and evidence upload.
- Browser evidence artifact `w1-f-client-session-isolation-playwright`, ID `16038866070`, exists and is not expired. The job log explicitly confirms the migration preservation/backup-rehearsal tests, cross-tenant composite-FK tests, tenant-scoped store tests and all 7 browser acceptance tests.
- Re-read the changed implementation surfaces and test evidence: migration 0010 rebuilds exactly the 10 approved tenant-owned tables; backfills the bootstrap tenant; checks stable keys, row counts, foreign keys and SQLite integrity; preserves AUTOINCREMENT high-water marks; fails closed on orphan/unclassified actor references; and deliberately inventories but does not enforce duplicate SKU uniqueness. Request tenant scope is derived from the verified session in `requireAuth` and propagated through AsyncLocalStorage; store access fails closed without scope. Legacy JSON import requires an explicit tenant and rejects foreign identity reuse.
- Direct HTTP regression coverage uses synthetic tenant A/B data: body/query tenant spoofing does not change scope; guessed foreign product IDs cannot be reserved/transferred; denied writes leave foreign stock/documents/ledger unchanged; inbound review and FX history remain tenant-local. This is bounded synthetic evidence, not full AC/AT acceptance.
- HTTP `replace_all` is blocked with 409 / `CSV_REPLACE_ALL_DISABLED`; the underlying store-level `replace_all` remains available. This distinction is intentional and remains explicit.
- PR review submissions, inline review comments and conversation comments are empty at this check. Absence of comments is not approval. PR #25 remains OPEN / DRAFT / UNMERGED; no merge into `main`, production DB access, production migration or deployment occurred.
- SKU identity policy is approved, but row-level mapping/reference reconciliation is not complete. The repository contains no authoritative SQLite database; the catalogue CSV is seed data only. The five CSV collision groups therefore cannot be reconciled against actual active/archived rows or historical references. Do not rewrite, merge, delete, reassign or enforce tenant-unique SKU until an authorized disposable DB copy and complete reference inventory are available.
- Package remains `W1-TENANT-DATA-01 = IN_PROGRESS`, not `DONE_VERIFIED`: implementation CI is green, but SKU reconciliation is a genuine remaining blocker, owner review/merge authorization and post-merge CI remain outstanding. AC/AT catalogue statuses remain unchanged.
- Next permitted step: keep PR #25 Draft; proceed with row-level SKU/reference reconciliation only when an authorized disposable DB copy is available. Do not repeat green migration/isolation/CI checks or create another audit/status document absent new evidence or source changes.


### Owner correction — repo-only workflow and SKU decision already approved — 2026-12-07

- Владелец ранее прямо сообщил, что production/app не развёрнуты, реальной БД у него нет и единственный доступный артефакт проекта — GitHub repository. Это подтверждённое ограничение проекта, а не новый запрос к владельцу. Не просить повторно предоставить SQLite/DB copy и не останавливать всю работу из-за её отсутствия.
- SKU identity policy уже одобрена владельцем: каждый различный товар/технический вариант должен иметь собственный уникальный SKU; DAC variants с разным AWG и Marvell vs standard RJ45 — разные товарные identity. Это решение не требует повторного owner approval.
- Продолжать в пределах repo-only evidence: анализировать существующий CSV-каталог и код/миграции; подготовить детерминированное соответствие для различающихся product variants; отдельно отметить только те строки, где сам каталог не позволяет установить идентичность (например, одинаковые SKU и одинаковое имя при разных ценах). Не подменять такую неопределённость требованием к владельцу прислать несуществующую БД.
- Граница доказательств: CSV позволяет исправлять/нормализовать catalog seed и тестовые fixtures при соответствующем scope, но не доказывает production stock, архивные записи или исторические ссылки. Не менять product IDs/исторические ссылки и не утверждать реальную DB reconciliation на основании CSV.
- Ошибка предыдущего checkpoint: формулировка «продолжить только при появлении disposable DB copy» противоречила известному owner context и утверждённой repo-only модели работы. Она заменена настоящим repo-only next step; новых требований/документов не создаётся.
- Статус W1-TENANT-DATA-01 остаётся IN_PROGRESS. CI #1158 остаётся последним подтверждённым зелёным запуском на `f62487c3c5d775beed6fea6c46fba41e531516f6`. PR #25 остаётся OPEN / DRAFT / UNMERGED; merge в main не выполнялся.


### CI #1159 — latest PR head verified — 2026-12-07

- GitHub Actions run [47778789516](https://github.com/EZibbb/NSK-sklad/actions/runs/47778789516) completed **SUCCESS** for exact PR head `2c240527d5e01cbe2e636329760cce7cc1bea719` on `work/w1-tenant-data-01` (pull_request event).
- All workflow steps completed successfully: dependency installation, Chromium setup, TypeScript check, server tests, browser acceptance tests, production build and browser evidence artifact upload.
- Browser acceptance suite completed successfully (7/7, as reported by the workflow's test step). Evidence artifact `w1-f-client-session-isolation-playwright`, ID `16040464964`, is present and not expired at this checkpoint.
- PR #25 compare at this checkpoint: base `main` = `c8c957a63a4abe09c7723aaa4bc2f7369c753416`; head = `2c240527d5e01cbe2e636329760cce7cc1bea719`; 105 commits ahead / 0 behind. GitHub reports the branch compare as ahead; this is not merge approval.
- PR #25 remains OPEN / DRAFT / UNMERGED. No merge to `main`, production DB operation, production migration or deployment occurred.
- This CI run verifies the exact current PR head at this checkpoint. It does not by itself close the remaining §5.21 acceptance/reconciliation gates or change task status.
- Current task remains `W1-TENANT-DATA-01 = IN_PROGRESS`, not `DONE_VERIFIED`.
- Next permitted step: continue the approved repo-only SKU reconciliation using the tracked catalog CSV and source references. Record exact row-level identity decisions and any genuinely ambiguous rows here; preserve product IDs and historical references; do not infer production stock/history from the CSV; do not request a database that the owner has confirmed does not exist. Do not repeat already-green tenant migration/isolation checks without a specific new reason.


### Repo-only SKU collision mapping — evidence checkpoint — 2026-12-07

**Purpose:** выполнить разрешённую repo-only сверку каталога по уже утверждённой владельцем политике: разные технические товары/варианты имеют разные SKU. Это подготовительное evidence для Wave 2 (CR-PRD / CR-CSV), а не расширение текущего W1-TENANT-DATA-01.

**Источник и проверка**
- Файл: `public/assets/aistudio/__________________-_TDSheet_260fa5ba.csv`.
- Повторно прочитан CSV целиком и сгруппированы все непустые значения первого столбца (SKU): 539 строк данных; 485 строк с SKU; 479 различных точных SKU; 5 collision groups / 11 строк.
- 54 строки без SKU — структурные строки категорий/подгрупп каталога; не считать их товарными ошибками без отдельного основания.
- Все пять групп различаются по контексту категории/техническому описанию; конкретное соответствие ниже — предлагаемая нормализация каталога, не подтверждение состояния production DB.

**Построчное соответствие**
| CSV строки | Текущий SKU | Различие в каталоге | Предлагаемое уникальное соответствие |
|---|---|---|---|
| 118 / 221 | `NSK-SFP-C61-10LC` | Строка 118 находится в `CWDM → SFP 10 KM (1,25G)`; строка 221 — в `SFP+ 10 KM (10G)`. Это разные скорости/типы. | Строку 118 оставить `NSK-SFP-C61-10LC`; строке 221 назначить `NSK-SFP-C61-10LC-10G`. |
| 302 / 303 | `NSK-SFP+-DAC2m` | DAC 2m, 24AWG толстый / 30AWG тонкий. | `NSK-SFP+-DAC2m-24AWG` / `NSK-SFP+-DAC2m-30AWG`. |
| 305 / 306 / 307 | `NSK-SFP+-DAC5m` | DAC 5m, 24AWG толстый / 26AWG / 30AWG тонкий. | `NSK-SFP+-DAC5m-24AWG` / `NSK-SFP+-DAC5m-26AWG` / `NSK-SFP+-DAC5m-30AWG`. |
| 489 / 490 | `NSK-SFP-RJ45` | RJ45 10/100/1000, Marvell / стандартный вариант. | Стандартный оставить `NSK-SFP-RJ45`; Marvell назначить `NSK-SFP-RJ45-MARVELL`. |
| 493 / 494 | `NSK-SFP+-RJ45 (30m)` | SFP+ RJ45 30m, Marvell / стандартный вариант. | Стандартный оставить `NSK-SFP+-RJ45 (30m)`; Marvell назначить `NSK-SFP+-RJ45 (30m)-MARVELL`. |

**Границы доказательств и риска**
- Проверен контекст строк 118 и 221: повтор C61 — не дубль одного товара; первая строка относится к SFP 1,25G в CWDM, вторая к SFP+ 10G.
- DAC-различия прямо указаны в названиях строк; RJ45-различия прямо указаны в названиях (в исходнике опечатка `Marrvell`, смысловой маркер — Marvell).
- `server/csvParser.ts` формирует seed product ID с использованием номера строки и SKU (`prd-${idx + 1}-...`). Поэтому простое редактирование SKU в CSV способно изменить ID при повторном импорте/сиде. Это несовместимо с нормативом независимой стабильной product identity без отдельного решения в Wave 2.
- `server/store.ts` не импортирует встроенный сводный прайс как фактические складские остатки: перед seed требуется успешная проверка явных колонок каждого активного склада; текущий CSV её не проходит. CSV — каталог/seed evidence, не production stock/history evidence.
- Master Spec §4.1 и AC-CR-PRD-001 требуют product ID, независимый от SKU/name; Wave 2 в roadmap содержит AC-CR-PRD-001–012 и AC-CR-CSV-001–010. Тестовая трассировка для AC-CR-PRD-001: NEXORA-AT-040; fixture: F-IDENTITY + F-WAREHOUSE + F-PRODUCT + F-STOCK + F-COMMERCIAL.
- В текущем W1 bounded package product identity redesign явно out of scope. Поэтому CSV, parser, store, DB schema, SKU constraints и существующие product IDs здесь НЕ изменялись. Никакие AC статусы не повышены; NEXORA-AT-040 не выполнен этим mapping exercise.
- CSV mapping не позволяет подтвердить активные/архивные DB rows, исторические references или реальное использование SKU. Никаких ссылок/ID/остатков не переназначать.

**Результат:** подготовительное соответствие для всех 5 CSV collision groups составлено; неопределённых технических различий внутри этих пяти групп по самому каталогу не осталось. Реализация нормализации и enforcement отложена до отдельного утверждённого Wave 2 package, где сначала обеспечивается независимый стабильный product ID и проверяется миграция/import continuity.

### PR #25 current-head verification — 2026-12-07

- Branch head: `601996650ef7097eea97accb6333aa0904ca394e`; base `main`: `c8c957a63a4abe09c7723aaa4bc2f7369c753416`; compare: 106 ahead / 0 behind; GitHub reports mergeable.
- CI #1160 / run `47779151931` completed SUCCESS for the exact current branch head `601996650ef7097eea97accb6333aa0904ca394e`. TypeScript, server tests, browser acceptance tests, production build and evidence upload all completed successfully.
- Browser evidence artifact `w1-f-client-session-isolation-playwright`, ID `16040309395`, exists and is not expired at this checkpoint.
- PR #25 remains OPEN / DRAFT / UNMERGED. The PR discussion/review timeline returned no comments or review submissions at this check; absence of comments is not approval.
- No merge to `main`, production DB access, production migration or deployment occurred. W1-TENANT-DATA-01 remains IN_PROGRESS; CI success does not close owner review, merge authorization, full AC/AT acceptance or post-merge CI gates.
- Next W1 step: owner review and a separate explicit merge decision. Do not merge automatically. Once separately authorized and merged, run and verify post-merge CI on the exact main commit.

### Final technical review — PR #25 / W1-TENANT-DATA-01 — 2026-12-07

**Review basis:** re-read the mandatory work protocol and active §5.21 package; compared the complete PR diff (8 files) against the §5.21 scope, Master Technical Specification tenant invariants, the relevant AC catalogue, SPEC-015 and SPEC-016. Reviewed migration 0010, tenant scope propagation, business-table query predicates, legacy import, direct HTTP isolation tests and the replace_all API guard. This is a bounded implementation review, not full product acceptance.

**Finding and correction**
- Found a cross-tenant identity collision gap in server/legacyImport.ts: the importer rejected a reused foreign membership_id, but did not reject a legacy member whose derived global user_id already had a membership in another tenant. The later ON CONFLICT(user_id) DO UPDATE could therefore replace that user's global login/password hash.
- Added a fail-closed preflight: an existing global User is accepted only when it has exactly the same single Membership in the requested tenant; otherwise the import aborts before any writes.
- Added a regression test that creates a User/Membership in tenant B, attempts to import the same derived user ID into tenant A with replacement credentials and a new product, then asserts the import rejects and the original login/hash, memberships and product table remain unchanged.
- Fix commit: ebab293ef14dc585036c95099682072d82827a10; regression-test commit/current tested head: 829f0421f2d33a18fbde02c3a75a3a63ae097098. Post-write fetch verified both source files and the new assertions.

**Review of remaining W1 controls**
- Migration 0010 backfills the 10 existing tenant-owned business tables to tenant-legacy-default, preserves row/value/key inventories and AUTOINCREMENT high-water marks, and applies composite tenant references. Preflight rejects orphan references and unclassified canonical ledger actor IDs; repeat-open is idempotent.
- Store tenant scope is AsyncLocalStorage-bound only from the verified session in requireAuth; store access without scope fails closed. Reviewed the main product/warehouse/stock/reservation/transfer/ledger/FX/settings/sequences/inbound-review and CSV paths for tenant predicates.
- /api/csv/import rejects replace_all with 409 / CSV_REPLACE_ALL_DISABLED before calling the mutating store branch. The HTTP regression checks that product/stock, active reservations, in-transit transfers and ledger state are unchanged. This is the owner-authorized temporary API block; the internal store-level replace_all remains available to internal callers/tests and is not described as disabled.
- No additional blocking finding was identified within the bounded §5.21 package. Known exclusions remain exclusions: no tenant provisioning/switch UI, no multi-membership selection (ambiguous active memberships fail closed), no warehouse grants/role projection, and no production DB/deployment work.
- AC/AT catalogue statuses remain unchanged. The executed tests are bounded subsets of NEXORA-AT-084/085/091/094/095, not complete acceptance of those tests or their parent ACs.

**CI evidence for exact tested code head**
- CI #1163 / run 47784715679 completed SUCCESS for 829f0421f2d33a18fbde02c3a75a3a63ae097098.
- TypeScript: SUCCESS; server/store tests: SUCCESS — 110 tests, including the new cross-tenant legacy-user collision regression; HTTP auth integration: SUCCESS; multi-process setup race: one HTTP 200 / one HTTP 409; login rate limit: 10 HTTP 401 / 10 HTTP 429; Playwright: 7/7; production build: SUCCESS; browser evidence upload: SUCCESS.
- Artifact w1-f-client-session-isolation-playwright, ID 16044262878, present and not expired at this checkpoint.
- Branch compare against main: 109 ahead / 0 behind; GitHub reports mergeable. PR #25 remains OPEN / DRAFT / UNMERGED; no review submission/comments are present.

**Status and next gate**
- W1-TENANT-DATA-01 = IN_PROGRESS, not DONE_VERIFIED. Technical review and current-head CI are complete; owner review, separate explicit merge authorization, full acceptance gates and post-merge CI remain outstanding.
- Do not mark the PR ready, merge it into main, provision a second tenant, or touch production data without the applicable separate owner decision.


### PR #25 merged into main — owner authorization and execution record — 2026-12-07

**Owner decision**
- Владелец явно разрешил слияние PR #25 в `main` в ответ на прямой запрос подтверждения.
- PR был переведён из Draft в Ready for review как технически необходимый шаг для слияния; это действие выполнено в рамках явного разрешения владельца на merge.
- Метод слияния: squash. GitHub подтвердил: `merged=true`, PR #25 CLOSED / MERGED.
- Merge commit на `main`: `fe372a37981981bf37682947d44681ca54407a63`.
- PR: https://github.com/EZibbb/NSK-sklad/pull/25

**Pre-merge verification**
- PR head: `58cc2bfa86f564191ec49af526306d955be584a0`; base main: `c8c957a63a4abe09c7723aaa4bc2f7369c753416`.
- Compare непосредственно перед merge: 110 ahead / 0 behind; GitHub reported mergeable.
- CI #1164 / run `47785052748` completed SUCCESS on exact PR head `58cc2bfa86f564191ec49af526306d955be584a0`. All job steps passed: dependency install, Chromium setup, TypeScript, server tests, browser acceptance tests, production build and evidence upload.
- Review submissions and PR discussion comments were empty at the pre-merge check; no external review approval is claimed. Owner's explicit merge authorization was obtained.

**Post-merge verification**
- GitHub PR metadata re-fetch confirmed `state=CLOSED`, `merged=true`, `merged_at=2026-12-07T09:10:06Z`, merge commit `fe372a37981981bf37682947d44681ca54407a63`.
- The merge commit is the current `main` base SHA returned by GitHub compare.
- Post-merge CI #1165 / run `47787220450` was created for exact merge commit `fe372a37981981bf37682947d44681ca54407a63` (push event), but the job was CANCELLED during Chromium installation; TypeScript, server tests, browser tests and build were skipped. This is not a test failure and provides no post-merge verification.
- The cancelled job `146520312942` was explicitly re-run through GitHub Actions; the API returned `success=true` for the re-run request. The retry's completion/result is pending. Post-merge CI is therefore NOT YET VERIFIED. Pre-merge CI #1164 must not be mislabeled as post-merge CI.
- The old work branch compares as diverged after squash (main contains the squash commit; work branch retains its original commit chain). Do not merge the work branch back or create a duplicate PR.

**Scope and status**
- Only repository source/docs were merged. No production DB, production migration, hosting, deployment or live business data was accessed or changed.
- W1-TENANT-DATA-01 remains IN_PROGRESS, not DONE_VERIFIED. The merge closes the code integration step, not the full Wave 1 acceptance package.
- Full AC/AT statuses remain unchanged. The §5.21 tests are bounded evidence only; remaining exclusions and known limitations recorded above remain in force.
- Existing PR #25 historical checkpoint notes stating OPEN / DRAFT / UNMERGED or “merge not authorized” describe earlier checkpoints and are superseded by this dated merge record. Do not treat them as current state.

**Next permitted action**
1. Дождаться завершения CI #1165 / run `47787220450` на merge commit `fe372a37981981bf37682947d44681ca54407a63`.
2. Проверить все job steps и evidence artifact; записать итог здесь и выполнить post-write fetch.
3. Только после успешного post-merge CI reassess W1-TENANT-DATA-01 against its full Definition of Done and update task status/next task. Do not claim DONE_VERIFIED from merge or CI alone.


### Post-merge CI retry checkpoint — 2026-12-07

- Повторно проверен GitHub Actions run #1165 / run ID `47787220450` для merge commit `fe372a37981981bf37682947d44681ca54407a63` (push event).
- Retry не выполнил проверки: latest attempt job `146530096423` завершилась `cancelled` на шаге `Set up job`; все последующие шаги отсутствуют/не запускались. Run status = `completed`, conclusion = `cancelled`.
- Это второй cancellation до выполнения TypeScript, server tests, browser acceptance и build. Это не test failure, но post-merge verification по-прежнему отсутствует. Нельзя объявлять CI зелёным.
- PR #25 остаётся merged. Pre-merge CI #1164 SUCCESS не заменяет post-merge CI на merge commit.
- W1-TENANT-DATA-01 остаётся IN_PROGRESS. Production DB/deployment не затрагивались.
- Следующий шаг: выяснить причину отмены/поведения runner по доступным данным GitHub Actions и только затем решать вопрос о повторном запуске. Не менять application code и не создавать новый PR ради этой отмены.


### Post-merge CI verified — 2026-12-07

- Successful run: CI #1169 / run `47790611619`, push event, completed SUCCESS.
- The run's head SHA is `46c17056d3ceefae33c53f1f4eb2514144c81e01` (documentation-only execution-journal update after merge). The workflow checked out this exact main commit; application code remains the merged PR #25 code from merge commit `fe372a37981981bf37682947d44681ca54407a63`.
- All job steps succeeded: Set up job, checkout, Node.js setup, dependency installation, Chromium installation, TypeScript check, server tests, browser acceptance, production build and evidence upload.
- Server/store tests: 110 passed. Multi-process initial setup race: one HTTP 200 / one HTTP 409. Login rate-limit integration: 10 HTTP 401 / 10 HTTP 429. HTTP auth integration passed.
- Playwright browser acceptance: 7/7 passed.
- Production build: SUCCESS (Vite build completed).
- Evidence artifact `w1-f-client-session-isolation-playwright`, ID `16045868901`, size 201,239 bytes, SHA-256 `66f515e8287c0c9803c7c28befd6bdda6b86bec71a1008b94d04c09237e4d7dc`, not expired at verification; expires 2026-12-21.
- This successful run verifies the merged application code on main after the journal-only commit. It resolves the post-merge CI gate; it does not by itself complete all §5.21 Definition of Done or full AC/AT acceptance.
- W1-TENANT-DATA-01 remains IN_PROGRESS pending reassessment against the full DoD. No production DB, production migration, hosting or deployment was touched.
- CI cancellation cause: workflow concurrency group uses `cancel-in-progress: true`; the journal-only push to main superseded/cancelled the earlier run. No workflow configuration change was needed; this run completed successfully.
- Next step: reassess the existing §5.21 DoD and acceptance evidence, update this same journal, and select one concrete next bounded task. Do not create another audit/status document.


## 5.23. Reassessment and closure — W1-TENANT-DATA-01 — 2026-12-07

**Decision:** `W1-TENANT-DATA-01 = DONE_VERIFIED` for the exact approved, bounded §5.21 tenant-data migration package. This is package-level closure only; it does not close Wave 1 as a whole, promote any full AC/AT status, or claim production migration/deployment.

### Definition of Done reconciliation

| §5.21 requirement | Evidence on main | Assessment |
|---|---|---|
| Transactional migration 0010; tenant ownership for all 10 existing business tables; tenant-consistent composite references and scoped keys | PR #25 merged at `fe372a37981981bf37682947d44681ca54407a63`; final source review and migration tests | VERIFIED |
| Preserve existing business rows, stable IDs/keys, quantities, actor/history snapshots and sequence high-water marks; fail closed on orphan/unclassified references; repeat-open idempotency | Populated synthetic legacy DB migration tests, orphan/actor negative tests, inventory reconciliation, FK/integrity checks and repeat-open test | VERIFIED in synthetic rehearsal; no real/production DB was available or touched |
| Backup/rollback rehearsal | §5.21 WAL-checkpoint backup/restore test passed in the server test suite; populated DB restored for clean rehearsal | VERIFIED in synthetic rehearsal only |
| Tenant scope derived only from verified session; missing scope fails closed; tenant predicates on business reads/writes, snapshots, search/count/pagination/aggregates and CSV data selection | Final source review of `server.ts`, `server/store.ts`, `server/db.ts`; AsyncLocalStorage scope bound from `requireAuth`; unscoped store access fails closed | VERIFIED within reviewed §5.21 surface |
| Tenant-aware legacy import; explicit tenant argument; foreign global-user collision rejected before writes | `server/legacyImport.ts` mandatory tenant guard and cross-tenant identity-collision regression; 110-test suite passed | VERIFIED |
| Direct HTTP positive/negative tenant A/B checks, spoofed tenant input rejection and no-side-effect assertions | Auth integration tests cover login, snapshots, search/pagination, stock mutation, CSV export, body/query spoofing, ambiguous membership denial and foreign identity collision | VERIFIED for bounded scenarios; not the full ACL matrix |
| API protection against destructive CSV `replace_all` | `/api/csv/import` rejects `replace_all` with 409 / `CSV_REPLACE_ALL_DISABLED` before store mutation; HTTP regression checks unchanged product/stock/reservation/transfer/ledger state | VERIFIED; internal store-level `replace_all` remains available to internal callers/tests |
| TypeScript, server tests, auth integration, browser acceptance, build and post-merge CI on main | CI #1169 / run `47790611619`: SUCCESS; 110 server/store tests; multi-process setup race 200/409; login rate limit 10×401/10×429; Playwright 7/7; production build and evidence upload passed | VERIFIED |
| Evidence artifact retained | `w1-f-client-session-isolation-playwright`, artifact ID `16045868901`, SHA-256 `66f515e8287c0c9803c7c28befd6bdda6b86bec71a1008b94d04c09237e4d7dc`; expiry 2026-12-21 | VERIFIED at 2026-12-07 checkpoint |

### Explicit non-claims and deferred requirements

- No production DB, deployment or live warehouse data exists in the available project context; no production migration or deployment was performed. All migration/backup evidence is from disposable synthetic SQLite fixtures.
- No tenant provisioning/switch UI or multi-membership selection was added; ambiguous active memberships fail closed.
- Warehouse grant lifecycle, Warehousekeeper field projection and CSV role/warehouse/export ACL remain separate follow-on work.
- The tenant-unique SKU index was deliberately not applied. Repository CSV inventory contains five SKU collision groups; the approved policy requires distinct technical variants to have unique SKUs, but stable product identity and safe CSV/import continuity belong to Wave 2. The package records/preserves collisions and does not rewrite SKU, product IDs or historical references. **No SKU uniqueness AC is claimed complete by this task.**
- AC/AT catalogue baseline statuses remain unchanged. Executed NEXORA-AT-084/085/091/094/095 coverage consists of bounded subsets, not full acceptance of those tests or parent ACs.
- Full Wave 1 exit gate remains open: role × action × field × tenant matrix, warehouse grants/projection, complete ACL/security/audit/idempotency/versioning and remaining Wave 1 packages are not closed by this tenant-data package.

### Next planned work — W1-WH-GRANTS-01

- Prior preparation exists in §5.18 (W1-PREP-03); tenant/membership and tenant-owned warehouse prerequisites are now implemented by W1-ID-FOUNDATION-01 and W1-TENANT-DATA-01.
- Next action is **read-only package preparation**, not implementation: define the smallest end-to-end Director-managed warehouse grant lifecycle and one warehouse-scoped operation; trace exact AC-CR-ACL slices (including the existing §5.18 references to AC-CR-ACL-002/007/011/012), SPEC-015 tests (NEXORA-AT-085/090/094/095 as applicable), SPEC-016 fixtures, touched files/tables, transaction/revocation behavior, positive/negative direct HTTP tests, no-side-effect assertions and rollback.
- W1-WH-GRANTS-01 is PLANNED only. No code/schema/test/build change is authorized by this reassessment. Request separate owner approval after the bounded package is documented.
- Do not revisit completed migration/tenant-isolation checks absent a concrete regression. Do not request a DB file, change SKU/catalogue data, or touch production.



## 5.24. W1-WH-GRANTS-01 — bounded implementation package proposal

**Статус:** PLANNED — package prepared for owner review; implementation NOT approved and NOT started.  
**Зависимости:** W1-ID-FOUNDATION-01 = DONE_VERIFIED; W1-TENANT-DATA-01 = DONE_VERIFIED в границах §5.21; W1-PREP-03 read-only prerequisites are recorded in §5.18.

### 1. Цель и подтверждённый gap

Ввести tenant-scoped назначения складов сотрудникам (Membership → Warehouse) с Director-only grant/revoke и доказать enforcement на одном сквозном физическом workflow. Первый workflow предлагается ограничить перемещением между складами: создание перемещения и подтверждение приёмки требуют действующих grants на оба склада.

Текущая база на `main`:
- `server/db.ts`: tenants/memberships и tenant-owned warehouses уже существуют; отдельной grant table и membership→warehouse relation нет.
- `server/store.ts`: warehouse CRUD и business queries tenant-scoped; `createTransfer` / `receiveTransfer` работают в tenant scope, но не проверяют warehouse grants.
- `server.ts`: `requireAuth` строит identity из проверенной сессии; warehouse routes и transfer routes используют role permission, но не membership→warehouse assignment.
- `shared/types.ts`: текущие `canTransfer`, `canReserve`, `canFulfillReserve`, `canManageWarehouses` не выражают отдельное право Director управлять grants.
- Повторный поиск по `server/db.ts`, `server/store.ts`, `server.ts` и тестам не нашёл существующей реализации warehouse grants. Это подтверждённый source gap, не runtime acceptance result.

### 2. Нормативная трассировка

- Master Specification: §4.2 (transfer lifecycle and stock invariants); §12 rules 1–7 (warehouse grants, both source and destination, transaction-time recheck, deny-by-default); §17.1 rules 1–7 (effective authorization and assigned-warehouse physical workflows).
- SPEC-004: authorization contract sections 1–4; Director-only warehouse assignment; Warehousekeeper restricted to explicitly assigned warehouses and minimum physical workflows.
- Bounded AC slices only: `AC-CR-ACL-002` (direct server-side action authorization), `AC-CR-ACL-007` (warehousekeeper least-privilege physical operation), `AC-CR-ACL-011` (membership offboarding/history), `AC-CR-ACL-012` (targeted regression dimensions). All remain NOT_VERIFIED until their full positive/negative contracts pass.
- SPEC-015: bounded subcases of `NEXORA-AT-085`, `NEXORA-AT-090`, `NEXORA-AT-094`, `NEXORA-AT-095`; add `NEXORA-AT-091` actor-attribution assertions where the grant/revoke event is recorded.
- SPEC-016: `F-IDENTITY` (TEN-A, TEN-B, U-DIR-A, U-WH-A, U-DIR-B, U-DISABLED-A), `F-WAREHOUSE` (WH-MSK, WH-SPB, WH-ROV), `F-TRANSFER`, `F-STOCK`; isolated synthetic DB, fixed clock, stable fixture IDs.

### 3. Proposed bounded scope

**Schema / migration**
- `server/db.ts`: additive transactional migration 0011 creating tenant-scoped `warehouse_grants`.
- Grant row fields: stable `grant_id`; `tenant_id`; `membership_id`; `warehouse_id`; grantor membership, timestamp and mandatory reason; nullable revoker membership, timestamp and mandatory revoke reason.
- Composite same-tenant FKs to Membership, Warehouse, grantor and revoker; no cascading deletion of membership or warehouse history.
- Partial unique index permits at most one active grant for each (tenant, membership, warehouse), while revoked rows remain as history.
- No tenant ID is accepted from request payload. All tenant values are bound from verified session scope.

**Grant lifecycle / authorization**
- `shared/types.ts`: add a distinct `canManageWarehouseGrants` capability, true only for Director/admin; do not overload warehouse-directory CRUD permission.
- `server/store.ts`: grant, list and revoke methods; actor/time/reason persisted; no hard delete; duplicate active grant is idempotent or returns a stable conflict; disabled membership and inactive/foreign-tenant warehouse are rejected.
- Grant and revoke write attributable ledger events in the same transaction. On membership deactivation, all active grants are revoked transactionally with the deactivating actor/time/reason; later reactivation does not silently restore them.
- Authorization for each physical mutation is rechecked inside the same DB transaction as the stock/transfer mutation, not only in middleware.
- Director remains tenant-wide and does not need a per-warehouse grant. Warehousekeeper requires active grants for both source and destination warehouses for transfer creation and receipt.
- Grant administration endpoints (proposed): Director-only list by membership, create grant (warehouseId + reason), and revoke by grant ID (reason). Actor and tenant are always server-derived.

**One end-to-end operation**
- Cover `POST /api/transfers` (dispatch/create) and `POST /api/transfers/:id/receive` (physical receipt). Both source and destination grants are required for a Warehousekeeper; a grant for only one side is insufficient.
- `instantReceive=true` is rejected for this workflow: dispatch and receipt must remain separately confirmed physical events.
- Existing `POST /api/transfers/:id/cancel` must not remain a bypass: current store cancellation restores source stock after dispatch, while Master Spec §4.2 says cancellation alone is not proof of physical return. Proposed safe behavior is to block this API route with a stable 409 until a separately modeled, physically confirmed return workflow is approved. Do not silently rewrite stock through cancellation.
- Until their own grant-backed slices are implemented, Warehousekeeper reservation create/release/fulfil routes must not remain unscoped bypasses. Proposed role boundary: no policy-level reserve create/release for Warehousekeeper; reservation fulfilment remains denied until it receives its own warehouse-grant check. This is a temporary deny-by-default boundary, not a claim that the full reservation workflow is implemented.
- No UI grant-management panel in this first API/security slice; Director grant APIs are verified through direct HTTP. UI and broad operational projection remain separate.

### 4. Required tests / Definition of Done

1. Migration 0011: same-tenant composite references succeed; cross-tenant membership/warehouse/grantor/revoker references fail; duplicate active grant is rejected; revoked history is retained; rollback leaves pre-migration DB unchanged.
2. Grant lifecycle: only Director can grant/revoke; reason is mandatory; actor/time/reason and ledger event are correct; foreign tenant IDs do not disclose records; repeated revoke cannot mutate history.
3. Offboarding: deactivation revokes active grants atomically; disabled membership cannot operate even with a previously valid session; reactivation does not restore revoked grants.
4. Transfer positive: Warehousekeeper with grants for both source and destination can create and receive a transfer; stock/transit/ledger deltas are exact and atomic.
5. Transfer negative: no grant, source-only grant, destination-only grant, revoked grant, disabled membership, foreign-tenant warehouse ID and client-supplied tenant/actor/role spoofing all deny before writes; assert stock, transfer, ledger and grant state unchanged.
6. Role boundaries: Manager cannot administer grants or perform Warehousekeeper physical transfer; Director can manage grants and execute tenant-wide operations; cancellation/instant-receive bypasses are blocked as specified above.
7. TypeScript, all server/store tests, auth integration, browser acceptance and build pass on the exact implementation head; post-merge CI and retained evidence are recorded.
8. No AC/AT status is promoted from these bounded subcases. Full ACL matrix and full Warehousekeeper DTO projection remain separate acceptance gates.

### 5. Explicit exclusions / release blockers

- No general Warehousekeeper DTO projection, no rewrite of `GET /api/state`, no complete warehouse-filtered search/count/aggregate/export surface, and no CSV export ACL. Current broad snapshot still contains fields beyond the target Warehousekeeper projection; this proposal does NOT close AC-CR-ACL-007 and must not be treated as production-release clearance. W1-WH-PROJECTION-01 remains required before any real deployment/use of Warehousekeeper access.
- No grant UI, manager quote ownership, seller/counterparty ACL, reservation fulfilment grant workflow, supplier inbound grants, or all-route warehouse policy matrix.
- No production DB, deployment or live warehouse data.
- No changes to SKU/catalogue, stock records or historical references.
- AC-CR-ACL-002/007/011/012 and AT-085/090/094/095 remain unchanged until full contracts are executed.

### 6. Owner decision required before implementation

Approve or amend this exact first slice, especially:
- transfer workflow as the first grant-enforced physical operation;
- both source and destination grants for create and receive;
- temporary denial of Warehousekeeper reservation create/release/fulfil until separately grant-scoped;
- blocking `instantReceive` and the current unsafe cancellation route pending a physical return workflow;
- API-only grant administration in this slice, with UI/projection deferred.

Owner approval was recorded on 2026-12-07; implementation is authorized only within this exact bounded package. See §5.25 for implementation commits and verification state.


### Owner approval and implementation start — W1-WH-GRANTS-01 — 2026-12-07

- Владелец явно утвердил ровно bounded implementation package §5.24, включая: warehouse grants на source + destination; временный запрет Warehousekeeper reservation create/release/fulfil; запрет instantReceive; блокировку текущего cancellation route до отдельного физически подтверждённого return workflow; API-only grant administration без UI.
- CI #1172 / run `47792269124` завершился SUCCESS на commit `2a4151a920277e78bbecd6e72842020ad036080e`: TypeScript, server tests, browser acceptance, build и evidence upload прошли. Это исходная baseline-проверка перед реализацией, не доказательство нового кода.
- Создана рабочая ветка `work/w1-wh-grants-01` от актуального `main`; `main` не изменялся.
- W1-WH-GRANTS-01 переведён в IN_PROGRESS. Реализация будет ограничена §5.24; production DB, deployment, SKU/catalogue, stock/history data и широкая Warehousekeeper DTO projection не затрагиваются.
- Acceptance AC/AT statuses остаются без изменений до полного выполнения их контрактов.

**Следующий шаг:** реализация migration 0011, grant lifecycle, transaction-time transfer enforcement, approved deny boundaries and bounded regression tests; затем CI на точном branch head.


### 5.25 W1-WH-GRANTS-01 — bounded implementation submitted for verification

**Owner approval:** recorded above; exact §5.24 package only.

**Implementation commits on `work/w1-wh-grants-01`:**
- `8cde71270abe2efbadcba5da49973bc7319b029d` — migration 0011, grant lifecycle methods, permission boundary, HTTP routes, transfer checks and bounded store/HTTP tests.
- `3dbe386e55da972164608c22be2527afecc15641` — align grant regression tests with snapshot API and role description.
- `c405ef6012965b3119980cbe85c459b44876ffc5` — migration schema/index assertions and test fixture DB-path access.
- `e56d4502a03a4ab2270a475ce93138dddfbdf070` — remove duplicate membership index DDL (already created in migration 0010) and correct offboarding assertions to preserve earlier manual-revoke reasons.

**Implemented within scope:** tenant-composite foreign keys and partial unique active-grant index; grant/revoke reason and actor/time history; Director-only list/create/revoke API; idempotent active grant creation; transactional offboarding revocation without restoration on reactivation; transaction-time source+destination grant checks for Warehousekeeper dispatch and receipt; store-level deny for Warehousekeeper reservation create/release/fulfil; stable 409 codes for instant receive and cancellation route.

**Verification status:** CI #1174 / run `47795394937` SUCCESS on exact PR head `e56d4502a03a4ab2270a475ce93138dddfbdf070`. TypeScript passed; 122 server/store tests passed; HTTP auth integration passed including grant API, dispatch/receipt checks, revoke/offboarding and temporary reservation denies; Playwright 7/7 passed; production build passed; evidence artifact uploaded. Earlier CI #1173 / run `47795157223` failed before server tests due duplicate `idx_memberships_tenant_membership` DDL; migration 0010 already creates that index. The redundant 0011 statement was removed, and offboarding tests were adjusted to preserve previously manually-revoked grant reasons. Migration assertions include composite FK metadata, active partial unique index and foreign-key check. Full production Warehousekeeper projection remains explicitly out of scope and remains a release blocker per §5.24.

**Boundaries retained:** no production DB/deployment, no main-branch change, no grant UI, no broad snapshot/DTO filtering, no SKU/catalogue changes, and no AC/AT status promotion.

**CI evidence:** artifact `w1-f-client-session-isolation-playwright`, ID `16049296299`, SHA-256 `fd2192665bd1ad7078786ee40e2bd9ad8d8d8f34f20903ba0eb4083a70727873`, expires 2026-12-21.

**Next:** W1-WH-GRANTS-01 is merged; post-merge CI #1178 passed. Proceed with read-only preparation of W1-WH-PROJECTION-01 under the existing protocol. No production DB or deployment has been performed.


### 5.26 W1-WH-GRANTS-01 — merged and post-merge verified

- PR #26: CLOSED / MERGED (squash) at 2026-12-07T10:01:57Z. Merge commit: `e6b6354f9719a1b3c78e97640f560ea19f3ea579`; current `main` points to this exact SHA at verification time.
- Post-merge CI #1178 / run `47795994253`: SUCCESS on exact merge commit. All job steps passed: TypeScript check, server tests, browser acceptance tests, production build and evidence upload.
- Retained artifact: `w1-f-client-session-isolation-playwright`, ID `16048758924`, SHA-256 `fffd17dd7a60319694991f430f34d294f0233c9980d5d764aba7dbd3e29ac783`, expires 2026-12-21.
- Package closure is limited to approved §5.24. No AC/AT catalogue status is promoted. Full Warehousekeeper DTO/snapshot projection remains an explicit release blocker; no production DB, deployment, live warehouse data, grant UI, CSV ACL, or SKU/catalogue changes were made.
- `main` was verified at merge SHA before this journal update. This entry is committed as a documentation-only update; its own CI must be checked separately.
- **Next:** read-only preparation of W1-WH-PROJECTION-01; no code/schema/tests/build changes until a separate bounded package is approved.


### 5.27 W1-WH-PROJECTION-01 — bounded Warehousekeeper read-projection package prepared

**Preparation status:** read-only preparation completed before owner approval; at that time no branch or application changes existed.\n\n**Current task status:** IN_PROGRESS — owner explicitly approved the exact §5.27 package on 2026-12-07; implementation is restricted to the approved files and scope.

#### 1. Goal and confirmed gap

Implement a server-enforced, least-privilege Warehousekeeper read model. The approved target policy allows only minimum operational product/warehouse/quantity/action data for explicitly assigned warehouses; it forbids prices, discounts, margins, FX, quote/commercial content, seller/counterparty data and unnecessary personal/contact data. Field projection must happen in the repository/service layer before JSON serialization, not in UI masking.

Confirmed current-source exposure on `main`:
- `server.ts` SHA `5642a199d9921d008ab5db6c859fc0378d7f2e39`: `GET /api/state` serializes `getSnapshot()`; `GET /api/warehouses` returns the full tenant warehouse list; `GET /api/products` returns the full paginated Product DTO; `GET /api/fx-rate` is available to any authenticated role; `GET /api/ledger` is authenticated-only; `GET /api/csv/export` is authenticated-only. `GET /api/fx-rate/history` already has `canManageFx` and is not to be regressed.
- `server/store.ts` SHA `8e0b71bc19ed327a773ab9e6fb22ef928f8805b8`: `getSnapshot()` includes full products, transfers, reservations, tenant-wide ledger count, FX, warehouses and account hints; `queryProductsPaginated()` returns full Product objects; `listWarehouseGrants(membershipId)` exists and can support assignment-derived projection, but current broad read methods do not apply it.
- `shared/types.ts` SHA `0b666263242b54c6a45e601e19f0c9b04d212cd3`: Product includes all five `pricesUsd` tiers and per-warehouse buckets; WarehouseStateSnapshot includes `fx`, `ledgerCount`, `accountOptions`, transfers, reservations and warehouses.
- UI consumes those broad fields: `src/App.tsx` SHA `60f63770018bb9447e6aa066516c0b9f730b0405`; `CatalogView.tsx` SHA `c871f7e3eba4d2bc22b9502fcde91f9102d2bd36` renders all price tiers, FX controls and CSV export; `ReservesView.tsx` SHA `1f521ca0b78ffcd0d27d2b0869dd1bba2348cc7a` derives commercial totals from reservation price tiers; `Sidebar.tsx` SHA `008b160c887947c4a3311fc386d03acb6425d034` exposes audit navigation; `TransfersView.tsx` SHA `1d38f8cbd635f8f0593d7b8f017c957e035b43a9` consumes warehouse/transfer collections.
- `server/auth.integration.test.ts` SHA `615247e3648b38ae6d10aa27e41da76827cce74f` currently verifies Warehousekeeper denial for FX history, but does not establish full snapshot/product/warehouse field minimization.

#### 2. Normative traceability

- Wave 1 — identity, ACL and field authorization.
- Master Specification: §3 (Warehousekeeper minimum operational data), §12 rules 1–4 (authorization order, warehouse grants before field projection, deny-by-default, no client-supplied scope), §17.1 (broad snapshot/product/FX exposure is a release blocker).
- SPEC-004: §2 role/object scope, §3 field classification/projections, §4 command-specific baseline, §6 required authorization test dimensions.
- SPEC-010: AUTHZ-02 (Warehousekeeper price/commercial exposure), plus route inventory findings for `/api/state`, `/api/products`, `/api/warehouses`, FX, ledger and CSV.
- Primary criterion: `AC-CR-ACL-007` — remains NOT_VERIFIED until its full contract, including export, is covered. Supporting bounded route authorization: `AC-CR-ACL-002`; broader regression context: `AC-CR-ACL-012`.
- Primary test: `NEXORA-AT-090`; supporting direct-HTTP test dimensions: `NEXORA-AT-085`; regression references: `NEXORA-AT-095`. Only bounded subcases are in scope; no AT or AC status promotion.
- SPEC-016 fixtures: `F-IDENTITY` (TEN-A, TEN-B, U-DIR-A, U-WH-A, U-DIR-B, U-DISABLED-A), `F-WAREHOUSE` (WH-MSK, WH-SPB, WH-ROV, WH-ARCH), `F-PRODUCT`, `F-STOCK`, `F-RESERVATION`, `F-TRANSFER`; isolated synthetic DB, stable IDs and fixed clock. No production CSV or live data.

#### 3. Exact proposed implementation scope — subject to approval

**Server read model and DTO boundary**
- `server/store.ts`: add a read-only Warehousekeeper projection that derives active warehouse IDs exclusively from the authenticated membership's active grants; project product stock buckets only for those IDs; project transfers only where the operation is within the caller's granted source/destination scope; expose only operational fields required for assigned work; never return commercial price tiers or quote-linked commercial metadata. Do not trust request query/body warehouse IDs as authority.
- `shared/types.ts` and `src/api.ts`: define a role-discriminated/least-privilege response type so Warehousekeeper payloads do not require or expose Director/Manager-only fields. Unknown/new fields remain denied until explicitly classified.
- `server.ts`: apply the projection before serialization to `GET /api/state` and `GET /api/products`; scope `GET /api/warehouses` to active grants. Deny Warehousekeeper access to `GET /api/fx-rate`, `GET /api/ledger` and `GET /api/csv/export` until separate safe operational FX/audit/export contracts are approved. Preserve existing Director/Manager behavior and the existing Director-only `GET /api/fx-rate/history` gate.

**Client presentation**
- `src/App.tsx`, `src/components/CatalogView.tsx`, `src/components/ReservesView.tsx`, `src/components/Sidebar.tsx`, `src/components/TransfersView.tsx`: render only fields present in the Warehousekeeper DTO; hide price tiers, FX/currency controls, CSV export and audit navigation; avoid rendering reservation commercial totals/price tier; preserve assigned physical transfer workflow. This is presentation of the server allowlist, never the security boundary.

**Tests**
- `server/auth.integration.test.ts` and `server/store.test.ts`: direct HTTP/store positive and negative assertions against raw response JSON and persisted fixture state.
- Positive: Director retains full tenant response; Warehousekeeper sees only active granted warehouses and the operational fields needed for that slice; assigned source+destination transfer data is visible only when both grants exist.
- Negative: no `pricesUsd`/price-tier fields, FX, commercial reservation fields, account/team directory data, unassigned warehouse buckets, foreign-tenant records or hidden counts; query parameters/search/pagination cannot broaden scope; revoked/disabled membership denies; anonymous requests remain 401; Warehousekeeper receives 403 from the temporarily excluded FX-current, ledger and CSV endpoints.
- Manager behavior is regression-tested unchanged. Assert no database writes from all read requests.

#### 4. Explicit exclusions / remaining release blockers

- No CSV export projection/operational export implementation in this slice; the Warehousekeeper CSV endpoint is denied until a separate export contract is approved. Therefore AC-CR-ACL-007 remains NOT_VERIFIED.
- No assigned-warehouse ledger projection; Warehousekeeper ledger endpoint is denied until a separate audit-read contract is approved.
- No reservation create/release/fulfil implementation; the temporary deny from §5.24 remains. The snapshot may expose only minimal assigned operational reservation data if the approved tests establish its necessity; no price tier, quote or commercial totals.
- No stock-adjustment policy change, supplier inbound grant workflow, inventory-count approval, full route × role × field matrix, grant UI or new permission model.
- No schema/migration, grant lifecycle change, tenant model change, SKU/catalogue/stock/history data change, production DB, deployment or live business data.
- No AC/AT status promotion and no claim of Wave 1 exit or production clearance.

#### 5. Definition of Done for the proposed bounded package

1. Server-side response allowlists are enforced before serialization on the exact routes listed above; all other Warehousekeeper read surfaces in this package fail closed.
2. Only active grants for the authenticated membership determine warehouse visibility; both source and destination grants are required for transfer visibility/actions within this read slice.
3. Raw JSON tests prove forbidden commercial fields are absent at every nesting level; no query parameter can widen scope.
4. UI has no price/FX/export/audit leakage for Warehousekeeper and continues to support only the permitted operational read/transfer views.
5. Director/Manager response compatibility is preserved; anonymous/disabled/revoked/cross-tenant negative cases pass with no side effects.
6. TypeScript, full server/store tests, auth HTTP integration, browser acceptance and production build pass on the exact implementation commit; evidence is retained and post-merge CI is checked separately.
7. Journal is updated and re-fetched with matching blob SHA. AC/AT catalogue statuses remain unchanged.

**Allowed files if approved:** `server.ts`, `server/store.ts`, `shared/types.ts`, `src/api.ts`, `src/App.tsx`, `src/components/CatalogView.tsx`, `src/components/ReservesView.tsx`, `src/components/Sidebar.tsx`, `src/components/TransfersView.tsx`, `server/auth.integration.test.ts`, `server/store.test.ts`, and this execution journal only.

**Approval gate:** satisfied by the owner's explicit approval on 2026-12-07.

### 5.28 W1-WH-PROJECTION-01 — owner approval and implementation progress

- Owner approval: explicit approval received on 2026-12-07 for the exact bounded package in §5.27. No scope expansion is authorized.
- Working branch: `work/w1-wh-projection-01`, created from `main` commit `522eb82c9051e29bce5d908ba651c2aa88b98e50`; `main` is not modified by implementation commits.
- Verified implementation code head: `1fe5241c588f1b283d0ac783f5485938e8b615c2`; PR #27 exact head CI #1188 completed successfully.
- Implemented so far: server-side role-discriminated Warehousekeeper DTOs; active-grant-derived warehouse/product/transfer/reservation read projection; scoped product pagination/search/counts; deny responses for Warehousekeeper current FX, ledger and catalogue CSV reads; client adaptation to hide prices, FX, CSV, reservation commercial/customer fields, transfer actor/comment fields and audit navigation.
- Tests added and executed successfully on the exact implementation code head: store-level grant/projection/forbidden-field/no-side-effect/inactive-membership checks; direct HTTP tests for raw JSON, query-scope resistance, unassigned-only and cross-tenant product exclusion, denied endpoints, and Director/Manager compatibility. TypeScript, full server/store suite, auth HTTP integration, Playwright and production build all passed in CI #1188 (run `47803955696`).
- Files touched to date: `server.ts`, `server/store.ts`, `shared/types.ts`, `src/api.ts`, `src/App.tsx`, `src/components/CatalogView.tsx`, `src/components/ReservesView.tsx`, `src/components/Sidebar.tsx`, `src/components/TransfersView.tsx`, `server/auth.integration.test.ts`, `server/store.test.ts`, and this journal.
- No migration/schema change, production DB, deployment, live business data, SKU/catalogue/stock/history data change or AC/AT status promotion. PR #27 has since been merged; AC-CR-ACL-007 remains NOT_VERIFIED; no Wave 1 exit or production clearance is claimed.
- Additional out-of-scope authorization blocker discovered during final review: `POST /api/stock/adjust` is guarded by `canAdjustStock`, but `WarehouseStore.adjustStock` does not enforce the caller's active warehouse grant. The existing Storekeeper permission allows this route; the §5.27 package explicitly excludes stock-adjustment policy changes. This must be handled in a separately approved write-authorization package before Warehousekeeper access is used operationally.
- CI evidence: artifact `w1-f-client-session-isolation-playwright`, ID `16051248845`, SHA-256 `2d5e22ebed94f9dbb4d58beaea72fb8539707a483f1820009f39211fa2de3483`, expires 2026-12-21.
- Final PR-head verification after the journal/PR description update: CI #1190 / run `47804310149` SUCCESS on exact PR head `3ac3ff04f76e409e8cc45ed46db1c12be5efbc48`; TypeScript, full server/store suite, auth HTTP integration, Playwright, production build and evidence upload all succeeded. Latest artifact ID `16051683949`, SHA-256 `f0b39fb346bb731b0f4852ced8a9faab3d00f5b5d0d727ad8f139c3a506b305f`, expires 2026-12-21.
- PR #27 was merged by explicit owner approval on 2026-12-07. See §5.29 for merge commit and post-merge CI.

**Next step:** follow the Wave 1 plan from §5.29. The stock-adjustment authorization blocker remains a separate required package before Warehousekeeper operational use; do not deploy.


### 5.29 W1-WH-PROJECTION-01 — merged and post-merge CI verified

- Owner merge approval: explicit approval received on 2026-12-07 for PR #27.
- PR #27: https://github.com/EZibbb/NSK-sklad/pull/27 — CLOSED, merged=true at 2026-12-07T10:56:56Z.
- Merge method: squash. Merge commit on `main`: `c7a774a22bc79d3070996972bdfc1876c441e0ad`. PR head merged: `a74c31700f7f12e739b783a869ed0611ea3a7e29`.
- GitHub required the draft PR to be marked Ready for review before merge. This changed PR metadata only; no code or scope changed.
- Post-merge CI #1192 / run `47805173579` on exact merge commit `c7a774a22bc79d3070996972bdfc1876c441e0ad`: SUCCESS. TypeScript check, full server/store tests, browser acceptance (Playwright), production build and evidence upload all passed.
- Post-merge evidence artifact: `w1-f-client-session-isolation-playwright`, ID `16052507324`, SHA-256 `10df23788c32f0adcd9f2c54bf62db78609465d45a745cb27ce1cc9cb6acbb13`, expires 2026-12-21.
- This closes the bounded implementation and CI task W1-WH-PROJECTION-01 only. It does not close the entire Wave 1, does not promote AC/AT statuses, and is not production clearance.
- Explicit remaining blockers: AC-CR-ACL-007 remains NOT_VERIFIED because safe CSV export projection and assigned-warehouse ledger read are not implemented; Warehousekeeper access to current FX, ledger and CSV remains denied.
- Separate write-authorization blocker retained: `POST /api/stock/adjust` is permission-gated but does not enforce the caller's active warehouse grant. The approved §5.27 package excluded stock-adjustment policy changes. Do not enable Warehousekeeper operational use until a separately approved write-authorization package closes this issue.
- No production database, deployment, live business data, SKU/catalogue/stock/history changes, migrations or schema changes occurred.

**Next step:** continue with the next dependency in the existing Wave 1 plan. First prepare a bounded proposal and record it in this same execution journal; do not create a new audit/status document or change code/schema/tests/build until the exact next package is explicitly approved.


### 5.30 W1-CSV-EXPORT-ACL-01 — bounded CSV export ACL package prepared (read-only)

**Статус:** PLANNED — source/spec reconciliation completed; implementation NOT approved and NOT started.  
**Зависимости:** W1-TENANT-DATA-01 = DONE_VERIFIED (§5.21); W1-WH-GRANTS-01 = DONE_VERIFIED (§5.26); W1-WH-PROJECTION-01 = DONE_VERIFIED for exact bounded §5.27 package (§5.29). No production DB/deployment is available or required for this repository-only package.

#### 1. Why this is the next planned package

- §5.21 explicitly excluded CSV role/warehouse/field ACL and export audit/jobs from W1-TENANT-DATA-01 and named this exact follow-on: `W1-CSV-EXPORT-ACL-01`.
- §5.27/§5.29 completed the Warehousekeeper server-side read projection and explicitly left Warehousekeeper CSV denied pending a separate export contract. This package is that planned dependency; it must not be merged into the completed projection package.
- Wave 1 roadmap requires server-side export ACL before sensitive export access. Wave 2 retains the broader CSV import/template/identity/round-trip contract; this package is only the bounded Wave 1 authorization/export-audit slice, not full CR-CSV completion.

#### 2. Current source facts verified on `main`

- `server.ts` blob `4b040ef739fab9d80c28fc2a3725dfe3384c873f`, `GET /api/csv/export` lines 1130–1140: requires authentication; denies role `storekeeper`; does not deny Manager; all other authenticated roles serialize all tenant products and all active warehouses. Manager therefore currently receives the full catalogue CSV.
- `server/store.ts` blob `8f19184c729b7dabfac64be7f625c8157d0d31ed`: `getProducts()` lines 2292–2294 returns `assembleProducts()`; `assembleProducts()` lines 1010–1030 includes active products and builds buckets for all tenant warehouses. Existing Warehousekeeper grants/projection helpers are available and tenant-scoped.
- `server/csvParser.ts` serializer: `serializeCatalogCsv` includes all five USD price tiers, stock columns for the supplied warehouse list, and total stock/transit/reserve. Its current totals iterate all product warehouse buckets, not only the active warehouses passed for CSV columns. `escapeCsvCell` quotes delimiters/newlines but does not neutralize spreadsheet formula prefixes.
- `shared/types.ts` blob `d14834a4481d5f36324722ee5445298f4d7859fe`: current `RolePermissions` has no distinct export capability; `LedgerActionType` has `csv_import` but no export action.
- `server/db.ts` blob `d439a0a23dcd316e6c4395d30494902f935c93cf`: tenant-scoped ledger infrastructure exists; no dedicated export-audit/job table was found in the inspected schema.
- `server/auth.integration.test.ts` blob `45756df4823d23badea459176b76b106cfd5a982`: tenant A/B tests verify CSV tenant isolation; after §5.27, Warehousekeeper CSV is explicitly 403. There is no assertion that Manager cannot export the full catalogue or that Warehousekeeper can export a grant-scoped operational file.
- `server/store.test.ts` blob `2cb32fb6c710bb5e8f2e8a72786f270dffcc9e4e`: CSV parser/import and ledger export tests exist; no bounded role-specific catalogue export or export-audit tests.
- `src/api.ts` blob `a676ca9f50500ac412e22f84e0a5849c0bee02fc` and `src/components/CatalogView.tsx` blob `8242cd49a2d593377a4712a0fa9748f9744a9baf`: current catalogue export client path is present; Warehousekeeper export control is hidden/denied following §5.27.
- Existing `GET /api/ledger/export` remains Director-only. This package does not change ledger export or claim AC-CR-AUDIT-003.

#### 3. Normative traceability

- Roadmap: Wave 1 ACL/export boundary; exact follow-on named in §5.21. Broader CSV template/import/round-trip implementation remains Wave 2.
- Master Specification: §12 rules 1, 2 and 8 (scope intersection, ACL before filters/counts/serialization, export is distinct and audited); §17.1 current-source gaps.
- SPEC-004: §3 field classification; §4 export is distinct from read; §7 route crosswalk for `GET /api/csv/export`, ledger export and future jobs; §6 required negative dimensions.
- SPEC-010: AUTHZ-03 (authenticated-only full catalogue export); source route inventory. Note the Warehousekeeper-deny part is now superseded by PR #27; the Manager full-export gap remains.
- Bounded AC slices: `AC-CR-ACL-002`, `AC-CR-ACL-007`, `AC-CR-ACL-012`; `AC-CR-CSV-009` and `AC-CR-CSV-010` only for the export-scope, formula-safety and bounded large-result assertions in this package. All parent AC statuses remain NOT_VERIFIED.
- Tests: `NEXORA-AT-085`, `NEXORA-AT-090`, `NEXORA-AT-095` bounded direct-HTTP ACL subsets; `NEXORA-AT-038` and `NEXORA-AT-039` bounded export subsets. No full AT is claimed.
- Fixtures: `F-IDENTITY`, `F-WAREHOUSE`, `F-PRODUCT`, `F-STOCK`, `F-IMPORT`, `F-SECURITY`; use `CSV-VALID-01`, `CSV-FORMULA-01`, `CSV-LARGE-01`, fixed clock and isolated synthetic DB.
- Existing SPEC-015 rows for AT-038/039 still refer to `F-CSV`; SPEC-016 explicitly declares `F-CSV` invalid and `F-IMPORT` canonical. This fixture-reference mismatch must be corrected in the existing SPEC-015 as part of the approved documentation/test-contract scope before those tests are treated as executable. No new fixture group is to be created.

#### 4. Proposed bounded implementation scope (approval required)

1. Server role boundary for catalogue CSV:
   - Director retains tenant-wide catalogue export with the currently authorized Director fields.
   - Manager must not receive the existing company-wide catalogue CSV. Until a server-verifiable own/currently-assigned business export scope exists, the legacy catalogue export is denied to Manager; no broad export fallback.
   - Warehousekeeper receives only an operational export derived from the authenticated membership's active warehouse grants. The same endpoint may return a role-discriminated format, or a separate explicitly named operational route may be used; either way the role and scope are server-derived, never client-authoritative.
2. Warehousekeeper CSV allowlist: operational product identity and quantity/action fields only (SKU/name/category/subcategory/minimum operational threshold as justified); per-granted-warehouse stock/transit/reserve buckets only. No prices, FX, margin, quote/reservation commercial fields, actor/team/account/customer/contact data, unassigned warehouse columns, or totals that combine hidden warehouses. Only active products represented in the granted warehouse projection are eligible.
3. Query parameters may narrow the server-derived grant scope only. A requested unassigned, revoked, inactive or foreign-tenant warehouse must not widen the result; reject or return a non-disclosing denial. Missing/empty grants fail closed. No tenant, actor, role or membership scope is accepted from query/body/header.
4. Export format must identify its purpose, schema version, role scope, active/archive policy, warehouse set and included fields. The Warehousekeeper operational file is read-only and must not masquerade as an editable import template or backup. Do not change import/replace-all semantics in this package.
5. Neutralize spreadsheet formula prefixes in all user-controlled exported text fields and preserve correct CSV quoting for commas, quotes, CR/LF. Correct aggregate totals to sum only warehouses included in the export; no inactive/unassigned stock may leak through totals.
6. Add durable export audit evidence: requester membership/role, tenant, export kind, effective warehouse scope, normalized filters, format/schema version, result count, timestamp and outcome. Prefer a tenant-scoped append-only export-audit record with Director-only read access; do not put sensitive scope metadata into a broadly readable ledger event. Exact storage implementation (dedicated table vs a suitably isolated existing audit primitive) must be finalized against current schema before implementation; no data/file payload is persisted.
7. Add direct HTTP/store tests for Director, Manager, Warehousekeeper, anonymous, disabled/revoked membership, cross-tenant, assigned/unassigned/revoked/inactive warehouse, query narrowing, forbidden fields at every CSV column/row, formula neutralization, audit attribution/outcome and no business-state side effects.
8. Client: expose the operational export control only to the authorized role and display the correct read-only scope/purpose; client visibility is not the security boundary.
9. Correct SPEC-015 AT-038/039 fixture aliases from `F-CSV` to canonical `F-IMPORT` in the existing test inventory; do not add documents or fixture groups.

#### 5. Explicit exclusions and unresolved decisions

- No CSV import, preview/confirm, idempotency, destructive replace-all, product identity/SKU repair, template redesign or stock write behavior; these belong to Wave 2 / separate approved packages.
- No ledger/audit-history export route changes and no claim of AC-CR-AUDIT-003; `GET /api/ledger/export` remains Director-only.
- No asynchronous export-job worker, persistent file/object storage, signed download URLs or retention lifecycle in this slice. API contract requires asynchronous handling for large exports, while exact size/time thresholds, storage topology and retention are unresolved; do not invent them. This package may only implement a bounded synchronous/streamed export if it can prove complete output without hidden truncation. Otherwise mark the relevant part BLOCKED and return to owner rather than silently impose a cap.
- Manager's future limited export (own/currently assigned business records) remains unavailable because the current application has no quote/assignment data model. This package denies the unsafe company-wide export and does not claim to implement the Manager limited-export capability.
- Full CSV role/price policy remains subject to the explicit CR-CSV owner decisions in SPEC-002 §10. Proposed safe default for this bounded slice: Director only receives price tiers; Manager/Warehousekeeper do not receive prices in any operational export. This proposal does not settle any wider future quote/export policy.
- AC/AT catalogue statuses remain unchanged. No Wave 1 exit, full CR-CSV completion or production clearance is claimed.
- Separate Warehousekeeper write blocker remains open: `POST /api/stock/adjust` still lacks active warehouse-grant enforcement and conflicts with the Director-only stock-adjustment baseline. It must be addressed in a separate bounded write-authorization package before Warehousekeeper operational use; do not fold it into CSV export.

#### 6. Allowed files if approved

- `server.ts`, `server/store.ts`, `server/db.ts`, `server/csvParser.ts`, `shared/types.ts`
- `src/api.ts`, `src/components/CatalogView.tsx` (and `src/App.tsx` only if role wiring requires it)
- `server/auth.integration.test.ts`, `server/store.test.ts`
- `docs/spec/NEXORA_EXECUTABLE_TEST_INVENTORY_DRAFT.md` (only AT-038/039 fixture alias correction)
- `docs/PROJECT_EXECUTION_STATE.md` (this journal only)

No other files, new documents, production DB, deployment, live data or SKU/catalogue/stock/history data changes.

#### 7. Definition of Done

1. Export permission and role-specific allowlists are enforced server-side before serialization.
2. Director retains approved tenant-wide export; Manager cannot obtain company-wide catalogue CSV; Warehousekeeper can export only active-grant operational data.
3. Raw CSV proves no price/commercial/FX/account/contact/actor data and no unassigned/inactive warehouse bucket or hidden aggregate leaks.
4. Query parameters can narrow but never broaden the server-derived scope.
5. Formula-injection fixtures and CSV quoting tests pass; output identifies schema/scope/purpose and cannot be confused with a backup or editable import template.
6. Export audit evidence is persisted and retrievable only by the authorized Director scope; denied/failed exports are represented according to the approved event policy.
7. Full output is verified above 10,000 rows without hidden truncation. Any unapproved performance/resource threshold or asynchronous-job requirement remains explicitly BLOCKED, not silently capped.
8. Director/Manager/Warehousekeeper/anonymous/disabled/revoked/cross-tenant positive and negative HTTP/store tests pass; denied exports cause no business stock/catalogue/transfer/reservation mutation.
9. TypeScript, full server/store/auth HTTP integration, Playwright and production build pass on exact implementation commit; post-merge CI and evidence are retained.
10. Existing SPEC-015 fixture references are canonicalized to SPEC-016 F-IMPORT; journal is re-fetched and blob SHA verified. AC/AT statuses remain unchanged.

**Owner approval:** received 2026-12-07 for exact §5.30 package, including Manager denial of company-wide catalogue export and deferral of asynchronous export jobs. Approval is recorded but cannot waive the normative API contract.

**Blocking normative conflict:** Master Specification §13 item 7 requires imports/exports/artifact generation to use observable jobs. SPEC-006 §7 further requires asynchronous exports for large datasets. §5.30 currently excludes async export-job worker/storage/retention and proposes synchronous/streamed handling while requiring complete verification above 10,000 rows. Operational thresholds and storage/retention are TBD; no safe implementation can silently invent them or treat this exclusion as an override of the normative contract.

**Execution status:** BLOCKED before implementation. No branch was created and no code/schema/tests/build/configuration changes have been made for W1-CSV-EXPORT-ACL-01. The §5.30 source analysis and allowed-file list remain valid; its implementation scope and DoD require reconciliation.

**Next permitted step:** obtain an explicit owner decision to expand §5.30 to include observable asynchronous export jobs and define/approve the required operational limits, storage/download grant and retention contract, or formally amend the normative Master Specification + SPEC-006/related AC before implementing a synchronous-only exception. Do not create a branch or change code/schema/tests/build until this conflict is resolved.


### 5.31 W1-CSV-EXPORT-ACL-01 — owner approval recorded; implementation blocked by normative API conflict

- Owner explicitly approved §5.30 on 2026-12-07. The approved proposal's safe role defaults remain: Director tenant-wide catalogue export; Manager denied the unsafe company-wide catalogue export until an own/current-assignment scope exists; Warehousekeeper only grant-scoped operational export; no prices/commercial/FX/contact/actor data; formula neutralization; durable export audit; no business-state side effects.
- CI #1194 / run `47806238808` for the preceding journal commit `a34d5e4a8bb06965a3f5a3efbbcd022bb6e88745`: SUCCESS. TypeScript, server tests, Playwright/browser acceptance, production build and evidence upload passed.
- CI artifact: `w1-f-client-session-isolation-playwright`, ID `16052443691`, SHA-256 `2652dbc45d30bc3b93ad125667fbcd9dfdc8561c0fe766a34ff1e06d0b79feef`, expires 2026-12-21.
- Before creating a branch, normative reconciliation found that Master Specification §13 item 7 requires observable jobs for imports/exports/artifact generation; SPEC-006 §7 requires asynchronous exports for large datasets. §5.30 explicitly excluded async job worker/storage/retention and proposed synchronous/streamed output while requiring complete output above 10,000 rows. The exact large-export threshold, job storage/download grant and retention values remain TBD.
- This is a real scope conflict, not a CI failure. Owner approval of §5.30 does not authorize weakening the Master Specification. No branch was created and no code/schema/tests/build/configuration changes were made for this package.
- The existing SPEC-015 rows AT-038/039 still refer to invalid `F-CSV`; SPEC-016 defines canonical `F-IMPORT`. The planned fixture alias correction remains required and is not yet made.
- Existing Warehousekeeper write blocker `POST /api/stock/adjust` remains open; no production clearance.
- No AC/AT statuses promoted. AC-CR-ACL-007 remains NOT_VERIFIED; full Wave 1 exit remains open.

**Next step:** owner decision on the conflict: either expand §5.30 to include observable asynchronous export jobs with approved operational thresholds/storage/download/retention semantics, or approve a formal normative specification/API-contract amendment before any synchronous-only implementation. Until one path is explicitly authorized and documented, keep W1-CSV-EXPORT-ACL-01 BLOCKED and do not start implementation.


### 5.32 W1-CSV-EXPORT-ACL-01 — нормативное согласование и выбранный async-export design

**Решение владельца от 2026-12-07:** «Делай как надо, правильно. Я в этом не понимаю». Это трактуется как прямое поручение не обходить нормативную спецификацию, расширить ранее одобренный §5.30 пакет до обязательного асинхронного экспорта и самостоятельно выбрать безопасные технические параметры. Это не разрешение на production deployment или изменение live data.

#### 1. Нормативное основание (повторно сверено с main)

- Master Technical Specification v1.0 §13 item 7: импорты/экспорты/генерация артефактов используют observable jobs; экспорт и artifact access отдельно авторизуются, проверяются повторно при download и аудируются.
- Master Specification §12 rules 1, 2, 8 и §4.4: ACL применяется до выборки/сериализации; экспорт отдельно авторизован; результат полный либо явно сообщает truncation; формульные префиксы нейтрализуются.
- SPEC-006 / NEXORA_API_CONTRACT_DRAFT.md §7: large exports asynchronous, same ACL as source list, audited, time-limited secure download grant.
- SPEC-006 §16: durable job, 202 + job resource, observable queued/running/terminal state, bounded retries, idempotent worker steps, authorization at create and download, short-lived unguessable grants, revoked access invalidates pending grants.
- AC-CR-CSV-009: полный paginated/streamed результат с count/total/hasMore или эквивалентным сигналом; нет скрытого truncation.
- AC-CR-CSV-010: limits for bytes/rows/columns/cell/time/memory, >10,000 row complete-output test, formula neutralization and correct CSV quoting.
- AC-CR-ACL-002 / 007 / 012: direct HTTP authorization, Warehousekeeper minimum fields and warehouse scope, negative role/tenant/IDOR regression.
- SPEC-015 AT-038/039 currently contain invalid F-CSV alias; SPEC-016 §319 confirms canonical fixture is F-IMPORT. Correct only these two references in existing SPEC-015.

#### 2. Selected implementation contract (bounded operational defaults)

To avoid ambiguous sync-vs-async behavior, **all catalogue exports in this package are asynchronous**, not only exports that happen to cross a runtime threshold.

- Submission: authenticated POST command with mandatory client-generated operationId; returns HTTP 202 and durable job DTO/location. Same actor/tenant/command + operationId + identical canonical payload returns the existing job; reuse with a different payload returns 409 IDEMPOTENCY_CONFLICT.
- Status: authenticated job resource exposes queued, running, succeeded, failed, cancelled, expired; safe progress (phase and processed/total rows only), created/started/finished/expiry timestamps, row count and stable machine-readable failure code. No file path, grant secret or sensitive row data in status.
- Download: separate authenticated endpoint. At download, re-check active session/membership, tenant, current role capability, current warehouse grants and current field projection. Grant is random 256-bit, stored only as a cryptographic hash, tied to tenant + actor + job + artifact digest, expires after 5 minutes and is single-use. Authorization/grant is invalidated on membership disable/revoke, relevant grant revoke, job expiry or artifact replacement. No public/static file URL.
- Worker: durable SQLite job row; single-process bounded worker for the current application topology; atomic job state transitions and idempotent file generation; lease/heartbeat; after process restart, stale running jobs are safely re-queued or terminally failed without duplicate audit success. Maximum 3 total attempts (initial + 2 retries); terminal failure is observable. No unbounded retry loop.
- Private artifact storage: configurable absolute directory outside repository, web root and Vite dist; directory mode 0700 and files 0600 where supported; unpredictable server-generated names; write to exclusive temporary file then atomic rename; never accept client path/name. DB stores opaque relative storage key, byte size, SHA-256, row count and schema version. No file bytes in SQLite. No static serving. Expiry cleanup unlinks artifacts; filesystem deletion is best-effort and outcome audited.
- Retention: completed artifact available for 24 hours; download grant 5 minutes/one use; job metadata retained 30 days; export audit is append-only and retained until a separately approved audit-retention policy exists. These are operational defaults for temporary catalogue exports, not legal retention rules for business documents or ledger history. No quote/document artifact lifecycle is changed.
- Hard resource limits: maximum 50,000 data rows per job; maximum 20 MiB output; maximum 64 columns; maximum 16 KiB per cell after UTF-8 encoding; maximum 120 seconds worker execution; at most 2 active export jobs per tenant and 4 active jobs per process. Dataset >10,000 rows must complete fully when within all limits. Any exceeded limit fails explicitly with stable LIMIT_EXCEEDED/RESOURCE_LIMIT code; no partial file is marked succeeded and no silent truncation occurs.
- Worker uses bounded/streamed CSV generation and counts/validates before publishing. Temporary files are deleted on failure/cancel/expiry. Cancellation is allowed only while queued/running and is audited.
- Deployment constraint: current repository has SQLite and a single-process Node application; no configured object store/shared filesystem or production deployment exists. This package implements private local persistent storage for the current single-instance runtime and isolated tests. It does NOT claim multi-replica durability. Any future multi-instance deployment must supply a shared private object store/volume and worker coordination before deployment; no deployment or infrastructure is created here.

#### 3. Durable data and audit design

- Add migration 0012 with tenant-scoped export_jobs, one-time download_grants and append-only export_audit records. Composite tenant foreign keys; no cascade that erases audit history; explicit job/grant cleanup; export audit is append-only.
- Job records: job_id, tenant_id, requester_membership_id, role-at-creation, export_kind, normalized filter JSON, effective warehouse IDs, schema version, operation_id, canonical payload hash, state, safe progress counters, attempt count, lease/heartbeat, created/started/finished/expiry timestamps, row count, byte size, SHA-256, opaque storage key, stable error code. Enforce unique idempotency key per tenant/requester/command and indexes for queue/tenant/status/expiry.
- Download grants: only token hash, job/tenant/actor binding, artifact digest, created/expiry/consumed/revoked timestamps; one-use enforced transactionally.
- Audit events: requested, denied, started, succeeded, failed, cancelled, downloaded, expired and cleanup failure; actor membership/role, tenant, job, export kind, effective warehouse scope, normalized filters, schema version, row/byte count, timestamp and outcome. No CSV payload or raw grant token. Audit read remains Director-only and tenant-scoped; no new general ledger visibility.
- File output: safe server filename and text/csv media type; explicit purpose, schema version, active/archive policy, effective warehouse set and field list in a sidecar manifest or deterministic metadata headers that do not alter import-template semantics. Warehousekeeper file explicitly read-only operational export, not backup/import template.

#### 4. Role/field policy retained from approved §5.30

- Director: tenant-wide catalogue export with currently authorized Director fields.
- Manager: deny legacy company-wide catalogue export until a server-verifiable own/current-assignment business scope exists. No fallback to tenant-wide.
- Warehousekeeper: only active-grant warehouse operational export; only minimum product identity/quantity/action fields and buckets for granted warehouses. No prices, FX, margins, quote/reservation commercial data, actor/team/account/customer/contact data, unassigned warehouses or totals incorporating hidden warehouses.
- Client filters can narrow server-derived scope only. Client tenant/actor/role/membership/warehouse scope is never authoritative. Missing, revoked, inactive, cross-tenant scope fails closed.
- CSV formula/control prefixes are neutralized for all user-controlled text fields; commas/quotes/CR/LF correctly quoted. Totals include only warehouses actually present in the exported file.
- Existing ledger export remains Director-only and unchanged. Manager future own-assignment export is not implemented. CSV import/preview/confirm/replace-all and Wave 2 SKU/product identity remain out of scope.

#### 5. Files and exact bounded scope

- Implementation: server.ts, server/store.ts, server/db.ts, server/csvParser.ts, shared/types.ts, src/api.ts, src/components/CatalogView.tsx (src/App.tsx only if strictly required), server/auth.integration.test.ts, server/store.test.ts.
- Test-contract correction only: docs/spec/NEXORA_EXECUTABLE_TEST_INVENTORY_DRAFT.md AT-038 and AT-039 fixture alias F-CSV → F-IMPORT.
- Browser regression fixture only: e2e/session-isolation.spec.ts adapts the stale-download race test to the new async job/grant/file sequence and declares canExportCsv for its synthetic Director; Manager fixture remains denied.
- Status/evidence only: docs/PROJECT_EXECUTION_STATE.md.
- No new docs; no other source/config files; no production DB, deployment, live data or SKU/catalogue/stock/history mutation.
- No change to AC/AT verification statuses. No Wave 1 exit or production clearance.

#### 6. Definition of Done

1. All catalogue export requests return durable observable jobs (202); idempotency, state transitions, restart recovery, bounded retries and cancellation are tested.
2. Job creation, status, cancellation and download enforce authenticated server-side tenant/role/warehouse/field scope; download rechecks current access and one-use grant.
3. Director/Manager/Warehousekeeper/anonymous/disabled/revoked/cross-tenant and active/inactive/assigned/unassigned warehouse cases pass direct HTTP tests.
4. CSV raw output proves allowlist, no forbidden fields, no hidden warehouse buckets/aggregates, formula neutralization and correct quoting.
5. >10,000 rows complete with exact row count and digest within limits; boundary and over-limit cases fail explicitly without partial-success artifact.
6. DB migration integrity, tenant FKs, idempotency uniqueness, audit append-only behavior, cleanup/retention, artifact hash and storage permissions are tested.
7. No business-state side effects. TypeScript, full server/store/auth integration, Playwright and production build pass on exact implementation commit; PR and post-merge CI evidence retained.
8. SPEC-015 AT-038/039 use canonical F-IMPORT; execution journal is re-fetched and blob SHA verified. AC/AT statuses remain unchanged.

#### 7. Explicit deployment/security caveat

The selected local storage and single-process worker are suitable only for the current repository application topology and automated test environment. They do not establish production-grade multi-instance storage, backup, disaster recovery or horizontal worker coordination. Since no production infrastructure exists and deployment is out of scope, this is documented as a deployment prerequisite, not silently solved by inventing cloud resources. Existing Warehousekeeper stock-adjustment authorization blocker (POST /api/stock/adjust lacks active warehouse-grant enforcement) remains separate and blocks Warehousekeeper operational use.

**Status:** design reconciled with Master Specification and SPEC-006; implementation has not started. The owner's latest instruction authorizes this asynchronous scope expansion and delegates technical parameter selection. Next permitted step: create the isolated implementation branch from current main, implement only the files above, and submit a PR; do not merge without separate explicit approval.

**Verification before this entry:** current main protocol and execution journal re-read; Master Specification §13, SPEC-006 §§7/16, AC-CR-CSV-009/010, AC-CR-ACL-002/007/012, SPEC-015 AT-038/039 and SPEC-016 canonical fixture mapping re-fetched. Journal-only CI #1196 / run 47807056225 for parent commit 2d0ea076997417ae0e13f92ae4ccfd172857c948 completed SUCCESS. No branch or application code/schema/test/build change has yet been made for W1-CSV.


### 5.33 W1-CSV-EXPORT-ACL-01 — реализация на PR #28, CI подтверждён на code head

**Статус:** implementation complete for bounded package; PR #28 open, ready for review, not merged. Это supersedes только плановый статус «implementation has not started» в §5.32. No merge or deployment approval is implied.

- Branch: work/w1-csv-export-acl-01.
- PR: https://github.com/EZibbb/NSK-sklad/pull/28.
- Code head verified by CI #1234: bb49354c671c6de66bd0be69f00319ae06b959df.
- After that green code run, the already-authorized SPEC-015 AT-038/039 fixture alias correction and this execution-journal update were committed as docs-only changes. Latest PR head 4fe5c44b365f8ec02c4f9f2252f625acbec2a9b5 was independently verified by CI #1236 below.

#### Implemented

- Migration 0012: tenant-scoped export_jobs, one-use download grants and append-only export_audit; tenant/member FKs, queue/idempotency/expiry indexes and SQLite triggers preventing audit UPDATE/DELETE.
- All catalogue export requests are asynchronous: POST command returns 202; job status, cancel, download-grant and file endpoints are separate. Legacy synchronous GET /api/csv/export returns 410.
- Durable job lifecycle: queued/running/succeeded/failed/cancelled/expired; operationId idempotency with payload fingerprint conflict detection; bounded 3 attempts; interrupted-running recovery; safe progress counters.
- Server-side role policy: Director tenant-wide authorized catalogue export; Manager company-wide export denied pending an own/current-assignment model; Warehousekeeper operational export limited to active grants and minimum fields. Client warehouse IDs can only narrow scope. Current membership/role/grants are rechecked in worker and at download.
- Warehousekeeper CSV omits all price/FX/commercial/actor/customer fields. Aggregates use only included warehouses. Warehousekeeper stock adjustment remains a separate unresolved write-authorization blocker.
- CSV output is generated page-by-page and streamed to a private file outside repository/web root. SHA-256 and byte count are computed while writing; output is atomically renamed before job success. Download verifies artifact digest/size and requires authenticated current scope plus a 256-bit, hash-only, five-minute, single-use grant. No public/static artifact URL.
- Limits: 50,000 rows, 20 MiB, 64 columns, 16 KiB per text cell, 120 seconds; 2 active jobs per tenant, one bounded worker in current single-process topology. Exceeded limits fail explicitly without partial-success output.
- Artifact retention 24 hours; job metadata/grants cleaned after 30 days. Audit records are append-only and retained until a separate audit-retention policy is approved. Orphan temp/artifact cleanup is implemented.
- Download/job metadata exposes purpose, schema version, warehouse scope, active-products-only archive policy and field manifest; download response carries corresponding X-Export metadata headers.
- Formula/control prefix neutralization and correct CSV quoting; totals only cover exported warehouse scope.
- Director-only tenant-scoped export audit read. Denied/requested/started/succeeded/failed/cancelled/grant-issued/downloaded/expired lifecycle events are recorded.
- Browser session-isolation test was adapted to exercise async job → grant → delayed file download; synthetic Manager remains unable to export.
- SPEC-015 AT-038/039 now reference canonical F-IMPORT (not invalid F-CSV), as specified by SPEC-016.

#### Files changed (12, all existing)

server.ts; server/store.ts; server/db.ts; server/csvParser.ts; shared/types.ts; src/api.ts; src/components/CatalogView.tsx; server/auth.integration.test.ts; server/store.test.ts; e2e/session-isolation.spec.ts; docs/spec/NEXORA_EXECUTABLE_TEST_INVENTORY_DRAFT.md; docs/PROJECT_EXECUTION_STATE.md. No new documents.

#### Verified CI #1234 / run 47814634731

- Exact code head: bb49354c671c6de66bd0be69f00319ae06b959df.
- TypeScript check: SUCCESS.
- Server/store tests: SUCCESS (132 store assertions; HTTP auth integration SUCCESS, including multi-process initial-setup race and multi-process login rate-limit).
- Browser acceptance: 7/7 SUCCESS.
- Production build: SUCCESS.
- Evidence artifact: w1-f-client-session-isolation-playwright, ID 16055899190, SHA-256 2b584b45d736f2dd8241bac7c3e28e44a5a6bd75767ce20d48b0bb30331f85e9.
- This is repository CI evidence only, not a production deployment or external security certification.

#### Latest-head verification CI #1239 / run 47815717410

- Exact PR head: b5d3bb012bd26c20e88e5db6f9102e704557d9ab.
- TypeScript check: SUCCESS.
- Server/store tests: SUCCESS, including the full asynchronous export HTTP flow, >10,000-row paginated/streamed export, idempotency, append-only audit, formula neutralization, no business-state side effects, tenant isolation and Warehousekeeper scope.
- Browser acceptance: 7/7 SUCCESS, including the adapted stale-download/session-isolation test.
- Production build: SUCCESS.
- Evidence artifact: w1-f-client-session-isolation-playwright, ID 16058535165, SHA-256 6525efe502f6f722e2d6be8405636952a31ac639f847d5b32c0637205160f71b, expires 2026-12-21T12:02:52Z.
- PR #28 remains open and unmerged. Separate owner approval is still required before merge.

#### Remaining gates

1. No further implementation task remains inside the approved W1-CSV-EXPORT-ACL-01 package; latest-head CI #1239 is green.
2. Keep PR #28 unmerged until separate explicit owner approval for that exact PR.
3. Do not deploy or use Warehousekeeper access operationally until the separate POST /api/stock/adjust active warehouse-grant enforcement blocker is closed and all applicable release gates are verified.
4. No AC/AT statuses are promoted; no Wave 1 exit, full CSV requirements closure, production clearance, production DB or deployment is claimed.


### 5.34 W1-CSV merge and W1-STOCK-ADJUST-DIRECTOR-ACL-01

**Status:** W1-CSV-EXPORT-ACL-01 PR #28 was explicitly approved by the owner and merged. A separate implementation branch has been created for the remaining manual stock-adjustment authorization blocker. Implementation changes are committed; CI verification and PR review are pending.

#### W1-CSV-EXPORT-ACL-01 — merge evidence

- PR #28: https://github.com/EZibbb/NSK-sklad/pull/28.
- Squash merge confirmed by GitHub: merge commit `ca5761a9527cce605b5448ef730e677445d7261f`.
- Expected PR head was pinned to `f4f1b71cb27065ccaa70ce927e88c6b19f37e3c7` during merge.
- PR was merged successfully. This records repository merge only; it does not imply deployment or production clearance.
- The previously recorded CI #1240 success remains the final pre-merge code-head evidence. Post-merge CI must be checked independently.

#### W1-STOCK-ADJUST-DIRECTOR-ACL-01 — implementation

- Branch: `work/w1-stock-adjust-director-acl-01`, created from merged main commit `ca5761a9527cce605b5448ef730e677445d7261f`.
- Normative basis: Master Technical Specification §§4.2 and 16.1(7); AC-CR-ACL-002; AC-CR-STK-012. This package addresses authorization only; it does not claim full AC-CR-STK-012 or NEXORA-AT-002 completion.
- `shared/types.ts`: Warehousekeeper `canAdjustStock=false`; role summary no longer claims manual adjustment capability. Director retains the capability; Manager remains denied.
- `server.ts`: route comment records the Director-only rule; server-side `requirePermission('canAdjustStock')` remains the HTTP gate.
- `server/store.ts`: `adjustStock` independently rejects any actor role other than `admin` with HTTP 403 before entering the mutation transaction, preventing direct service/store bypass.
- `server/store.test.ts`: added a direct store-layer Warehousekeeper denial assertion and verifies stock/reserve remain unchanged.
- `server/auth.integration.test.ts`: added direct HTTP coverage: Director succeeds; Warehousekeeper with active warehouse grants and Manager are denied; stock and ledger count remain unchanged after denied attempts.
- No migration, data rewrite, production database, deployment, SKU/catalogue/warehouse content change, or new document.
- Implementation commits are on the isolated branch. Latest implementation commit before journal update: `9d48d85802dcd6929da80e201f6a07070d299070`.
- CI has not yet been verified for this branch. Create/review PR and require TypeScript, full server/store/auth integration, browser acceptance and production build on the exact final head before merge.
- No AC/AT status is promoted. No Wave 1 exit or production clearance is claimed.

#### Remaining gates

1. Run full CI on the final PR head and inspect all job results.
2. Review the final diff against Master Specification and ensure denied attempts have no state side effects.
3. Keep the new PR unmerged until separate explicit owner approval.
4. Keep production/deployment and Warehousekeeper operational-use clearance blocked until all relevant release gates are satisfied.

#### CI follow-up — PR #29, 2026-12-07

- Первичный CI run #1242 на merge commit PR `ddd7016cbb2a51ff7a97a2edf16eea99864cd3ba` завершился `failure`: TypeScript прошёл, server tests остановились на существующем тесте CSV formula-injection, который создавал ledger event через `adjustStock` от роли Warehousekeeper. После введения Director-only guard этот тест больше не соответствовал нормативной модели; он не проверял ACL, а проверял экранирование CSV-значений.
- Исправление: fixture теста переведён на actor Director/admin при сохранении вредоносно выглядящего actorName `=AdminName`; проверяемое поведение CSV-инъекции не ослаблено. Отдельный тест прямого store-вызова от Warehousekeeper остаётся и проверяет 403 без изменения остатков.
- Fix commit: `3eabd135c8b6b094a11b59632fec90b853e15b24`. Новый CI на точном HEAD ожидается; до его завершения пакет остаётся NOT_VERIFIED / PR не готов к merge.
- Final verification on PR head `353cff0de6b32eb30856384d09afaef64d416aee`: CI run #1244 (`47822436847`) completed `success`; TypeScript, server tests, browser acceptance, build, and browser-evidence upload all passed. Artifact `16061450796`, SHA-256 `bd4e93980094b6bbe24b848b6c618cb2b4ca93b3e60da10369f70a307dfaf347`. Run #1243 was cancelled when the documentation evidence commit advanced the PR head; it is not counted as a failure. PR #29 was explicitly approved and merged by squash; see §5.35. Post-merge CI #1246 was cancelled when the journal-only commit triggered a newer main CI #1247; see §5.35.


### 5.35 W1-STOCK-ADJUST-DIRECTOR-ACL-01 — PR #29 merge

**Статус:** DONE_VERIFIED для bounded authorization package. PR-head CI #1245 passed on exact code head; main CI #1247 passed on a descendant commit containing the merge and journal update. CI #1246 was cancelled by the subsequent journal-only commit and is superseded by #1247.

- Owner explicitly approved merge of PR #29 on 2026-12-07.
- PR: https://github.com/EZibbb/NSK-sklad/pull/29; state CLOSED / MERGED at `2026-12-07T12:57:16Z`.
- Squash merge commit on `main`: `9e10d1b941b4bee4a9a050a7dfa96eb0769ee9b4`; merged PR head: `7ac1119a4e0f5c68f05cb6350b5515ee70a4c6ad`.
- Exact PR-head CI #1245 / run `47824016824`: SUCCESS on `7ac1119a4e0f5c68f05cb6350b5515ee70a4c6ad`. TypeScript, server tests, browser acceptance, build and evidence upload all succeeded. Artifact `16061915968`, SHA-256 `b0b815f453d964883327ca2bcda9e96e1abe97995a4801af3bc0253cb071564b`.
- Post-merge CI #1246 / run `47825357277` on merge commit `9e10d1b941b4bee4a9a050a7dfa96eb0769ee9b4` ended `cancelled`: TypeScript completed SUCCESS; server tests were cancelled; browser tests/build skipped. It is not counted as a failed test run and is superseded by CI #1247 on the subsequent main commit.
- Main CI #1247 / run `47825460563` completed `success` on `6edc71d03c129fdb182ed285d56dd42c06caf778`, a descendant of the PR #29 merge commit and the journal-update commit. All steps SUCCESS: TypeScript, server tests, browser acceptance, production build and evidence upload. Artifact `16063090132`, SHA-256 `7647fe1d2536309e69e679c0cd304ce797f55aec76c0f887a664b87fa20f9fcd`, expires `2026-12-21T12:59:22Z`.
- The package enforces Director-only manual stock adjustment at role capability, HTTP route and store layer. Tests cover Director allow, Manager/Warehousekeeper denial (including Warehousekeeper with active warehouse grants), and unchanged stock/ledger state after denial.
- Scope is authorization only under Master Technical Specification §§4.2 and 16.1(7), AC-CR-ACL-002 and the authorization slice of AC-CR-STK-012. Full AC-CR-STK-012 and NEXORA-AT-002 remain NOT_VERIFIED; no AC/AT status promotion, Wave 1 exit, production clearance or deployment is claimed.
- No migration, production data, deployment, warehouse/catalogue content or new document was changed. Only this existing execution journal is updated for merge evidence.

#### Next gate

1. Bounded package exit criteria are satisfied: exact PR-head CI #1245 and subsequent main CI #1247 are green; #1246 was cancelled and superseded.
2. No AC/AT status promotion: only the authorization slice is verified; full AC-CR-STK-012 and NEXORA-AT-002 remain NOT_VERIFIED.
3. Next: select one next bounded task by reading the applicable Wave roadmap and exact Master Spec/AC/SPEC-015/SPEC-016 references. Do not create a parallel audit or status document.


- **Journal update verification:** updated existing `docs/PROJECT_EXECUTION_STATE.md` only; commit `6edc71d03c129fdb182ed285d56dd42c06caf778`; blob SHA `9faff4c4083348bc12f4323cc979fbe8900e8db9`. Post-write fetch confirmed §5.35 and the CI #1247 evidence are present.
### 5.36 W1-SNAPSHOT-REQUEST-ORDER-01 — bounded client read-order package selected

**Статус:** IN_PROGRESS. Владелец явно разрешил реализацию данного bounded scope в ответе от 2026-12-07. Ветка: `work/w1-snapshot-request-order-01`, создана от main `59dff44af7cb13237477187767cfd9ba7d6c1387`.

#### Основание и установленный gap

- Roadmap: Wave 1, пункт 5 — client request-generation/stale-response protection; exit gate требует browser stale-request/concurrency tests.
- Master Technical Specification: §7 (server source of truth, bounded API/client synchronization contract); §16 — только как соседняя session-identity граница, уже реализованная отдельно и не переоткрываемая этим пакетом.
- src/App.tsx blob fca31a6329025fb3f73cfb7692e9ca11eadac0c5: loadSnapshot проверяет session generation до и после запроса, но не различает порядок двух параллельных snapshot-read запросов внутри одной и той же сессии.
- src/api.ts blob ff5e359f2dc79aeb27fda90fa1c507a8bb01d8ac: общий request wrapper отвергает ответы предыдущей session generation; это не заменяет request generation для конкурирующих чтений одной сессии.
- e2e/session-isolation.spec.ts blob 4008a6c76465c96c91ce9fc157287b811dcd3874: текущие browser tests проверяют межсессионную изоляцию AT-123/AT-135; теста, который возвращает два ответа одной сессии в обратном порядке, в просмотренном наборе нет.
- AC-CR-SYNC-003 остаётся NOT_VERIFIED; SPEC-015 NEXORA-AT-122 задаёт точный positive/negative oracle для out-of-order read response. Полное AC и Wave 1 этим узким пакетом не закрываются.

#### Нормативная трассировка

- Wave 1 → Master Technical Specification §7.
- AC: AC-CR-SYNC-003 (только bounded snapshot-read ordering slice; статус AC не повышать).
- Test: NEXORA-AT-122 из SPEC-015.
- Fixtures: SPEC-016 F-IDENTITY + F-STOCK / F-TRANSFER / F-RESERVATION как указано в строке AT-122; deterministic overlay NEXORA-AT-122; изолированная тестовая среда.

#### Scope / out of scope

- Предполагаемые файлы изменения: src/App.tsx, e2e/session-isolation.spec.ts, этот журнал.
- Реализовать отдельную request-order generation для snapshot reads: более поздний запрос в той же session generation имеет приоритет; устаревший ответ и его ошибка не меняют snapshot/error/loading.
- Добавить browser E2E: запустить два snapshot GET в одной сессии, завершить второй раньше первого и доказать, что состояние остаётся от второго ответа; негативный вариант — устаревший первый ответ/ошибка не затирает актуальное состояние.
- Не менять src/api.ts без доказанной необходимости: его текущая session-generation защита сохраняется.
- Out of scope: общая реализация всех AC-CR-SYNC-001–013, resource-specific list/search pagination, mutation semantics, server/API/schema/DB/migration, authorization, production data, deployment, SKU/catalogue/Wave 2.

#### Журнал исполнения — 2026-12-07

- Ветка `work/w1-snapshot-request-order-01` создана от main `59dff44af7cb13237477187767cfd9ba7d6c1387` после явного разрешения владельца.
- `src/App.tsx`: добавлен отдельный monotonic request-order ref для `loadSnapshot`; только ответ с актуальным request order и session generation может менять snapshot/loading/error. Устаревший success игнорируется; устаревшая ошибка возвращает `false` без изменения UI state. Commit `f2a210074d16233a84635e114e7618e9bd710c42`, blob `a25375684c14d8fa6bca3e80d3aed4b636c302c3`.
- `e2e/session-isolation.spec.ts`: добавлены два browser сценария AT-122 slice — обратный порядок двух GET в одной сессии и stale HTTP 500 после более нового успешного ответа; сетевые ответы управляются deferred gates, операции запускаются через две независимые synthetic reservations. Основной тестовый commit `86facfaf82184728033160417022ca24a02f2e8c`, первоначальный blob `7ec9387ffa6e93a5a0d1c49d31547f25137c1077`; уточнение fixture/navigation в commit `0e12149788cc9207e0ffa7874386e293bd7fb08d`, итоговый blob `f6acd75028d4428674de56fb8f1d647a4b4b289f`.
- Повторное чтение GitHub подтвердило app blob `a25375684c14d8fa6bca3e80d3aed4b636c302c3`, test blob `f6acd75028d4428674de56fb8f1d647a4b4b289f` и две записи AT-122 в тестовом файле. Навигационная метка «Резервы» сверена с `src/components/Sidebar.tsx`.
- Проверки TypeScript, Playwright, server tests и build на этой точке ещё НЕ запускались; до получения CI результата поведение не считается verified. Никаких AC/AT статусов не повышали.

#### Проверка CI #1250 и корректировка browser tests — 2026-12-07

- PR #30 открыт: https://github.com/EZibbb/NSK-sklad/pull/30; проверенный head 84bb67a7f10b23db50f4e677679bcc487e798dce; merge не выполнялся.
- CI run #1250 (47830961995) завершился FAILURE на этом SHA. TypeScript check SUCCESS; server/store/auth suite SUCCESS (133 tests, HTTP auth integration и multi-process checks); Playwright — 7 passed / 2 failed; production build SKIPPED вследствие browser-test failure; upload browser evidence SUCCESS.
- Artifact: w1-f-client-session-isolation-playwright, ID 16065530901, SHA-256 b0566cc846dfe06dca1343e2bc1cdf55e6d2873989991f79d11d07360dc34589.
- Оба AT-122 теста завершились 30s timeout до assertions: первый не мог найти вторую кнопку «Снять» после первого действия, поскольку первый follow-up snapshot переводил основную область в loading state; второй использовал несуществующую подпись Sidebar «Резервы под заказы» вместо фактической «Резервы». Это дефект подготовки E2E сценариев; CI не доказал ни прохождение, ни отказ request-order logic.
- Корректировка e2e/session-isolation.spec.ts: обе release mutation responses теперь удерживаются до запуска двух независимых UI actions; после освобождения обеих mutations возникают два конкурирующих snapshot GET, первый удерживается, второй завершается первым. Selector приведён к фактической метке Sidebar. Изменён только E2E test file; runtime scope не расширялся.
- Fix commit: 9afd36cfebd4efd1cf76f8bb6f594118c1061052; новый test blob 887ecad7a131fd6426867a4d5001828972f96c5a. После commit GitHub fetch подтвердил gate helpers и selector; полный CI для этого commit ещё ожидается.
- Статус задачи остаётся IN_PROGRESS. AC-CR-SYNC-003 и NEXORA-AT-122 не повышались. Следующий шаг: повторно проверить CI на актуальном PR head; не выполнять merge без отдельного подтверждения.

#### Проверка CI #1252 и исправление navigation matcher — 2026-12-07

- CI #1252 / run 47834066874 завершился FAILURE на PR head 1aff00b7c24fe1e344d8b62dab45c12ac985c806. TypeScript SUCCESS; server/store/auth tests SUCCESS (133); Playwright 7 passed / 2 failed; build SKIPPED; evidence upload SUCCESS. CI #1251 на предшествующем test commit 9afd36cfebd4efd1cf76f8bb6f594118c1061052 отменён новым запуском после docs commit.
- Причина обоих AT-122 timeout установлена по Playwright error-context artifact: доступное имя nav-кнопки — "Резервы 2" (label + dynamic count), а не точная строка "Резервы". Поэтому exact:true исключал реальную кнопку. Предыдущий regex matcher также был неверен, так как ожидал несуществующий текст "Резервы под заказы".
- Artifact #1252: w1-f-client-session-isolation-playwright, ID 16066253903, SHA-256 cb965d9b6c5fa558ce228688ffb88a2790bbe51a73b8da93e2622b4737cd003b. Error-context snapshot подтверждает, что Sidebar отображалась и содержала кнопку "Резервы 2"; оба теста падали только на matcher.
- Исправление: оба AT-122 теста выбирают кнопку внутри navigation "Разделы склада" по regex /^Резервы\s/, учитывая счётчик. Изменён только e2e/session-isolation.spec.ts; production/runtime код не менялся.
- Fix commit: 7e70443a2c694a6ebc39e30ed678ffe7964a16cd; test blob SHA 279154ad2bd2432c1f28a8de081c7a5d82d62182. После записи выполнен fetch; оба selectors проверены.
- Задача остаётся IN_PROGRESS; AC-CR-SYNC-003 и NEXORA-AT-122 не повышались. Следующий шаг: проверить CI на новом PR head; merge в main не выполнять без отдельного разрешения.

#### Definition of Done

1. Порядок конкурирующих snapshot reads определяется request generation отдельно от session generation.
2. Только последний актуальный запрос текущей сессии может менять snapshot, loading и error; устаревшие success/error не меняют UI state.
3. Browser E2E покрывает обратный порядок ответов в одной сессии и stale error/no-overwrite сценарий с детерминированным контролем сети.
4. Существующие session-isolation AT-123/AT-135 и остальные обязательные CI jobs не регрессируют.
5. TypeScript, полный server/store/auth test suite, Playwright acceptance и production build проходят на точном PR head; evidence/CI фиксируются.
6. Журнал повторно fetch-проверен; AC-CR-SYNC-003 и NEXORA-AT-122 остаются NOT_VERIFIED / DESIGN_COMPLETE_BLOCKED соответственно до полного критерия/исполнительного контракта.

#### Разрешение и следующий шаг

Разрешение получено. Текущий разрешённый шаг: реализовать request-order guard и детерминированные browser E2E в указанном scope. После каждого изменения обновлять этот журнал с commit/blob SHA и проверкой. Затем выполнить CI, открыть PR; merge не выполнять без отдельного подтверждения.


#### Проверка CI #1255 и исправление неоднозначного E2E locator — 2026-12-07

- CI #1255 / run 47845215169 завершился FAILURE на PR head `1abb98d9e299b8e97de6c1f8903e76f31bc46713`. TypeScript SUCCESS; server/store/auth tests SUCCESS (133); Playwright 7 passed / 2 failed; production build SKIPPED; browser evidence upload SUCCESS.
- Artifact: `w1-f-client-session-isolation-playwright`, ID `16070587263`, SHA-256 `09ae92c2f366767065d15f24ad93546a4ad8ee079824cb7c0e483ae917571e47`, expires `2026-12-21T14:44:26Z`.
- Точная причина обоих AT-122 failures установлена по job log: Playwright strict-mode violation для `getByText('A-new private inventory', { exact: true })`; locator находит два одинаковых видимых описания (по одному для каждой synthetic reservation row). Это не timeout и не доказательство ошибки request-order guard: assertion locator не был однозначным.
- Исправлен только `e2e/session-isolation.spec.ts`: четыре проверки этого повторяющегося текста используют `.first()`, сохраняя проверку наличия актуального значения; проверка отсутствия старого значения и stale error остаётся отдельной. Commit `e3c7dc55593a035c24f4f5b51ce984de744642ba`, test blob `b308b2fb36222cc28594336309c03c47f5ea72c8`.
- Runtime-код не менялся. AC-CR-SYNC-003 и NEXORA-AT-122 не повышались. Статус задачи остаётся IN_PROGRESS; следующий шаг — зафиксировать этот CI failure/fix и проверить полный CI на новом PR head. Merge запрещён без отдельного подтверждения владельца.


#### Проверка CI #1257 — полный успех на актуальном PR head — 2026-12-07

- CI #1257 / run `47847634878` завершился SUCCESS на точном PR head `bf1a4dcdd66da59ac800df0faff9891d292a24e7` (commit журнала, включающий E2E locator fix). Все шаги единственного job `Typecheck, tests and build` завершились SUCCESS: TypeScript check, server tests, browser acceptance tests, production build, upload browser test evidence.
- Playwright job log подтверждает `9 passed (19.5s)`; оба целевых теста прошли: `AT-122: newer same-session snapshot response wins when requests finish out of order` и `AT-122: stale same-session snapshot error cannot replace newer state`.
- Artifact: `w1-f-client-session-isolation-playwright`, ID `16070688984`, size 211304 bytes, SHA-256 `852a136fb57f39718ac9655647e616e6f686d1af5d8d2fcd93627f82c82fdb5b`, expires `2026-12-21T14:57:27Z`.
- PR #30 перепроверен: OPEN, `merged=false`; head совпадает с CI SHA `bf1a4dcdd66da59ac800df0faff9891d292a24e7`; base `main` на `59dff44af7cb13237477187767cfd9ba7d6c1387`. Merge не выполнялся, main не изменён.
- Это подтверждает прохождение bounded implementation/test slice на данном commit. AC-CR-SYNC-003 остаётся NOT_VERIFIED, NEXORA-AT-122 — DESIGN_COMPLETE_BLOCKED на уровне полного нормативного контракта; Wave 1/production readiness не заявляются.
- После этой записи журнала требуется новый CI на обновлённом PR head, поскольку изменение документа создаёт новый commit. Статус задачи остаётся IN_PROGRESS до проверки CI на конечном head и отдельного review/решения владельца по PR.


## 5.37. Git branch inventory and execution-record audit — 2026-12-07

**Основание:** явный запрос владельца провести анализ и очистку веток, а также проверить полноту фиксации работ по обязательному регламенту.

### Проверенный инвентарь GitHub

- Повторно получен полный список веток репозитория через GitHub API: **31 ветка всего** (включая `main`), а не 24; ранее сообщённое число 24 было ошибочным и исправлено владельцу.
- `main` — основная ветка; её HEAD на момент аудита: `59dff44af7cb13237477187767cfd9ba7d6c1387`.
- `work/w1-snapshot-request-order-01` — единственная незавершённая рабочая ветка, PR #30 OPEN / `merged=false`, head `bd95d2079face8e0c10f8d8b16794fb90f150ae9`. Сохранять; не удалять и не сливать без отдельного решения владельца.
- Остальные **29 веток** сопоставлены с PR #1–#29; GitHub возвращает для каждого соответствующего PR `state=closed`, `merged=true`. Это кандидаты на удаление после проверки завершённости и post-merge evidence:
  - `chore/remove-unused-dependencies` — PR #4
  - `ci/add-github-actions` — PR #3
  - `feat/inbound-transit-registry` — PR #20
  - `feature/dynamic-warehouses` — PR #2
  - `feature/sqlite-db` — PR #1
  - `feature/w1-f-client-session-isolation` — PR #21
  - `feature/w1-id-foundation-01` — PR #22
  - `fix/auth-integration-ephemeral-ports` — PR #23
  - `maintenance/cleanup-revoked-sessions` — PR #17
  - `mvp/nscom-company-profile` — PR #18
  - `mvp/strict-warehouse-csv-template` — PR #19
  - `perf/omit-ledger-from-state-snapshot` — PR #5
  - `security/account-wide-login-rate-limit` — PR #15
  - `security/harden-login-rate-limit` — PR #10
  - `security/minimize-account-metadata` — PR #9
  - `security/password-minimum-8` — PR #11
  - `security/persist-login-rate-limit-sqlite` — PR #16
  - `test/auth-csrf-rate-limit-http` — PR #8
  - `test/auth-http-integration` — PR #6
  - `test/auth-session-lifecycle-http` — PR #7
  - `test/identity-migration-coverage` — PR #24
  - `test/initial-setup-bootstrap-guard` — PR #12
  - `test/initial-setup-multiprocess-race` — PR #14
  - `test/initial-setup-rollback-persistence` — PR #13
  - `work/w1-csv-export-acl-01` — PR #28
  - `work/w1-stock-adjust-director-acl-01` — PR #29
  - `work/w1-tenant-data-01` — PR #25
  - `work/w1-wh-grants-01` — PR #26
  - `work/w1-wh-projection-01` — PR #27

### Проверка полноты журнала и правил

- Прочитан `docs/PROJECT_WORK_PROTOCOL.md` (текущий SHA при аудите: документ подтверждает обязательный цикл: регламент → актуальный журнал → roadmap/нормативная трассировка → точный scope → GitHub fetch/update → post-write verification → запись доказательств).
- Прочитан `docs/PROJECT_EXECUTION_STATE.md` именно на активной ветке PR #30 (до этой записи blob SHA `b0d60893eeb9c4cff94b5a9945c7f21ae1b3691c`). Раздел 5.36 содержит цель, нормативную трассировку, AC/test/fixture, scope/out-of-scope, DoD, историю CI #1250/#1252/#1255/#1257, ошибки и исправления с commit/blob SHA.
- Выявлен недостающий пункт фиксации: успешный CI #1258 на актуальном head `bd95d2079face8e0c10f8d8b16794fb90f150ae9` ещё отсутствовал в журнале. Настоящая запись закрывает этот пробел.
- На `main` execution journal ожидаемо отстаёт от активной задачи: PR #30 не слит, поэтому его актуальный статус ведётся в журнале рабочей ветки; не переносить незавершённый статус в `main` и не менять `main` в обход PR.
- По изученному разделу 5.36 обязательные элементы постановки задачи присутствуют; AC-CR-SYNC-003 и NEXORA-AT-122 не повышены до полного DONE/verified. Полная Wave 1 и production readiness не заявлены.
- Регламент разделяет навигацию и фиксацию, но не содержит отдельного явного правила автоматического удаления ветки после merge. Не расширять текущий PR #30 изменением регламента; отдельное обновление регламента должно быть самостоятельным согласованным изменением.

### CI #1258 — актуальный head подтверждён

- Run `47874463803`, workflow run #1258, event `pull_request`, head SHA `bd95d2079face8e0c10f8d8b16794fb90f150ae9`, base `main` SHA `59dff44af7cb13237477187767cfd9ba7d6c1387`: `completed / success`.
- Единственный job `Typecheck, tests and build` завершился SUCCESS; все шаги SUCCESS: checkout, dependency install, Chromium install, TypeScript check, server tests, browser acceptance tests, production build, evidence upload.
- Artifact `w1-f-client-session-isolation-playwright`, ID `16083764285`, size 211906 bytes, SHA-256 `33105312751bbd0a2e0075f549392458a142854f5d6bc35cf4201d66c9de95ed`, expires `2026-12-21T17:06:47Z`.
- Ранее CI #1257 подтвердил 9/9 Playwright и оба AT-122 сценария. CI #1258 на том же актуальном кодовом head завершился успешно; job включает browser acceptance tests. PR #30 остаётся OPEN / `merged=false`; merge commit не создан действием исполнителя, `main` не изменялся.

### Результат очистки и ограничение инструмента

- Безопасный список кандидатов сформирован: 29 merged-веток; 1 основная и 1 незавершённая рабочая ветка должны сохраниться.
- Удаление веток фактически НЕ выполнено: доступный GitHub connector в этой сессии предоставляет чтение refs и операции создания/перемещения refs, но не предоставляет DELETE ref / delete-branch action; его `fetch` поддерживает только GET. Перемещать refs на `main` вместо удаления небезопасно и не является очисткой, поэтому этого не делал.
- Никакие ветки, PR, commits, code или данные не удалялись; `main` не изменён.
- Для завершения физической очистки требуется GitHub DELETE refs action/permission. До появления поддерживаемого удаления 29 веток остаются на месте, но классифицированы выше; сохраняются `main` и текущая ветка PR #30.

### Следующий шаг

- Сохранить PR #30 открытым до отдельного review/решения владельца. После merge и успешного post-merge CI удалить соответствующую рабочую ветку; затем удалить 29 уже слитых веток через поддерживаемый GitHub delete-ref механизм и повторно проверить, что остались только `main` и актуальная рабочая ветка (если она есть).


## 5.38. Final CI verification and review handoff — 2026-12-07

- CI #1259 / run `47878283190` завершился `completed / success` на точном PR head `699095559c869384e485763d43cefae0a457ffda`; base `main` — `59dff44af7cb13237477187767cfd9ba7d6c1387`.
- Единственный job `Typecheck, tests and build` завершился SUCCESS. Все обязательные шаги SUCCESS: TypeScript check, server tests, browser acceptance tests, production build, upload browser test evidence.
- Artifact `w1-f-client-session-isolation-playwright`, ID `16087255327`, size 214325 bytes, SHA-256 `f114cf5ff4e8f3557ef8a46606289d9d5169bfd8e24b87ab3019f78220ee6ad1`, expires `2026-12-21T17:25:20Z`.
- PR #30 повторно проверен: OPEN / `merged=false`; head совпадает с CI SHA `699095559c869384e485763d43cefae0a457ffda`; base `main` не изменился. Никакого merge не выполнялось.
- Актуализирована стартовая сводка этого журнала: предыдущая формулировка о продолжающихся ошибках CI #1250/#1252 устарела. Текущий статус задачи установлен `READY_FOR_REVIEW`: bounded implementation и DoD проверки выполнены, но PR ожидает отдельного review/решения владельца. Это не означает автоматическое разрешение на merge.
- Границы нормативного статуса сохранены: AC-CR-SYNC-003 остаётся `NOT_VERIFIED`; NEXORA-AT-122 остаётся `DESIGN_COMPLETE_BLOCKED` на уровне полного нормативного контракта. Wave 1 и production readiness не объявляются.
- Следующий разрешённый шаг: review PR #30 и отдельное подтверждение владельца перед merge. После merge — post-merge CI; только затем переход к следующей задаче по roadmap.


## 5.39. Exact-head CI #1260 confirmation and review handoff — 2026-12-07

- Повторно проверен CI #1260 / run `47884302542`: статус `completed / success` на точном PR head `b8ad23379172f5ba7eb64fff3979c4f2f12c4500`; base `main` — `59dff44af7cb13237477187767cfd9ba7d6c1387`.
- Единственный job `Typecheck, tests and build` завершился SUCCESS; все обязательные шаги SUCCESS: TypeScript check, server tests, browser acceptance tests, production build, upload browser test evidence.
- Artifact `w1-f-client-session-isolation-playwright`, ID `16088532838`, size 214810 bytes, SHA-256 `89f704880bb6b945aee9faa9e4b5995ec33a460b68905b5f842e57e10d7247e5`, expires `2026-12-21T17:55:16Z`.
- PR #30 остаётся OPEN / `merged=false`; head `b8ad23379172f5ba7eb64fff3979c4f2f12c4500`, mergeable без конфликтов; `main` не изменён. Merge не выполнялся.
- Статус задачи остаётся `READY_FOR_REVIEW`. Успешный CI подтверждает bounded package на указанном head, но не повышает AC-CR-SYNC-003 / NEXORA-AT-122 до полного нормативного verified и не означает Wave 1 / production readiness.
- Решение о тестовом deployment на Vercel не принято и deployment не выполнялся; владелец решил продолжить работу без развёртывания. Deployment остаётся вне текущего scope.
- **Следующий разрешённый шаг:** review PR #30 и отдельное явное подтверждение владельца перед merge. После merge — post-merge CI; только затем переход к следующей задаче roadmap.

## 5.40. PR #30 merge and post-merge verification — 2026-12-07

- Владелец явно подтвердил merge PR #30; squash merge выполнен после успешного CI на точном PR head `a8ca68019bb4ce024a94a460a528859187a36194`.
- PR #30: CLOSED / MERGED; merge commit `ccc3f449f7f92f83e596e05991a5640cdacfe9ad`. GitHub branch API подтвердил, что `main` указывает на этот же commit.
- Post-merge CI #1262 / run `47886063772`: `completed / success` на точном merge commit `ccc3f449f7f92f83e596e05991a5640cdacfe9ad`. Job `Typecheck, tests and build` и все его шаги SUCCESS: Chromium install, TypeScript check, server tests, browser acceptance tests, production build, browser evidence upload.
- Browser evidence artifact: `w1-f-client-session-isolation-playwright`, ID `16089881125`, size 203201 bytes, SHA-256 `df720096028121b4975511c2eb9c38af4502d554af9da8c38ba78226837cd4e7`, expires `2026-12-21T18:04:34Z`.
- PR #30 закрыт и слит; merge не изменял нормативное ТЗ. Реализация request-order guard и два целевых same-session stale-response E2E входят в bounded package и прошли CI. Deployment на Vercel/production не выполнялся.
- Статус задачи: `DONE_VERIFIED` только для bounded implementation package и его Definition of Done. Ограничения нормативной трассировки сохраняются: `AC-CR-SYNC-003` остаётся `NOT_VERIFIED`; `NEXORA-AT-122` остаётся `DESIGN_COMPLETE_BLOCKED` на полном нормативном уровне. Wave 1 / production readiness не заявляются.
- Рабочая ветка `work/w1-snapshot-request-order-01` пока не удалена. Физическое удаление веток ранее было заблокировано отсутствием GitHub DELETE-ref action; не выполнять перемещение refs вместо удаления.
- Следующий шаг: заново сверить unified roadmap и зависимости Wave 1, определить единственную следующую задачу; до этой сверки код и scope следующего пакета не менять.


## 5.41. CI #1263 verification and next Wave 1 package selection — 2026-12-07

### CI #1263 — main journal commit verification

- Проверен GitHub Actions run `47886589185` / CI #1263: `completed / success`, event `push`, branch `main`, exact head SHA `9abbbfd8d2600be4dd124b4decb4318d678b6fc2`.
- Единственный job `Typecheck, tests and build` завершился SUCCESS. Все шаги SUCCESS: setup, checkout, Node.js, dependency install, Chromium install, TypeScript check, server tests, browser acceptance tests, production build и browser evidence upload.
- Artifact `w1-f-client-session-isolation-playwright`, ID `16090621537`, size `202683` bytes, SHA-256 `efecc1d23bec6124b3f70c4bc89ff451babf17f60d0c68c82b16ade50570d3ac`, expires `2026-12-21T18:12:57Z`.
- `main` branch API повторно подтвердил head `9abbbfd8d2600be4dd124b4decb4318d678b6fc2`; его parent — merge commit PR #30 `ccc3f449f7f92f83e596e05991a5640cdacfe9ad`.

### Roadmap review and selected next task

- Перечитаны обязательный `PROJECT_WORK_PROTOCOL.md`, текущий журнал и unified roadmap Wave 1. Предыдущий bounded package W1-SNAPSHOT-REQUEST-ORDER-01 закрыт; следующий шаг — выбрать один пакет Wave 1, не объявляя Wave 1 завершённой.
- Выбран следующий ограниченный подпакет W1-C: **`W1-API-ERROR-CONTRACT-01`** — единый API error envelope. Это не реализация всего W1-C command contract: durable idempotency, `operationId`, `expectedVersion`/`If-Match` и доменная mutation adoption остаются отдельными будущими пакетами, с учётом зависимости stock-specific adoption от Wave 3.
- Основание: Wave 1 roadmap build item 3 (common requestId/error envelope and strict API contract); Master Specification §7; SPEC-006 API Contract §§5 and 13; `AC-CR-SYNC-008` (PARTIAL in the audit) and bounded subcases of `NEXORA-AT-127`; fixtures `F-IDENTITY`, `F-SECURITY` plus applicable `F-STOCK` / `F-TRANSFER` / `F-RESERVATION` overlays. The test inventory's complete AT-127 also includes auxiliary-resource loading/empty/retry behavior; this bounded package will not claim the full AT-127 or promote the AC status.
- Confirmed source gap: `server.ts` (blob `4195eb7f922ee267f02c467f1928bb6c6149a6aa`) returns inconsistent `{error: string}` payloads across auth/permission/validation routes; one transfer route already has a one-off `code`, but no uniform requestId/error shape is established. `src/api.ts` (blob `ff5e359f2dc79aeb27fda90fa1c507a8bb01d8ac`) parses only `error` and throws a plain `Error`, losing HTTP status, machine code and request correlation; raw CSV error handling repeats this limitation. `shared/types.ts` blob `fa3e4f8e570ecd1d980ca2c1e212dca980bdb42e`; direct HTTP test file `server/auth.integration.test.ts` blob `38b3574da05462c9bc6dc23bad6e585222dcccee`; browser E2E file `e2e/session-isolation.spec.ts` blob `b308b2fb36222cc28594336309c03c47f5ea72c8`.
- SPEC-006 target requires a stable envelope with `code`, safe `message`, `requestId`, `fieldErrors` and `retryAfterSeconds`; sensitive values, stack traces, SQL and unauthorized resource details must not be exposed. API-05 in SPEC-012 source reconciliation independently records the missing uniform envelope/correlation contract.

### Proposed bounded implementation package — approval required

- **Goal:** establish one server/client error DTO and preserve it end-to-end for existing JSON API and raw CSV error responses, without changing business command semantics.
- **Normative traceability:** Wave 1 → Master Specification §7 → `AC-CR-SYNC-008` (bounded error-contract slice only) → `NEXORA-AT-127` (bounded envelope/parser subcases only) → `F-IDENTITY` / `F-SECURITY` and relevant operational fixture overlays.
- **Proposed files:** `server.ts`, `shared/types.ts`, `src/api.ts`, `server/auth.integration.test.ts`, `e2e/session-isolation.spec.ts`, and this journal. No DB schema or migration is proposed for this package.
- **Proposed behavior:** every handled JSON API error receives a server-generated requestId and stable machine code; safe message; normalized fieldErrors; retryAfterSeconds only where applicable; HTTP status remains authoritative. Client exposes a typed API error preserving status/code/requestId/fieldErrors/retryAfterSeconds, and malformed/unknown/5xx responses use a safe fallback without exposing stack traces, tokens, SQL or submitted secrets. JSON and raw CSV request paths use the same parser/contract.
- **Proposed tests / DoD:** direct HTTP assertions for representative 400/401/403/404/409/429/5xx cases and requestId uniqueness/correlation; field validation shape and safe error content; browser/client assertions that status/code/requestId survive parsing, malformed/unknown error codes fall back safely, and no sensitive server detail is rendered. Existing success response shapes and auth/session generation protections remain unchanged. CI must pass on the exact PR head; no AC/AT status promotion unless the full normative test contracts are later met.
- **Out of scope:** durable idempotency or operationId, expectedVersion/If-Match adoption, automatic mutation retry/reconciliation, domain behavior or DB schema changes, audit tamper-evidence/retention, auth transport/impersonation policy changes, Wave 2/3 domain implementation, production data, Vercel/production deployment, merge without separate owner confirmation.
- **Status:** `PLANNED` — source/spec reconciliation sufficient to select the package; implementation is NOT approved and NOT started. No branch, source changes, tests or build were created/run for this package.
- **Next permitted step:** owner review and explicit approval of this exact bounded implementation package. After approval, create an isolated branch from current `main`, implement only the listed scope, run the specified tests/CI, and open a PR; do not merge without separate explicit confirmation.



## 5.42. Owner approval and implementation start — W1-API-ERROR-CONTRACT-01 — 2026-12-07

- Владелец явно согласовал предложенный bounded implementation package W1-API-ERROR-CONTRACT-01; разрешение относится только к перечисленному scope, а не ко всему W1-C.
- Перед началом повторно прочитаны обязательный PROJECT_WORK_PROTOCOL.md (blob SHA c3c85dd74634c02a5d0f9e806e484011010f44d6) и текущий журнал. Сверены unified roadmap (Wave 1 build item 3), Master Specification §7, SPEC-006 §§5/13, SPEC-002 AC-CR-SYNC-008, SPEC-015 NEXORA-AT-127, SPEC-016 F-IDENTITY / F-SECURITY и применимые domain overlays.
- Нормативная трассировка: Wave 1 → Master Specification §7 → AC-CR-SYNC-008 (bounded error-envelope/parser slice only; baseline remains PARTIAL) → NEXORA-AT-127 (bounded envelope/parser assertions only; full test remains DESIGN_COMPLETE_BLOCKED) → F-IDENTITY / F-SECURITY and relevant F-STOCK / F-TRANSFER / F-RESERVATION overlays where applicable.
- Подтверждённые нормативные детали: SPEC-006 §5 defines stable HTTP/code meanings and the nested error DTO error.code/message/requestId/fieldErrors/retryAfterSeconds; §13 mandates server-generated requestId and the envelope for auth, validation, upload/download and job routes, safe field errors, and no sensitive-value echo. HTTP status remains authoritative.
- Source baseline (main at start): server.ts blob 4195eb7f922ee267f02c467f1928bb6c6149a6aa; shared/types.ts fa3e4f8e570ecd1d980ca2c1e212dca980bdb42e; src/api.ts ff5e359f2dc79aeb27fda90fa1c507a8bb01d8ac; server/auth.integration.test.ts 38b3574da05462c9bc6dc23bad6e585222dcccee; e2e/session-isolation.spec.ts b308b2fb36222cc28594336309c03c47f5ea72c8.
- Branch work/w1-api-error-contract-01 created from exact current main commit 4982e720638374975e5f57482b3aea82a59d0919; main is not modified by implementation.
- Approved files only: server.ts, shared/types.ts, src/api.ts, server/auth.integration.test.ts, e2e/session-isolation.spec.ts, and this journal.
- Definition of Done: server-generated requestId and normalized stable error envelope for handled API errors; safe fallback for 5xx; typed client error retaining HTTP status/code/requestId/fieldErrors/retryAfterSeconds; shared parsing for JSON and raw CSV errors; direct HTTP assertions for representative 400/401/403/404/409/429/5xx and correlation/uniqueness; browser/client assertions for valid/malformed/unknown envelopes and sensitive-detail suppression; existing success response shapes and session-generation protections unchanged; exact-head CI green.
- Out of scope unchanged: durable idempotency/operationId, expectedVersion/If-Match, automatic retry/reconciliation, business/domain semantics, DB/schema/migrations, audit retention/tamper evidence, auth transport/impersonation policy, Wave 2/3, production data, Vercel/production deployment, and merge without separate owner confirmation.
- Initial status: IN_PROGRESS. No source changes or tests have yet been recorded in this entry. Full AC-CR-SYNC-008 / NEXORA-AT-127 statuses will not be promoted by this bounded package.
- Next step: implement and verify only the approved server/shared-type/client/test files on this branch, then update this same journal with exact commits, blob SHAs, CI evidence, residual risks and the next permitted step.

## 5.43. Bounded API error contract implementation — source and test changes — 2026-12-07

- Реализована первая версия утверждённого bounded package только в разрешённых файлах:
  - server.ts: request middleware генерирует серверный UUID для каждого запроса, отдаёт X-Request-Id и нормализует JSON-ошибки в единый nested error envelope; HTTP status остаётся authoritative; 5xx message безопасен; сохраняются валидные machine codes; fieldErrors ограничиваются и нормализуются; retryAfterSeconds берётся из DTO/Retry-After; неизвестные /api маршруты получают JSON 404; test-only fault route доступен только при NODE_ENV=test и OPTICSTOCK_API_ONLY=1.
  - shared/types.ts: добавлены ApiFieldError, ApiErrorEnvelope и ApiErrorResponse.
  - src/api.ts: добавлены ApiError и parseApiErrorResponse; JSON API и raw CSV download используют общий parser; сохраняются status/code/requestId/fieldErrors/retryAfterSeconds; malformed/unknown error payloads используют безопасные fallback; 5xx response body не отображается пользователю. HTTP 422 code согласован со SPEC-006 как BUSINESS_RULE_VIOLATION.
  - server/auth.integration.test.ts: добавлены client parser assertions (valid, unknown code, malformed/unsafe 5xx), HTTP envelope assertions для 400/401/403/404/409/429/500, correlation header/body equality и уникальность requestId; старые assertions обновлены на nested DTO.
  - e2e/session-isolation.spec.ts: добавлен browser-side import реального client module и проверки сохранения status/code/requestId/fieldErrors и безопасного 5xx fallback.
- Файлы проверены повторным fetch после каждого update. Текущие blob SHA:
  - server.ts: c8bd5c782aa03de8eab9f4241e7a72e431843716
  - shared/types.ts: c53774f8b1ec27ca4609baf9d5ed2b5cc1d9472d
  - src/api.ts: 5d2dd347908152499474044ccc1571e1984fe1bf
  - server/auth.integration.test.ts: 15bce038a6012fbe34e7ae6c8ff6031e8ce0bf3e
  - e2e/session-isolation.spec.ts: 3d339c9911a3a5a43e60ca79af45828fa2da97e9
- Implementation commits (sequential, branch-local): shared types 722edd72c4fab9f170e7a70fc02e89fe65f8644d; server middleware 0b6329349de3a25075c81532e3a1210eeed32161; client parser e89e827ed711cbb905b38e401b059d29e75ef28e; client import correction 2989361b040d25fb67e6730e7b6c7a23a25a305d; types comment correction 2a24b3e0cdd6058bdfca66e8317ec0a47e46cabd; HTTP/client tests aeaa66009bc845b47704c5224bc28cb7c1675eac; browser parser test 69bc67d3d658fec0fa5a9059f5b4327522a52348; SPEC-006 422 mapping correction server ab9dea440626691a6592dad45cdcf2d3136f76a0.
- Current branch head at this checkpoint: ab9dea440626691a6592dad45cdcf2d3136f76a0. Start point remains main 4982e720638374975e5f57482b3aea82a59d0919. No main, DB, migration, production data or deployment changes.
- Verification so far: GitHub fetch/post-write content verification only. Local test/build execution is unavailable in this repository-only workflow; CI is the executable verification gate and has not yet run for this branch. Do not claim tests pass until exact-head CI evidence exists.
- Residual verification items: confirm TypeScript compatibility of Express res.json wrapper; confirm all existing integration expectations and Playwright browser import work in CI; verify 5xx suppression and route ordering under actual runtime.
- Status remains IN_PROGRESS. AC-CR-SYNC-008 remains PARTIAL; full NEXORA-AT-127 remains DESIGN_COMPLETE_BLOCKED. No PR merge or deployment is authorized.
- Next permitted step: open a review PR from this branch to main to trigger the repository CI, inspect all CI steps and artifacts, fix only failures within the approved scope, and update this journal with exact evidence. PR merge still requires separate explicit owner confirmation.


## 5.44. CI #1265 TypeScript failure and bounded correction — 2026-12-07

- PR #31 CI #1265 / run 47890687358 на head 3849e1164d0ca907e297154cedd9fc71a2ba1ec2 завершился FAILURE на шаге TypeScript check. До проверки TypeScript успешно завершились setup, checkout, Node.js, dependency install и Chromium install; server tests, browser tests и build были skipped из-за fail-fast.
- Точная ошибка из job log: e2e/session-isolation.spec.ts(489,35): TS2307 — TypeScript не смог разрешить статический module specifier /src/api.ts внутри page.evaluate.
- Исправление ограничено только e2e/session-isolation.spec.ts: browser test теперь формирует URL через new URL('/src/api.ts', window.location.origin) и выполняет динамический import(moduleUrl) с vite-ignore. Сам client parser и scope проверок сохранены; тест не удалён и не ослаблен.
- Post-write fetch подтвердил обновлённый e2e blob SHA c3b8cb9122c332f6847d727a9f3c7619c93f75c0. Исправление commit 84587184c56413cea13455d2792ad82f174b7286.
- Текущий branch head после исправления: 84587184c56413cea13455d2792ad82f174b7286. Journal update выполняется отдельным commit и после него требуется повторный exact-head CI.
- Статус остаётся IN_PROGRESS. CI #1265 не прошёл; серверные тесты, Playwright и build на этом run не запускались. Нельзя объявлять package verified.
- Следующий шаг: обновить PR head journal evidence и дождаться повторного CI; при новых ошибках исправлять только в согласованном scope.


## 5.45. PR #31 merge and exact-head CI verification — 2026-12-07

- Владелец отдельно подтвердил merge после сообщения о необходимости отдельного разрешения. PR #31 W1-API-ERROR-CONTRACT-01 принят squash merge.
- PR #31: CLOSED / MERGED. Head SHA: d383eb9088ca42b4b7e37052dea89b3b40efe99b. Merge commit: f397375a6ffac66db2c8a91b867aa68eb35eaa19. Повторная проверка подтвердила, что main указывает ровно на merge commit f397375a6ffac66db2c8a91b867aa68eb35eaa19.
- Exact PR-head CI #1267 / run 47890983959 на SHA d383eb9088ca42b4b7e37052dea89b3b40efe99b: COMPLETED / SUCCESS. Все шаги SUCCESS: setup, checkout, Node.js, dependency install, Chromium install, TypeScript check, server tests, browser acceptance tests, production build, browser evidence upload.
- Browser evidence artifact: w1-f-client-session-isolation-playwright, ID 16090684294, size 216385 bytes, SHA-256 ef23f909b5e8ab81a4cbfeaf24cf1d9f879c4a2f5fd01c9e004a6cdbdafd87d0, expires 2026-12-21T18:30:57Z.
- Предыдущая CI проблема #1265 (TS2307 для статического /src/api.ts import в Playwright evaluate) исправлена bounded способом; exact-head #1267 подтверждает прохождение TypeScript и всех последующих шагов. Run #1266 был cancelled при переходе на следующий head, не считается verification.
- Package W1-API-ERROR-CONTRACT-01 может считаться DONE_VERIFIED только в согласованном bounded implementation scope: server envelope, requestId, typed client parser, JSON/CSV client error handling и перечисленные HTTP/browser assertions. Это не означает полную Wave 1 readiness.
- Нормативные статусы не повышаются: AC-CR-SYNC-008 остаётся PARTIAL; полный NEXORA-AT-127 остаётся DESIGN_COMPLETE_BLOCKED. Другие AC и Wave 1 критерии не объявляются выполненными.
- Deployment/Vercel/production data не затрагивались.
- Post-merge main CI #1268 / run 47891881098 автоматически поставлен в QUEUED на merge commit f397375a6ffac66db2c8a91b867aa68eb35eaa19; результат ещё не получен. Следующий шаг — проверить #1268 и зафиксировать его итог в этом же execution journal.


## 5.46. Post-merge CI and journal-commit verification — 2026-12-07

- Проверен post-merge CI #1268 / run 47891881098 на merge commit f397375a6ffac66db2c8a91b867aa68eb35eaa19: итог COMPLETED / CANCELLED. Run был остановлен до завершения полного набора проверок; это НЕ считается успешной post-merge verification и не трактуется как code failure.
- После обновления этого журнала GitHub автоматически запустил CI #1269 / run 47891975906 на commit fb109c504fd9c2b31ab7bc2342ce273511f9793a (документальный commit, непосредственный parent — merge commit PR #31). Итог COMPLETED / SUCCESS.
- CI #1269 job 146884507717: все шаги SUCCESS — setup, checkout, Node.js, dependency install, Chromium install, TypeScript check, server tests, browser acceptance tests, application build, browser evidence upload.
- Artifact #1269: w1-f-client-session-isolation-playwright, ID 16092711476, size 203883 bytes, SHA-256 0c0ed5aad6f71c8f62fc33fb7dbc447cdb1e43ecfdf29e4f844fe5d591448569, expires 2026-12-21T18:37:01Z.
- Branch main проверена: HEAD fb109c504fd9c2b31ab7bc2342ce273511f9793a; его parent — merge commit f397375a6ffac66db2c8a91b867aa68eb35eaa19. Таким образом, полный CI прошёл на текущем main с неизменённым кодом PR #31 и последующим изменением только execution journal. Отдельный CI #1268 отменён и не является доказательством.
- W1-API-ERROR-CONTRACT-01: DONE_VERIFIED в bounded scope, опираясь на exact PR-head CI #1267 и полный CI #1269 на descendant main commit. AC-CR-SYNC-008 остаётся PARTIAL; полный NEXORA-AT-127 остаётся DESIGN_COMPLETE_BLOCKED. Wave 1 / production readiness не объявляется.
- Deployment/Vercel, production data, schema и migrations не затрагивались.
- Следующий разрешённый шаг: перечитать roadmap и нормативные ссылки для следующего незакрытого Wave 1 item и определить ровно одну следующую задачу; до этого не начинать реализацию.

## 5.47. Wave 1 roadmap reconciliation after PR #31 — 2026-12-07

- Повторно прочитаны обязательный PROJECT_WORK_PROTOCOL.md, этот execution journal, unified roadmap Wave 1 (audit report §5, §6), Master Technical Specification §§3, 5, 7, 12, 13, 16, 17, 21, SPEC-002, SPEC-015, SPEC-016, API Contract SPEC-006 и baseline CSV.
- Подтверждено: W1-API-ERROR-CONTRACT-01 = DONE_VERIFIED только в bounded scope. Реализованы requestId/error envelope, typed client parser, JSON/CSV error parsing и ограниченные HTTP/browser assertions. Это не закрывает целиком AC-CR-SYNC-008 или NEXORA-AT-127.
- Нормативное состояние AC-CR-SYNC-008: NOT_VERIFIED в SPEC-002; audit baseline фиксирует PARTIAL на дату аудита; журнал фиксирует bounded subpackage completed, полный criterion remains PARTIAL / not promoted. Требуется сохранить различие между baseline assessment и полным нормативным acceptance.
- Остаток AC-CR-SYNC-008 по Master Spec §7 и canonical requirement: локальные loading/success/empty/error/retry для справочников, actors и filters; различение offline/network/timeout/abort/HTTP/parser errors; безопасное поведение при abort и неизвестном результате мутации. API error envelope/parser покрывает только часть.
- SPEC-015 NEXORA-AT-127 требует для каждого auxiliary resource позитивные loading/success/empty/error/retry assertions и негативные malformed/unknown-code/5xx-safe-fallback assertions. Статус теста остаётся DESIGN_COMPLETE_BLOCKED; readiness gates SPEC-015 (deterministic seed fixtures, layer/runner, exact HTTP/UI/DB assertions, isolation/reset, CI evidence) нельзя считать автоматически закрытыми одним CI для bounded parser tests.
- Текущие source surfaces для дальнейшего read-only package design: src/App.tsx (global snapshot/loading/error and FX refresh; blob a25375684c14d8fa6bca3e80d3aed4b636c302c3), src/components/AdminControlView.tsx (company profile, warehouse/product/FX-history/inbound-transit helper loads; blob 59e45fb5871b34c0ac3ecbec86c0872dd9b92890), src/components/AuditView.tsx (ledger actors and audit list; blob 374a56116ca70ebd4dc70dd04eb03119c035d99d), src/api.ts (typed ApiError/parser but transport failure classes are not normalized; blob 5d2dd347908152499474044ccc1571e1984fe1bf).
- Roadmap Wave 1 item 5 explicitly includes resource-specific loading/error states and client request behavior. The next logical candidate is a bounded design package W1-SYNC-AUX-RESOURCE-STATES-01 for the remaining auxiliary-resource lifecycle and transport error taxonomy, mapped to Master Spec §7, AC-CR-SYNC-008, NEXORA-AT-127, fixtures F-IDENTITY/F-COMMERCIAL/F-STOCK/F-TRANSFER/F-RESERVATION. This is a proposal only, not an active task or code authorization.
- Out of scope for that candidate unless separately approved: durable idempotency/operationId, expectedVersion/If-Match adoption, mutation replay/reconciliation, broad authorization/audit gaps, schema/migrations, production data, deployment.
- Journal consistency correction: section 1 previously still labeled W1-API-ERROR-CONTRACT-01 IN_PROGRESS and retained its old work branch after sections 5.45–5.46 documented merge and DONE_VERIFIED. Section 1 now reflects no active implementation task and no active work branch.
- Verification: protocol and source documents fetched from main; source blob SHAs recorded above; journal correction requires post-write fetch. No application code, tests, build, branch creation, PR or deployment performed in this reconciliation.
- Status: roadmap reconciliation complete; next candidate remains unapproved / not started. Next permitted step: prepare exact bounded implementation proposal for W1-SYNC-AUX-RESOURCE-STATES-01 (files, per-resource matrix, tests, fixture readiness, DoD, out-of-scope) and request owner approval before any code changes.


## 5.48. Bounded proposal — W1-SYNC-AUX-RESOURCE-STATES-01 — 2026-12-07

- Proposal status: PLANNED / awaiting explicit owner approval. No implementation authorization is inferred from the request to continue preparing the plan. No branch, code, tests, build or deployment started.
- Goal: close the remaining bounded client-side auxiliary-resource lifecycle and transport-error taxonomy slice under Wave 1 item 5, without claiming full AC-CR-SYNC-008 or NEXORA-AT-127 completion.
- Normative traceability: Wave 1 item 5; Master Technical Specification §7 (and supporting §13 error/API contract); AC-CR-SYNC-008; SPEC-015 NEXORA-AT-127; SPEC-016 canonical fixtures F-IDENTITY, F-COMMERCIAL, F-STOCK, F-TRANSFER, F-RESERVATION. SPEC-006 §5 governs HTTP error envelope. NEXORA-AT-125 / AC-CR-SYNC-006 remains a separate acceptance test; this package may assert the no-auto-replay boundary but does not implement full mutation reconciliation.
- Current source evidence on main:
  - src/api.ts blob 5d2dd347908152499474044ccc1571e1984fe1bf: ApiError covers HTTP responses and safe 5xx fallback; fetch rejection and successful-response JSON parse failures are not normalized into explicit transport categories.
  - src/components/AdminControlView.tsx blob 59e45fb5871b34c0ac3ecbec86c0872dd9b92890: company profile has error but no local loading state; products page has loading/error; FX history has loading but swallows failure with catch(() => undefined); inbound transit review has error but no loading state/retry surface.
  - src/components/AuditView.tsx blob 374a56116ca70ebd4dc70dd04eb03119c035d99d: ledger actors load without dedicated loading/error/retry state; filtered ledger list has loading/error but no explicit retry action.
  - e2e/session-isolation.spec.ts blob c3b8cb9122c332f6847d727a9f3c7619c93f75c0 already contains Playwright route interception and API parser coverage; server/auth.integration.test.ts blob 15bce038a6012fbe34e7ae6c8ff6031e8ce0bf3e already contains HTTP error-envelope integration assertions. package scripts: lint, test, test:e2e, build.
- Proposed exact resource matrix:
  1. Company profile (AdminControlView / getCompanyProfile): explicit initial loading, loaded profile, safe error and retry; define a valid not-configured/empty presentation only if the current route contract supports it, otherwise document the singleton-resource empty-state rationale rather than inventing a response.
  2. Products page (getProductsPage): loading, populated, empty page, HTTP/transport/parser error and manual read retry; preserve current search/category/page filters on retry.
  3. FX history (getFxHistory): loading, populated, empty, visible error and manual retry; remove silent failure swallowing.
  4. Inbound transit review (getInboundTransitReview): loading, populated, empty, visible error and manual retry.
  5. Ledger actors (getLedgerActors): independent loading, populated/empty, visible error and retry; actor filter remains disabled or safely neutral while unavailable.
  6. Filtered audit ledger list (getLedgerPage): loading, populated/empty, error and retry; preserve the selected filters/page on retry and prevent stale/aborted responses from overwriting the current view.
- Transport contract to implement in src/api.ts: preserve current HTTP ApiError metadata; expose stable typed categories for offline, network failure, timeout, caller abort/stale-session cancellation and malformed successful JSON/parser failure; retain safe fallback for malformed error bodies, unknown server codes and 5xx. Do not expose stack traces, raw response internals or tokens. Distinguish an intentional abort from an unknown outcome after a dispatched mutation; never automatically replay a mutation. Manual retry controls in this package are for safe read requests only.
- Proposed implementation files: src/api.ts; src/components/AdminControlView.tsx; src/components/AuditView.tsx; e2e/session-isolation.spec.ts; server/auth.integration.test.ts; new deterministic test overlay e2e/fixtures/nexora-at-127.ts (candidate new file, synthetic IDs only). Touch .github/workflows/ci.yml only if needed to publish the required AT-127 evidence bundle; no broad CI redesign. Do not change server business routes or shared persistence schemas unless a demonstrated test-contract gap is separately brought back for approval.
- Fixture/readiness constraint: SPEC-016 defines all 13 fixture groups, but explicitly says harness implementation NOT_STARTED and test execution NOT_RUN. NEXORA-AT-127 requires F-IDENTITY/F-COMMERCIAL/F-STOCK/F-TRANSFER/F-RESERVATION plus deterministic overlay, isolated tenant/database, fixed clock/stable IDs, and artifacts manifest.json, request-response.log, before-after-db.json, assertions.json, reviewer.txt. Current-baseline aliases (usr-director, usr-manager-1, usr-storekeeper; msk/spb/rov) may be used only as documented characterization aliases. Target-only commercial entities (seller/quote/artifact etc.) must remain NOT_APPLICABLE_TO_CURRENT_BASELINE and must not be fabricated. Before application implementation is accepted, the test overlay, isolation/reset, exact HTTP/UI/DB assertions and evidence generation must satisfy all six SPEC-015 readiness gates. A browser-only mocked test cannot by itself close AT-127.
- Ordered execution after approval:
  1. Implement deterministic AT-127 overlay and document applicability of each canonical fixture to current baseline; create isolated DB and before/after snapshots without using production/default seed data.
  2. Implement and unit/integration-test typed transport normalization in src/api.ts, including offline/network/timeout/abort/HTTP/parser cases and safe 5xx/unknown-code fallback.
  3. Add resource-local lifecycle states and explicit read retry to the six listed resource surfaces; preserve filters and session/request-generation protections.
  4. Add HTTP integration + Playwright coverage for every applicable resource state and transport class; assert no token/stack leakage, no stale overwrite, no mutation auto-replay, and no partial DB writes where a request is read-only/fault-injected.
  5. Produce the exact AT-127 evidence bundle and run lint, server tests, browser acceptance tests and build in CI; inspect logs and artifacts against exact PR head, then post-merge CI. No merge without separate owner confirmation.
- Out of scope: full NEXORA-AT-122 / AC-CR-SYNC-003; full NEXORA-AT-125 mutation outcome/reconciliation implementation; durable operationId/idempotency, expectedVersion/If-Match adoption, mutation replay, new business semantics, broad ACL/audit work, migrations/schema changes, production data, deployment/Vercel, Wave 1/production readiness declaration.
- Definition of Done for this bounded package: six resource surfaces have contract-appropriate loading/success/empty/error/retry behavior; transport categories are distinguishable and safe; abort/unknown-mutation boundary is explicit and no write is auto-replayed; all applicable AT-127 positive/negative assertions pass; fixture and evidence gates are satisfied; lint/server/Playwright/build CI pass on exact PR head and post-merge main; journal records commit/blob SHA, CI run, artifact hashes and remaining AC status.
- Status handling: proposal remains PLANNED until owner approves this exact scope. Even after bounded package completion, AC-CR-SYNC-008 remains NOT_VERIFIED in SPEC-002 unless all canonical requirement coverage is demonstrated; audit baseline PARTIAL is historical evidence and is not silently promoted.
- CI check: run #1271 / 47893737228 on current pre-proposal main commit 9c3fb8d6f515f388ca3e6e014a2dc02428cee0d4 completed SUCCESS. Run #1270 / 47893202556 was on parent commit 0aedafbb858f0c34100c9cfcfca97aa4be9040b5 and also SUCCESS; it is not the latest-main check.
- Verification of this planning step: only read operations were performed against the source and normative files; this section is the sole intended journal addition. No source/test/CI configuration files changed and no test/build was run.
- Next permitted step: owner approval or requested scope adjustment for W1-SYNC-AUX-RESOURCE-STATES-01. Until then, do not create a branch or modify application/test code.


## 5.49. Owner approval and execution start — W1-SYNC-AUX-RESOURCE-STATES-01 — 2026-12-07

- Owner explicitly approved the exact bounded scope in §5.48 with message «ДА, утверждаю». Approval covers the described implementation and test-infrastructure work only; it does not authorize merge, deployment, production-data access, schema/migration changes, or expansion beyond §5.48.
- Task status: IN_PROGRESS. Working branch `work/w1-sync-aux-resource-states-01` was created from main commit `964a5c998d7764912524a71da3334f90bf6d3c58`; no source changes have yet been committed to it.
- Normative gate verified: Master Technical Specification v1.0 is explicitly marked `OWNER APPROVED` in its current document header; content baseline SHA recorded by that document is `75e2847947d9ec588c7e03269d10161bef052024`. SPEC-017 §6 says implementation is prohibited until that approval; this prerequisite is satisfied. SPEC-017 remains a draft architecture/gap register and does not replace SPEC-015/016.
- Pre-start main CI: #1272 / run 47894541324 on `64f7d6668886d20f0238847d8e0ba483a60103a6` completed CANCELLED; it is not a passing check. CI #1273 / run 47894758418 was created on journal commit `964a5c998d7764912524a71da3334f90bf6d3c58` and must be checked separately.
- First implementation gate: build the AT-127 fixture overlay only for entities supported by the current baseline. The canonical F-COMMERCIAL seller/quote/artifact objects and target-only TEN-A/TEN-B entities are not to be fabricated; mark those portions NOT_APPLICABLE_TO_CURRENT_BASELINE or blocked as SPEC-016 dictates. Current actor aliases usr-director/usr-manager-1/usr-storekeeper and warehouse aliases msk/spb/rov are characterization aliases only.
- Execution order: deterministic current-baseline test setup and fixture applicability manifest; typed client transport error normalization; resource-local loading/success/empty/error/retry states for the six resources in §5.48; HTTP and Playwright positive/negative assertions; then CI and evidence review. If exact AT-127 requirements require schema/migration or target-only domain capabilities, stop and report the uncovered scope rather than expanding this package.
- No merge or deployment is authorized. No production data or production paths may be accessed.
- Correction to initial assessment in this section: the Master Spec gate is not blocking because the current Master Spec header explicitly records OWNER APPROVED. No application/test code was changed before this verification.


## 5.50. Implementation checkpoint — W1-SYNC-AUX-RESOURCE-STATES-01 — 2026-12-07

- Status: IN_PROGRESS. Owner approval is recorded in §5.49; branch `work/w1-sync-aux-resource-states-01`.
- Normative gate: Master Technical Specification v1.0 is OWNER APPROVED (content baseline SHA-1 `75e2847947d9ec588c7e03269d10161bef052024`). Separate test-data constraint: SPEC-016 v0.2 still has header status `TEST DESIGN DRAFT — NOT APPROVED FOR IMPLEMENTATION`. Therefore this checkpoint does NOT implement or claim the canonical SPEC-016 DB fixture loader, tenant fixtures, or target-only commercial entities. The new `e2e/fixtures/nexora-at-127-ui.ts` is explicitly a browser-only synthetic overlay with current-source aliases; it states that it is not the SPEC-016 DB fixture loader.
- Source changes committed on work branch:
  - `src/api.ts`: added typed `ApiTransportError` categories offline/network/timeout/aborted/invalid_response and safe localized messages; wraps fetch, successful JSON parsing and CSV blob transport failures while preserving stale-session errors and existing HTTP `ApiError`.
  - `src/components/AdminControlView.tsx`: company profile, product page, FX history and inbound transit review now expose local loading/error/empty states and explicit read retry; removed silent FX history failure swallowing; retry preserves current page/filter state.
  - `src/components/AuditView.tsx`: actor options and filtered ledger now expose loading/error/retry; actor filter is disabled while unavailable; ledger retry preserves current filters/page.
  - `server/api.transport.test.ts`: direct classification tests for offline/network/timeout/abort/parser.
  - `package.json`: added transport test to `npm test`.
  - `e2e/fixtures/nexora-at-127-ui.ts` and `e2e/session-isolation.spec.ts`: browser-only deterministic UI overlay and six-resource loading/error/empty/retry checks plus transport classification check. These are UI/browser evidence only, not full DB-backed AT-127 evidence.
- Latest known source blobs at checkpoint: api `e4eb4f96184a84f96ea44aa45d3f1ab81f0c2963`; AdminControlView `6d87f10d0cae38bd746cc4277e7b80a9b332e2a1`; AuditView `f860dd5370cb5bc94836595a3c073e56329cda79`; E2E `973b7fb4dfc759deb33d427f233dd69f6df28f85`; UI fixture `b1330ab724946e70c5c9883eae2134353322bd52`; package `62b3216cb203b63aa2457745c119c8c48a1a34a4`.
- CI status before PR: main journal-only CI #1274 / run 47894950834 on `01b216cf69d4a04dd2506f2747be3dda7394ca46` completed SUCCESS. This does not test the feature branch. Earlier #1272 and #1273 were CANCELLED and are not passing evidence.
- No local test/build command was run. Feature branch has not yet been verified by CI. Next step is to create a draft PR solely to run the repository CI and inspect typecheck, server tests, Playwright, build and artifact evidence. Merge remains unauthorized.
- Acceptance status unchanged: `AC-CR-SYNC-008` remains PARTIAL / NOT_VERIFIED at the canonical register level; full `NEXORA-AT-127` remains `DESIGN_COMPLETE_BLOCKED` until SPEC-016 approval, full isolated DB fixture/reset, exact DB snapshots, and all SPEC-015 evidence/reviewer gates are satisfied. This checkpoint is not Wave 1 readiness.
- Out of scope remains as §5.48: no schema/migration, durable idempotency, mutation replay/reconciliation, production data, Vercel or deployment.


## 5.51. PR opened for CI verification — 2026-12-07

- Pull request #32 opened from `work/w1-sync-aux-resource-states-01` to `main`: https://github.com/EZibbb/NSK-sklad/pull/32.
- PR #32 is open and marked ready for review; it is not merged. No merge approval has been requested or inferred.
- The initial PR-open/ready transition has not yet produced a GitHub Actions workflow run for the head commit `064c57da80a5f17c0c23a0dbde87ad4ef56cf3d9`; no CI result is claimed. This journal-only synchronization commit is intended to trigger the configured pull_request synchronize event. Verify the resulting run against its exact head SHA.
- No additional source changes in this journal step. Full SPEC-016 fixture implementation remains blocked by its own NOT APPROVED FOR IMPLEMENTATION status; browser-only UI overlay is not DB-backed AT-127 evidence.


## 5.52. CI findings and corrective changes — W1-SYNC-AUX-RESOURCE-STATES-01 — 2026-12-07

- CI #1279 / run 47897376441 on `491fc6f1a8a6cd58bb181c0353cc4041367817dd`: TypeScript SUCCESS; server tests SUCCESS (133 store tests, HTTP auth integration, and API transport classification/unknown-code fallback); browser tests FAILED on a strict Playwright locator because the FX loading text was intentionally rendered both as a status indicator and the empty-table cell. Artifact ID `16094926173`, size 3,155,934 bytes, ZIP SHA-256 `3c38dada65fdcb6515bd1fcc2cf94c180109d78d5fa2ab20bd64bd35d5d746c6`.
- CI #1281 / run 47897729776 on `a47249036f2b937395bf4c623dd90f292822aa54`: TypeScript SUCCESS; server tests SUCCESS; browser test reached transit review and found its empty-state condition still referenced the shared import/preview error instead of the dedicated list-load error. Artifact ID `16094998233`, size 4,700,254 bytes, ZIP SHA-256 `3815b31faf86d6f1c16e8323a6455b90b298fcba3f4f486b7199ecec3ea3d7f7`.
- Corrective commits after those findings:
  - `4f4efcc379254e22541252a4a5ddf1561c838174`: moved FX history loading/error UI into its own section.
  - `edbd18985dfa1353311da7c4dde65f379176e0d0`: separated inbound-transit list error state from CSV preview/save errors.
  - `a47249036f2b937395bf4c623dd90f292822aa54`: made Playwright target the unique status role.
  - `541cbe4e4eba3fecc55afcd4d362374a376ca3c8`: renders the dedicated transit list error and uses it for the empty/error state.
- CI #1282 / run 47898159425 was IN_PROGRESS on exact code commit `541cbe4e4eba3fecc55afcd4d362374a376ca3c8` when this journal update began. It is not counted as a pass. This journal-only update will cause a new PR synchronize run; verify the newest run on the resulting head SHA before claiming success.
- Scope unchanged. No schema/migration or production changes. SPEC-016 remains NOT APPROVED FOR IMPLEMENTATION, so the browser overlay must not be represented as full DB-backed AT-127 fixture evidence. `AC-CR-SYNC-008` remains PARTIAL / NOT_VERIFIED and full `NEXORA-AT-127` remains DESIGN_COMPLETE_BLOCKED.


## 5.53. CI #1283 diagnosis and browser locator correction — W1-SYNC-AUX-RESOURCE-STATES-01 — 2026-12-07

- CI #1283 / run `47898643776` on exact head `cad03ffbb7a556d1eba78cfd6d4bc366905e7836` completed FAILURE. TypeScript check SUCCESS; server tests SUCCESS (133 store tests, HTTP auth integration, API transport classification/unknown-code fallback); browser acceptance FAILED: 11 passed, 1 failed. Build was skipped after the browser-test failure.
- Exact failure: `AT-127 bounded UI resource states expose loading, safe errors, empty and retry` timed out at `e2e/session-isolation.spec.ts:686` while looking for button name `Журнал движения и аудита`.
- Source inspection confirmed this was a stale test locator, not a missing feature: `src/App.tsx` uses the section title `Журнал движения и аудита`, while `src/components/Sidebar.tsx` exposes the actual navigation button label `Движение и аудит` (with a dynamic count). Corrected the test to scope the locator to navigation `Разделы склада` and match the actual label prefix.
- Change committed on the existing feature branch only: commit `08be8d07a17565e6a7356e5704854d7a23bbd7e7`; file `e2e/session-isolation.spec.ts`; verified post-write blob SHA `0ad97fa5c4ebd8add64952d8b73aec5d3e676be8`. No application source, schema, migration, production data, or deployment changed in this correction.
- CI evidence artifact from failed run #1283: artifact ID `16096045754`, size 4,247,664 bytes, ZIP SHA-256 `9cb999485cef025c25ee68aab694f9b03594aa553055e64892d90f9a9872738c`.
- New CI for the corrected commit is pending; do not count #1283 as passing and do not mark this task complete. PR #32 remains OPEN and unmerged. `AC-CR-SYNC-008` remains PARTIAL / NOT_VERIFIED; full `NEXORA-AT-127` remains DESIGN_COMPLETE_BLOCKED because SPEC-016 is still NOT APPROVED FOR IMPLEMENTATION.
- Next step: inspect the new CI run on commit `08be8d07a17565e6a7356e5704854d7a23bbd7e7`, diagnose any further failures, and record exact final evidence. No merge or deployment is authorized.


## 5.54. CI #1284 cancellation, CI #1285 locator diagnosis and correction — W1-SYNC-AUX-RESOURCE-STATES-01 — 2026-12-07

- CI #1284 / run `47899405635` on `08be8d07a17565e6a7356e5704854d7a23bbd7e7` completed CANCELLED after a newer branch synchronize run started; it is not passing evidence.
- CI #1285 / run `47899468236` on journal commit `4d4d7bd47756df5f23ee8b9eafb4841321148bcb` completed FAILURE. TypeScript SUCCESS; server tests SUCCESS (133 store tests, HTTP auth integration, API transport tests); browser acceptance FAILED (11 passed, 1 failed); build skipped.
- Exact failure: `AT-127 bounded UI resource states expose loading, safe errors, empty and retry` timed out at the audit navigation click. The prior correction had emitted regex `/^Движение и аудит\\s/` in the TypeScript source (double-escaped whitespace), which searched for a literal backslash sequence rather than the actual button label. This is a test-locator defect; the actual sidebar label is `Движение и аудит` with a dynamic count.
- Corrected the locator to the stable prefix `/^Движение и аудит/`, scoped to navigation `Разделы склада`. Commit: `0a0f029f98b5d42564441c1da316ac5f21fb2a9a`; file `e2e/session-isolation.spec.ts`; post-write blob SHA `99cc6fa83c5b3cb4b05c4771f17dfeedcc473dc3`.
- CI #1285 artifact: ID `16096176863`, size 4,092,651 bytes, ZIP SHA-256 `9bd9775e5af6eacdaf224db45bbb63dfb4dfe9c07911235c5d9d54e920bc9a24`, expiry `2026-12-21T19:13:24Z`.
- PR #32 remains OPEN and unmerged. No app behavior, schema, migration, production data or deployment changed. Task remains IN_PROGRESS; do not count #1284 or #1285 as passing. `AC-CR-SYNC-008` remains PARTIAL / NOT_VERIFIED and full `NEXORA-AT-127` remains DESIGN_COMPLETE_BLOCKED because SPEC-016 is still NOT APPROVED FOR IMPLEMENTATION.
- Next step: verify the newest CI run against corrected commit `0a0f029f98b5d42564441c1da316ac5f21fb2a9a`; inspect any further browser failures and update this single journal. Merge/deployment remain unauthorized.



## 5.55. CI #1285 diagnosis and corrected-head verification trigger — 2026-12-07

- Повторно выполнен обязательный цикл по PROJECT_WORK_PROTOCOL.md и PROJECT_EXECUTION_STATE.md; сверены Master Technical Specification v1.0 (OWNER APPROVED), SPEC-002 AC-CR-SYNC-008, SPEC-015 NEXORA-AT-127 и SPEC-016 v0.2 (NOT APPROVED FOR IMPLEMENTATION).
- Проверен PR #32: OPEN, not merged; head commit c21a5dade1f1a1550c235bfffa352f997b36044e; рабочая ветка work/w1-sync-aux-resource-states-01.
- Получен полный job summary CI #1285 / run 47899468236 на старом commit 4d4d7bd47756df5f23ee8b9eafb4841321148bcb. TypeScript и server tests SUCCESS; browser acceptance FAILED (11 passed, 1 failed); build SKIPPED. Лог подтверждает тайм-аут на locator с шаблоном /^Движение и аудит\\s/ — это предыдущая ошибочная версия locator.
- Текущий e2e/session-isolation.spec.ts на head c21a5dade1f1a1550c235bfffa352f997b36044e повторно прочитан; blob SHA 99cc6fa83c5b3cb4b05c4771f17dfeedcc473dc3. Locator в актуальном файле уже исправлен на стабильный prefix /^Движение и аудит/; ошибочный \\s отсутствует.
- Проверены workflow .github/workflows/ci.yml: CI запускается на pull_request в main и push в main/feature/**; workflow_dispatch не объявлен. Проверки commit c21a5da отсутствуют (0 check runs), а commit-specific PR workflow runs отсутствуют. Следовательно, красный PR status пока относится к старому failed run, а исправленный head ещё не проверен.
- Для запуска CI на точном исправленном head требуется новый commit в PR branch. Ни merge, ни deployment не выполнялись; main и production data не затронуты.
- Статус W1-SYNC-AUX-RESOURCE-STATES-01 остаётся IN_PROGRESS; пакет не считается READY_FOR_REVIEW или DONE_VERIFIED. AC-CR-SYNC-008 остаётся NOT_VERIFIED; NEXORA-AT-127 остаётся DESIGN_COMPLETE_BLOCKED.
- Следующий шаг: создать документальный commit в той же PR branch с этой записью, затем проверить, что GitHub создал новый pull_request CI run на полученный exact commit; проверить TypeScript, server tests, browser acceptance, build и artifact. Если новый run вновь завершится ошибкой — анализировать уже его лог и исправлять только подтверждённую причину.



## 5.56. Перезапуск зависшего CI #1286 — 2026-12-08

- По запросу владельца выполнена повторная проверка PR #32 и GitHub Actions. На момент действия PR #32 оставался OPEN / unmerged; head ветки `work/w1-sync-aux-resource-states-01` был `6ba01b523812db5f52007bdfffa378e9a76916db`.
- CI #1286 / run `47900246226` на этом head оставался `QUEUED`, без созданных jobs; `created_at` и `updated_at` — `2026-12-07T19:22:22Z`. Workflow `.github/workflows/ci.yml` активен, но не объявляет `workflow_dispatch`.
- Подключённый GitHub-инструментарий не предоставляет действие отмены queued workflow run. Вместо удаления запускается новый PR synchronize event документальным commit в той же ветке. В CI настроена concurrency-группа по workflow/ref с `cancel-in-progress: true`; ожидаемое поведение — GitHub отменит предыдущий run той же ветки при старте нового. Это ожидание подлежит проверке по фактическому статусу обоих run, не считается выполненным заранее.
- В этом шаге изменяется только этот execution journal; application source, tests, workflow configuration, schema/migrations, production data и deployment не затрагиваются.
- После commit необходимо проверить: новый run создан на точном новом head SHA; старый run #1286 перешёл в CANCELLED; новый run получил jobs и прошёл TypeScript, server tests, browser acceptance, build и artifact upload. Если GitHub не создаст новый run или старый не отменится, зафиксировать фактический статус и не заявлять перезапуск успешным.
- Статус `W1-SYNC-AUX-RESOURCE-STATES-01` остаётся IN_PROGRESS до полного CI evidence и review. PR #32 остаётся без merge; отдельное подтверждение merge по-прежнему обязательно. `AC-CR-SYNC-008` остаётся PARTIAL / NOT_VERIFIED; полный `NEXORA-AT-127` остаётся `DESIGN_COMPLETE_BLOCKED`.


## 5.57. CI #1287 result and failure diagnosis — 2026-12-08

- Новый PR synchronize CI создан: run #1287 / `47924712775`, event `pull_request`, exact head `229ba545a6c484533859d0031c695472f12958a0`; завершился `FAILURE` в `2026-12-07T21:43:15Z`.
- Jobs: один job `Typecheck, tests and build`. Checkout, Node setup, dependency install, Chromium install, TypeScript check и server tests — SUCCESS. Server suite: 133 tests; HTTP auth integration и API transport classification tests — SUCCESS.
- Browser acceptance: 11 passed, 1 failed. Build был SKIPPED из-за browser test failure. Artifact upload — SUCCESS.
- Точная причина единственного падения: `e2e/session-isolation.spec.ts:693`, assertion `getByRole('alert').filter({ hasText: 'Внутренняя ошибка сервера' })` разрешается в два alert-элемента: общий alert `Список сотрудников недоступен: Внутренняя ошибка сервера...` и отдельный alert `Внутренняя ошибка сервера...`. Playwright strict mode violation. Это неоднозначный test locator; лог не подтверждает дефект приложения.
- Artifact: `w1-f-client-session-isolation-playwright`, ID `16105803752`, size 5,062,484 bytes, ZIP SHA-256 `f7b0f2b189cfa497e6fe0c0e3b56359bc9c98071e609550408442e47b7f0190a`.
- Старый run #1286 / `47900246226` на предыдущем SHA `6ba01b523812db5f52007bdfffa378e9a76916db` при повторной проверке всё ещё `QUEUED`, conclusion null; несмотря на concurrency setting, он автоматически не отменился. Новый run #1287 фактически выполнился, значит перезапуск на новом commit состоялся, но удаление/отмена #1286 не состоялось.
- В этом проверочном шаге исходники не менялись. Следующий разрешённый шаг — исправить только неоднозначный Playwright locator, зафиксировать изменение в том же PR branch и проверить новый CI. Отдельно решить проблему старого queued run через доступный GitHub Actions control path; не считать его удалённым. PR #32 остаётся OPEN / unmerged.
- Статусы требований без изменений: `W1-SYNC-AUX-RESOURCE-STATES-01` IN_PROGRESS; `AC-CR-SYNC-008` PARTIAL / NOT_VERIFIED; полный `NEXORA-AT-127` `DESIGN_COMPLETE_BLOCKED`. Ни merge, ни deployment не выполнялись.

## 5.58. Исправление неоднозначного Playwright alert locator — W1-SYNC-AUX-RESOURCE-STATES-01 — 2026-12-08

- Повторно выполнен обязательный цикл по PROJECT_WORK_PROTOCOL.md и текущему execution journal; PR #32 и рабочая ветка проверены: PR OPEN / unmerged, head до исправления `6217bccfc479ce65cbe4ba1481f59cbf1e2fb823`.
- По логу CI #1287 подтверждено, что единственное падение browser acceptance вызвано strict-mode ambiguity: проверка общего текста ошибки совпадала одновременно с alert ошибки списка сотрудников и alert ошибки журнала.
- Перед исправлением проверена разметка `src/components/AuditView.tsx`: у actor-load и ledger-load два отдельных `role="alert"`; ledger alert содержит отдельный текстовый элемент с сообщением и кнопку retry. Исправлен только тестовый locator в `e2e/session-isolation.spec.ts`: alert теперь выбирается по наличию дочернего точного текста `Внутренняя ошибка сервера` через `has: page.getByText(..., { exact: true })`. Application source и поведение не менялись.
- Изменение записано в существующую PR branch: commit `c5777eb0e8f2ae86eb3f802c636ed7c4fde839e5`; file blob SHA `1f7dda04d6dc5d1815153fed630a7a9e75423924`. После записи файл повторно получен из GitHub; blob SHA и точный locator подтверждены.
- Это тестовая коррекция в рамках ранее утверждённого scope §5.48. Новых требований, схемы/миграций, production data или deployment изменений нет.
- CI на исходном code commit запускается автоматически по PR synchronize; следующий документальный commit этого журнала также обновит PR head. Не считать исправление проверенным до анализа CI на итоговом точном head SHA. Run #1286 / `47900246226` ранее оставался QUEUED; его отмена не подтверждена.
- Статусы без изменений: `W1-SYNC-AUX-RESOURCE-STATES-01` IN_PROGRESS; PR #32 OPEN / unmerged; `AC-CR-SYNC-008` PARTIAL / NOT_VERIFIED; полный `NEXORA-AT-127` DESIGN_COMPLETE_BLOCKED (SPEC-016 NOT APPROVED FOR IMPLEMENTATION). Merge и deployment не выполнялись.
- Следующий шаг: проверить новый CI на актуальном head после journal commit; проверить отдельно судьбу run #1286. При CI failure исправлять только подтверждённую причину.

## 5.59. Точечное исправление оставшегося ledger alert locator после CI #1290 — 2026-12-08

- CI #1290 / run `47926972877`, attempt 2, завершился FAILURE на том же Playwright assertion line 693. TypeScript и server tests SUCCESS; browser acceptance: 11 passed / 1 failed; build SKIPPED; artifact upload SUCCESS.
- Повторная сверка полного `e2e/session-isolation.spec.ts` выявила ошибку предыдущей коррекции: исходный текст locator встречался дважды. Commit `c5777eb0e8f2ae86eb3f802c636ed7c4fde839e5` исправил первое вхождение (company profile, line 658), но не второе (ledger, line 693). Поэтому лог CI корректно показывал старый selector; это не проблема checkout или устаревшего merge ref.
- Исправлено именно оставшееся вхождение на line 693: alert теперь выбирается через `filter({ has: page.getByText('Внутренняя ошибка сервера', { exact: true }) })`. Изменён только тестовый файл; application code не менялся.
- Новый commit: `09accf4edf093eaf929003c3daf75175fdee4d76`; blob SHA: `ac87b0aaab1a2c331a39d09172f259628ac46168`. Файл повторно прочитан из GitHub после записи. Проверено: два alert locator-вхождения в файле теперь оба используют exact child-text filter; старого `hasText` locator больше нет.
- CI #1290 artifact: `w1-f-client-session-isolation-playwright`, ID `16107966594`, size 4,742,820 bytes, ZIP SHA-256 `19e969e45fe347d1c8834fe6a6bec23628711d0029d0da560b3252c0d81ef5a7`.
- PR #32 остаётся OPEN / unmerged; merge и deployment не выполнялись. Старый run #1286 / `47900246226` на момент проверки всё ещё QUEUED; доступный cancel action отсутствует.
- Статусы требований без изменений: `W1-SYNC-AUX-RESOURCE-STATES-01` IN_PROGRESS; `AC-CR-SYNC-008` PARTIAL / NOT_VERIFIED; полный `NEXORA-AT-127` DESIGN_COMPLETE_BLOCKED (SPEC-016 NOT APPROVED FOR IMPLEMENTATION).
- Следующий шаг: дождаться CI на новом commit и проверить exact head SHA, browser acceptance, build и artifact. Не считать пакет закрытым до полного успешного CI и последующих review gates.


## 5.60. Успешный полный CI #1292 — W1-SYNC-AUX-RESOURCE-STATES-01 — 2026-12-08

- Проверен актуальный PR #32: OPEN, not merged; branch `work/w1-sync-aux-resource-states-01`; head commit `5f97d83f83e95f6220904516858d4c108f6945e4`.
- CI #1292 / run `47927787229`, event `pull_request`, завершился COMPLETED / SUCCESS на точном head SHA `5f97d83f83e95f6220904516858d4c108f6945e4`.
- Единственный job `Typecheck, tests and build` — SUCCESS. Все ключевые steps SUCCESS: checkout, Node setup, dependency install, Chromium install, TypeScript check, server tests, browser acceptance, application build и upload browser test evidence. Пропущены только стандартные post/cleanup steps с нейтральным статусом; failed/skipped build или test steps отсутствуют.
- CI artifact: `w1-f-client-session-isolation-playwright`, ID `16106808620`, size 226,132 bytes, SHA-256 `22d8e88fa8e6c40996413e9a1b2ad1ec73b791bc1e72d489d87b9f29732d7ee4`, expires `2026-12-21T21:54:12Z`. Run URL: https://github.com/EZibbb/NSK-sklad/actions/runs/47927787229.
- Это первый полностью успешный CI после locator correction: TypeScript + server tests + browser acceptance + production build + artifact upload подтверждены на одном и том же точном head commit. Предыдущий CI #1290 и его failed attempt не являются текущим результатом.
- Отдельно повторно проверен старый run #1286 / `47900246226`: он всё ещё QUEUED, conclusion null, на устаревшем SHA `6ba01b523812db5f52007bdfffa378e9a76916db`. Автоматическая отмена не произошла; не считать этот run удалённым или отменённым. Он не относится к актуальному head PR #32.
- Статусы требований и задачи не повышаются только из-за CI: `W1-SYNC-AUX-RESOURCE-STATES-01` остаётся IN_PROGRESS до завершения review/DoD; PR #32 OPEN / unmerged; `AC-CR-SYNC-008` остаётся PARTIAL / NOT_VERIFIED; полный `NEXORA-AT-127` остаётся DESIGN_COMPLETE_BLOCKED, поскольку SPEC-016 всё ещё NOT APPROVED FOR IMPLEMENTATION и canonical DB-backed evidence gates не закрыты.
- Merge, production data changes и deployment не выполнялись и не разрешены этим CI result.
- Следующий шаг: сверить CI #1292 с точными AC/test/fixture scope и выполнить review package evidence; затем обновить этот журнал. Merge возможен только после отдельного явного подтверждения владельца.


## 5.61. Успешный CI #1293 после фиксации результата #1292 — 2026-12-08

- CI #1293 / run `47928388229` завершился COMPLETED / SUCCESS на точном commit `3e92b11b08d84ff2e3b7a12e8ea0c56a312f4adb` (journal-only commit, содержащий §5.60).
- Единственный job `Typecheck, tests and build` — SUCCESS. Подтверждены SUCCESS для checkout, Node setup, npm dependencies, Chromium, TypeScript check, server tests, browser acceptance tests, application build и upload browser test evidence. Failed/skipped test/build steps отсутствуют.
- Artifact: `w1-f-client-session-isolation-playwright`, ID `16107509206`, size 228,371 bytes, SHA-256 `254ade66a332a03b591739c4afec472e9686f83ce7a688f8a7c8d375c4f1c05d`, expires `2026-12-21T21:57:05Z`. Run URL: https://github.com/EZibbb/NSK-sklad/actions/runs/47928388229.
- PR #32 проверен повторно: OPEN / not merged; head SHA на момент проверки совпадает с `3e92b11b08d84ff2e3b7a12e8ea0c56a312f4adb`; base `main` SHA `01b216cf69d4a04dd2506f2747be3dda7394ca46`.
- Run #1293 является последним завершённым CI на момент проверки. Run #1292 также SUCCESS на предыдущем кодовом commit. Старые run #1290/#1287 — failures на старых SHA; #1291 и более ранние прерванные runs — CANCELLED. Устаревший run #1286 / `47900246226` всё ещё QUEUED на старом SHA `6ba01b523812db5f52007bdfffa378e9a76916db`; доступный GitHub connector не предоставляет cancel action, поэтому не утверждать, что он отменён.
- CI green не закрывает требования целиком: `W1-SYNC-AUX-RESOURCE-STATES-01` остаётся IN_PROGRESS до проверки полного DoD/review; `AC-CR-SYNC-008` остаётся PARTIAL / NOT_VERIFIED; полный `NEXORA-AT-127` остаётся DESIGN_COMPLETE_BLOCKED, так как SPEC-016 NOT APPROVED FOR IMPLEMENTATION и canonical DB-backed evidence gates не закрыты.
- Merge, deployment и изменения production data не выполнялись. PR merge требует отдельного явного подтверждения владельца.
- Следующий шаг: выполнить содержательную сверку реализации пакета с согласованным scope §5.48, точными AC-ID, SPEC-015 test inventory и SPEC-016 fixture blueprint; зафиксировать остаточные gaps до решения о review/merge.


## 5.62. Содержательный аудит PR #32 и bounded package — 2026-12-08

- Выполнена read-only сверка PR #32, ветки `work/w1-sync-aux-resource-states-01`, актуального кода, AC-CR-SYNC-008, SPEC-015 NEXORA-AT-127, SPEC-016 v0.2 и SPEC-006 API error contract. Сравнение `main...work/w1-sync-aux-resource-states-01`: branch ahead by 34 commits, behind by 0; PR #32 OPEN / unmerged; head `0ef424a687411d4e51cf3a4006015f770d2b7287`, base `01b216cf69d4a04dd2506f2747be3dda7394ca46`. Changed files ограничены execution journal, browser fixture/test, package script, transport test, api client и двумя UI-компонентами; schema/migrations и production files не менялись.
- Подтверждены в исходниках локальные lifecycle states для шести ресурсов: company profile, paginated products, FX history, inbound-transit review, ledger actors и filtered audit ledger. Для каждого присутствуют loading/error/retry; empty state покрыт соответствующими UI/test сценариями; retry использует отдельные reload keys, actor filter disabled при loading/error, audit filters/page не сбрасываются retry handler.
- Подтверждена реализация `ApiTransportError` с категориями offline/network/timeout/aborted/invalid_response, безопасными локализованными сообщениями и сохранением отдельного `StaleSessionRequestError`. HTTP `ApiError` сохраняет status/code/requestId/fieldErrors/retryAfterSeconds; unknown code получает status-derived fallback, 5xx использует безопасное сообщение. Серверный middleware генерирует requestId и формирует nested error envelope; существующий HTTP integration test проверяет envelope и correlation ID.
- Проверены CI #1294 / run `47928778998` на точном head SHA `0ef424a687411d4e51cf3a4006015f770d2b7287`: COMPLETED / SUCCESS. TypeScript, server tests, browser acceptance, build и artifact upload — SUCCESS. Artifact `w1-f-client-session-isolation-playwright`, ID `16108462598`, size 228934 bytes, SHA-256 `edc8c801b7279e769076a507a6623b06324108c3a960b9299e7004b48ddb83a2`, expires `2026-12-21T21:59:20Z`. Проверка была read-only и не создавала CI.
- Review gap 1: `server/api.transport.test.ts` проверяет pure classifier и parser; Playwright отдельно вызывает classifier через module import. Эти тесты не доказывают интеграционный путь `fetch rejection / malformed successful JSON → apiRequest` на реальном клиентском wrapper. Нужен дополнительный тест реального API client path для network/abort/parser failures.
- Review gap 2 / hard gate: `e2e/fixtures/nexora-at-127-ui.ts` прямо обозначен как browser-only overlay; его `fixedNow` и aliases являются описательными значениями, не доказательством запуска с fixed clock, isolated DB, tenant fixtures или before/after DB snapshots. Playwright resource scenarios мокают HTTP responses. Это полезная UI regression coverage, но не закрывает канонические SPEC-016 fixture gates.
- SPEC-016 v0.2 по-прежнему `TEST DESIGN DRAFT — NOT APPROVED FOR IMPLEMENTATION`. SPEC-015 row NEXORA-AT-127 остаётся `DESIGN_COMPLETE_BLOCKED`; AC-CR-SYNC-008 в SPEC-002 остаётся `NOT_VERIFIED` (audit baseline historical status PARTIAL). Полный NEXORA-AT-127 и AC-CR-SYNC-008 не повышаются на основании зелёного CI.
- PR #32 не имеет опубликованных review submissions или inline review threads на момент аудита. PR остаётся OPEN / unmerged. Merge, deployment, production data access, schema/migration changes не выполнялись.
- Task status: `W1-SYNC-AUX-RESOURCE-STATES-01` остаётся `IN_PROGRESS`; bounded UI implementation и текущий CI подтверждены, но Definition of Done не закрыт из-за transport-wrapper test gap и обязательных SPEC-016 / DB-backed evidence gates. Нельзя объявлять пакет READY_FOR_REVIEW или DONE_VERIFIED.
- Следующий разрешённый шаг: добавить тесты реального `apiRequest` execution path для fetch rejection, abort и malformed successful JSON в рамках уже утверждённого scope; затем повторно проверить CI. SPEC-016 approval и canonical DB fixture/evidence implementation требуют отдельного решения владельца и не подменяются локальными mock-тестами.

## 5.63. Интеграционные тесты реального API client transport path — 2026-12-08

- В рамках следующего шага W1-SYNC-AUX-RESOURCE-STATES-01 устранён конкретный review gap из §5.62: `server/api.transport.test.ts` теперь вызывает публичный `api.getAuthBootstrap()`, проходя через реальный внутренний `apiRequest`, а не только через standalone classifier/parser.
- Добавлены контролируемые `globalThis.fetch` сценарии: сетевой `TypeError` → `network`; `DOMException` с `AbortError` → `aborted`; `DOMException` с `TimeoutError` → `timeout`; успешный HTTP response с malformed JSON → `invalid_response`. Для каждого проверяется тип ошибки/категория и отсутствие утечки stack/token/secret; для malformed JSON проверяется точное безопасное сообщение.
- Изменён только `server/api.transport.test.ts`; тестовый файл повторно загружен из GitHub и exact content совпадает. Blob SHA: `e913b9ff7a97d3ff12b141cdc5e78861c0cfcc0a`.
- Code/test commit: `0758605f0c76a14e30fb77f2bc5da7f5cc012012`. PR #32 head подтверждён на этом SHA; PR остаётся OPEN / unmerged; base `main` SHA остаётся `01b216cf69d4a04dd2506f2747be3dda7394ca46`.
- Сразу после code commit проверка workflow runs по точному SHA вернула пустой список; CI ещё не был виден. Это не означает PASS/FAIL и не подтверждает локальный запуск тестов. Ожидается автоматический PR CI; после появления проверить полный job и artifact. Дополнительный локальный запуск не заявляется.
- Scope не расширялся: нет изменений API contract, schema/migrations, production data, deployment, SPEC-015 или SPEC-016. SPEC-016 v0.2 остаётся `TEST DESIGN DRAFT — NOT APPROVED FOR IMPLEMENTATION`; canonical isolated DB fixture/evidence gate не закрыт.
- Статусы без изменений: `W1-SYNC-AUX-RESOURCE-STATES-01` = IN_PROGRESS; `AC-CR-SYNC-008` = NOT_VERIFIED (исторический audit baseline PARTIAL); `NEXORA-AT-127` = DESIGN_COMPLETE_BLOCKED. Этот тестовый шаг закрывает только gap в доказательстве транспортного wrapper path, но не полный DoD.
- Следующий шаг: проверить автоматически созданный CI на точном актуальном PR head SHA, включая TypeScript, server tests, browser acceptance, build и artifact. PR #32 не сливать без отдельного явного подтверждения владельца.

## 5.64. Разбор CI #1297 и исправление тестовой среды API transport — 2026-12-08

- Проверен CI #1297 / run `47991197075` на точном commit `0a677f3539063b5ff2b2f2d536c00ee920883f4a`; job `Typecheck, tests and build` завершился FAILURE. TypeScript check SUCCESS; server tests FAILURE; browser acceptance и application build SKIPPED вследствие ошибки server tests. Store suite (133 tests), HTTP auth integration и standalone API transport classifier/fallback завершились успешно. Browser artifact не сформирован (Playwright не запускался; upload step не нашёл файлов).
- Единственная обнаруженная ошибка нового теста: ожидался `network`, но фактическая категория была `offline`. Причина установлена по исходнику и runner: Node.js 22 предоставляет `navigator.onLine=false` в CI без browser context; `apiRequest` корректно использует это значение для offline classification. Это не ошибка production browser path и не основание менять transport classifier.
- Исправлен только `server/api.transport.test.ts`: перед интеграционными сценариями тест явно эмулирует online browser navigator (`onLine: true`), после чего в `finally` восстанавливает исходный descriptor; fetch также восстанавливается. Тестовый файл повторно прочитан из GitHub, exact content совпадает. Новый blob SHA `10e94f50e7cb0f5bc9706b7bc0ef36410e860f23`.
- Fix commit: `ae45399881456fa93529226eab530c9e32cead14`. На момент записи PR #32 head должен быть проверен повторно; автоматический CI ожидается на новом commit. CI PASS не заявляется до фактического результата.
- Scope прежний: тестовая среда и transport wrapper coverage; `src/api.ts`, UI, API contract, schema/migrations, production data, deployment, SPEC-015 и SPEC-016 не менялись. SPEC-016 остаётся `TEST DESIGN DRAFT — NOT APPROVED FOR IMPLEMENTATION`; canonical isolated DB fixture/evidence gate остаётся открытым.
- Статусы требований не повышаются: `W1-SYNC-AUX-RESOURCE-STATES-01` = IN_PROGRESS; `AC-CR-SYNC-008` = NOT_VERIFIED; `NEXORA-AT-127` = DESIGN_COMPLETE_BLOCKED. PR #32 остаётся OPEN / unmerged; merge требует отдельного подтверждения владельца.
- Следующий шаг: проверить автоматически созданный CI на новом точном HEAD, включая TypeScript, server tests, browser acceptance, build и artifact; при следующем failure диагностировать по logs, не ослабляя критерии.



## 5.65. Успешный полный CI #1299 и фиксация доказательств — 2026-12-08

- По запросу владельца выполнена read-only проверка актуального PR #32 и автоматического CI. PR #32 остаётся OPEN / unmerged; branch `work/w1-sync-aux-resource-states-01`; точный HEAD `3581d819ee6e3fc1cdfe282a6567cd4c98e8e7b0`; base `main` SHA `01b216cf69d4a04dd2506f2747be3dda7394ca46`. Проверенный CI использует тот же exact HEAD.
- CI #1299 / run `48003185058`, event `pull_request`, завершился COMPLETED / SUCCESS на commit `3581d819ee6e3fc1cdfe282a6567cd4c98e8e7b0`. Job `Typecheck, tests and build` — SUCCESS; все содержательные steps SUCCESS: checkout, Node setup, dependency install, Chromium install, TypeScript check, server tests, browser acceptance tests, application build и upload browser test evidence. Failed/skipped test/build steps отсутствуют.
- Artifact: `w1-f-client-session-isolation-playwright`, ID `16142466150`, size 232522 bytes, SHA-256 `9b1b71185a3a66caa04c39ee648936072a677ab3c6ad3c23ecddb5a3f7ad1a5f`, expires `2026-12-22T06:34:50Z`. Run URL: https://github.com/EZibbb/NSK-sklad/actions/runs/48003185058.
- CI #1298 / run `48003151075` на fix commit `ae45399881456fa93529226eab530c9e32cead14` завершился CANCELLED; он не является доказательством выполнения полного набора проверок. Полный PASS подтверждён именно run #1299 на актуальном HEAD.
- Повторная сверка нормативных gates: AC-CR-SYNC-008 в SPEC-002 остаётся NOT_VERIFIED; SPEC-015 test `NEXORA-AT-127` остаётся DESIGN_COMPLETE_BLOCKED; SPEC-016 v0.2 остаётся `TEST DESIGN DRAFT — NOT APPROVED FOR IMPLEMENTATION`. Требуемый fixture contract включает isolated tenant/database, fixed clock/stable IDs, before/after DB snapshots и артефакты acceptance evidence; текущий browser-only overlay и mock-based UI tests этого не заменяют. Поэтому зелёный CI подтверждает bounded code/test package, но не полный AC-CR-SYNC-008 / NEXORA-AT-127 и не закрывает пакетный DoD.
- Scope не расширялся. Merge, deployment, production data access, schema/migration changes не выполнялись. PR #32 остаётся OPEN / unmerged; merge требует отдельного явного подтверждения владельца.
- Статусы без изменений: `W1-SYNC-AUX-RESOURCE-STATES-01` = IN_PROGRESS; `AC-CR-SYNC-008` = NOT_VERIFIED; `NEXORA-AT-127` = DESIGN_COMPLETE_BLOCKED. Не повышать их на основании CI.
- Следующий разрешённый шаг: получить отдельное решение владельца по нормативному SPEC-016 (утверждение test-data contract для implementation либо указание на его доработку); до этого не реализовывать самовольно DB-backed fixture harness и не подменять его mock-ами. После разрешения подготовить изолированный fixture/evidence implementation строго по SPEC-016 и повторно пройти NEXORA-AT-127.


## 5.66. Owner approval SPEC-016 v0.2, CI #1300 and implementation boundary — 2026-12-08

- Владелец явно разрешил реализацию SPEC-016 v0.2 сообщением «Да разрешаю» в ответ на запрос об isolated test DBs, fixed test data и before/after evidence. Разрешение записано в SPEC-016 §10; статус документа изменён на APPROVED FOR IMPLEMENTATION в пределах current-source harness scope.
- Перед расширением работ повторно прочитаны обязательный регламент, текущий журнал, Master Technical Specification §7–8, roadmap Wave 1, AC-CR-SYNC-008, SPEC-015 NEXORA-AT-127, SPEC-016 v0.2 и SPEC-017 gap analysis. Подтверждено, что текущий source baseline уже содержит tenant/membership tables и tenant-scoped store access (migration `0009_tenant_identity_foundation`); прежняя формулировка SPEC-016 о полном отсутствии tenant entity устарела и исправлена. Target-only seller/counterparty/quote, full supplier-shipment, import-job and richer line-model fixtures остаются неприменимыми до соответствующей реализации.
- CI #1300 / run `48004682748` завершился COMPLETED / SUCCESS на точном PR #32 head commit `6c8aca9dd358f7c4d71f69d371bfb6bd6a2a44ff`. Job `Typecheck, tests and build` — SUCCESS; все содержательные шаги SUCCESS: TypeScript, server tests, browser acceptance, application build и upload artifact. Artifact `w1-f-client-session-isolation-playwright`, ID `16141878688`, size 233131 bytes, SHA-256 `aee5d3783f8ce426d9aa3ef024c4470db2200328800f5c3737ea0ff471a3285e`. Это подтверждает bounded package и текущие автоматические тесты, но не полный NEXORA-AT-127 / AC-CR-SYNC-008.
- Scope W1-SYNC-AUX-RESOURCE-STATES-01 расширен явным owner approval только для реализации reusable SPEC-016 harness в current-source baseline: isolated temporary SQLite lifecycle; migration IDs/checksums и foreign-key assertions; fixed test clock и stable fixture IDs; explicit dependency-validated fixture loader и scenario overlays; before/after DB snapshots с redaction/one-way hashes; sanitized HTTP request/response log; evidence manifest/hash; cleanup. Данные исключительно synthetic.
- Разрешение не включает production DB/data, schema migrations, изменение business behavior, deployment или merge PR #32. Merge по-прежнему требует отдельного явного подтверждения. Не создавать фиктивные target-only записи: unsupported namespaces должны оставаться явно NOT_APPLICABLE_TO_CURRENT_BASELINE или BLOCKED.
- SPEC-015 document-level status остаётся NOT APPROVED FOR IMPLEMENTATION; его статус не изменён этим решением. AC-CR-SYNC-008 остаётся NOT_VERIFIED; NEXORA-AT-127 остаётся DESIGN_COMPLETE_BLOCKED до исполнения применимых fixture-backed сценариев и закрытия оставшихся gates. W1-SYNC-AUX-RESOURCE-STATES-01 остаётся IN_PROGRESS.
- Проверка CI #1300 была read-only; новый commit этого документационного шага создаст следующий PR CI run по concurrency policy. PR #32 остаётся OPEN / unmerged; main не изменён.
- Следующий шаг: реализовать и протестировать первый reusable harness slice для текущих schema-backed fixtures и доказательства NEXORA-AT-127, не заявляя полное закрытие acceptance criterion.


## 5.67. Первый reusable SPEC-016 harness slice — 2026-12-08

- В рамках owner-approved scope §5.66 реализован первый reusable harness slice на ветке `work/w1-sync-aux-resource-states-01`: `server/db.ts` экспортирует code-derived SHA-256 migration manifest; новый `server/test-harness/spec016.ts` создаёт изолированную временную SQLite DB, применяет все миграции, проверяет foreign keys/integrity, предоставляет fixed clock, stable ID generator, current-source synthetic fixture loader, secret-safe database snapshots, fixture-file hash и evidence writer.
- Fixture loader загружает только поддерживаемые текущей схемой сущности: TEN-A/TEN-B и synthetic memberships/users, warehouses, products, stock, active/terminal reservations, terminal transfers, inbound review rows, company-profile/FX settings, FX history, ledger и warehouse grants. Пересекающийся SKU между TEN-A/TEN-B используется как synthetic tenant-scope fixture; PRD-DUP и другие намеренно неконсистентные записи в valid baseline не включены.
- Target-only namespaces явно отражены в fixture manifest как deferred / NOT_APPLICABLE_TO_CURRENT_BASELINE; unresolved finance policy остаётся BLOCKED. Evidence writer формирует manifest.json, before-after-db.json, request-response.log, assertions.json и reviewer.txt; password/session/grant secret fields в DB snapshot представлены one-way SHA-256, не plaintext.
- Новый `server/spec016.harness.test.ts` проверяет миграционные checksums, foreign-key/integrity состояние, tenant-overlap fixture, stock/reservation reconciliation, отсутствие in-flight transit в baseline, fixed clock/IDs и идентичность read-only before/after snapshots. Это SPEC-016 infrastructure smoke test, не NEXORA-AT-127 PASS.
- `npm test` дополнен новым smoke test; CI workflow получил отдельную загрузку `nexora-spec016-harness-evidence`. Изменения не затрагивают application business behavior, production DB/data или schema migrations; migration SQL не изменён.
- Обновлён SPEC-016 §7 и добавлен §10.1 с фактическим состоянием первого harness slice. Оставшиеся gaps: reusable HTTP client/cookie jar, general independent-connection barrier, test-only fault injection, full file fixture pipeline, independent decimal oracle и API-backed NEXORA-AT-127 scenarios.
- До фактического CI на exact commit нельзя заявлять, что TypeScript/tests/build прошли. AC-CR-SYNC-008 остаётся NOT_VERIFIED; NEXORA-AT-127 остаётся DESIGN_COMPLETE_BLOCKED; W1-SYNC-AUX-RESOURCE-STATES-01 остаётся IN_PROGRESS. PR #32 не сливается.
- Следующий шаг: проверить CI на точном commit этого harness slice, включая все test/build steps и наличие отдельного evidence artifact; исправлять только подтверждённые ошибки, не ослабляя fixture invariants.

## 5.68. Успешный CI #1302 и проверка первого SPEC-016 harness slice — 2026-12-08

- CI #1302 / run `48006502327` завершился COMPLETED / SUCCESS на точном commit `f7af0aa0b56cc1652f91d6caa74a8949ba9a834f`. Job `Typecheck, tests and build` — SUCCESS; TypeScript check, server tests, browser acceptance (12 tests), application build, upload browser evidence и upload SPEC-016 evidence — SUCCESS. Run URL: https://github.com/EZibbb/NSK-sklad/actions/runs/48006502327.
- Новый `server/spec016.harness.test.ts` завершился успешно: `SPEC-016 harness smoke passed (7 assertions)`. Включённый в CI server test path подтвердил isolated SQLite lifecycle, все применённые migration checksums, FK/integrity, tenant-scoped overlapping SKU fixture, reserve reconciliation, baseline без скрытого transit, fixed clock/ID и неизменность before/after DB snapshot.
- Artifact `nexora-spec016-harness-evidence`: ID `16143707908`, size 6079 bytes, SHA-256 `ced21e4055cb1998d52996ceed914ba330e284dc0b7be6a0842080eed0feaf41`. Browser artifact `w1-f-client-session-isolation-playwright`: ID `16143354163`, size 240847 bytes, SHA-256 `98bfb8ac84872a3df9db10732a724209026c9850c817a5e561bfa94cc8370cfc`.
- Проверка PR #32 после CI: OPEN / unmerged; main не изменён. CI подтверждает только текущий bounded UI package и инфраструктурный smoke test; NEXORA-AT-127 ещё не выполнялся как API/DB-backed acceptance test. `reviewer.txt` корректно указывает NOT_ASSIGNED; автоматический CI не подменяет owner/reviewer sign-off.
- Read-only review выявил, что начальный current-source fixture manifest не включал U-MGR-A2 и WH-BLOCK, хотя они определены в SPEC-016. В текущем уточняющем commit добавлены эти стабильные synthetic records; F-PRODUCT/F-RESERVATION/F-TRANSFER/F-WAREHOUSE scenario overlays, которые не принадлежат валидному базовому снимку, явно перечисляются как deferred вместо молчаливого пропуска.
- Дополнен harness smoke test проверкой U-MGR-A2/WH-BLOCK и SHA-256 file fixture helper. Эти изменения требуют следующего CI run; до его результата новый code state не считается проверенным.
- Статусы требований без изменений: AC-CR-SYNC-008 = NOT_VERIFIED; NEXORA-AT-127 = DESIGN_COMPLETE_BLOCKED; W1-SYNC-AUX-RESOURCE-STATES-01 = IN_PROGRESS. Не объявлять полный SPEC-016, SPEC-015 или acceptance suite завершёнными.
- Следующий шаг: проверить CI на точном commit этого fixture-manifest correction; после зелёного CI перейти к reusable HTTP test client и API-backed NEXORA-AT-127 scenarios.
## 5.69. Успешный CI #1303 и второй SPEC-016 harness slice — 2026-12-08

- CI #1303 / run `48006957301` завершился COMPLETED / SUCCESS на точном commit `0b56aeb7fffb6a4dfa6e84c37f9da3d1f6432ac2`. Job `Typecheck, tests and build` — SUCCESS; TypeScript, server tests, browser acceptance, application build и оба artifact upload — SUCCESS. Run URL: https://github.com/EZibbb/NSK-sklad/actions/runs/48006957301.
- Harness smoke test прошёл 9 assertions. Artifact `nexora-spec016-harness-evidence`: ID `16143549642`, size 6528 bytes, SHA-256 `d6d4cce2f1c85ba599958a2e7dfc76b3c9083fc1a595f1cc22baf1c9ffe74b68`. Browser artifact: ID `16142774361`, size 240939 bytes, SHA-256 `11319ca0a6eba5825b8860059b162d9861bbd2787d19ce811080ab377527c08a`.
- На следующем approved SPEC-016 slice добавлены reusable HTTP test client (isolated cookie jar, same-origin guard, Origin/Referer/Fetch Metadata controls, safe body hashes and request IDs), independent SQLite connection factory, async barrier и root-confined regular-file fixture loader/hash. Smoke test проверяет cookie isolation, header propagation, secret-free logs, separate DB connection, barrier synchronization и fixture byte/hash metadata.
- SPEC-016 §6/§7 и §10.2 обновлены по фактическому состоянию; §7 readiness status reconciled to PARTIAL reusable harness implementation (not NOT_IMPLEMENTED). Оставшиеся harness gaps: named test-only transaction fault injection и независимый decimal reference oracle; target-only fixture namespaces и unresolved finance policy остаются deferred/BLOCKED. HTTP helper smoke test не является API-backed NEXORA-AT-127 run.
- AC-CR-SYNC-008 остаётся NOT_VERIFIED; NEXORA-AT-127 остаётся DESIGN_COMPLETE_BLOCKED; W1-SYNC-AUX-RESOURCE-STATES-01 остаётся IN_PROGRESS. PR #32 OPEN / unmerged; main не изменён; merge и deployment не выполнялись.
- Следующий шаг: проверить CI на точном commit второго harness slice; при зелёном результате завершить remaining generic harness capabilities, затем подготовить API-backed NEXORA-AT-127 test run без изменения его design/acceptance status до прохождения всех gates.
## 5.70. Успешный CI #1305 и включение HTTP trace в evidence — 2026-12-08

- CI #1305 / run `48007745509` завершился COMPLETED / SUCCESS на точном commit `eaa28a419d87274947fccf5abc86cf854ad05c15`. TypeScript, server tests, browser acceptance, application build и оба artifact upload — SUCCESS. Run URL: https://github.com/EZibbb/NSK-sklad/actions/runs/48007745509.
- SPEC-016 harness smoke прошёл 11 assertions; подтверждены independent SQLite connection, barrier synchronization, cookie jar isolation, Origin/Referer/Fetch Metadata, same-origin guard, secret-free request records и root-confined fixture file hashing. HTTP helper использует синтетический локальный HTTP server; это не API-backed NEXORA-AT-127.
- Artifact `nexora-spec016-harness-evidence`: ID `16144661162`, size 6502 bytes, SHA-256 `5cff28f4318d51468fd85efe96a3bdf978ada78e83d69f18815222acf9bc867c`. Browser artifact: ID `16143709894`, size 240518 bytes, SHA-256 `febad6e94c3158af43c11e836e8bd4bca3be7a0b6691fe806c2745c370e8e3d0`.
- Post-CI review found that sanitized HTTP records were collected in the test client but not passed into the evidence writer call; the current correction wires `requestRecords` into `request-response.log` and ensures line-delimited JSON output. This evidence-only correction is included in the next commit and requires its own CI validation.
- SPEC-016 §7 correctly reports PARTIAL reusable harness; remaining capabilities are named test-only transaction fault injection and an independent decimal oracle. Full NEXORA-AT-127 execution remains NOT_RUN. AC-CR-SYNC-008 = NOT_VERIFIED; NEXORA-AT-127 = DESIGN_COMPLETE_BLOCKED; package remains IN_PROGRESS.
- PR #32 remains OPEN / unmerged; main is unchanged. No deployment, production data access or merge.
## 5.71. Успешный CI #1306 и подтверждение HTTP evidence trace — 2026-12-08

- CI #1306 / run `48008080738` завершился COMPLETED / SUCCESS на точном commit `4c911cda0c30576d67f37d4c5452c757d58eaf0b`. TypeScript, server tests, browser acceptance, application build и оба artifact upload — SUCCESS. Run URL: https://github.com/EZibbb/NSK-sklad/actions/runs/48008080738.
- SPEC-016 harness smoke прошёл 11 assertions. HTTP client test подтвердил cookie isolation, same-origin rejection, Origin/Referer/Fetch Metadata и отсутствие credentials/cookie values в structured records. Исправлена передача `requestRecords` в evidence writer; request-response.log теперь содержит sanitized JSONL traces с body hashes.
- Artifact `nexora-spec016-harness-evidence`: ID `16145070042`, size 6918 bytes, SHA-256 `67e95c63cb2cc8dfe17b2e078dc1685ef22c648288690c7e58d901c0fa4329aa`. Browser artifact: ID `16144950432`, size 240501 bytes, SHA-256 `866b164b0ba0ed2736e81c21b9e85abc10f56677eca7bd4d28fc57c5feb824d4`.
- Текущий slice добавляет independent BigInt decimal oracle с явным scale/rounding mode и named test-only fault points в fixture seed transaction; принудительная ошибка после фазы должна откатывать все fixture inserts. Эти изменения тестируют harness, не внедряют денежную/налоговую политику и не добавляют fault hooks в production business operations.
- SPEC-016 §6/§7/§10.3 обновлены. Generic harness coverage теперь включает изолированную SQLite DB, migration checksums, fixed clock/IDs, fixtures, snapshots, HTTP client, cookie jar, barrier, separate connection, file loader/hash, evidence, fixture transaction rollback и independent decimal oracle. Full application write-boundary fault injection and canonical NEXORA-AT-127 acceptance remain outstanding.
- AC-CR-SYNC-008 = NOT_VERIFIED; NEXORA-AT-127 = DESIGN_COMPLETE_BLOCKED; package remains IN_PROGRESS. PR #32 OPEN / unmerged; main unchanged.
## 5.72. CI #1307 — ошибка синтаксиса в fixture transaction wrapper — 2026-12-08

- CI #1307 / run `48008540208` на commit `2580cc705a7c35eeb91d44dfddd5ca001b80927b` завершился FAILURE на TypeScript check. Единственная ошибка: `server/test-harness/spec016.ts(192,4): TS1005 ';' expected`. Server tests, browser acceptance и build были SKIPPED из-за fail-fast dependency.
- Root cause: при оборачивании fixture loader в `db.transaction()` пропущено закрытие возвращаемого manifest object перед закрытием callback. Это чистая синтаксическая ошибка harness helper; application code, migration SQL и CI configuration не затронуты.
- Исправление в текущем commit добавляет `};` для object literal, после чего закрывает transaction callback `});` и возвращает `seed()`. Поведение fixtures и fault-point semantics не меняются.
- Нельзя считать commit `2580cc7...` зелёным; подтверждение исправления возможно только новым CI run. Требования остаются: AC-CR-SYNC-008 NOT_VERIFIED; NEXORA-AT-127 DESIGN_COMPLETE_BLOCKED; package IN_PROGRESS. PR #32 не сливается.
## 5.73. Успешный CI #1308 — rollback fixture transaction и decimal oracle — 2026-12-08

- CI #1308 / run `48008767006` завершился COMPLETED / SUCCESS на точном исправленном commit `0ada5b99fcbfd0a54fa3d3754b43d7ce09c265c4`. TypeScript, server tests, browser acceptance, application build и оба artifact upload — SUCCESS. Run URL: https://github.com/EZibbb/NSK-sklad/actions/runs/48008767006.
- SPEC-016 harness smoke прошёл 13 assertions. Подтверждены: fault injection после `after-products` откатывает tenant/user/warehouse/product inserts целиком; BigInt decimal oracle корректно применяет явные HALF_UP/HALF_EVEN и форматирование/умножение/деление/процент; остальные 11 инфраструктурных проверок продолжают проходить.
- CI #1307 был красным только из-за пропущенного закрытия object literal при оборачивании fixture loader в SQLite transaction; ошибка зафиксирована в §5.72 и исправлена в `0ada5b9...`. На исправленном commit весь pipeline зелёный.
- Artifact `nexora-spec016-harness-evidence`: ID `16144722824`, size 6981 bytes, SHA-256 `c4eec8bc559c20e72d7fad603949b8c9e0eea45cce20549c511b56698e6b7bf2`. Browser artifact: ID `16145200339`, size 240653 bytes, SHA-256 `9dfbd66e5cb7f14cba69dc0cc70cda72843a5ec79f980deb543bd838a60473a5`.
- Текущий reusable harness охватывает current-source synthetic fixtures и общие инфраструктурные функции; application business write-boundary fault injection ещё не реализован. Target-only fixture groups остаются NOT_APPLICABLE_TO_CURRENT_BASELINE/BLOCKED. Decimal oracle не утверждает tax/FX/commercial policy.
- AC-CR-SYNC-008 остаётся NOT_VERIFIED; NEXORA-AT-127 остаётся DESIGN_COMPLETE_BLOCKED; W1-SYNC-AUX-RESOURCE-STATES-01 остаётся IN_PROGRESS. SPEC-015 document-level approval остаётся отдельным owner gate. PR #32 OPEN / unmerged; main unchanged.

## 5.74. Повторное подтверждение SPEC-016 и CI #1309 — 2026-12-08

- Владелец повторно подтвердил в чате разрешение на реализацию SPEC-016 v0.2. Это подтверждает уже записанное в SPEC-016 §10 решение от 2026-12-08; scope остаётся current-source synthetic test harness в изолированных временных ресурсах.
- Read-only проверка подтверждает, что reusable harness generic slice уже реализован и покрывает: временную SQLite DB и cleanup; применённые migration checksums; FK/integrity checks; fixed clock/stable IDs; synthetic fixtures только для текущей схемы; secret-safe before/after snapshots; fixture file hashing; sanitized HTTP client/cookie jar; independent DB connection/barrier; named fixture-seed fault injection/rollback; независимый BigInt decimal oracle; evidence manifest и writer. Harness smoke suite прошёл 13 assertions на CI #1308.
- CI #1309 / run `48009182479` завершился COMPLETED / SUCCESS на точном HEAD `7886a97bb8afe9fd9aad877fa1ffb412239888df`. Job `Typecheck, tests and build` — SUCCESS; TypeScript, server tests, browser acceptance, application build и оба artifact upload — SUCCESS. Run URL: https://github.com/EZibbb/NSK-sklad/actions/runs/48009182479. Этот run подтверждает текущий branch HEAD после документационного commit; кодовый harness slice отдельно прошёл CI #1308.
- Artifacts CI #1309: `w1-f-client-session-isolation-playwright`, ID `16144317337`, size 240667 bytes, SHA-256 `c21f8ff528a33f6124efe220c85ee8f0c63e901569f3ba92723ca9ede74ea512`; `nexora-spec016-harness-evidence`, ID `16143863253`, size 6993 bytes, SHA-256 `6ccb6d5d7973a72f61d35694474de41e2e03ddea963d6aaf5d61671f524782a5`. Both artifacts are retained through 2026-12-22.
- SPEC-016 readiness remains PARTIAL: reusable infrastructure exists, but application business write-boundary fault injection and canonical acceptance execution remain outstanding. Harness smoke tests do not constitute NEXORA-AT-127 PASS.
- Separate gate remains unchanged: SPEC-015 v0.3 status is `TEST DESIGN v0.2 — NOT APPROVED FOR IMPLEMENTATION`. Owner approval of SPEC-016 does not approve SPEC-015. Therefore no canonical NEXORA-AT-127 API/DB-backed acceptance implementation or execution is claimed or started under this approval alone.
- PR #32 remains OPEN / unmerged; base `main` unchanged. AC-CR-SYNC-008 remains NOT_VERIFIED; NEXORA-AT-127 remains DESIGN_COMPLETE_BLOCKED; W1-SYNC-AUX-RESOURCE-STATES-01 remains IN_PROGRESS. No production data, schema/migration, deployment or merge action.
- Следующий разрешённый шаг: получить отдельное явное решение владельца по SPEC-015 v0.3 (test-design implementation/execution gate); после него подготовить конкретный NEXORA-AT-127 API/DB-backed scenario overlay and evidence run. PR merge still requires a separate approval.

## 5.75. Проверка CI #1310 на актуальном PR HEAD — 2026-12-08

- После документационного commit `3ff9b7c7289a36095c61340a0fbe5a1fe34ef6b7` проверен автоматический PR CI #1310 / run `48018319208` на точном HEAD `3ff9b7c7289a36095c61340a0fbe5a1fe34ef6b7`. Run завершился COMPLETED / SUCCESS; job `Typecheck, tests and build` и все шаги SUCCESS: dependency install, Chromium, TypeScript, server tests, browser acceptance, application build, browser evidence upload и SPEC-016 evidence upload. Run URL: https://github.com/EZibbb/NSK-sklad/actions/runs/48018319208.
- Artifacts CI #1310: `w1-f-client-session-isolation-playwright`, ID `16149236375`, size 240599 bytes, SHA-256 `f860f56f2c4919b5d39d65bb9c40a0d52aa15c48905df683db2d0cbbeb8be4af`; `nexora-spec016-harness-evidence`, ID `16148304007`, size 7006 bytes, SHA-256 `7401d08941c5eb59942b825887cb9df236d713fc831c56c2b3d152568334dcb2`. Both artifacts are unexpired and retained through 2026-12-22.
- PR #32 remains OPEN / unmerged; exact head `3ff9b7c7289a36095c61340a0fbe5a1fe34ef6b7`; base `main` remains `01b216cf69d4a04dd2506f2747be3dda7394ca46`. No merge, deployment, production data access or schema/migration change.
- CI #1310 confirms the current bounded branch build/tests and evidence uploads; it does not convert the generic SPEC-016 smoke suite into NEXORA-AT-127 acceptance. SPEC-016 readiness remains PARTIAL; AC-CR-SYNC-008 remains NOT_VERIFIED; NEXORA-AT-127 remains DESIGN_COMPLETE_BLOCKED; W1-SYNC-AUX-RESOURCE-STATES-01 remains IN_PROGRESS.
- The next implementation gate is still SPEC-015 v0.3 document-level owner approval. The inventory header remains `TEST DESIGN v0.2 — NOT APPROVED FOR IMPLEMENTATION`; owner approval of SPEC-016 is not approval of SPEC-015. No canonical NEXORA-AT-127 API/DB-backed scenario implementation or execution is started until that separate gate is explicitly approved.

## 5.76. Одобрение SPEC-015 v0.3 для ограниченного исполнения NEXORA-AT-127 — 2026-12-08

- Владелец явно подтвердил одобрение SPEC-015 v0.3 для реализации и выполнения приёмочного теста NEXORA-AT-127 согласно действующим документам. Решение относится только к NEXORA-AT-127; оно не является разрешением реализовывать остальные 147 строк SPEC-015.
- В docs/spec/NEXORA_EXECUTABLE_TEST_INVENTORY_DRAFT.md статус документа обновлён на APPROVED FOR IMPLEMENTATION — OWNER APPROVAL 2026-12-08; BOUNDED EXECUTION SCOPE: NEXORA-AT-127. Добавлена запись владельца с явным ограничением scope. Commit 8cc5ce8b4845ed46a90bf7f751869a63aff0b95d; новый blob SPEC-015 acbdf33a0742ed0c7fcd7c45a3ddf13cd5ac248a; post-write fetch подтвердил статус и текст решения.
- Одобрение не меняет Master Spec, AC-CR-SYNC-008 status NOT_VERIFIED, NEXORA-AT-127 status DESIGN_COMPLETE_BLOCKED, SPEC-016 current-source fixture limits или требования к доказательствам. Target-only seller/counterparty/quote/artifact records нельзя изображать как существующие в текущей схеме; production data, migrations, deployment и PR merge остаются вне scope.
- Разрешённый implementation scope следующего шага: конкретизировать и выполнить NEXORA-AT-127 для шести уже реализованных auxiliary-resource UI flows и API error transport path; связать их с изолированной временной SQLite DB из SPEC-016; добавить HTTP integration evidence для нормализованного error envelope/requestId и безопасного server 5xx; собрать manifest, sanitized request-response log, before/after DB snapshot, assertions и reviewer status. Изменения бизнес-поведения и schema/migrations запрещены.
- Текущий package W1-SYNC-AUX-RESOURCE-STATES-01 остаётся IN_PROGRESS. PR #32 остаётся OPEN / unmerged; никаких изменений в main. Следующий конкретный шаг — read-only route/test-harness mapping для AT-127, затем реализация ограниченного test overlay и CI проверки.

## 5.77. NEXORA-AT-127 API/DB execution, mutation-outcome boundary and CI #1324 — 2026-12-08

- SPEC-015 v0.3 owner approval is recorded in §5.76 and in the inventory header; the approval scope is NEXORA-AT-127 only. The detailed bounded execution profile and runner/evidence paths are now in docs/spec/NEXORA_EXECUTABLE_TEST_INVENTORY_DRAFT.md (blob 0ed62da00bbcafbd9f21ffc4aa4f7fa4599dc775). The NEXORA-AT-127 row is READY, not PASS: automated evidence is green, but reviewer sign-off is still NOT_ASSIGNED.
- Implemented the isolated API/DB acceptance overlay in server/nexora-at-127.integration.test.ts (blob 677eddaad05bcc514c289ab3744d24c64b3941b6). It starts the real API server against a disposable temporary SQLite database, seeds only synthetic current-source rows (identity via disposable initial setup; warehouse/product/stock/reservation/transfer/inbound/FX/ledger/company-profile data), and exercises the six auxiliary HTTP resources. The synthetic product seed prevents importing repository CSV data. External initial FX sync is disabled only in the test process via OPTICSTOCK_SKIP_INITIAL_FX_SYNC=1; production startup behavior is unchanged.
- The HTTP/DB test verifies 18 assertions: initial setup; six authenticated JSON resource responses with correlated X-Request-Id; synthetic product/inbound/ledger fixture visibility; normalized validation error DTO; safe server 500; unknown-code and malformed-error fallbacks; caller-abort versus unknown mutation outcome; dispatched mutation abort and malformed successful mutation response as unknown outcomes; no automatic replay (one fetch attempt); and unchanged business-table snapshots across read-only resource requests. It writes the five required files to artifacts/acceptance/NEXORA-AT-127/.
- src/api.ts now exports ApiMutationOutcomeUnknownError (blob 809700d0042622117666caa12e5fec42f3379b57). A network/abort failure after a mutation has been dispatched, or malformed JSON after a successful mutation response, is reported as an unknown outcome with a safe message; a signal already aborted before dispatch remains an ordinary aborted transport error. No automatic mutation retry is introduced. This closes the narrow no-auto-replay/unknown-outcome boundary required by §5.48 without implementing durable idempotency, operationId, expectedVersion/If-Match or mutation reconciliation; those remain out of scope.
- server/api.transport.test.ts (blob 42b7508bf9d62999ed7cc9ae949a041e5cde3977) adds public-client tests for the mutation outcome class and one-attempt no-replay assertion. Existing GET transport tests continue to verify offline/network/timeout/abort/parser categories.
- Evidence writer now emits a real newline in reviewer.txt; server/test-harness/spec016.ts blob d6a263db85fcbde9c8a3ac169bbfb998fe2969db; server/spec016.harness.test.ts blob 649c38aeba589b7e68f99a6e2e5f7d7620a4efbb asserts it. package.json runs the AT-127 integration test in npm test (blob 8d999f78f67dee0c7314fe1a3cd88003087e3ef5). .github/workflows/ci.yml publishes a dedicated nexora-at127-acceptance-evidence artifact separately from SPEC-016 harness evidence (blob 882c4fb5420f3cfbcbac996880b516a38be5aad1).
- CI #1324 / run 48021873008 completed SUCCESS on exact PR source HEAD eb6aeaf34dd1fae56819242d6ed747d54c879aa0. All steps SUCCESS: TypeScript, server tests (including mutation-outcome assertions), browser acceptance, application build, browser evidence upload, SPEC-016 harness evidence upload and dedicated AT-127 evidence upload. Run URL: https://github.com/EZibbb/NSK-sklad/actions/runs/48021873008. Pull-request workflow build SHA in the AT-127 manifest: d659e6a468192225bf3b2670175b825fc752a63a; Node v22.23.5; SQLite 3.53.2; command npm test; manifest result PASS; reviewerStatus NOT_ASSIGNED.
- Dedicated artifact nexora-at127-acceptance-evidence: ID 16150695731, size 6961 bytes, SHA-256 df1b62418ba79cea2281a62dd6afd9163dfa41e72ab96af2a7258f9d0dce86b4; retained through 2026-12-22T08:42:21Z. Downloaded archive SHA-256 matched GitHub artifact digest exactly. Independent inspection confirmed all five files, 18/18 assertions passed, 12 sanitized HTTP request records, no Authorization/Cookie/password/token values in request log, credential-hash fields redacted in DB snapshots, and reviewer.txt ends with a newline and states NOT_ASSIGNED. Browser artifact: ID 16149583299, size 241250 bytes, SHA-256 dd0f5f005a98cf577b3c8761ace428a109ddfa5a9c926143868174499f33da38. SPEC-016 harness artifact: ID 16151015889, size 7013 bytes, SHA-256 099c90fd5eba15ce5e67781513d54257b91abcf00c8db0f755aed7a35f64d759. All three artifacts are retained through 2026-12-22.
- Fixture disposition remains explicit: F-COMMERCIAL target-only entities are NOT_APPLICABLE_TO_CURRENT_BASELINE and were not fabricated. Transfer/reservation rows are synthetic terminal/active fixtures only; no business mutation or reconciliation behavior is claimed. Application clock is not injected; fixed timestamp is used for the deterministic fixture records and documented as a scenario reference only.
- Status transition: W1-SYNC-AUX-RESOURCE-STATES-01 is READY_FOR_REVIEW, not DONE_VERIFIED, because PR #32 is still OPEN/unmerged and post-merge main CI has not run. NEXORA-AT-127 is READY pending reviewer assignment/sign-off, not PASS. AC-CR-SYNC-008 remains NOT_VERIFIED; full AC and Wave 1 readiness are not claimed. SPEC-016 overall readiness remains PARTIAL because other canonical fixture/business write-boundary gates remain outstanding.
- PR #32 remains OPEN / unmerged; no changes to main, no schema/migration changes, no production data, no deployment. Merge requires separate explicit owner confirmation.
- Next step: reviewer/owner must inspect the AT-127 evidence bundle and explicitly accept it before the test row can move to PASS. Any full mutation reconciliation/idempotency work requires a separate bounded scope and approval.


## 5.78. Owner review accepted for NEXORA-AT-127 — 2026-12-08

- Владелец явно принял результаты ограниченного NEXORA-AT-127 и разрешил зафиксировать owner-review в чате 2026-12-08. Reviewer: `EZibbb` (владелец репозитория); дата owner-review: `2026-12-08`; точное время не фиксируется, поскольку оно не было независимо подтверждено; decision: `ACCEPTED`.
- Принята только bounded область теста: шесть вспомогательных UI resource flows, API transport/error classification и изолированное HTTP/DB evidence. Не принимаются и не объявляются проверенными transfer/reservation mutation behavior, target-only commercial entities, durable idempotency, полная mutation reconciliation и остальные требования AC-CR-SYNC-008.
- SPEC-015: строка `NEXORA-AT-127` переведена `READY → PASS` после автоматического прогона и явной owner-review. Обновлён evidence writer `server/test-harness/spec016.ts` (review metadata optional; generic harness smoke остаётся `NOT_ASSIGNED`), а `server/nexora-at-127.integration.test.ts` передаёт owner-review metadata и проверяет `reviewer.txt`/`manifest.json`.
- Исторический артефакт CI #1326 (`nexora-at127-acceptance-evidence`, ID `16150446783`, SHA-256 `9cd6c9e090dfbfc363703fa12031c7cb0ed75bfe272fe7c6f65b7662695b3444`) создан до owner-review и остаётся неизменным с `NOT_ASSIGNED`. Новый CI после этого commit должен сформировать отдельный evidence bundle с `reviewerStatus=OWNER_ACCEPTED`; его точные run/artifact IDs фиксируются по факту.
- `AC-CR-SYNC-008` остаётся `NOT_VERIFIED`; `NEXORA-AT-127` — `PASS` только как test-row bounded result. `W1-SYNC-AUX-RESOURCE-STATES-01` остаётся `READY_FOR_REVIEW`, PR #32 открыт и не объединён. Это подтверждение не является разрешением на merge. Main, production data, schema/migrations и deployment не затронуты.
- Следующий шаг: проверить CI на новом branch head, проверить сгенерированный reviewer metadata/evidence bundle и затем отдельно запросить разрешение на merge PR #32.


## 5.79. Correction: owner-review evidence records date, not unverified time — 2026-12-08

- При проверке CI #1327 выявлено, что предыдущая запись содержала неподтверждённое точное время `2026-12-08T11:58:49+03:00`. Это время удалено: достоверно подтверждена дата одобрения владельца — `2026-12-08`; точное время не заявляется.
- Evidence schema использует `reviewedOn: YYYY-MM-DD` вместо `reviewedAt`; интеграционный тест проверяет именно дату. Это не меняет reviewer identity `EZibbb`, решение `ACCEPTED` или ограниченный scope owner-review.
- CI #1327 (`48025005060`) остаётся успешно пройденным для предыдущей версии с историческим timestamp. Для устранения недостоверного времени создана корректирующая версия; новый CI и artifact digest будут проверены отдельно. До этого CI #1327 остаётся green для кода на SHA `4d5f94d6d8902ffa2a2181687e6e481881ab48ba`, но evidence reviewer timestamp признан superseded.
- Статусы scope не изменяются: NEXORA-AT-127 PASS только как bounded test-row после owner approval; AC-CR-SYNC-008 NOT_VERIFIED; пакет READY_FOR_REVIEW; PR #32 OPEN/unmerged.


## 5.80. Corrected owner-review evidence and CI #1330 — 2026-12-08

- CI #1329 / run `48027905507` failed at TypeScript only because its intermediate branch commit `11719605daba72eb4b336ef652c69eb100469e63` retained `reviewedAt` in the integration test while the evidence writer type had changed to `reviewedOn`. Server/browser/build steps were skipped. This was an intermediate commit superseded by the corrected PR head; no product behavior failure was reported.
- Corrected PR head: `3c30d95d39e347b00027373fa4d24259fc3b197c`. `server/test-harness/spec016.ts` blob `b3828ac37a17aadb6b90fe4b469d530ce178688b` validates the `YYYY-MM-DD` review date; `server/nexora-at-127.integration.test.ts` blob `0d7417b93d63f01bea583899440d876254063508` records `reviewedOn=2026-12-08` and asserts it in the manifest. SPEC-015 inventory blob `a93ebba3c0f1be3c6b8482cba76cd0644bb825c4` now distinguishes the accepted review date from any unverified wall-clock time.
- CI #1330 / run `48028075724` completed SUCCESS on the exact corrected branch head `3c30d95d39e347b00027373fa4d24259fc3b197c`. TypeScript, server tests, browser acceptance, application build and all three evidence uploads passed. Run: https://github.com/EZibbb/NSK-sklad/actions/runs/48028075724. AT-127 manifest build SHA: `d3168bf76f00aefb0ee6b02d6e69aa6352ed7a85`; result `PASS`; reviewerStatus `OWNER_ACCEPTED`; review `{reviewerId: EZibbb, reviewedOn: 2026-12-08, decision: ACCEPTED}`.
- AT-127 artifact `nexora-at127-acceptance-evidence`: ID `16153726154`, size 7111 bytes, SHA-256 `3e0d0fc359a0ea0397816ca3c86e149374c80fdf39cfb541c9e3e52ad6ced0b1`, retained through `2026-12-22T09:20:06Z`. Downloaded archive SHA-256 matched GitHub digest exactly. Independent inspection: five required files, 18/18 assertions passed, 12 sanitized HTTP request records, no Authorization/Cookie/password/token values in request log, reviewer.txt contains `OWNER ACCEPTED` and date-only metadata. Browser artifact ID `16152673808`, SHA-256 `fc1a407ff9e895e08b0938b60deb3ec7c27ae9c967aa3ea670d49e2ffec5f0ac`; SPEC-016 harness artifact ID `16153990481`, SHA-256 `918bab0396f7c855b64806aafa059c09f25ba96d61d8eb82e4bfa72e599ccfd4`.
- PR #32 remains OPEN/unmerged and mergeable. This verification does not authorize merge. `NEXORA-AT-127` is PASS only as a bounded SPEC-015 test row; `AC-CR-SYNC-008` remains NOT_VERIFIED; package `W1-SYNC-AUX-RESOURCE-STATES-01` remains READY_FOR_REVIEW pending explicit merge approval and post-merge CI. No main changes, production data, schema/migrations or deployment.
- Next permitted step: request explicit owner approval to merge PR #32; do not merge without it.

## 5.81. Проверка актуального CI #1331 — 2026-12-08

- По запросу владельца проверен последний PR CI #1331 / run `48028499510`. Run завершился `completed / success` на точном актуальном branch HEAD `bce19716536b2ce7203d3fefd8e90100931bfd52`; workflow URL: https://github.com/EZibbb/NSK-sklad/actions/runs/48028499510.
- Job `Typecheck, tests and build` — SUCCESS. Все шаги SUCCESS: setup, checkout, Node.js, dependency install, Chromium install, TypeScript check, server tests, browser acceptance tests, application build, browser evidence upload, SPEC-016 harness evidence upload и NEXORA-AT-127 evidence upload.
- Artifacts CI #1331: `w1-f-client-session-isolation-playwright`, ID `16153726671`, size 242169 bytes, SHA-256 `d4800951e2d9d4d9bacde468ed651ca72d404698754b727240bb1ba972157cfa`; `nexora-spec016-harness-evidence`, ID `16152918188`, size 7005 bytes, SHA-256 `5db875482a570a9b8a67e2fc2c1472ef7b333881eadaa6e4424ffac65baf4b2a`; `nexora-at127-acceptance-evidence`, ID `16152417516`, size 7097 bytes, SHA-256 `c0b5371da20f892d20b4e405be2d9cc2982798b924fda01655ab2dfbfca0b2be`. All three artifacts are unexpired and retained through 2026-12-22.
- PR #32 remains OPEN / unmerged; PR head equals the CI-tested HEAD `bce19716536b2ce7203d3fefd8e90100931bfd52`; base `main` remains `01b216cf69d4a04dd2506f2747be3dda7394ca46`; GitHub reports `mergeable=true`, `mergeable_state=clean`. No merge was performed.
- Interpretation unchanged: CI green verifies the bounded PR branch only. `NEXORA-AT-127` is PASS only as the bounded SPEC-015 test row; `AC-CR-SYNC-008` remains NOT_VERIFIED; package `W1-SYNC-AUX-RESOURCE-STATES-01` remains READY_FOR_REVIEW until explicit merge approval and post-merge CI. No production data, schema/migrations or deployment touched.
- Следующий разрешённый шаг: получить отдельное явное подтверждение владельца на squash-merge PR #32. Без такого подтверждения PR не объединять и к следующей задаче не переходить.


## 5.82. W1-SYNC-AUX-RESOURCE-STATES-01 — squash merge and post-merge CI #1333 — 2026-12-08

- PR #32 (`W1-SYNC-AUX-RESOURCE-STATES-01`) был объединён владельцем с отдельным явным разрешением методом squash. PR CLOSED / MERGED at `2026-12-08T09:49:26Z`; merge commit `410c84ba7a6ed81bdc35da73cace7d962661be47`. Проверка GitHub подтверждает, что `main` указывает точно на этот SHA.
- Автоматический post-merge CI #1333 / run `48033347969` завершился `completed / success` на точном merge commit. Workflow: https://github.com/EZibbb/NSK-sklad/actions/runs/48033347969. Job `Typecheck, tests and build` — SUCCESS; все шаги SUCCESS: setup, checkout, Node.js, dependency install, Chromium install, TypeScript, server tests, browser acceptance, application build и три evidence uploads (browser, SPEC-016 harness, AT-127). Ручной CI/re-run не запускался.
- Артефакты CI #1333: `w1-f-client-session-isolation-playwright`, ID `16155517478`, SHA-256 `063e637424b8ca5f0d1fe3bce2f30b9a2b4af2f3fca56723a760a7fa3f495428`; `nexora-spec016-harness-evidence`, ID `16155178374`, SHA-256 `5c09d63867b4b3671fe14fec5c03f8f3f843d19b59a37ffa504c8b694486c92f`; `nexora-at127-acceptance-evidence`, ID `16155012487`, SHA-256 `259f603af15f2de898e76421ee5a9b320fd67fc1752f4908cb8bfc034ae64276`. GitHub reports artifacts retained through 2026-12-22. Hashes recorded from GitHub artifact metadata; archives from this run were not independently downloaded/rehashed.
- Package disposition: `W1-SYNC-AUX-RESOURCE-STATES-01 = DONE_VERIFIED` strictly for its owner-approved bounded scope. `NEXORA-AT-127 = PASS` only for the bounded SPEC-015 test row and owner-accepted evidence; this does not promote `AC-CR-SYNC-008`, which remains `NOT_VERIFIED`. No claim of full Wave 1 or MVP completion.
- Unchanged open requirements: `AC-CR-SYNC-003 / NEXORA-AT-122` remains baseline GAP / test design `DESIGN_COMPLETE_BLOCKED`; `AC-CR-SYNC-008` remains `NOT_VERIFIED`. No production data, schema/migrations, deployment or Vercel changes.
- Next Wave 1 step: read-only preparation for `AC-CR-SYNC-003 / NEXORA-AT-122`. Roadmap Wave 1 §6 requires client request-generation/stale-response protection; SPEC-002 requires generation/version or equivalent on every read and rejection of older responses; SPEC-015 AT-122 requires controlled browser response ordering plus isolated fixture evidence. Before implementation, inspect current `main` source paths and determine the smallest bounded scope; explicitly resolve whether current SPEC-016 fixtures can support the full AT-122 gate. No implementation authorization is inferred from this journal update.


## 5.83. Journal CI #1334 and next Wave 1 task correction — 2026-12-08

- Journal commit `9e6adbed3a4ebc56685ec452a17cba2fdcefc026` (blob `0941e07666f05524fcfd144fecc2d0febdc5de8c`) was verified on `main`. Its automatic push workflow CI #1334 / run `48035423333` completed `completed / success` on the exact commit. Workflow: https://github.com/EZibbb/NSK-sklad/actions/runs/48035423333.
- Job `Typecheck, tests and build` and all relevant steps SUCCESS: setup, checkout, Node.js, dependency install, Chromium install, TypeScript, server tests, browser acceptance, application build, browser evidence upload, SPEC-016 harness upload and AT-127 evidence upload. No manual run/re-run was started.
- Artifacts CI #1334: `w1-f-client-session-isolation-playwright`, ID `16155384065`, size 207394 bytes, SHA-256 `0ac568d70b268131b8780fa7b337b136babecb151e278122ed2fd101fdc34147`; `nexora-spec016-harness-evidence`, ID `16155814996`, size 6993 bytes, SHA-256 `80827f8ff27f92f012645820cdd0249002f166a621f0d4a7855eeecfcb4ca16f`; `nexora-at127-acceptance-evidence`, ID `16156019419`, size 7103 bytes, SHA-256 `a05dd135dd7c4c82dfc9f4e620df848f6e2d49f31c9fccfc7d4cea4566b2cfa1`. All unexpired; GitHub retention through `2026-12-22T10:03Z`. Digests are from GitHub artifact metadata; archives were not independently downloaded/rehashed.
- Correction to the proposed next step in §5.82: `AC-CR-SYNC-003 / NEXORA-AT-122` is not an unstarted task. Its bounded snapshot-read request-order package was implemented, tested with two controlled same-session out-of-order browser scenarios, merged in PR #30 and post-merge CI #1262 passed (§5.36–5.40). The full AC remains `NOT_VERIFIED` and AT-122 remains `DESIGN_COMPLETE_BLOCKED` at the full normative level; do not duplicate the completed bounded slice or promote the full criterion.
- Current source review found `src/components/Modals.tsx` `ModalShell` provides `role=dialog` and `aria-modal`, but no initial focus, focus trap, labelled-by relationship to the dialog title, or focus restoration. Escape handling and a labelled close button exist. This is a concrete Wave 1 client-lifecycle gap.
- Next candidate (not yet authorized for implementation): bounded `AC-CR-SYNC-010 / NEXORA-AT-129` shared modal lifecycle package, mapped to Wave 1 roadmap item 5 / Master Specification §7 / SPEC-002 AC-CR-SYNC-010 / SPEC-015 AT-129 / SPEC-016 F-IDENTITY + applicable current-source operational fixtures. Proposed files: `src/components/Modals.tsx`, `e2e/session-isolation.spec.ts`, this journal. Proposed scope: accessible dialog name via `aria-labelledby`; focus heading/first meaningful control on open; contain Tab/Shift+Tab within dialog; preserve Escape and explicit close behavior; restore focus to the invoking control when it remains connected, with safe fallback when it does not; deterministic keyboard-only Playwright positive/negative checks.
- Out of scope for this bounded candidate: redesigning all form submitting behavior (AC-CR-SYNC-005), broad screen-reader certification beyond the tested semantics, unrelated UI changes, dependency upgrades, API/server/schema/migration changes, production data and deployment. Full AC-CR-SYNC-010 remains NOT_VERIFIED until its complete normative and accessibility evidence gates are met. SPEC-016 target-only fixtures must not be fabricated.
- Candidate status: PLANNED / awaiting explicit owner approval for the exact bounded scope above. No branch or application code changes have been made for this candidate. After approval, implement one package, run its tests/CI, record exact evidence, and request separate merge approval.


## 5.84. W1 modal accessibility lifecycle — AT-129 implementation started — 2026-12-08

- Owner explicitly approved the bounded scope in chat on 2026-12-08. Work is limited to the shared current-source `ModalShell` keyboard lifecycle; the full AC-CR-SYNC-010 remains `NOT_VERIFIED`.
- Branch: `work/w1-modal-accessibility-at129`, created from main commit `4eabc3fccd5b7d9bc8c14d24613398b3e753b2eb`.
- Implementation commit: `1cedfe3d7f47c0ee57de6da2be6fc5e42fa87931`; tree `77fd14fd0cd9b7ef1a408a4623cbc9d753e5db74`.
- Changed files and blobs:
  - `src/components/Modals.tsx` — blob `3823bc7ce7b65203a1615b7a629a45fe854778af`; dialog accessible name via `aria-labelledby`, initial heading focus, capture-phase Tab/Shift+Tab containment and escape recovery, existing Escape close behavior retained, focus restoration only when invoking element remains connected.
  - `e2e/session-isolation.spec.ts` — blob `da306c68104739a7b3338f672d099fa6a75dea6f`; two Playwright scenarios for named dialog/initial focus/focus containment/Escape+focus return and explicit close when trigger has been detached.
- PR #33 opened: https://github.com/EZibbb/NSK-sklad/pull/33. PR is OPEN and NOT MERGED. Separate owner approval is required before merge.
- Traceability: Wave 1 roadmap item 5 → Master Specification §7 → SPEC-002 AC-CR-SYNC-010 → SPEC-015 NEXORA-AT-129 → SPEC-016 synthetic current-source fixture boundary.
- Out of scope unchanged: broad screen-reader certification, AC-CR-SYNC-005 submitting redesign, target-only fixture fabrication, API/server/schema/migration changes, production data and deployment. This bounded browser/UI slice is not the complete AT-129 canonical execution; no acceptance promotion is authorized.
- At journal update time, PR CI had not yet appeared in the Actions run list. No manual workflow dispatch or rerun was initiated. Next step: inspect the PR's automatically triggered CI and fix only evidence-backed failures within the approved scope.
- Status: `IN_PROGRESS`; do not merge until separate explicit owner approval.


## 5.85. AT-129 PR CI evidence and bounded package ready for review — 2026-12-08

- First PR attempt CI #1336 / run `48037051118` failed at TypeScript because the Playwright `toHaveAttribute` matcher was passed a nullable string as its options argument. The exact diagnostic was `e2e/session-isolation.spec.ts(761,61): TS2769`. This was a test assertion typing issue, not an application behavior failure.
- Corrective commit `9f70e23bb94619a1e9a4845b1ee8ff8e0bacff1b` changed the assertion to compare the fetched `aria-labelledby` value with the heading ID using `expect(...).toBe(...)`. Updated test blob: `1c8971b7bd4c8ba397586cef4b396cd0793a67ef`.
- PR #33 current head: `9f70e23bb94619a1e9a4845b1ee8ff8e0bacff1b`. PR CI #1338 / run `48037213733` completed `success` on this exact head: https://github.com/EZibbb/NSK-sklad/actions/runs/48037213733.
- CI #1338 job `Typecheck, tests and build`: every step SUCCESS — TypeScript, server tests, browser acceptance, build and all three evidence uploads. Server test log: 133 tests passed. Browser log: 14/14 Playwright tests passed, including:
  - `AT-129: dialog is named, receives initial focus, traps keyboard focus and restores its trigger`;
  - `AT-129: explicit close works when the invoking control is no longer connected`.
- CI #1338 artifacts (downloaded; ZIP SHA-256 independently recalculated and matched GitHub artifact metadata):
  - `w1-f-client-session-isolation-playwright`, ID `16157046371`, size 215598 bytes, SHA-256 `71f2de1200e73db11337e5f4f01a6cc850657eeaa117c52f32544b1e2875fa61`.
  - `nexora-spec016-harness-evidence`, ID `16155534061`, size 6998 bytes, SHA-256 `d34bd2f975334aa374b7b233e726915898e0b504f8b3449b42bfaa117ab377da`.
  - `nexora-at127-acceptance-evidence`, ID `16156043351`, size 7099 bytes, SHA-256 `6430b1e19d75df04232e4c808e447a0b7f591f2cc2e611a988fb08864970047e`.
  - Artifacts retained through `2026-12-22T10:13:39Z`. Playwright artifact contains the HTML report; exact AT-129 test outcomes are additionally confirmed from the completed workflow job log.
- The journal update commit `6b267143e62dd0226f6d3a8937ae80dc53fdee33` also passed automatic CI #1337 / run `48037098307` on that exact main commit. All steps SUCCESS. No manual dispatch or rerun was used.
- PR #33 remains OPEN / NOT MERGED and mergeable. Current PR diff is limited to `src/components/Modals.tsx` and `e2e/session-isolation.spec.ts`. PR branch is two commits ahead and one journal-only commit behind main; merge base remains `4eabc3fccd5b7d9bc8c14d24613398b3e753b2eb`, with no merge conflict reported. No merge action was taken.
- Traceability remains Wave 1 roadmap item 5 → Master Specification §7 → AC-CR-SYNC-010 → SPEC-015 NEXORA-AT-129 → SPEC-016 fixture boundary. This verifies only the approved bounded shared ModalShell keyboard slice. Full AC-CR-SYNC-010 remains `NOT_VERIFIED`; canonical AT-129 remains `DESIGN_COMPLETE_BLOCKED` pending full SPEC-016 fixture and reviewer gates. Do not mark Wave 1 or MVP complete.
- Status: `READY_FOR_REVIEW`. Next step: request separate explicit owner decision to merge PR #33; do not merge autonomously.


## 5.86. W1 modal accessibility lifecycle — PR #33 merge and post-merge CI #1340 — 2026-12-08

- Владелец отдельно и явно разрешил squash-merge PR #33 (W1-MODAL-ACCESSIBILITY-AT129). PR #33 CLOSED / MERGED; main указывает на точный merge commit 16a9a086f1e52825d08707adeb9f473afb791eee. Изменения ограничены src/components/Modals.tsx и e2e/session-isolation.spec.ts; implementation head до merge: 9f70e23bb94619a1e9a4845b1ee8ff8e0bacff1b.
- Автоматический post-merge CI #1340 / run 48038757520 завершился completed / success на точном merge SHA выше: https://github.com/EZibbb/NSK-sklad/actions/runs/48038757520. Ручной dispatch/re-run не выполнялся. Job Typecheck, tests and build — SUCCESS; все шаги SUCCESS: setup, checkout, Node.js, dependency install, Chromium install, TypeScript check, server tests, browser acceptance tests, application build, browser evidence upload, SPEC-016 harness upload и NEXORA-AT-127 evidence upload.
- Два AT-129 Playwright сценария были пройдены в PR CI #1338 на точном исправленном PR HEAD: dialog accessible name + initial focus + keyboard focus containment + Escape/focus restore; explicit close при отсоединённом trigger. Post-merge CI #1340 повторно прошёл полный browser acceptance suite. Это подтверждает только bounded shared ModalShell keyboard lifecycle.
- Артефакты CI #1340, digest из GitHub artifact metadata (архивы этой проверки не скачивались и digest независимо не пересчитывался):
  - w1-f-client-session-isolation-playwright, ID 16157093488, size 209764 bytes, SHA-256 245a487da49bffa7851607789819a7d9f9d538b9b17be9f3e0eded3318d20a38, retained through 2026-12-22T10:22:40Z.
  - nexora-spec016-harness-evidence, ID 16157776933, size 6990 bytes, SHA-256 f7ee4a3f434f9cc8d18851b41e5b47bcce08f9d5057423636b024c0b9f44289c, retained through 2026-12-22T10:22:42Z.
  - nexora-at127-acceptance-evidence, ID 16157452855, size 7090 bytes, SHA-256 4753ec64fc7428a45c97c5f0a16559ec23572226173a9a00dff736cd1457e696, retained through 2026-12-22T10:22:43Z.
- Package disposition: W1-MODAL-ACCESSIBILITY-AT129 = DONE_VERIFIED strictly for the owner-approved bounded current-source UI/keyboard lifecycle package. This does not promote full AC-CR-SYNC-010, which remains NOT_VERIFIED; canonical NEXORA-AT-129 remains DESIGN_COMPLETE_BLOCKED pending its full normative fixture, test and reviewer gates. Do not claim complete AC, Wave 1 or MVP.
- No API/server/schema/migration changes, production data changes, deployment or Vercel actions. No scope expansion. PR #33 merge approval was specific to this PR and does not authorize another merge.
- Следующий шаг: read-only reconciliation of remaining Wave 1 roadmap candidates against current main, Master Specification, exact AC IDs, SPEC-015 and SPEC-016. Select one next bounded candidate only after confirming dependencies and fixture readiness; do not begin implementation or infer owner approval from this merge.


## 5.87. Проверка journal CI #1341 и выбор следующего bounded Wave 1 candidate — 2026-12-08

- Автоматический CI #1341 / run 48044254783 завершился `completed / success` на точном journal commit `cac2c7910bdce19d5da95197b87881ff39d5f5ac`: https://github.com/EZibbb/NSK-sklad/actions/runs/48044254783. Все шаги SUCCESS: setup, checkout, Node.js, dependency install, Chromium, TypeScript, server tests, browser acceptance, build и три evidence uploads. Ручной dispatch/re-run не запускался.
- Journal commit #1341 записал §5.86 и обновил верхнее резюме; journal blob `b90f9a2961cb57ec370bb1e8b138bec9fa1eec28` был повторно получен из main; проверены наличие §5.86, merge SHA и отсутствие прежнего ложного статуса PR #33 OPEN.
- Выполнена read-only сверка roadmap Wave 1 item 5 / Master Specification §7 / SPEC-002 / SPEC-015 / SPEC-016 и актуальных исходников после merge PR #33. Выбран следующий кандидат: `AC-CR-SYNC-011` / `NEXORA-AT-130` — feedback and clipboard lifecycle. Это выбор для подготовки bounded package, не начало реализации.
- Основание в текущем коде: `src/components/CatalogView.tsx` blob `4a5afd9a1db19b63b6f990e21b083e48f59800f6`, lines 321–325: `navigator.clipboard?.writeText(product.sku).catch(() => undefined)` не ожидается, ошибка подавляется, а `copiedId` выставляется немедленно; временный таймер не очищается при unmount. Поэтому UI может сообщить об успешном копировании при отказе или отсутствии Clipboard API.
- Дополнительный notification lifecycle gap: `src/App.tsx` blob `a25375684c14d8fa6bca3e80d3aed4b636c302c3`, lines 78, 103–111, 125, 161, 945–953: общий toast хранит только строку; каждый вызов запускает независимый `setTimeout`, который сравнивает только текст. Старый таймер способен очистить более новое уведомление с тем же текстом; timer handle не сохраняется и cleanup при unmount не выполняется. Общая поверхность toast используется для многих действий, поэтому bounded change должен явно определить, насколько lifecycle охватывается без превращения пакета в общий redesign уведомлений.
- Нормативная трассировка: Wave 1 item 5 → Master Specification §7 (API/synchronization/client behavior) → SPEC-002 `AC-CR-SYNC-011` (NOT_VERIFIED; clipboard success only after confirmed browser operation; honest failure/fallback; unique notification identity; timeout/listener cleanup) → SPEC-015 `NEXORA-AT-130` → SPEC-016 current-source synthetic identity/product fixture boundary.
- SPEC-015 v0.3 currently has owner approval **only for NEXORA-AT-127**. Its AT-130 row remains `DESIGN_COMPLETE_BLOCKED`; prior approval cannot be generalized to AT-130. SPEC-016 is a fixture blueprint and does not authorize implementation/execution of this test row. No AT-130 code, test, SPEC-015 row or fixture document has been modified.
- Proposed bounded package for separate owner approval: `W1-SYNC-CLIPBOARD-FEEDBACK-AT130`; files `src/components/CatalogView.tsx`, `src/App.tsx`, `e2e/session-isolation.spec.ts`, and this journal. Verify clipboard success only after promise resolution; absent/rejected clipboard must show truthful accessible failure and a safe manual-copy fallback without claiming success; notification identity must distinguish consecutive identical messages and ensure obsolete timers cannot clear the latest notification; timer cleanup on replacement/session reset/unmount must be deterministic. Add focused Playwright cases for success, rejection/unavailable API, repeated identical notifications and lifecycle cleanup using synthetic fixture data. No API/server/schema/migration, business-data, production-data, deployment or Vercel changes.
- Out of scope: general redesign of all notifications, broad WCAG certification, unrelated clipboard surfaces, global API/error-contract redesign, target-only fixtures, and changes to other ACs. Full `AC-CR-SYNC-011` remains `NOT_VERIFIED` unless every normative rule is verified; a bounded UI slice alone must not promote it.
- Candidate status: `PLANNED` / awaiting separate explicit owner approval for the exact bounded implementation scope **and** AT-130-specific SPEC-015 execution gate. No implementation branch or code change has been created. Next action: obtain the owner's decision on this exact package; if not approved, remain read-only and do not alter SPEC-015 or code.


## 5.88. W1-SYNC-CLIPBOARD-FEEDBACK-AT130 — owner approval, SPEC-015 v0.4 and implementation start — 2026-12-08

- Владелец явно подтвердил точный bounded пакет `W1-SYNC-CLIPBOARD-FEEDBACK-AT130`, включая отдельную подготовку SPEC-015 для `NEXORA-AT-130`, реализацию и Playwright-проверки. Это не разрешение на merge PR, deployment, production data, миграции, API/server/schema изменения или соседние AC.
- Перед началом повторно прочитаны обязательный регламент (blob `c3c85dd74634c02a5d0f9e806e484011010f44d6`), текущий журнал, AC-CR-SYNC-011, SPEC-015 v0.3, SPEC-016 v0.2 и состояние CI #1342. CI #1342 / run `48044973204` завершился SUCCESS на commit `3482adca2d0668938c028753fcbbf8b81c3fedae`; все 25 job steps SUCCESS, включая TypeScript, server tests, Playwright, build и три evidence uploads. Ручной rerun не выполнялся.
- Рабочая ветка создана от актуального main commit `3482adca2d0668938c028753fcbbf8b81c3fedae`: `work/w1-sync-clipboard-feedback-at130`. PR #34 открыт; merge не выполнялся и не разрешён.
- SPEC-015 обновлён до v0.4: владелец отдельно разрешил bounded AT-130 scope; профиль конкретизирует Playwright Chromium runner, пять сценариев, синтетические F-IDENTITY/F-PRODUCT fixture IDs, управляемые clipboard promises/fake clock и browser-only evidence boundary. AT-130 row `RUNNING` до прохождения тестов; это не меняет `AC-CR-SYNC-011` (`NOT_VERIFIED`) и не открывает другие test rows. SPEC-016 v0.2 не менялся.
- Кодовый scope ограничен `src/components/CatalogView.tsx`, `src/App.tsx`, `e2e/session-isolation.spec.ts`, SPEC-015 и настоящим журналом. Каталог: подтверждать успех только после resolve `navigator.clipboard.writeText`; reject/отсутствие API показывать как generic accessible failure и selectable manual-copy input; request generation и timeout cleanup защищают от устаревших async результатов/unmount. App toast: уникальная монотонная notification identity, один активный timer, старый timer не очищает новую идентичную строку, cleanup при session reset и unmount. Тестовый Actor A/product overlay использует синтетический `PRD-A` SKU `NX-DEMO-001`; clipboard promises и clock полностью контролируются Playwright.
- Out of scope: другие copy surfaces, redesign всех notifications, API/HTTP/DB business behavior, broad WCAG certification, target-only fixtures, all other ACs, migrations, production data, deployment/Vercel. Full AC-CR-SYNC-011 remains `NOT_VERIFIED`.
- CI #1343 / run `48046006645` on implementation commit `d3b0abaa43867069a705b8a90ecde8a40a658829` completed FAILURE: TypeScript SUCCESS; server tests SUCCESS; browser suite 17 passed / 2 failed; build skipped due browser failure. The two failures were both test-side waits for a browser `download` event while the application export flow completed via its internal blob/link path; they did not identify a product assertion failure. Artifact `w1-f-client-session-isolation-playwright` ID `16161865932`, size 4,226,886 bytes, SHA-256 `485e23e1f77cd22a5d7ecb863b177324ca4c3a0cc247b638eba3ff16cc0d4d72` contains screenshots/traces. Fix: assert the export success toast directly instead of waiting for an unrelated browser download event; make the clipboard success test hold the promise pending and assert that success is absent until explicit resolution.
- CI #1344 / run `48046614557` on PR merge head `0aa3bb53b6f2096ad3c5c8f81ea17b12bbdd637a` completed FAILURE: TypeScript SUCCESS; server tests SUCCESS; browser suite 17 passed / 2 failed; build skipped. All three clipboard scenarios passed. The two toast scenarios waited for success notification while the deterministic CSV mock's file route was deliberately held at `exportGate`; the test had not awaited `exportStarted` and called `releaseExport`. Fix: return the mock controls from `openCatalog`, await `exportStarted`, release the gate, and await `exportFinished` before asserting toast lifecycle. This is a test harness synchronization correction; no assertion or product requirement is weakened.
- CI #1345 / run `48047142285` завершился `completed / success` на implementation commit `d6f4f04943735e839d2e0c48515b93b21c520de1`: TypeScript SUCCESS; server tests SUCCESS; browser suite 19/19 SUCCESS; production build SUCCESS; all three artifact uploads SUCCESS; cleanup steps SUCCESS. Все пять AT-130 assertions зелёные: clipboard resolve only then success; reject fallback; absent API fallback; repeated identical toast timer replacement/expiry; session reset clears timer.
- Документационный commit `c1e1d3821bb0f2be7eb1a6970ca45e9974325fb3` обновил SPEC-015 v0.4: AT-130 row `READY` (не PASS). PR CI #1346 / run `48047583600` прошёл `completed / success` на точном commit `c1e1d3821bb0f2be7eb1a6970ca45e9974325fb3`; TypeScript, server tests, Playwright 19/19, build, все uploads и cleanup — SUCCESS. Это подтверждает итоговую редакцию SPEC-015 и повторно запускает весь браузерный suite. PR #34 открыт, base main `3482adca2d0668938c028753fcbbf8b81c3fedae`; merge не выполнялся.
- CI #1343 и #1344 были неуспешны из-за двух последовательных тест-harness ошибок (ожидание download event, затем неосвобождённый exportGate); обе исправлены без ослабления product assertions. Исторические результаты оставлены в CI и не переименовываются.
- GitHub artifact metadata (digest не пересчитывался независимой загрузкой): browser artifact `w1-f-client-session-isolation-playwright`, ID `16160949709`, 226717 bytes, SHA-256 `a957b7565cb58ea497fb85134f59f7e1a78bf83eb7dcef1f9c9f057c262f80fc`, expires 2026-12-22T11:12:17Z; SPEC-016 harness ID `16161930733`, SHA-256 `3d8b97d771d162dd73c5e05eb71eb8864e041fa1f0f39e9f0c0d1e7464ed6e17`; companion AT-127 artifact ID `16162235363`, SHA-256 `572995c2737f4c31ff4c6b4697ffc7e022a0bfcc3f9d38ae06258287f8cc820b` (not an AT-127 rerun for this task).
- SPEC-015 AT-130 row moved from `RUNNING` to `READY` only after green CI #1345. It is not `PASS`: owner/reviewer acceptance remains separate. `AC-CR-SYNC-011` stays `NOT_VERIFIED`.
- Current task status: `READY_FOR_REVIEW`; Definition of Done for the owner-approved bounded package is met. Owner merge approval remains separate and is not inferred.

- 


## 5.89. W1-SYNC-CLIPBOARD-FEEDBACK-AT130 — PR #34 merge и post-merge CI #1348 — 2026-12-08

- Владелец отдельно разрешил squash-merge PR #34. PR #34 CLOSED / MERGED; `main` указывает на точный merge commit `ce196513e43e4843d8fdc8acff0663c823e0b331`. Изменения bounded package перечислены в §5.88; scope PR #34 — пять файлов, без API/server/schema/migration, production data или deployment изменений.
- Автоматический post-merge CI #1348 / run `48050288427` завершился `completed / success` на точном merge SHA выше: https://github.com/EZibbb/NSK-sklad/actions/runs/48050288427. Ручной dispatch/re-run не выполнялся. Единственный job `Typecheck, tests and build` и все шаги SUCCESS: setup, checkout, Node.js, dependency install, Chromium install, TypeScript check, server tests, browser acceptance, build и три evidence uploads.
- Browser acceptance: `19 passed`. Включены все пять bounded AT-130 сценариев: success только после resolve clipboard promise; rejected Clipboard API → безопасный manual-copy fallback без ложного success; unavailable Clipboard API → fallback; устаревший timer не закрывает новое идентичное toast; session reset очищает активный notification timer. Также повторно прошли ранее включённые browser acceptance сценарии. Build завершился успешно; Vite выдал предупреждение о native configLoader/`__dirname` и Node deprecation warnings, но они не повлияли на результат.
- Артефакты CI #1348 (SHA-256 из GitHub Actions upload log и artifact metadata; совпадают; архивы не скачивались и независимый повторный hash не выполнялся):
  - `w1-f-client-session-isolation-playwright`, ID `16163181433`, size 213654 bytes, SHA-256 `39ed9f02f0a941efd4ddd0df430ade1543f0a169a81e61c58ad21f4b792eedd0`, retained through `2026-12-22T11:31:27Z`.
  - `nexora-spec016-harness-evidence`, ID `16162838971`, size 7013 bytes, SHA-256 `e8e34df28c0610e75c3e048152695c1f74e2efab00fb61e6b79a75f1e27e1ed8`, retained through `2026-12-22T11:31:29Z`.
  - `nexora-at127-acceptance-evidence`, ID `16162307833`, size 7102 bytes, SHA-256 `1d28ecb3e22ef751ad784205d7be7f59b302e905b3ee645e367c30eb5de5c96e`, retained through `2026-12-22T11:31:31Z`. This companion artifact is not an AT-127 rerun or promotion.
- Package disposition: `W1-SYNC-CLIPBOARD-FEEDBACK-AT130 = DONE_VERIFIED` strictly for the owner-approved bounded implementation and its five browser scenarios. SPEC-015 v0.4 AT-130 row remains `READY`, not `PASS`; separate reviewer/owner acceptance remains outstanding. Full `AC-CR-SYNC-011` remains `NOT_VERIFIED`. No claim is made that Wave 1 or MVP is complete.
- No production access/data, deployment or Vercel actions. No manual CI run was opened. Next step: read-only Wave 1 reconciliation against the current roadmap, Master Specification, exact ACs, SPEC-015 and SPEC-016; select one next bounded candidate and request its separate approval before implementation.


## 5.90. Проверка CI #1349 и read-only сверка следующего Wave 1 кандидата — 2026-12-08

- Автоматический CI #1349 / run 48050942445 завершился `completed / success` на точном main commit `2d42b0e481c246f5886dfa99570a6a418e3ed04e`: https://github.com/EZibbb/NSK-sklad/actions/runs/48050942445. Main ref проверен и указывает на этот commit. Все шаги единственного job `Typecheck, tests and build` SUCCESS: TypeScript, server tests, browser acceptance, build и три evidence uploads. Ручной dispatch/re-run не выполнялся.
- Выполнена read-only сверка обязательного регламента, текущего журнала, Wave 1 roadmap, Master Specification §7, AC-CR-SYNC-012, SPEC-015 NEXORA-AT-131 и SPEC-016. Сверка не меняла исходный код, тесты, AC, SPEC-015 или SPEC-016.
- Следующий roadmap-кандидат после bounded AC-CR-SYNC-011 / AT-130 — `AC-CR-SYNC-012` / `NEXORA-AT-131`, «Единый контракт экранных состояний». Точное требование: согласованные loading/empty/error/success states; блокировка повторной идентичной операции пока она выполняется; retry только при безопасном/известном состоянии; отсутствие автоматического повтора mutation с неизвестным outcome; E2E-проверка disabled submit, retry и переходов состояний. Негативный сценарий отдельно требует доказать корректное частичное состояние при отказе одного resource и успехе другого, без бесконечной загрузки, маскировки ошибки пустым списком или показа чужих stale data.
- Трассировка: Wave 1 item 5 (request-generation/stale-response protection, resource-specific loading/error states, mutation outcome reconciliation) → Master Specification §7 → SPEC-002 AC-CR-SYNC-012 (NOT_VERIFIED) → SPEC-015 NEXORA-AT-131 (DESIGN_COMPLETE_BLOCKED) → SPEC-016 F-IDENTITY/F-COMMERCIAL/F-STOCK/F-TRANSFER/F-RESERVATION.
- Проверка дублирования: существующий bounded AT-127 в `e2e/session-isolation.spec.ts` (blob `b718bf76aff7abdd7c201156750a3563ca16ba62`, lines 589–702) уже проверяет для шести выбранных ресурсов loading, safe error, retry, empty/populated outcomes и параллельные состояния FX/transit и actors/ledger. Поэтому следующий пакет не должен повторять эти assertions или выдавать AT-127 за полную проверку AC-CR-SYNC-012.
- Текущее покрытие AT-127 не доказывает полный AC-CR-SYNC-012: не закрыты все основные экраны/операции, disabled-submit/repeated identical mutation contract, безопасный retry при unknown mutation outcome и полный stale-data/partial-resource matrix. Наличие общих loading/error состояний в `src/App.tsx` и UI-компонентах также не является доказательством выполнения AC.
- Блокирующее ограничение fixtures: SPEC-016 v0.2 прямо запрещает фабриковать target-only коммерческие и расширенные складские сущности как persisted current-source records. Между тем общий SPEC-015 row AT-131 ссылается на F-COMMERCIAL, F-STOCK, F-TRANSFER и F-RESERVATION и требует Browser E2E + HTTP integration. До реализации необходимо определить точные current-source сценарии/экраны, проверить каждую сущность/поле по реальной схеме и отделить `NOT_APPLICABLE_TO_CURRENT_BASELINE` от target acceptance. Нельзя молча урезать нормативный AC или подменять отсутствующие сущности mock-данными в DB acceptance.
- Вывод: `NEXORA-AT-131` выбран как следующий кандидат для подготовки bounded package, но **не готов к реализации** в текущем общем виде. Предварительный допустимый путь — сначала составить адресный crosswalk существующих экранов и already-covered AT-127 assertions, затем предложить отдельный owner-approved bounded slice с конкретными файлами, положительными/отрицательными сценариями, fixture boundary и Definition of Done. Full AC-CR-SYNC-012 остаётся `NOT_VERIFIED`; AT-131 остаётся `DESIGN_COMPLETE_BLOCKED`. Ни код, ни SPEC-015, ни SPEC-016 не изменялись.
- Следующий разрешённый шаг: подготовить read-only crosswalk и предложение точного bounded scope для AT-131; запросить отдельное подтверждение владельца до любых изменений тестов, SPEC-015 или кода. Не переходить к AT-132 и не объявлять Wave 1/MVP завершёнными.


## 5.91. Переход на крупные функциональные пакеты и консолидация Wave 1 — 2026-12-08

**Task:** `W1-CONSOLIDATION-01`  
**Статус:** IN_PROGRESS — регламент обновлён; единый read-only crosswalk и итоговая группировка Wave 1 выполняются.

### Решение владельца и изменение процесса

- Владелец явно поручил закрепить укрупнённое планирование и продолжить работу, отдельно указав не отходить от утверждённого плана и сократить количество промежуточных согласований.
- В `docs/PROJECT_WORK_PROTOCOL.md` добавлен раздел 4.1 «Крупные функциональные пакеты — обязательная единица планирования». Commit `3b7ecd0525fa24af350067058d8378a95f090d09`; blob SHA `b40bd78a91cb73b6fde7727e8fee282ee220b3e6`.
- Новое правило: связанные AC/AT/fixtures/код/доказательства объединяются в один пакет, если у них общие границы и DoD. Внутренние исправления и проверки не требуют отдельного цикла согласования. Не объединять несвязанные требования, не повторять закрытые bounded-пакеты и не ослаблять критерии.
- Владелец не должен подтверждать каждый внутренний шаг. Исполнитель самостоятельно ведёт безопасную последовательность в утверждённом scope; отдельное решение запрашивается только при изменении требований/scope, существенном миграционном или необратимом риске, production/real data/deployment, секретах, незакрытых security/legal/operations decisions и merge PR.

### Основание и сохранение исходного плана

- Канонический Wave 1 scope не меняется: AC-CR-ACL-001–012; AC-CR-SEC-001–010; AC-CR-SYNC-001–013; AC-CR-AUDIT-001–003; prerequisites AC-CR-OPS-006, OPS-008, OPS-011. См. unified roadmap Wave 1 и Master Specification §§5, 7, 8, 12, 13, 16, 17.
- Существующая декомпозиция W1-A…W1-F из §5.2 сохраняется. Это шесть workstreams, а не обещание шести PR и не новые Wave/AC. W1-A foundation и уже закрытые bounded пакеты учитываются как существующие результаты; повторная реализация допускается только при найденном конкретном gap.
- Предварительная укрупнённая группировка:
  1. **W1-A — Identity / tenant / ownership foundation + shared runtime prerequisites.** Сверить остаточные AC и prerequisites OPS-006/008/011; сохранить DONE_VERIFIED для уже закрытых W1-ID-FOUNDATION-01 и W1-TENANT-DATA-01 только в их bounded scope.
  2. **W1-B — End-to-end ACL enforcement.** Объединить оставшуюся проверку AC-ACL-001–012 в единую role × action × field × tenant × ownership × warehouse matrix, включая list/detail/search/count/facets/export/download и direct API. Не дублировать уже закрытые warehouse-grants, projections, CSV export и FX-history slices.
  3. **W1-C — API / command guarantees.** Единый пакет для недостающих общих command guarantees: strict schema, operationId/payload hash, durable idempotency, expectedVersion/If-Match, conflict/reconciliation, request/error contract. Увязать с соответствующими SYNC AC и доменными мутациями, не переносить stock-domain реализацию из Wave 3 без нужды.
  4. **W1-D — Audit attribution / integrity / retention / export.** Свести AC-AUDIT-001–003 и связанные actor-attribution assertions; tamper-evidence и retention остаются gated соответствующими NS-025/NS-048 decisions.
  5. **W1-E — Security / sessions / impersonation / offboarding.** Свести AC-SEC-001–010 и связанные ACL session/impersonation/offboarding требования; transport/CSRF и impersonation-return не додумывать при открытых NS-233/NS-473.
  6. **W1-F — Client synchronization / browser lifecycle / bootstrap.** Свести оставшиеся AC-SYNC-001–013 в единый crosswalk с разделением server-command и client-state ответственности; учесть AT-131 и AT-146 как внутренние test work items, не отдельные пользовательские этапы. Не повторять уже доказанные bounded AT-122/127/129/130 сценарии.
- Указанная группировка предварительная до завершения crosswalk. Если точные AC или зависимости требуют раздельных release gates, внутри workstream допустимы отдельные пакеты; количество PR заранее не фиксируется. Это не меняет порядок Wave 0 → Wave 1 → последующие Wave и не закрывает ни один AC автоматически.

### Единый Definition of Done для крупного пакета

1. Все включённые AC-ID и их положительные/отрицательные условия перечислены; out-of-scope и target-only fixture boundaries указаны явно.
2. Существующие закрытые bounded-пакеты и тесты учтены; дублирующие assertions исключены без потери нормативного покрытия.
3. Реализация и enforcement выполнены на требуемом серверном/DB/browser слое; hidden UI controls не считаются ACL enforcement.
4. Все относящиеся тесты пройдены; CI зелёный на точном итоговом commit; нет ослабления тестов или требований.
5. Сохранены evidence artifacts, SHA, reviewer/owner disposition где требуется; обновлены SPEC-015/AC statuses только при наличии полного доказательства.
6. Пакет и его остаточные риски записаны в этом журнале; AC/Wave не объявляются закрытыми сверх реально доказанного scope.

### Текущая последовательность

1. Завершить один read-only crosswalk по всему Wave 1: все AC → SPEC-015 AT → SPEC-016 fixture → существующие merged commits/tests → зависимости/внешние решения → остающийся gap.
2. Сформировать финальную очередь крупных пакетов и выбрать первый по критическому пути, а не по номеру следующего AT.
3. После фиксации очереди вести один основной пакет за раз; внутренние тесты/исправления/CI retries выполнять в рамках него без повторных запросов владельцу.
4. Merge PR по-прежнему требует отдельного явного разрешения. Production/deployment/Vercel и реальные данные не входят в эту работу.

### Проверки и ограничения

- Перед изменением прочитаны текущие версии обязательного регламента, журнала, Master Specification, roadmap, SPEC-002, SPEC-015, SPEC-016 и audit baseline CSV. Источники не заменяются этим планом.
- Read-only сверка подтвердила, что AT-131 не является отдельной самостоятельной целью и не последним пунктом Wave 1; в SPEC-015 также есть AT-132–146 и связанные AC. Но общее число будущих PR/пакетов не вычисляется простым подсчётом AT.
- Никакой код, миграции, тесты, SPEC-002, SPEC-015 или SPEC-016 этим изменением не затрагивались. Ни один AC не повышен в статусе. Wave 1 и MVP остаются незавершёнными.
- Протокол commit `3b7ecd0525fa24af350067058d8378a95f090d09` автоматически инициировал обычный CI push; ручной dispatch/re-run не выполнялся. Результат CI будет записан после проверки существующего запуска.

**Следующий разрешённый шаг:** закончить read-only crosswalk Wave 1 и закрепить итоговую очередь пакетов в этом журнале; после этого сразу начать первый безопасный пакет по плану без согласования каждого внутреннего действия.


## 5.92. Консолидированный Wave 1 crosswalk — точный объём и пять крупных пакетов — 2026-12-08

**Task:** `W1-CONSOLIDATION-01`  
**Статус:** IN_PROGRESS — первичная трассировка AC → AT → fixtures → текущие evidence выполнена; остаётся уточнить межпакетные зависимости и финальный порядок.

### Точный объём Wave 1 по каноническим источникам

- Wave 1 содержит **41 критерия**: ACL 12, SEC 10, SYNC 13, AUDIT 3 и общие OPS prerequisites 3 (AC-CR-OPS-006, OPS-008, OPS-011). Это ровно scope unified roadmap Wave 1; другие OPS критерии (backup/restore/topology/recovery) не добавляются сюда автоматически.
- В SPEC-015 этим критериям соответствуют 41 test row:
  - ACL: NEXORA-AT-084–095 (12);
  - OPS: NEXORA-AT-113, AT-115, AT-118 (3);
  - SYNC: NEXORA-AT-120–131 и AT-146 (13);
  - SEC: NEXORA-AT-132–141 (10);
  - AUDIT: NEXORA-AT-142–144 (3).
- В audit baseline CSV эти 41 строки сейчас классифицированы как 18 GAP и 23 PARTIAL. Это статическая классификация baseline, не runtime conformance. В SPEC-015: AT-127 = PASS только для bounded AC-CR-SYNC-008 evidence; AT-130 = READY, не PASS; остальные перечисленные строки = DESIGN_COMPLETE_BLOCKED. Ни один из этих статусов сам по себе не закрывает полный AC.
- В рамках Wave 1 остаются обязательными все 41 AC; закрытые bounded slices повторно не реализуются. AT-145 (AC-CR-PRD-011) относится к Wave 2 и исключён. AT-108–112/114/116/117/119 относятся к другим OPS criteria и не расширяют Wave 1 scope.

### Пять крупных execution bundles вместо 41 отдельных задач

| Пакет | Включённые AC / AT | Смысл и границы |
|---|---|---|
| **W1-P1 PLATFORM / RUNTIME + MIGRATION GATE** | OPS-006 / AT-113; OPS-008 / AT-115 | Единый runtime/build/release contract и безопасный migration/upgrade contract. Production command, fail-closed startup, typed environment validation, migration concurrency and fail-closed recovery. Не менять package identity без release identity approval; не подключать production DB. |
| **W1-P2 ACL / DATA ACCESS MATRIX** | ACL-001–012 / AT-084–095 | Единая сквозная матрица role × action × field × tenant × ownership × warehouse для API, list/detail/search/count/facets/export/download и mutations. Уже закрытые bounded warehouse-grant/projection/CSV/FX slices повторно использовать как evidence. |
| **W1-P3 API COMMANDS + CLIENT SYNCHRONIZATION** | SYNC-001–013 / AT-120–131, AT-146 | Один интегрированный контракт mutation/refresh, freshness, request/session generations, submitting, unknown outcome, conflict reconciliation, API errors, screen states и bounded bootstrap. Внутри пакета разделять server command и browser client tracks, но не превращать каждый AT в отдельный owner-facing этап. AT-127 evidence переиспользовать без повторного прогона; AT-130 READY не повышать до PASS без отдельного reviewer evidence; AT-122/129 bounded evidence не выдавать за полный AC. |
| **W1-P4 SECURITY / SESSION / NETWORK BOUNDARY** | SEC-001–010 / AT-132–141 + OPS-011 / AT-118; связанные session/impersonation/offboarding условия ACL-004/009/011 координировать с P2 | Единый browser/server security gate: untrusted content, browser storage, session/CSRF, state reset, headers/CSP, URL, file/export security, dependency scanning, ingress/bootstrap/abuse controls и production-like acceptance. NS-210 rate/payload budgets и NS-218 topology/TLS/proxy decisions не выдумывать; production-like части требуют утверждённой среды. |
| **W1-P5 AUDIT INTEGRITY / RETENTION / EXPORT** | AUDIT-001–003 / AT-142–144; actor attribution ACL-008 координировать с P2 | Сквозной actor-attributed append-only audit, independent integrity verification, retention/legal hold и complete export. NS-025/NS-048 и custodian/key/retention decisions являются реальными блокерами; нельзя заявлять tamper-evidence по обычному ledger. |

- Пять пакетов — укрупнённые execution bundles, а не обещание ровно пяти PR. После уточнения зависимостей OPS-011/AT-118 перенесён из runtime/migration bundle в security/network bundle: P1 содержит 2 AC, P4 — 11 AC. PR дробится только если независимые зависимости, архитектурные границы или обязательные внешние approval gates требуют отдельного выпуска. Внутри каждого пакета все AT остаются тестовыми подпунктами.
- Существующие W1-A…W1-F из §5.2 не переименовываются и не удаляются. Эти пять bundles — способ выполнить остаток их scope крупными результатами; W1-ID-FOUNDATION-01 и W1-TENANT-DATA-01 остаются DONE_VERIFIED в bounded scope.

### Зависимости и правила недопущения искусственных блокировок

1. W1-P1 проверяется первым как общий runtime/migration/release prerequisite; выполнять только безопасные current-source изменения, production ingress/deploy не входит в scope.
2. W1-P2 использует уже закрытую identity/tenant основу и предшествует полному command/security acceptance там, где нужны ownership/tenant predicates.
3. W1-P3 использует общий API/ACL contract; AT-127/130/122/129 доказательства переиспользуются в точном bounded scope, без повторения пройденных тестов.
4. W1-P4 и W1-P5 могут иметь технически независимые части, но security/session policy и audit trust/retention gates не обходятся. Они не блокируют безопасную работу над несвязанными подпунктами, если контрактная граница доказана.
5. AC, зависящие от ещё не существующих Wave 5/6 коммерческих сущностей или production topology Wave 8, остаются явно dependency-blocked на соответствующем уровне. Не создавать фиктивные persisted records, не менять нормативные AC и не маркировать такие критерии PASS преждевременно.

### Результат crosswalk и следующий шаг

- Сверены канонический список Wave 1 в roadmap, 41 строки audit baseline, соответствующие 41 строки SPEC-015 и их текущие статусы; fixture boundaries сверены с SPEC-016 v0.2. Master Specification §7/§8 и ACL/security/audit sections остаются нормативными источниками.
- План больше не содержит 41 отдельных owner-facing задач: **41 AC/AT сгруппированы в 5 крупных execution bundles**. Это точный объём Wave 1 по указанным критериям; число PR заранее не фиксируется.
- Ни один AC не закрыт этим crosswalk; AC statuses не повышались. Full Wave 1 exit gate остаётся прежним: role/action/field/tenant matrix, cross-tenant IDOR/search/facet/export/download denials, replay/conflict/version, session/impersonation lifecycle, append-only audit, browser stale-request/concurrency; UI visibility не заменяет серверную авторизацию.
- Никакой production/deployment/Vercel/real data scope не добавлен.

**Следующий шаг:** начать W1-P1 PLATFORM / RUNTIME GATE: точечно сверить AT-113/115/118 с текущими scripts, workflow, migration runner, server ingress/bootstrap и существующими тестами; затем выполнить единый безопасный пакет без отдельных согласований на каждый внутренний тест или исправление.

 
## 5.93. CI консолидации и read-only старт W1-P1 — 2026-12-08

### CI после документальной консолидации

- CI #1351 / run `48054427033` для commit `3b7ecd0525fa24af350067058d8378a95f090d09` завершился `cancelled`.
- CI #1352 / run `48054543600` для commit `d38df710901194934a72d9d51c46d6fab9279981` завершился `cancelled`.
- Причина: последующие push в `main` заменяли предыдущие запуски из-за workflow concurrency `cancel-in-progress: true`. Это процессное отклонение от правила не коммитить в main, пока его CI выполняется. Изменялись только документы; кодовые проверки не были изменены/ослаблены.
- Последний CI #1353 / run `48054763682` завершился `completed / success` на точном main SHA `b5fc7129b6422739afbf8f37ab29143b307b79d1`. TypeScript, server tests, browser acceptance, build и все три evidence uploads — SUCCESS. Артефакты: browser ID `16164487977` (213547 bytes, retention до 2026-12-22T11:59:24Z); SPEC-016 harness ID `16163594618` (6998 bytes, retention до 2026-12-22T11:59:25Z); AT-127 ID `16164609975` (7114 bytes, retention до 2026-12-22T11:59:26Z).
- Корректирующее правило: документальные изменения одного логического шага теперь собирать в один commit; перед следующим push в main дождаться завершения текущего main CI. Проверять CI — только читать существующий run, не запускать новый.

### Уточнение состава пяти bundles

- W1-P1 теперь включает только AC-CR-OPS-006 / AT-113 и AC-CR-OPS-008 / AT-115 (2 AC).
- AC-CR-OPS-011 / AT-118 перенесён в W1-P4 вместе с SEC-001–010: это ingress/bootstrap/abuse boundary и имеет общие зависимости с security/topology.
- Итоговый счётчик остаётся неизменным: P1=2, P2=12, P3=13, P4=11, P5=3; всего 41 AC/AT. Это уточнение не меняет нормативный Wave 1 scope.

### W1-P1 — подтверждённый read-only crosswalk

**Нормативная трассировка:** Wave 1 shared runtime/migration prerequisites → Master Specification operational/runtime and evidence model → AC-CR-OPS-006 / AT-113, AC-CR-OPS-008 / AT-115 → SPEC-016 F-OPERATIONS.

**AT-113 / AC-CR-OPS-006:**
- Уже есть: GitHub CI использует Node 22, `npm ci`, TypeScript check, server tests, Playwright browser acceptance и `npm run build`; lockfile v3 committed. Текущие package scripts включают `start: node server.ts`.
- Gap: `package.json` не задаёт `engines`; CI не запускает именно production start command; при `NODE_ENV=production` отсутствие `dist` приводит к Vite middleware fallback, потому что `isProd` одновременно проверяет production mode и наличие `dist`; явный environment contract и fail-fast validation не доказаны.
- Не менять package name/version `react-example@0.0.0`: NS-220 требует отдельного release identity disposition, которого нет в текущем scope.

**AT-115 / AC-CR-OPS-008:**
- Уже есть: миграции 0001–0012 выполняются в SQLite transactions; таблица `_migrations` фиксирует ID/time; `getMigrationManifest` вычисляет SHA-256 по определениям миграций. Существуют populated legacy migration rehearsals, fail-closed tests для orphan references и W1-TENANT-DATA-01 WAL-checkpoint backup/restore rehearsal (§5.21).
- Gap: текущий `runMigrations` читает applied IDs до цикла и не перепроверяет marker внутри write transaction; нет явного отказа для неизвестных IDs в `_migrations`; отдельный multi-process migration race test не найден. Нужны deterministic positive/negative tests для serialized migration startup, unknown/corrupt schema, rollback marker и сохранения legacy rows.
- Backup/restore evidence из §5.21 повторно использовать. Не строить новый production backup/retention service и не трогать production DB в рамках этого пакета.

**Текущие исходники и evidence:**
- `package.json` blob `8d999f78f67dee0c7314fe1a3cd88003087e3ef5`.
- `.github/workflows/ci.yml` blob `882c4fb5420f3cfbcbac996880b516a38be5aad1`.
- `server.ts` blob `cca923e47bb68c5b296333b649fde597fccf2520`.
- `server/db.ts` blob `b4c1f49f3f8b69a480f6c923af51fcfb15e8184f`.
- `server/store.test.ts` blob `7c68572fa024e21a18feb96d6dea2071378d039e`.
- `server/test-harness/spec016.ts` blob `b3828ac37a17aadb6b90fe4b469d530ce178688b`.
- SPEC-016 F-OPERATIONS содержит OPS-CLEAN-DB, OPS-LEGACY-DB, OPS-CORRUPT-DB, OPS-BACKUP-01/BAD и OPS-STARTUP-FAIL. Текущий SPEC-016 harness отмечает migration/integrity evidence как partial; backup/restore fixtures не входят в текущий harness slice.

### Явные блокеры и границы

- AC-CR-OPS-006/008 не включают AC-CR-OPS-007 (health/readiness/graceful shutdown) и AC-CR-OPS-009 (full production smoke/release gate): они не добавляются в Wave 1 bundle автоматически.
- Deployment topology NS-218 остаётся OWNER_DECISION_REQUIRED. Rate/payload/concurrency budgets NS-210 также требуют owner decision. Они относятся к P4/network или более поздним operations gates и не должны быть выдуманы в P1.
- Production deployment, Vercel, production data, secret changes и irreversible DB migration remain out of scope.
- Read-only inspection завершён; код, package files, migration code, tests и CI workflow ещё не изменялись. Текущий пакет W1-P1 подготовлен к implementation scope: fail-closed production startup + runtime contract + deterministic migration runner/recovery tests, без production topology/backup service redesign.

**Следующий шаг:** создать рабочую ветку от проверенного main, выполнить единый W1-P1 implementation package, провести локальные/CI проверки в рамках одного PR и сохранить единый evidence bundle. Merge — только после отдельного разрешения владельца.


## 5.94. W1-P1 implementation, CI evidence и готовность PR #35 — 2026-12-08

**Task:** `W1-P1 PLATFORM / RUNTIME + MIGRATION GATE`  
**Scope:** AC-CR-OPS-006 / NEXORA-AT-113 и AC-CR-OPS-008 / NEXORA-AT-115.  
**Статус:** READY_FOR_REVIEW — bounded implementation и CI evidence готовы; PR #35 не объединён.

### Реализация

PR #35 `W1-P1: platform runtime and migration safety`, branch `work/w1-platform-runtime-gate`, final head `90d8068e38774d05d6a4f2e661509ce0467fdb0b`, 9 changed files.

- `package.json` / `package-lock.json`: Node.js supported range `>=22 <23`.
- `server/runtime.ts`: fail-fast validation Node major, NODE_ENV, PORT, DB_PATH и EXPORT_STORAGE_DIR; default PORT=3000.
- `server.ts`: production mode больше не падает обратно на Vite dev middleware при отсутствии `dist/index.html`; production startup прекращается с диагностикой.
- `server/db.ts`: busy timeout задаётся до WAL mode; неизвестные migration markers отклоняются; каждый migration marker перепроверяется внутри `BEGIN IMMEDIATE` transaction, чтобы параллельный процесс не выполнял одну миграцию повторно.
- `server/db.migrations.test.ts`: два независимых процесса запускают миграции на одной временной SQLite DB; проверяются ровно один marker на миграцию, SQLite integrity_check и отказ при неизвестной schema history.
- `server/production-start.smoke.test.ts`: exact `npm start` в production mode обслуживает API bootstrap и built SPA; без dist startup завершается ошибкой; проверяются invalid runtime/env inputs и фиксируются Node/SQLite versions.
- `.github/workflows/ci.yml`: добавлены production-start smoke и единый upload artifact для AT-113/AT-115.
- SPEC-015 v0.5: AT-113 и AT-115 имеют execution profiles; обе строки переведены в READY, не PASS. SPEC-016 v0.2 не изменялся; используются существующие F-OPERATIONS fixture IDs и временные изолированные БД.

### CI history и итоговая проверка

- CI #1355 / run `48056255681`: FAIL только на cleanup production smoke child process; TypeScript, server tests, browser 19/19 и build прошли. Исправлено завершение всей process group, не ослабляя acceptance assertions.
- CI #1356 / run `48056815967`: SUCCESS на head `02bd3ddc4dd33a6f264830440d0360a48e035320`; production start/missing-dist smoke прошёл.
- CI #1357: CANCELLED новым push на PR branch; не используется как evidence.
- CI #1358 / run `48057502297`: SUCCESS на head `6e3ddd042aca51cf5d5f7e585161bba6933753a7`; AT-113/115 evidence files uploaded.
- CI #1359 / run `48057954071`: FAIL из-за ошибочного regex в SQLite version assertion; исправлено на явную numeric pattern, не ослабляя проверку.
- CI #1360 / run `48058232503`: SUCCESS на head `5eccfd407ad2b5dac7660865705b27425b0c768b`; Node/SQLite versions записываются в evidence.
- **Final PR CI #1361 / run `48058686166`: SUCCESS на точном final PR head `90d8068e38774d05d6a4f2e661509ce0467fdb0b`.** TypeScript, server tests, browser acceptance 19/19, build, production startup smoke, all evidence uploads and cleanup passed. Manual workflow dispatch/re-run не выполнялся.

### Evidence

- Combined artifact `w1-p1-platform-runtime-migration-evidence`: ID `16166786822`, size 3736 bytes, SHA-256 `e130a6a91d6660b9bad39c2f30d94665e7cd7423108832aec2ec326161069463`, retained through `2026-12-22T12:22:41Z`.
- Artifact contains `NEXORA-AT-113` and `NEXORA-AT-115` manifests, assertions, reviewer placeholders and migration DB state summary. Reviewer status is `NOT_ASSIGNED`.
- Additional CI #1361 artifacts: browser report ID `16167181191`; SPEC-016 harness ID `16165674625`; existing AT-127 evidence ID `16166033285`. These companion artifacts do not re-run or promote AT-127.
- Exact evidence is bound to the tested PR head and CI run. Artifact retention is finite; digests/IDs are recorded for traceability.

### Остаточные ограничения

- W1-P1 implementation slice is READY_FOR_REVIEW, but PR #35 is not merged. No merge has been performed.
- SPEC-015 AT-113/AT-115 = READY, not PASS; reviewer remains NOT_ASSIGNED.
- AC-CR-OPS-006 and AC-CR-OPS-008 remain NOT_VERIFIED until full criterion-level review, backup/restore and release procedure evidence is accepted. This bounded package does not claim complete operational release readiness.
- No production database, real business data, production deployment, Vercel, secrets, package identity rename, OPS-007/009/011 scope or irreversible migration was included.
- Wave 1 remains incomplete; this package closes only its approved bounded implementation scope.

**Следующий шаг:** получить отдельное разрешение владельца на squash merge PR #35. После merge проверить уже существующий post-merge CI, записать merge SHA/evidence и перейти к крупному пакету W1-P2 ACL без отдельного согласования внутренних AT.


## 5.95. W1-P1 merge, post-merge CI и переход к W1-P2 — 2026-12-08

**W1-P1:** `W1-P1 PLATFORM / RUNTIME + MIGRATION GATE` — `DONE_VERIFIED` только для bounded implementation scope AC-CR-OPS-006 / AT-113 и AC-CR-OPS-008 / AT-115. Это не означает полного закрытия OPS acceptance criteria или Wave 1.

### Merge и post-merge CI
- PR #35 `W1-P1: platform runtime and migration safety` squash-merged в `main`.
- Проверенный PR head перед merge: `7fdd09e4e106c499a809ea1c438f5714be785891`.
- Merge commit и точный `main` head: `b2a694b58f5b654c79c715e55e09c1c4f6f2339d`.
- Post-merge CI #1363 / run `48059823262`: **SUCCESS** на точном merge commit. Job `Typecheck, tests and build` завершён успешно; TypeScript check, server tests, browser acceptance tests и последующие шаги job завершились успешно.
- CI не запускался вручную; проверен только автоматически созданный post-merge run.

### Post-merge evidence artifacts
- `w1-p1-platform-runtime-migration-evidence`: ID `16167657651`, size 3737 bytes, expires `2026-12-22T12:29:23Z`.
- `nexora-spec016-harness-evidence`: ID `16167433284`, size 7023 bytes, expires `2026-12-22T12:29:20Z`.
- `w1-f-client-session-isolation-playwright`: ID `16167139378`, size 213651 bytes, expires `2026-12-22T12:29:19Z`.
- `nexora-at127-acceptance-evidence`: ID `16165859740`, size 7113 bytes, expires `2026-12-22T12:29:22Z`.
- Companion artifacts сохранены как результаты workflow; они не переоценивают и не повышают статус unrelated acceptance tests.

### Статусы и границы
- Bounded W1-P1 package: `DONE_VERIFIED` после merge и успешного post-merge CI.
- SPEC-015 AT-113 / AT-115 остаются `READY`, не `PASS`; reviewer остаётся `NOT_ASSIGNED`.
- AC-CR-OPS-006 и AC-CR-OPS-008 остаются `NOT_VERIFIED` до полного criterion-level review и необходимых эксплуатационных evidence (включая backup/restore и release procedure).
- Production DB, реальные данные, production deployment и Vercel не затрагивались.
- Историческая запись §5.94 отражает состояние до merge; этот раздел фиксирует окончательный merge/CI результат и имеет приоритет при определении текущего статуса W1-P1.

### Следующий крупный пакет: W1-P2 ACL / DATA ACCESS MATRIX
- **Scope:** AC-CR-ACL-001–012; SPEC-015 NEXORA-AT-084–095.
- **Цель:** подтвердить и закрыть согласованную серверную матрицу доступа по субъекту, tenant, объекту, складу, полям, действиям, артефактам и impersonation; исправлять реализацию в соответствии с Master Specification, не ослабляя требования.
- **Тестовые контракты:** AT-084–095; фикстуры SPEC-016 F-IDENTITY, F-WAREHOUSE, F-PRODUCT, F-STOCK, F-RESERVATION, F-TRANSFER, F-COMMERCIAL и F-DOCUMENT с детерминированными overlays каждого AT.
- **Исходные сигналы аудита:** AC-CR-ACL-001 и AC-CR-ACL-003 отмечены как GAP на исследованном baseline; AC-CR-ACL-002 — PARTIAL; остальные ACL criteria — NOT_VERIFIED. Эти baseline-метки требуют проверки против текущего `main`, а не автоматического предположения, что дефект всё ещё присутствует.
- **Правило выполнения:** единый крупный функциональный пакет и один интегрированный PR, если зависимости и риск позволяют; AT — внутренний checklist/evidence, не отдельные пользовательские согласования. Разделять пакет только при установленной технической причине.
- **Out of scope:** ослабление Master Specification, production deployment/data, изменение утверждённой role/permission policy без решения владельца, и merge без отдельного разрешения владельца.
- **Статус:** `IN_PROGRESS` — подготовка и реализация W1-P2 начинается после этой фиксации.

## 5.96. W1-P2 — первая реализационная дельта ACL для существующих складских маршрутов — 2026-12-08

**Пакет W1-P2 остаётся IN_PROGRESS.** Этот раздел фиксирует первую интегрированную реализационную дельту на legacy operational routes. Он не объявляет AC-CR-ACL-001–012 или Wave 1 завершёнными.

### Branch и commits
- Branch: work/w1-p2-acl-data-access-matrix, создан от main после успешного CI #1365.
- Commit 74b2c95c0ed627932449543235984ec3021bd7ed: additive migration 0013, stable creator-membership attribution for reservations/transfers, Manager resource/ledger scoping, ownership and warehouse-grant checks, unit tests.
- Commit 279eb9f604f5eea16d866587ac337bb9fe494b42: enabled the normative Warehousekeeper physical reservation-fulfilment capability and added direct HTTP coverage.
- Commit 0445ed23d7b4be0153129805806bfffa36192bcb: updated the integration assertion for the grant-backed capability.
- Commit d13337ccf097bb3212473380e3f783aa92b20d43: added direct HTTP Manager owner and audit isolation checks.
- Commit f1bbb3a3194f95b7940eedd52abf81157efd3809: aligned the previous store-level test with the grant-backed physical fulfilment policy.
- Commit 9320c4614a23f8a4b65c438fb5d18f305aaf2806: created a fresh Manager A identity for HTTP isolation tests after the original test session was intentionally revoked/role-changed.
- Commit ad8550ef0499d34e6722dc658cf29f1d5b4ebbb1: corrected the Manager A snapshot request to use its active session.
- Текущий branch head: ad8550ef0499d34e6722dc658cf29f1d5b4ebbb1.
- PR #36 is OPEN / DRAFT, not merged; mergeable=true. No deployment or production operation was performed.

### Реализованная дельта
1. Migration 0013_resource_creator_membership_attribution добавляет nullable creator_membership_id к reservations/transfers, индексы и tenant-consistency triggers. Legacy attribution backfill выполняется только при ровно одном совпадении по tenant + display name + role; неоднозначные/неопределимые записи остаются без owner ID и не раскрываются Manager.
2. Manager snapshot теперь фильтрует reservations/transfers по стабильному creator membership ID; ledgerCount и GET /api/ledger ограничены server-derived actor membership. Client filters могут только сузить этот scope.
3. Manager release проверяет активное членство и совпадение creator membership с вызывающим Manager; чужой или неатрибутированный legacy reservation возвращает безопасный 404 до изменения stock/status/ledger.
4. Warehousekeeper получил нормативную capability физического fulfilment резерва, но store layer разрешает её только для активного Warehousekeeper membership с действующим grant на warehouse самого reservation. Policy release/extension и stock adjustment не открываются.
5. Transfer creator membership сохраняется для дальнейшего object-scope filtering. Уже существующая проверка transfer dispatch/receive требует оба warehouse grants.
6. Добавлены unit и direct HTTP regression checks для owner IDOR, отсутствия side effects при denial и fulfilment только на назначенном складе.

### CI history и artifacts
- CI #1366 / run 48068665716: FAIL — старый store-level test всё ещё ожидал запрет любого Warehousekeeper fulfilment; тест исправлен под нормативный grant-backed physical fulfilment, без изменения security checks.
- CI #1367 / run 48069048050: FAIL — HTTP Manager isolation test использовал уже отозванную сессию после предыдущего logout/role-change test; исправлено созданием отдельной активной Manager A identity.
- CI #1368 / run 48069527471: CANCELLED следующим push на PR branch; не используется как evidence.
- **CI #1369 / run 48069600979: SUCCESS на точном head ad8550ef0499d34e6722dc658cf29f1d5b4ebbb1.** TypeScript, server tests, browser acceptance, build, production-start smoke, все workflow upload steps и cleanup завершились успешно. Manual dispatch/re-run не выполнялся.
- Standard workflow artifacts (не являются самостоятельным criterion-level W1-P2 evidence): browser/session isolation ID 16172595644, 224292 bytes, SHA-256 8ca342ab427d035769f10669042ccc13283f018d4f7027636b442b9937d86bee, expires 2026-12-22T13:25:26Z; SPEC-016 harness ID 16170988219, 7100 bytes, SHA-256 4180560ab2533a1dedca08cd871166d93985e761e222decca321f5e7712ab778, expires 2026-12-22T13:25:28Z; AT-127 ID 16171526924, 7202 bytes, SHA-256 7d02ba87edcc84cd09d7e777cb2a3383d67bcc51f67e701faa65bc67af6ec5af, expires 2026-12-22T13:25:30Z; W1-P1 runtime/migration ID 16170449758, 3800 bytes, SHA-256 25c56c6f96ce32c60373f735db863cdc2e6e2effddeab8577c98be13ee2246d8, expires 2026-12-22T13:25:31Z.
- Dedicated W1-P2 criterion evidence manifest/artifact has not yet been created. AT-084–095 remain DESIGN_COMPLETE_BLOCKED.

### Ограничения и непокрытые критерии
- Это legacy operational slice, не полная реализация quote ACL. Manager reservation сейчас не связан с quote/current assignee; manager release остаётся whole-reservation и не принимает отдельные quantity/reason. Поэтому AC-CR-ACL-001/003 и AT-084/086 не могут считаться PASS.
- AC-CR-ACL-004: Director oversight доступен в существующей tenant scope, но quote reassignment/delegation отсутствует вместе с quote domain.
- AC-CR-ACL-005/006: seller allowlist и counterparty minimization заблокированы отсутствующими seller/counterparty routes и моделями.
- AC-CR-ACL-007: Warehousekeeper field projection и warehouse grants уже есть; physical reservation fulfilment теперь добавлен. Warehousekeeper audit-ledger read остаётся denied, а не scoped operational projection; полное acceptance criterion не закрыто.
- AC-CR-ACL-008: ledger actor attribution уже использует server-derived membership и impersonatedBy; эта дельта сужает Manager visibility, но не закрывает полный audit/impersonation evidence.
- AC-CR-ACL-009: impersonation entry остаётся Director-only и действует под effective employee role; безопасный exit/return grant, expiry и replay controls заблокированы owner decision NS-473.
- AC-CR-ACL-010: revision/artifact routes отсутствуют; нельзя подтвердить их ACL до реализации соответствующего домена.
- AC-CR-ACL-011: offboarding уже отзывает sessions и warehouse grants; атомарная передача quote/document portfolio отсутствует вместе с quote/document domain.
- AC-CR-ACL-012: полная role × tenant × owner/current assignee × warehouse × field × state × export/artifact matrix ещё не выполнена.
- SPEC-015 AT-084–095 остаются DESIGN_COMPLETE_BLOCKED; новые unit/HTTP checks являются реализационной регрессией, а не criterion-level evidence package или reviewer PASS.
- Не менялись production DB, реальные данные, внешнее deployment, Vercel, owner policy или утверждённые запреты.

### Следующий шаг
Проверить branch diff и автоматически созданный PR CI. При ошибках исправлять реализацию без ослабления спецификации; после зелёного CI собрать недостающие доказательства/решения и только затем просить отдельное разрешение на merge. W1-P2 не переводить в DONE_VERIFIED, пока все применимые критерии и явно зависимые блокеры не получили документированный disposition.

## 5.97. W1-P2 — current ACL boundary after Warehousekeeper ledger projection and Manager fail-closed — 2026-12-08

**Этот раздел supersedes §5.96 для текущего состояния branch. W1-P2 остаётся IN_PROGRESS; PR #36 остаётся DRAFT и не объединён.**

### Current branch and implementation
- Branch: work/w1-p2-acl-data-access-matrix; base main SHA e78c0ac8af7f92cc30b51112e89553915b673883.
- Current code head before this journal update: 81017f2ae4f55d02f405508e9da26b1f96f2e14f.
- Основные commits: 74b2c95 (migration 0013 + creator membership IDs + Manager owner scope); 279eb9f (Warehousekeeper assigned physical fulfilment); cf55d2f/201b7df/cf62e93/833e2df (Warehousekeeper safe operational ledger projection and route); f140b42/41cee59/ed541a6/7cb7659 (Manager standalone reservation fail-closed, store/API/browser tests); fcc28fe/81017f2 (legacy Manager fixture corrections). Полная commit history остаётся в PR #36.
- Migration 0013 adds nullable creator_membership_id to reservations/transfers, indexes and tenant-consistency triggers. Legacy backfill occurs only for a unique tenant + display name + role match; ambiguous rows remain unowned.
- Manager snapshot is restricted to records with the same stable creator membership; Manager ledger is actor-scoped and redacts free-form details, changes and impersonation metadata.
- Manager standalone reservation create/release is now fail-closed at both permission and store boundaries. canReserve=false for Manager until a quote-linked workflow exists; no unlinked legacy route may substitute for that workflow. Existing owner-attributed records remain visible only within creator scope.
- Warehousekeeper physical fulfilment is allowed only with an active membership and current warehouse grant. Create/release and stock adjustment remain denied.
- Warehousekeeper ledger now uses a dedicated allowlist (stock_in, stock_out, reserve_fulfill, transfer_send, transfer_receive), filters to currently assigned warehouse endpoints, rejects an explicit unassigned warehouse, searches SKU only, redacts actor ID/impersonation metadata/change payloads/free-form details, and redacts unassigned transfer endpoints.
- Director tenant-wide oversight and existing two-warehouse grant checks for transfer dispatch/receipt remain intact.

### CI history and validation status
- CI #1369 / run 48069600979: SUCCESS on earlier code head ad8550e; validated Manager owner/ledger scoping and assigned fulfilment before Warehousekeeper ledger projection and Manager quote-linked fail-closed changes.
- CI #1370 / run 48070210308: SUCCESS on documentation/role-summary head b15e888; TypeScript, server tests, browser acceptance, build and production-start smoke passed.
- CI #1371: CANCELLED by subsequent branch update.
- CI #1372: FAIL — TypeScript narrowing caused by an obsolete explicit Warehousekeeper ledger deny; deny removed and dedicated projection route retained.
- CI #1373: FAIL — old integration assertion still expected blanket Warehousekeeper ledger denial; assertion updated to require the safe scoped projection.
- CI #1374 / run 48071549961: SUCCESS on code head 833e2df; validated Warehousekeeper assigned-warehouse ledger projection, redaction, server/browser tests and production-start smoke. This predates the Manager standalone reservation fail-closed change.
- CI #1375–#1377: CANCELLED by subsequent branch updates.
- CI #1378: FAIL — integration fixture referenced a display-name property absent from the narrow test type; replaced with a stable fixture label.
- CI #1379: FAIL — legacy impersonation fixture wrote a membership ID where the ledger stores the display label; corrected in commit 81017f2.
- Current code head 81017f2 has not yet produced a recorded CI run. No manual dispatch or rerun was performed; next validation must be the automatic PR check on the current head.
- Artifacts from #1374 are historical workflow artifacts only, not dedicated W1-P2 criterion evidence. No W1-P2 criterion evidence manifest/artifact exists yet.

### Remaining criteria and blockers
- AC-CR-ACL-001/003 remain NOT_VERIFIED: creator identity is stable and legacy Manager visibility is creator-scoped, but current-assignee/quote linkage, quote reassignment and quantity/reason-based release do not exist. Standalone Manager create/release is disabled rather than bypassing the quote policy.
- AC-CR-ACL-004: Director tenant oversight exists; quote reassignment/delegation is unavailable until quote domain exists.
- AC-CR-ACL-005/006: seller allowlist and counterparty minimization remain blocked by absent seller/counterparty routes and models.
- AC-CR-ACL-007: Warehousekeeper field projection, grants, assigned fulfilment and safe assigned-warehouse operational ledger are implemented on current routes; full criterion-level matrix/evidence/reviewer disposition remains open.
- AC-CR-ACL-008: server-derived actor attribution, Manager actor scope/redaction and Warehousekeeper operational projection exist; full impersonation/audit acceptance evidence remains open.
- AC-CR-ACL-009: impersonation entry remains Director-only and uses the effective employee role; safe exit/return grant, expiry and replay controls remain blocked by owner decision NS-473.
- AC-CR-ACL-010: revision/artifact routes do not exist; ACL cannot be verified until that domain is implemented.
- AC-CR-ACL-011: offboarding revokes sessions and warehouse grants; atomic quote/document portfolio reassignment remains blocked by absent domains.
- AC-CR-ACL-012: complete role × tenant × owner/current assignee × warehouse × field × state × export/artifact matrix and criterion-level evidence package remain incomplete.
- SPEC-015 AT-084–095 remain DESIGN_COMPLETE_BLOCKED; regression tests in PR #36 do not convert them to PASS.
- No production DB, real business data, Vercel, external deployment, secret rotation or owner-policy change was performed.

### Next step
Allow the automatic PR CI to validate the current code head. If green, complete the bounded W1-P2 evidence/review pass, update this journal with the exact CI/artifact digests, then request separate owner approval before any merge. Do not mark the 12 ACs or Wave 1 complete from this bounded slice.
## 5.98. W1-P2 — CI #1381 на актуальном PR head — 2026-12-08

- **CI #1381 / run 48073936064: SUCCESS на точном PR head 8b4a93ed66ceff56dd030241a29fa0ed90009958.** Этот commit включает кодовый head 81017f2 и superseding journal section §5.97.
- TypeScript check: SUCCESS.
- Server tests: SUCCESS, включая миграцию 0013, stable creator membership, Manager standalone reservation denial, Manager owner-scoped legacy snapshot, actor-scoped/redacted Manager ledger, Warehousekeeper assigned physical fulfilment и safe assigned-warehouse ledger projection.
- Browser acceptance tests: SUCCESS, включая role-permission fixture с canReserve=false для Manager.
- Build: SUCCESS.
- Production startup smoke: SUCCESS.
- Workflow cleanup and all upload steps: SUCCESS. Manual dispatch/re-run: NOT USED.
- Browser/session isolation artifact: ID 16174685667, 230972 bytes, SHA-256 465d4de353df52e98009d00919ea5ffb7706b50db45c1c797f7f594e8e5d5807, expires 2026-12-22T13:49:09Z.
- SPEC-016 harness artifact: ID 16173623714, 7102 bytes, SHA-256 2341dedb0b14df3b7ebba4b53a7fa5ce5b7d7ca97287cb1ae5d0b074c2eb9ac9, expires 2026-12-22T13:49:10Z.
- AT-127 artifact: ID 16174640250, 7208 bytes, SHA-256 57b77acc8e8ccccc8082649c7e1e56bb242c71080a1964256208cf4992b47fb8, expires 2026-12-22T13:49:11Z.
- W1-P1 runtime/migration artifact: ID 16174510584, 3803 bytes, SHA-256 99a31d00087f741de5c7136b014449a562a78dc470e3c0584b2390004a6e3146, expires 2026-12-22T13:49:12Z.
- Эти standard workflow artifacts не являются самостоятельным W1-P2 criterion evidence manifest. AT-084–095 остаются DESIGN_COMPLETE_BLOCKED; AC-CR-ACL-001–012 не переводились в PASS.
- PR #36 остаётся OPEN / DRAFT / not merged. Merge approval is still a separate owner gate. No production DB, production deployment, Vercel or real business data was used.

### Immediate next step
Выполнить итоговый diff/review PR #36 и подготовить criterion-level disposition/evidence для текущего bounded ACL slice. После этого запросить отдельное разрешение владельца на merge; не считать PR merge или Wave 1 completion implied by CI success.

## 5.99. W1-P2 — consolidated ACL crosswalk and package disposition — 2026-12-08

**Read-only crosswalk completed before further implementation.** This section supersedes earlier provisional next-step wording in §5.97–5.98. W1-P2 remains `IN_PROGRESS`; PR #36 remains OPEN / DRAFT and is not merged.

### Source baseline and validation
- Re-read `PROJECT_WORK_PROTOCOL.md` and this journal; followed §4.1: one integrated package, internal AT are not separate owner-facing tasks.
- Normative sources inspected: Master Specification §§3, 4.6–4.8, 5.2–5.3, 12–17, 19–21; SPEC-002 AC-CR-ACL-001–012; SPEC-004 role/field matrix; SPEC-006 API contract; SPEC-007 logical data model; SPEC-015 AT-084–095; SPEC-016 canonical fixtures; unified Wave 1 roadmap.
- Current PR head: `285def8fea75622b04337ef18eb7cb31550cae9e`; code head represented by the PR branch: `81017f2ae4f55d02f405508e9da26b1f96f2e14f`; base `main`: `e78c0ac8af7f92cc30b51112e89553915b673883`. PR branch is 21 commits ahead and 0 behind main.
- CI #1382 / run `48074424216`: SUCCESS on exact PR head `285def8fea75622b04337ef18eb7cb31550cae9e`; the workflow's combined TypeScript/tests/build job completed successfully. Existing workflow artifacts: browser/session isolation `16175075158`, SPEC-016 harness `16174505728`, W1-P1 runtime/migration `16174196238`, AT-127 `16174086560`. These are generic workflow artifacts, not a dedicated ACL criterion evidence bundle. No manual dispatch or rerun.
- PR #36 has no submitted reviews or inline review threads. No production DB/data, deployment, Vercel, or owner-policy change was made.

### AC → implementation → test → fixture disposition

| AC / AT | Current verified implementation boundary | Missing acceptance surface / disposition |
|---|---|---|
| ACL-001 / AT-084 | Migration 0013 stores stable creator membership IDs for legacy reservations/transfers; unique-only backfill; ambiguous rows stay unowned. | Quote creator + current assignee and immutable creator across reassignment do not exist because quote domain/routes are absent. **Partial bounded legacy evidence only; full AC/AT NOT_VERIFIED.** |
| ACL-002 / AT-085 | Server-side session, tenant, membership and warehouse-grant checks exist on touched legacy reservation/transfer/ledger routes; PR adds direct HTTP denial/side-effect regression tests. | No exhaustive method × role × tenant × object × owner × warehouse × field × state × export/artifact route matrix across all present/future endpoints. **Partial; full AC/AT NOT_VERIFIED.** |
| ACL-003 / AT-086 | Manager snapshot/reservation visibility is creator-membership scoped; Manager ledger is actor scoped and redacted; standalone Manager reservation create/release fails closed without quote linkage. | No quote list/detail/history/amount/status/attachment/search/facets/aggregate/export scope because quote/registry domain is absent. Creator is not a substitute for current-assignee access. **Partial; full AC/AT NOT_VERIFIED.** |
| ACL-004 / AT-087 | Director retains tenant-wide oversight of existing tenant resources; actor context is server-derived. | No quote reassignment/current-assignee workflow, assignment history, or explicit delegated exception model. Do not invent generic delegation. Depends on commercial quote aggregate. **Partial; full AC/AT NOT_VERIFIED.** |
| ACL-005 / AT-088 | SPEC-004 defines Director-managed seller allowlist and deny-by-default Manager seller selection. | Seller Organization, Seller Assignment, quote seller selection and issue-time enforcement are absent from current application schema/routes. Implement with commercial domain; no client-supplied seller scope. **Blocked by absent domain implementation; no permissive fallback.** |
| ACL-006 / AT-089 | Existing adjacent account/team projections are minimized; no counterparty-domain access is exposed by this legacy slice. | Counterparty entity, typed search/autocomplete/history and field-specific projections are absent. Must apply the SPEC-004 distinction between shared legal master, quote-local contact data and sensitive bank requisites; do not expose general directory/history. **Blocked by absent domain and field-level implementation; fail closed.** |
| ACL-007 / AT-090 | Active Warehousekeeper membership + current warehouse grant gates physical reservation fulfilment; operational ledger projection uses action allowlist and assigned warehouse endpoints with field redaction. | Full route/query/export and all physical workflow field matrix still requires criterion-level direct HTTP evidence; unrelated generic catalogue exports do not prove reservation DTO minimization. **Strong bounded implementation; full AC/AT NOT_VERIFIED.** |
| ACL-008 / AT-091 | Authenticated context supplies server-derived membership actor; migration adds stable creator attribution; Manager/Warehousekeeper projections redact sensitive actor/impersonation details. | Complete immutable role snapshot + dual real/represented actor proof for every relevant event and full audit acceptance are not established by this PR. **Partial; full AC/AT NOT_VERIFIED.** |
| ACL-009 / AT-092 | Impersonation entry is Director-only and uses represented employee scope; existing actor attribution is retained. | Secure exit/return, re-authentication, expiry and replay protection are explicit NS-473 release gate. **BLOCKED; no implementation guess until owner disposition.** |
| ACL-010 / AT-093 | No quote revision/artifact endpoint is introduced by this legacy ACL slice. | Quote revision and revision-bound PDF/artifact domain/routes are absent; download-time ACL, short-lived grants, retention/legal-hold and immutable revision linkage depend on commercial/document work (Wave 4/6 roadmap). **BLOCKED by domain prerequisites.** |
| ACL-011 / AT-094 | Existing employee deactivation/session revocation and warehouse-grant revocation are retained; author attribution for legacy reservations/transfers is preserved where uniquely resolvable. | No commercial/document portfolio or atomic reassignment workflow; physical deletion/history semantics and pending-task disposition cannot be fully evidenced without those aggregates. **Partial; full AC/AT NOT_VERIFIED.** |
| ACL-012 / AT-095 | PR includes targeted store, direct HTTP and browser regressions for touched Manager/Warehousekeeper legacy routes. | Full matrix explicitly depends on seller, counterparty, quote, revision/artifact, reassignment, offboarding and impersonation exit cases. **Blocked until dependent domains/gates are available; no blanket PASS.** |

### Canonical fixture and evidence mapping
- AT-084–095 all reference deterministic overlays over SPEC-016 `F-IDENTITY`, `F-WAREHOUSE`, `F-PRODUCT`, `F-STOCK`, `F-RESERVATION`, `F-TRANSFER`, `F-COMMERCIAL`, and `F-DOCUMENT`. These canonical fixture groups exist, including synthetic SELL-A/SELL-B, counterparty, quote and revision-bound artifact examples; fixture definitions do not mean the corresponding application domain exists.
- Current PR regression tests are bounded implementation tests, not complete AT-084–095 executions. SPEC-015 statuses remain `DESIGN_COMPLETE_BLOCKED`; no AT or AC baseline status is promoted.
- A criterion evidence bundle must be generated from actual complete scenarios: manifest, request/response log, before/after DB assertions and reviewer disposition. Generic CI uploads are not substitutes.

### Consolidated execution plan and boundaries
1. **Finish the existing legacy ACL slice as one integrated deliverable:** perform final source/diff review; confirm current route list and all positive/negative direct HTTP checks for creator scoping, Manager fail-closed behavior, Warehousekeeper assigned-warehouse fulfilment and ledger projection; produce a dedicated W1-P2 evidence manifest with exact code/test/fixture/CI references. Fix any defects found without weakening SPEC-004.
2. **Do not fabricate missing commercial/document domains inside this legacy PR.** Seller allowlist, counterparty field minimization, quote creator/current-assignee/reassignment, revision/artifact ACL and atomic portfolio transfer must be implemented with their owning domain aggregates and state machines in their roadmap packages, then consumed by the full ACL matrix. Keep all unimplemented routes denied.
3. **Keep NS-473 blocked** until the owner selects/approves the secure impersonation exit/return policy. Keep reservation expiry/extension disabled under NS-385; this PR does not add policy release or extension.
4. **Complete cross-domain AT-084–095 only after those dependencies exist.** Do not promote AC-CR-ACL-001–012 or Wave 1 from this bounded legacy slice.
5. **Review/merge gate:** PR #36 remains Draft until evidence and code review are complete. Merge still requires separate explicit owner approval.

### Result
- Read-only crosswalk: COMPLETE.
- Existing PR code validation: CI #1382 SUCCESS.
- W1-P2 package: `IN_PROGRESS`, not DONE_VERIFIED.
- No new owner decision was made; unresolved NS-473 remains a hard gate. No production or deployment operation.
- Next permitted action: complete the integrated bounded legacy ACL evidence/review pass for PR #36; do not create separate user-facing tasks for individual ATs.


## 5.100. W1-P2 — Manager catalogue/stock/FX field projection and ledger-search hardening — 2026-12-08

**This section records the next integrated legacy ACL correction after the §5.99 crosswalk.** W1-P2 remains `IN_PROGRESS`; PR #36 remains OPEN / DRAFT / not merged.

### Finding and normative basis
- Final route review found that Manager `GET /api/state` and `GET /api/products` still exposed company-wide stock/transit/reserve buckets and min-stock thresholds; product projections also included all price tiers. `GET /api/fx-rate` exposed current company FX. The catalogue UI rendered those fields for Manager.
- This contradicted Master Specification §12 and SPEC-004: Manager may read physical quantities only within an authorized quote/operation scope, and commercial price tiers only within an own/currently assigned quote. No quote-linked workflow exists in this legacy application slice. Therefore the correct current behavior is fail-closed, not a global catalogue/stock/FX fallback.
- A second search-side-channel review found that Manager ledger search still matched free-form details and impersonation metadata even though those fields were redacted in the returned DTO. That allowed inference through result counts and was inconsistent with field-level ACL before search.

### Implemented correction
1. Manager state and paginated product projections now retain only operational product identity (SKU/name/category/taxonomy); stock/transit/reserve buckets, min-stock thresholds and all price tiers are redacted. The API does not serialize company-wide stock values.
2. Manager state carries a non-sensitive restricted FX placeholder; Manager `GET /api/fx-rate` is denied, and the Manager state route no longer triggers an FX refresh.
3. Manager warehouse directory/snapshot is limited to warehouses referenced by that Manager's own legacy reservations/transfers. Company-wide directory is not exposed.
4. Manager stock/deficit filtering is denied at the API boundary. Product search/category filtering remains over permitted product identity fields.
5. Manager UI no longer renders price tiers, FX controls, stock/transit/reserve columns, warehouse selectors, stock filters or CSV controls. Manager reservation view also hides commercial fields. Warehousekeeper's assigned warehouse operational projection remains separate and unchanged.
6. Manager ledger search is limited to visible SKU. Search over redacted details, actor/impersonation metadata cannot be used to infer hidden values.
7. No owner policy was expanded; no quote workflow, seller/counterparty domain, impersonation exit or reservation policy release was invented.

### Code and regression commits
- `9bd04cfd54769e4660f3e297772a4f0438d755bf`: Manager product/stock/FX redaction in store.
- `bbf48554b2352c26c47f1762ae3a43d033996e0b`: Manager state, warehouse directory, FX and deficit-filter HTTP enforcement.
- `606ae4346c0453300d944963fed2082f410a6454`: Manager catalogue UI field suppression.
- `cd4e82881f73fc54676aaf4f0afab018b30efb58`: App role-specific UI projection; this intermediate commit was subsequently covered by corrected browser expectations.
- `4c2a313ec0c29f92a9ea7905b956a1ed0cfcbdb2`, `715682d9e2e94af27b4d28f07de8f8ca547eaca2`, `45f45722b3e0d2302530fa0fedaac2052ac13e5a`, `f21c08068de330c4cd22e2cacca6ada6ee4434ee`, `7adee56efc23874da09858dce4fdd222cdf77638`: store/HTTP/browser regression coverage and corrected Manager UI expectations.
- `1a7fa318c8a7a00c11c11dafaeb192fdeef51d47`: sensitive Manager ledger search restricted to SKU.
- `1699a410e9cc9e65e898ba849c1c64ee5a29922d`, `3abbe472a84daf961b5a6c68d3fec9bd2ff2619a`: store and direct HTTP regression checks for hidden-detail/impersonation search side channels.
- Current PR head: `3abbe472a84daf961b5a6c68d3fec9bd2ff2619a`; base main remains `e78c0ac8af7f92cc30b51112e89553915b673883`.

### CI and evidence
- CI #1391 failed on intermediate head `cd4e828` because an existing browser test still expected Manager currency controls after role switch. Server tests passed; the browser expectation was corrected to assert that Manager has no currency/FX, CSV, price or stock controls.
- CI #1393 / run `48080013525`: SUCCESS on `f21c08068de330c4cd22e2cacca6ada6ee4434ee`; TypeScript, server tests, browser acceptance (19 passed), build, production-start smoke and all upload/cleanup steps succeeded.
- **CI #1396 / run `48080742333`: SUCCESS on the exact current PR head `3abbe472a84daf961b5a6c68d3fec9bd2ff2619a`.** TypeScript check, server tests (including direct HTTP Manager ledger-search boundary), browser acceptance (19 passed), build, production-start smoke, all evidence upload steps and cleanup succeeded. No manual dispatch or rerun.
- Browser/session isolation artifact: ID `16175988276`, 240215 bytes, SHA-256 `b84c466615d47425bc237f3e06641e9c021aea0dc4a457596cc0750a11787511`.
- SPEC-016 harness artifact: ID `16177795527`, 7122 bytes, SHA-256 `3a24fe1781275a843d14be0d22f5307052738cd0219fa06176d6356a657b326a`.
- AT-127 artifact: ID `16177156575`, 7218 bytes, SHA-256 `dda5f920fb536e9a7e2d96bc62523ee8071bb88dc5480ef077fc45e35b47c8ca`.
- W1-P1 runtime/migration artifact: ID `16177546834`, 3807 bytes, SHA-256 `9851d388cfe1b760ebc4e0f31e639dd3b50a178d775a0f3079113a26eb986f6c`.
- These are standard workflow artifacts, not dedicated criterion-level evidence for AT-084–095. No AC or AT status is promoted by this CI.

### Current disposition
- Implemented and CI-verified: Manager legacy creator scope, Manager catalogue/stock/FX field minimization, Manager ledger search minimization, Warehousekeeper assigned-warehouse physical fulfilment and operational ledger projection.
- AC-CR-ACL-001–003, 007–008 remain PARTIAL / NOT_VERIFIED at criterion level; the current legacy slice is safer but does not implement quote/current-assignee scope or the full route/field matrix.
- AC-CR-ACL-004–006, 010–012 retain the domain prerequisites recorded in §5.99. AC-CR-ACL-009 remains blocked by owner decision NS-473. AT-084–095 remain `DESIGN_COMPLETE_BLOCKED`.
- W1-P2 remains `IN_PROGRESS`; no DONE_VERIFIED claim. PR #36 remains Draft and unmerged. Separate explicit owner approval is still required for merge.
- Next action: final review of the complete PR diff and bounded evidence/disposition pass. Keep absent quote, seller, counterparty and document routes fail-closed; do not broaden the package by inventing missing domain policy.


## 5.101. W1-P2 — integrated PR #36 diff review and bounded evidence index — 2026-12-08

**Review result:** bounded legacy ACL implementation is internally consistent with the approved deny-by-default rules in Master Specification §12 and SPEC-004 v0.3 for the touched current-source routes. No merge or policy expansion is performed. W1-P2 remains `IN_PROGRESS`.

### Final PR diff inventory
- PR #36 head: `5f7dfe8663d7b2bc6420bfb0e099b28373f2f3d2`; base main: `e78c0ac8af7f92cc30b51112e89553915b673883`.
- Compare: 36 commits ahead, 0 behind; 11 changed files; no unexpected paths.
- Files: `server/db.ts`, `server/store.ts`, `server/store.test.ts`, `server.ts`, `server/auth.integration.test.ts`, `shared/types.ts`, `src/App.tsx`, `src/components/CatalogView.tsx`, `e2e/session-isolation.spec.ts`, `docs/spec/NEXORA_ROLE_PERMISSION_MATRIX_DRAFT.md`, `docs/PROJECT_EXECUTION_STATE.md`.
- No submitted PR reviews or inline review threads exist. This is an implementation-side review, not independent reviewer approval.

### Code-to-test evidence index
| Boundary | Implementation reference | Regression reference / assertion |
|---|---|---|
| Stable creator attribution and unique-only historical backfill | `server/db.ts:1003–1080`, migration `0013_resource_creator_membership_attribution` | `server/store.test.ts:160–307`; migration/tenant integrity, creator ownership, ambiguous ownership remains unassigned |
| Manager owner-scoped legacy snapshot, redacted catalogue, restricted FX and warehouse directory | `server/store.ts:2152–2205`; `server.ts:843–873`, `server.ts:1275+` | `server/store.test.ts:160–307`; `server/auth.integration.test.ts:1125–1150` plus state checks around 950–975 |
| Manager standalone reservation fail-closed and no side effects | `shared/types.ts` Manager capability; `server.ts:1113+` permission-gated command | `server/store.test.ts:160–260`; `server/auth.integration.test.ts:1390–1475`; denied stock writes also compared before/after at 1500–1540 |
| Manager ledger actor scope, field redaction and no hidden-field search side channel | `server.ts:979–1040`; `server/store.ts:2877–2995` | `server/store.test.ts:230–307`; `server/auth.integration.test.ts:1435–1480` |
| Warehousekeeper assigned-warehouse physical fulfilment and operational ledger projection | `server/store.ts:3008+`; `server.ts` reservation/ledger routes | `server/store.test.ts:309+`; `server/auth.integration.test.ts:980–1125`, including denied unassigned warehouse, minimized DTO, search/count, and no-write checks |
| Manager browser projection after role/session switch | `src/App.tsx:668–669`; `src/components/CatalogView.tsx:46–47` | `e2e/session-isolation.spec.ts:422–465`, verifies no FX, CSV, price, stock/transit/reserve controls after switch |

### Evidence artifacts and validation boundary
- Exact code head `3abbe472a84daf961b5a6c68d3fec9bd2ff2619a`: CI #1396 / run `48080742333` SUCCESS. It includes TypeScript, server tests, browser acceptance (19 passed), build, production-start smoke and all evidence upload/cleanup steps.
- CI #1396 browser/session artifact ID `16175988276`, 240215 bytes, SHA-256 `b84c466615d47425bc237f3e06641e9c021aea0dc4a457596cc0750a11787511`.
- CI #1396 SPEC-016 harness artifact ID `16177795527`, 7122 bytes, SHA-256 `3a24fe1781275a843d14be0d22f5307052738cd0219fa06176d6356a657b326a`.
- CI #1396 AT-127 artifact ID `16177156575`, 7218 bytes, SHA-256 `dda5f920fb536e9a7e2d96bc62523ee8071bb88dc5480ef077fc45e35b47c8ca`.
- CI #1396 W1-P1 runtime/migration artifact ID `16177546834`, 3807 bytes, SHA-256 `9851d388cfe1b760ebc4e0f31e639dd3b50a178d775a0f3079113a26eb986f6c`.
- Documentation/matrix head `5f7dfe8663d7b2bc6420bfb0e099b28373f2f3d2` triggers CI #1397 / run `48081370649`. At review time GitHub reports `in_progress`; Chromium installation is still running and TypeScript/server/browser/build steps have not started. It is not evidence yet. No manual dispatch/re-run.
- The standard artifacts above are workflow evidence only. They are not dedicated AT-084–095 criterion artifacts and do not promote AC/AT statuses. The code-to-test index above is the bounded legacy slice evidence map; a complete criterion-level manifest/request-response/before-after/reviewer bundle remains outstanding for AT-084–095.

### Review findings and residual boundaries
- No direct evidence found in this diff of cross-tenant client-controlled scope: the touched routes use authenticated tenant/store context; the tests attempt tenant/warehouse query overrides and assert they do not widen the Warehousekeeper projection.
- Manager product and ledger projections are restricted before serialization; Manager ledger search predicates are restricted to SKU, preventing count inference from redacted details/impersonation metadata.
- Manager standalone reservation create/release is denied at the capability/store boundary until quote/current-assignee workflow exists; no legacy global fallback is introduced.
- Warehousekeeper physical fulfilment is restricted by active membership and current warehouse grant; operational ledger is assigned-warehouse/action allowlisted and field-minimized.
- This review does not certify untouched endpoints, full export/download ACL, full quote/seller/counterparty/document domains, impersonation exit or offboarding portfolio reassignment. Those remain the explicit cross-domain gaps in §5.99–5.100.
- No new source-code defect was identified in the bounded paths reviewed. No source code or test assertion was weakened during this review.

### Disposition
- Bounded implementation-side diff review: COMPLETE.
- Exact code head CI #1396: SUCCESS.
- Documentation/matrix head CI #1397: IN_PROGRESS at time of record; must be checked before PR lifecycle transition.
- PR #36: OPEN / DRAFT / not merged. No independent review submitted. Keep Draft until CI #1397 completes and evidence/reviewer disposition is addressed.
- W1-P2: IN_PROGRESS; not DONE_VERIFIED. AC-CR-ACL-001–012 and AT-084–095 remain at their previously recorded partial/blocked/not-verified statuses.
- Next action: check existing CI #1397 only (do not dispatch a new run); if green, perform the final documentation/head consistency check and prepare the bounded package for independent review. Merge still requires separate explicit owner approval.


## 5.102. W1-P2 — CI #1398 completion and PR head consistency — 2026-12-08

**Purpose:** reconcile the stale CI/head references in §5.101 with the final GitHub state after the documentation commit. This is a status/evidence correction only; no source, test, policy, scope, or AC/AT disposition changes.

### Verified GitHub state
- CI #1397 / run `48081370649`, head `5f7dfe8663d7b2bc6420bfb0e099b28373f2f3d2`: `CANCELLED`. It was superseded by a subsequent push; it is not a failing result and is not the final-head validation.
- CI #1398 / run `48082574967`, head `76f07aabb08204299b3f244fb7607be71037d93b`: `SUCCESS`.
- CI #1398 contains one job, `Typecheck, tests and build`; all steps completed successfully: dependency install, Chromium install, TypeScript, server tests, browser acceptance, application build, production startup smoke, four evidence uploads, and cleanup.
- The successful check-run is attached to exact PR head `76f07aabb08204299b3f244fb7607be71037d93b`; the run's PR association also reports that exact head and base `e78c0ac8af7f92cc30b51112e89553915b673883`.
- PR #36 remains OPEN / DRAFT / not merged; GitHub reports `mergeable_state=clean`. No submitted PR reviews or inline review comments were present at verification.
- CI #1398 was inspected read-only. No manual dispatch or rerun was performed.

### Corrected disposition
- The stale statements in §5.101 that CI #1397 was still in progress and that the previous head was the current head are superseded by this section.
- Current verified PR head: `76f07aabb08204299b3f244fb7607be71037d93b`.
- Latest exact-head CI: #1398 / `48082574967` — SUCCESS.
- CI #1397 / `48081370649` — CANCELLED after superseding push, not a red failure.
- W1-P2 remains `IN_PROGRESS`; PR #36 remains Draft and unmerged. AC-CR-ACL-001–012 and AT-084–095 retain their existing partial / blocked / not-verified dispositions. CI success does not close cross-domain requirements or establish criterion-level acceptance.
- Next step: retain the bounded package for independent review and resolve the documented domain/owner blockers through the existing roadmap. Merge still requires separate explicit owner approval.

## 5.103. YCR continuation protocol and reconciliation of PR #36 head — 2026-12-08

### Owner instruction and durable continuation trigger
- Владелец потребовал перед каждым продолжением обязательно проверять, что предполагаемые действия не дублируют уже выполненную работу, и закрепить короткую команду для запуска полного цикла сверки документов и исполнения.
- В `docs/PROJECT_WORK_PROTOCOL.md` добавлен §11: команда **«Продолжай по протоколу YCR»** запускает повторную сверку Git/веток/PR/точных CI SHA, чтение актуального журнала и нормативных источников, anti-duplicate check по коммитам/исходникам/тестам/артефактам, выполнение следующего разрешённого пакета, пост-проверку и запись доказательств.
- Тот же регламент применяется по умолчанию к сообщениям «Далее» и «Продолжай»; триггер — удобный явный сигнал, а не условие для соблюдения правил. CI проверяется read-only; ручной запуск запрещён. Merge PR требует отдельного разрешения.
- Commit регламента: `a4564fe0958e347df3b29a54ccc433d919eb0ba3`; новый blob SHA: `213aa5e4d136d8c594a78e7f94b15a87ee09106c`.

### Проверка противоречия в §5.102
- GitHub PR #36 подтверждает текущий head `52369348c239a1796be1a88cf4d97fe05b468335`, base `e78c0ac8af7f92cc30b51112e89553915b673883`; PR остаётся OPEN / DRAFT / не слит.
- Для точного head `52369348c239a1796be1a88cf4d97fe05b468335` существующий CI #1399 / run `48084942272` завершён с conclusion `success`. Проверка была read-only; новый CI вручную не запускался.
- Следовательно, §5.102 содержит устаревшие сведения о head `76f07aabb08204299b3f244fb7607be71037d93b` и CI #1398. Они были верны для предыдущего коммита, но не описывают текущий PR head. Этот раздел фиксирует актуальное состояние, не переписывая историю предыдущего запуска.
- Последующая фиксация этого раздела и следующая фиксация протокола вызовут обычный CI через push; после фиксаций проверить существующие runs на точном новом HEAD, не dispatch/re-run.

### Anti-duplicate gate и следующий шаг
- Не повторять W1-P1: он завершён и влит в `main`.
- Не повторять W1-P2 implementation, bounded diff review, crosswalk или уже выполненные тесты. PR #36 остаётся отдельным Draft PR с независимой приёмкой и criterion-level evidence/domain blockers; CI success не закрывает AC-CR-ACL-001–012 и AT-084–095.
- Ранее заявленный переход непосредственно к «P3» не считается утверждённым изменением очереди. Перед новой реализацией требуется завершить сверку активной очереди по каноническому unified roadmap и точным остаткам W1-C…W1-F / пакетов §5.92, не дублируя закрытые bounded slices. Выбрать следующий независимый пакет по критическому пути и зависимостям.
- Следующий шаг: сверить полную очередь Wave 1 и точные статусы SYNC/SEC/AUDIT/OPS в roadmap, SPEC-002, SPEC-015, SPEC-016 и коде; затем начать один недублирующий пакет с чётким DoD. Не объявлять W1-P2 или Wave 1 завершёнными.


## 5.104. YCR continuation — canonical W1-P2 gate and exact CI reconciliation — 2026-12-08

**Task:** `YCR-W1-P2-CANONICAL-STATE-RECONCILIATION-03`  
**Status:** `BLOCKED` for further implementation/acceptance; read-only Git, specification and evidence reconciliation completed. No source code, tests, schema, or normative policy changed.

### Exact repository state
- `main`: `e78c0ac8af7f92cc30b51112e89553915b673883`.
- W1-P2 branch `work/w1-p2-acl-data-access-matrix`: `6b6059371cec50c63310edb35e839833ca59ef8a`.
- PR #36: OPEN / DRAFT / NOT MERGED; base is exact `main` SHA above; PR head matches the branch head.
- Existing CI #1401 / run `48141144540`: SUCCESS on exact PR head `6b6059371cec50c63310edb35e839833ca59ef8a`. This confirms the PR's combined TypeScript/tests/build workflow only; it does not produce the missing dedicated AT-084–095 criterion bundle or independent review.
- W1-P3 branch and PR #37: OPEN / DRAFT / NOT MERGED; head `c44240423dc112f21be98222ae8b0f1a68f01c75`; CI #1409 / run `48144849721`: SUCCESS on that exact head. This is documentary reconciliation CI; P3's bounded freshness and AT-124 work must not be repeated.
- No PR reviews are submitted for #36 or #37. No PR merge occurred. No CI was manually dispatched or rerun.

### Canonical source reconciliation
- The required process file is `docs/PROJECT_WORK_PROTOCOL.md` (not repository-root `PROJECT_WORK_PROTOCOL.md`); it exists on `main`. The current `main` journal remains at §5.95 because active W1-P2/P3 execution records are in their unmerged PR branches. This branch journal is therefore the latest detailed P2 record, not evidence that its contents are already in `main`.
- Master Specification file `docs/history/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md` explicitly records owner approval of normative content SHA-1 `75e2847947d9ec588c7e03269d10161bef052024`. However, G10 remains `IN PROGRESS`, §162 retains pre-approval checklist language, §221 says implementation is prohibited until v1.0 approval, and §309 retains a separate implementation-authorization gate. The recorded approval and the remaining normative gate language are inconsistent; no executor may silently resolve that contradiction.
- Unified Wave 1 roadmap §5.92/§5.95 keeps the five owner-facing packages in order: P1, P2, P3, P4, P5. P1's bounded package is merged and must not be repeated. P2 is the active canonical package; a P3 branch existing does not reorder the roadmap.
- SPEC-002 AC-CR-ACL-001–012 and SPEC-015 NEXORA-AT-084–095 remain criterion-level NOT_VERIFIED / DESIGN_COMPLETE_BLOCKED. SPEC-016 ACL/QTE/DOC overlays define deterministic fixture contracts but do not create the absent quote/seller/counterparty/document application domains.
- P2's completed bounded legacy work and integrated diff review are recorded in §5.97–5.103. Do not repeat creator-attribution migration, Manager field/ledger redaction, Warehousekeeper assigned-warehouse projection, Manager fail-closed reservation handling, their existing regressions, or completed CI checks.
- Remaining P2 blockers remain: quote creator/current-assignee/reassignment and release reason workflow; seller allowlist; counterparty field-minimized domain; revision-bound artifacts; atomic offboarding portfolio reassignment; NS-473 impersonation safe exit/return-grant/re-auth/expiry/replay decision; complete criterion-level route/field matrix and dedicated evidence/reviewer disposition.

### Execution decision
- The bounded P2 implementation-side diff review is already complete (§5.101); exact current PR-head CI #1401 is green. There is no new code defect or independent implementation slice identified in the current-source domains that can close the outstanding cross-domain requirements without inventing missing product policy/domain models.
- The remaining P2 work is not another round of legacy ACL code: it requires the missing owner/domain decisions and dependent commercial/document aggregates, plus independent review and dedicated criterion-level evidence. These cannot be manufactured by rerunning existing tests or treating generic CI artifacts as acceptance.
- P3 remains an existing bounded branch, not the next canonical package. P4/P5 must not be started as new owner-facing packages while P2 remains unresolved. No test rows, AC statuses, roadmap, or normative requirements are changed by this reconciliation.

### Next permitted step
Obtain and record the outstanding owner/domain decisions and independent review for the existing W1-P2 package; reconcile Master Specification G10/implementation-authorization wording through the established owner approval process. After those blockers are resolved, complete only the newly enabled P2 scope and its dedicated AT-084–095 evidence. Keep PR #36 and #37 Draft and unmerged; merge requires separate explicit owner approval.


## 5.105. W1-P2 — exact-head CI #1410 completion and continuation gate — 2026-12-08

**Task:** `YCR-W1-P2-EXACT-HEAD-CI-RECONCILIATION-04`  
**Status:** `BLOCKED` for further implementation/acceptance; exact-head CI verification and journal reconciliation completed. No application code, tests, schema, fixture definitions, or normative requirements changed.

### Exact GitHub state
- Canonical `main`: `e78c0ac8af7f92cc30b51112e89553915b673883`.
- W1-P2 branch `work/w1-p2-acl-data-access-matrix`: `59158f0289c4dfe42ef32940a63b3f25e5f20f45`.
- PR #36: OPEN / DRAFT / NOT MERGED; base `main` is the exact SHA above; PR head matches the branch head.
- CI #1410 / run `48145340229`: **SUCCESS** on exact head `59158f0289c4dfe42ef32940a63b3f25e5f20f45`. The single job, `Typecheck, tests and build`, completed successfully.
- CI #1410 was inspected read-only. No manual dispatch or rerun was performed.
- PR #37 / W1-P3 remains OPEN / DRAFT / NOT MERGED at `c44240423dc112f21be98222ae8b0f1a68f01c75`; its existing CI #1409 / run `48144849721` is SUCCESS on that exact head. This does not reorder the canonical Wave 1 package sequence.
- No submitted PR reviews were found for #36. No PR was merged.

### Anti-duplicate and acceptance boundary
- This verification supersedes the pending-CI statement in §5.104; it does not supersede its source, scope, owner/domain, or acceptance findings.
- The existing W1-P2 bounded implementation and implementation-side diff review are already recorded in §5.97–5.103. No repeat implementation, regression suite, or broad audit was performed.
- CI #1410 verifies the configured combined workflow only. It does not supply the dedicated criterion-level evidence bundle or independent reviewer disposition for NEXORA-AT-084–095; AC-CR-ACL-001–012 and AT-084–095 are not promoted to PASS.
- The remaining W1-P2 blockers are unchanged: quote creator/current-assignee/reassignment and release-reason workflow; seller allowlist; field-minimized counterparty domain; revision-bound artifacts; atomic offboarding portfolio reassignment; NS-473 impersonation safe exit/return-grant/re-auth/expiry/replay decision; complete route/field matrix, dedicated evidence, and independent review.
- The Master Specification records owner approval of normative baseline SHA-1 `75e2847947d9ec588c7e03269d10161bef052024`, while G10 remains IN PROGRESS and §§162, 221 and 309 retain unresolved final-approval / implementation-authorization language. This contradiction remains an owner-level gate and is not resolved by CI.

### Next permitted step
Obtain and record the outstanding owner/domain decisions, reconcile the Master Specification G10 and implementation-authorization wording through the established owner process, and obtain independent review for the existing W1-P2 package. Then implement only newly authorized P2 scope and produce its dedicated AT-084–095 evidence. Keep PR #36 and #37 Draft and unmerged; merge requires separate explicit owner approval.



## 5.106. W1-P2 — exact-head CI #1411 completion and current-head reconciliation — 2026-12-08

**Task:** `YCR-W1-P2-EXACT-HEAD-CI-RECONCILIATION-05`  
**Status:** `BLOCKED` for further implementation/acceptance; exact-head CI verification completed. This entry records the new documentation-only head and its automatic CI. No application code, tests, schema, fixture definitions, or normative requirements changed.

### Exact GitHub state
- Canonical `main`: `e78c0ac8af7f92cc30b51112e89553915b673883`.
- W1-P2 branch `work/w1-p2-acl-data-access-matrix`: `de1877b146b8480bdd55f4c1ec08bb4f0273f225`.
- PR #36: OPEN / DRAFT / NOT MERGED; base remains the exact `main` SHA above; PR head matches the branch head.
- CI #1411 / run `48146181153`: **SUCCESS** on exact head `de1877b146b8480bdd55f4c1ec08bb4f0273f225`.
- The single job, `Typecheck, tests and build`, completed successfully. TypeScript, server tests, browser acceptance, application build, production startup smoke, browser/SPEC-016/AT-127/W1-P1 evidence uploads, and cleanup all succeeded.
- CI #1411 was inspected read-only. No manual dispatch or rerun was performed.
- PR #37 remains OPEN / DRAFT / NOT MERGED at `c44240423dc112f21be98222ae8b0f1a68f01c75`; its previously verified CI #1409 remains historical evidence for that exact P3 head. No PR was merged.

### Anti-duplicate and acceptance boundary
- This entry supersedes the pending-CI statement from the previous continuation check; it does not change the canonical Wave 1 order or the P2 acceptance disposition.
- W1-P1 bounded scope remains merged and must not be repeated. W1-P2 bounded legacy implementation and implementation-side diff review remain completed as recorded in §§5.97–5.105. No repeat implementation, regression suite, or broad audit was performed here.
- CI #1411 validates the configured workflow on the exact current P2 head. It does not provide the dedicated criterion-level evidence bundle or independent reviewer disposition for NEXORA-AT-084–095. AC-CR-ACL-001–012 and AT-084–095 are not promoted to PASS.
- PR #36 has no submitted independent review at this check and remains Draft. No merge was performed.
- Remaining P2 blockers are unchanged: quote creator/current-assignee/reassignment and release-reason workflow; seller allowlist; field-minimized counterparty domain; revision-bound artifacts; atomic offboarding portfolio reassignment; NS-473 impersonation safe exit/return-grant/re-auth/expiry/replay decision; complete route/field matrix, dedicated evidence, and independent review.
- The Master Specification records owner approval of normative baseline SHA-1 `75e2847947d9ec588c7e03269d10161bef052024`, while G10 remains IN PROGRESS and §§162, 221 and 309 retain unresolved final-approval / implementation-authorization language. CI success does not resolve this owner-level contradiction or authorize the missing domain behavior.

### Next permitted step
Obtain and record the outstanding owner/domain decisions, reconcile the Master Specification G10 and implementation-authorization wording through the established owner process, and obtain independent review for the existing W1-P2 package. Then implement only newly authorized P2 scope and produce dedicated AT-084–095 evidence. Keep PR #36 and #37 Draft and unmerged; merge requires separate explicit owner approval.


## 5.104. W1-P3 — snapshot freshness and mutation/refresh separation — 2026-12-08

**Task:** `W1-P3-CLIENT-FRESHNESS-01`  
**Package:** W1-P3 API COMMANDS + CLIENT SYNCHRONIZATION  
**Bounded scope:** AC-CR-SYNC-001–002 / NEXORA-AT-120–121.  
**Status:** IN_PROGRESS — implementation and regression scenario committed; exact-head CI and full verification pending.

### Anti-duplicate and dependency check
- Canonical Wave 1 crosswalk §5.92 groups SYNC-001–013 plus SYNC-013 bootstrap into one W1-P3 package. Existing bounded evidence for AT-122, AT-127, AT-129 and AT-130 is retained and is not repeated.
- P2 PR #36 remains OPEN / DRAFT / unmerged. This P3 client freshness slice does not modify authorization policy, server ACL, schema or domain mutation semantics; it is isolated to client snapshot lifecycle and a browser regression. Full P2 ACL acceptance remains dependency-blocked as recorded in §§5.99–5.103.
- Main baseline: `e78c0ac8af7f92cc30b51112e89553915b673883`. No existing branch named `work/w1-p3-client-freshness` existed when created.

### Implemented
1. `src/App.tsx` now records snapshot freshness as `fresh/loading/stale/error` and stores `lastSuccessfulSyncAt` after a successful snapshot read.
2. A failed refresh preserves the last known snapshot, marks it stale, exposes the safe error and last successful timestamp, and offers an explicit refresh action.
3. Mutation success is no longer conflated with the subsequent snapshot refresh. If the mutation succeeded but its follow-up GET fails, the caller still completes its success path; the UI separately marks the displayed snapshot stale. This prevents a successful mutation from being presented as failed or inviting an accidental duplicate submit.
4. `e2e/session-isolation.spec.ts` adds a controlled browser scenario: reservation POST succeeds, follow-up state GET returns synthetic 503, the prior snapshot remains visible and stale, the mutation success notification remains, and a manual refresh restores the fresh state.

### Validation boundary
- Post-write GitHub fetch verified the changed App and E2E files and the expected freshness, stale-preservation, mutation-success and recovery assertions.
- No local test/build execution is claimed. Exact-head CI has not yet been observed for this branch.
- AC-CR-SYNC-001–002 remain `NOT_VERIFIED`; AT-120–121 remain `DESIGN_COMPLETE_BLOCKED` until exact acceptance evidence and reviewer disposition exist. This bounded regression is not a full AT pass.
- No server API, DB schema, operationId/idempotency, expectedVersion, ACL, security policy or production configuration changed.

### Git
- Branch: `work/w1-p3-client-freshness`.
- App commit: `39c3e817b53d504b6475a7cc743a7b2ce10d3e32`; final App correction commit: `d2d81cf40019eada00cb90f65a54ff74c409db24`.
- E2E commits: `3e0ca3f8d4676b07d4581965745c7e8da01cd185`, `1438511e77a230fc68503d6b2f0a31d0ab81f732`, `65d0c7d2bacd5ae0c63803cb4256cabf8e8505b0`, `ee5ee38134bc27c5c73034db0c22de8896a4b3ee`.
- App blob SHA: `95c14a18a4312cbffd4c18bdd0356560cbef1c09`; E2E blob SHA: `078bda2d68117e5de92e82e80b437fe2579f6918`.
- Current branch HEAD at journal entry: `ee5ee38134bc27c5c73034db0c22de8896a4b3ee`.

### Next step
Open/retain a Draft PR for this isolated P3 slice, inspect only its automatically-created CI run on the exact PR head, correct any failures without weakening assertions, then update this section with exact CI/job results and final HEAD. Do not merge. Continue the remaining P3 crosswalk only after this bounded slice is verified.


## 5.105. W1-P3 client freshness slice — exact-head CI verification — 2026-12-08

**Task:** `W1-P3-CLIENT-FRESHNESS-01`  
**PR:** #37 — OPEN / DRAFT / NOT MERGED  
**Status:** `READY_FOR_REVIEW` for this bounded implementation slice only. W1-P3 remains `IN_PROGRESS`; Wave 1 remains incomplete.

### Exact Git and CI reconciliation
- Canonical `main` remains `e78c0ac8af7f92cc30b51112e89553915b673883`.
- PR #36 / W1-P2 head: `6b6059371cec50c63310edb35e839833ca59ef8a`; CI #1401 / run `48141144540`: **SUCCESS**. TypeScript, server tests, browser acceptance tests, build, production startup smoke and evidence upload steps completed successfully.
- PR #37 / W1-P3 head: `4b00370a183b0062dbeed288d459d2fcbabad3ea`; CI #1402 / run `48142537866`: **SUCCESS** on this exact SHA. All workflow steps succeeded: dependency install, Chromium install, TypeScript, server tests, browser acceptance tests, build, production startup smoke, browser/SPEC-016/AT-127/W1-P1 evidence uploads and cleanup.
- PR #36 and #37 remain open Drafts, no merge and no reviewer approvals. CI success is not independent acceptance.
- PR #37 is based on `main`, while PR #36 remains unmerged. Both branches touch shared application/browser-test surfaces; before any future merge, reconcile/rebase and rerun the normal PR CI against the resulting exact head. No merge performed.

### Evidence artifacts from CI #1402
- `w1-f-client-session-isolation-playwright`: artifact `16205912348`, SHA-256 `ab5bce865a0c5a732fb7b2d63eef79f1e1ed0820b0c4603fcc34aa395d28cf18`.
- `nexora-spec016-harness-evidence`: artifact `16205857290`, SHA-256 `a093391aac8cf88c3bdcf3c327277827a1cad9db6af249904e9f03fb43668208`.
- `w1-p1-platform-runtime-migration-evidence`: artifact `16205652502`, SHA-256 `599f6b036691fb0bc522dbd80facf53beffdde65f676679ba2a49392cee8692f`.
- `nexora-at127-acceptance-evidence`: artifact `16205532559`, SHA-256 `4e9df26af0a4734ed7d883baf111c5d18df514738ec85ffdb3d67323cae4ff18`.
- Artifacts are retained until 2026-12-22. AT-127 artifact is a reused workflow artifact, not a rerun or status promotion.

### Acceptance boundary
- Bounded client freshness/mutation-refresh implementation and its new browser regression passed the PR CI.
- AC-CR-SYNC-001–002 remain `NOT_VERIFIED`; AT-120–121 remain `DESIGN_COMPLETE_BLOCKED` pending criterion-level evidence manifest and independent reviewer disposition. Do not promote them to PASS based on the general CI.
- Existing bounded evidence for AT-122, AT-127, AT-129 and AT-130 is reused, not repeated.
- No server API/schema, idempotency/version contract, ACL, security policy, production configuration or real data changed.

### Process/source note
- The canonical `main` version of `PROJECT_WORK_PROTOCOL.md` currently ends at §10 and does not yet contain the §11 continuation trigger; that addition exists on the separate P2 PR #36 branch and is not yet canonical on `main`. This does not block execution of the owner's explicit protocol message in this conversation.
- `PROJECT_EXECUTION_STATE.md` §5.104 records the pre-CI state and an earlier intermediate head; this §5.105 supersedes its CI/status/HEAD fields for the bounded P3 slice. Historical commit chain is retained.

### Next action
Continue the single integrated W1-P3 crosswalk for remaining SYNC criteria (AC-CR-SYNC-003–013 and bootstrap) against Master Spec, SPEC-015, SPEC-016 and current code/tests. Keep completed AT evidence; do not repeat AT-122/127/129/130. Identify the next non-duplicative implementation bundle and external dependencies before editing. No merge without separate owner approval.


## 5.106. W1-P3 — synchronous duplicate-submit guard across modal forms — 2026-12-08

**Task:** `W1-P3-SUBMIT-GUARD-01`  
**Traceability:** Wave 1 / W1-P3 → Master Specification CR-SYNC → AC-CR-SYNC-005 → NEXORA-AT-124 → SPEC-016 F-IDENTITY, F-COMMERCIAL, F-STOCK, F-TRANSFER, F-RESERVATION.  
**Status:** `IN_PROGRESS` — implementation and deterministic browser test committed; exact-head CI pending.

### Anti-duplicate check
- Existing modal forms already had visual `submitting` state and disabled submit buttons, but their handlers only used asynchronous React state. No synchronous in-flight guard prevented two submit events from entering the handler before the disabled render was applied.
- Existing AT-122 tests deliberately dispatch two independent release commands and exercise snapshot concurrency; that is not a duplicate-submit test for one form. AT-127, AT-129 and AT-130 remain reused and untouched.
- This change closes only the modal form double-dispatch gap; it does not claim the full AC-CR-SYNC-005 unified policy across every page-level/admin action, close/Escape policy or every keyboard/browser combination.

### Implemented
- Added a synchronous `useRef` in-flight lock to all five stateful modal submit handlers in `src/components/Modals.tsx`: reservation, transfer, stock adjustment, product create/edit and account switch.
- Each handler checks the ref before validation/dispatch, locks before invoking the async operation, and unlocks in `finally`; existing disabled UI state and error handling remain intact.
- Added an AT-124 Playwright regression in `e2e/session-isolation.spec.ts`: after opening the reservation form, the harness synchronously invokes `requestSubmit()` twice while the first command is pending and asserts exactly one POST reaches the mocked API and one success path completes.
- No server routes, DB/schema, business command semantics, ACL, session policy or production data changed.

### Verification boundary
- Post-write fetch verified five refs, five guards, five lock assignments and five finally unlocks in the modal file; browser test and exact one-request assertion were present in the E2E file.
- No local test execution is claimed. CI on the new final PR head is pending; AT-124 is not promoted to PASS until its exact-head browser run and evidence are inspected.
- AC-CR-SYNC-005 remains `NOT_VERIFIED`; this is a bounded implementation slice, not full criterion acceptance.

### Git
- Branch: `work/w1-p3-client-freshness`; PR #37 remains OPEN / DRAFT / not merged.
- Modal commit: `bdc35ee07de366c829ba641ab63b19f990e08c06`; blob `f2aca2c2b7427bc676ce80ce5300e8108b2b4360`.
- E2E commit: `f0ec10e92bc9dfc6905280ab70500609eb87365e`; blob `f45e8b39afc1144543e02872a1335a947d2a4a2e`.
- HEAD before this journal update: `f0ec10e92bc9dfc6905280ab70500609eb87365e`.

### Next step
Inspect the automatically triggered CI on the exact final commit after this journal update. If the AT-124 test fails, fix the actual race without weakening the one-command assertion. If it passes, record exact CI/evidence and continue the integrated W1-P3 crosswalk; do not merge PR #37.


## 5.107. W1-P3 — AT-124 synchronous duplicate-submit guard — exact-head CI verification — 2026-12-08

**Task:** `W1-P3-SUBMIT-GUARD-01`  
**Traceability:** Wave 1 / W1-P3 → Master Specification CR-SYNC → AC-CR-SYNC-005 → NEXORA-AT-124 → SPEC-016 F-IDENTITY, F-COMMERCIAL, F-STOCK, F-TRANSFER, F-RESERVATION.  
**Status:** `READY_FOR_REVIEW` for the bounded duplicate-submit implementation and its CI regression only. AC-CR-SYNC-005 remains `NOT_VERIFIED`; W1-P3 and Wave 1 remain `IN_PROGRESS`.

### Exact Git and CI
- Canonical `main`: `e78c0ac8af7f92cc30b51112e89553915b673883`.
- PR #36 / W1-P2: OPEN / DRAFT / NOT MERGED; head `6b6059371cec50c63310edb35e839833ca59ef8a`; CI #1401 / run `48141144540`: SUCCESS on exact head.
- PR #37 / W1-P3: OPEN / DRAFT / NOT MERGED; head `30b95b071aa9705d201b73c3d8f26b48fb83e1bd`.
- CI #1406 / run `48143376621`: **SUCCESS** on exact PR #37 head `30b95b071aa9705d201b73c3d8f26b48fb83e1bd`.
- TypeScript, server tests, browser acceptance tests, build, production startup smoke and all configured evidence upload/cleanup steps succeeded. The browser acceptance job includes the AT-124 synchronous double-`requestSubmit()` regression and its exactly-one-reservation-POST assertion.
- No manual CI run was started. Runs #1403–1405 were automatically superseded/cancelled; they are not acceptance evidence.

### CI artifacts
- `w1-f-client-session-isolation-playwright`: artifact `16206227477`, SHA-256 `0d2ff08eb3025e06527488d0ebf19165e806f3815a5b31e018e4c14fb5ffffc0`.
- `w1-p1-platform-runtime-migration-evidence`: artifact `16206222521`, SHA-256 `9d2453719137126edb1a6b1c7fd08768f37a38a4601027b7deaa070bd0b016bd`.
- `nexora-spec016-harness-evidence`: artifact `16205817919`, SHA-256 `2e5051a2ec020b7eecfc59170e120d9f3c26b25d395ffc3fc080398aae77b5c2`.
- `nexora-at127-acceptance-evidence`: artifact `16205677871`, SHA-256 `44275b28ec02653cdfeac84db13d3b96c0586012662bcbb1ab35899862bd0ed8`. This is the workflow's retained/reused AT-127 acceptance evidence; this run does not rerun or re-promote AT-127.
- Artifacts were non-expired at verification time.

### Acceptance boundary
- The exact-head CI validates the newly added AT-124 browser regression and the configured general workflow.
- This does not prove every AC-CR-SYNC-005 form/action path or all keyboard/browser permutations. AC-CR-SYNC-005 stays `NOT_VERIFIED`; AT-124 evidence is a passing CI regression, not independent reviewer sign-off.
- Existing AT-122, AT-127, AT-129 and AT-130 evidence was not repeated or status-promoted.
- No PR merged.

### Next action
Continue W1-P3 with the next non-duplicative SYNC bundle after the AT-124 guard: inspect and implement the client-visible unknown mutation outcome (AC-CR-SYNC-006 / AT-125) and business-conflict reconciliation (AC-CR-SYNC-007 / AT-126) only to the extent permitted by the existing API/operation contracts. Preserve no-automatic-POST-retry semantics, operation reference, authoritative refresh and explicit user reconfirmation; add deterministic tests and evidence. Do not start the bounded-bootstrap/pagination scope (AT-146/AC-CR-SYNC-013) as a substitute or overlap it with Wave 2 AT-145.


## 5.108. W1-P3 — next SYNC bundle crosswalk and normative implementation gate — 2026-12-08

**Task:** `W1-P3-UNKNOWN-OUTCOME-CONFLICT-01`  
**Traceability:** Wave 1 / W1-P3 → Master Specification CR-SYNC → AC-CR-SYNC-006 / AC-CR-SYNC-007 → NEXORA-AT-125 / NEXORA-AT-126 → SPEC-016 SYNC overlay (F-IDENTITY, F-COMMERCIAL, F-STOCK, F-TRANSFER, F-RESERVATION).  
**Status:** `BLOCKED` — read-only crosswalk completed; implementation is gated by the Master Specification v1.0 approval prerequisite. No code or test files changed in this step.

### Reconciled source findings
- AC-CR-SYNC-006 remains `NOT_VERIFIED`. Positive/negative criteria require client-visible unknown outcome after a dispatched write, an operation reference, a check/reconciliation path before any retry, and no automatic POST replay.
- Current `src/api.ts` contains `ApiMutationOutcomeUnknownError` with method and `requestMayHaveBeenProcessed`; transport tests distinguish a dispatched mutation with unknown outcome and assert no automatic replay. This is bounded transport classification only.
- SPEC-015's AT-127 note explicitly says durable idempotency, operation reconciliation and manual replay are not implemented by that bounded package. Current inspected client methods do not carry a client operationId for the applicable stock/reservation/transfer mutation calls, and no operation-status reconciliation path was identified. Do not promote AT-125 or claim its operation-reference criterion is met.
- AC-CR-SYNC-007 remains `NOT_VERIFIED`. API client preserves HTTP status/code in `ApiError`; API contract defines 409 `STATE_CONFLICT` / `VERSION_CONFLICT` behavior as refresh state and require an explicit user decision. Existing inspected App mutation handlers generally display the error message but do not perform a dedicated post-conflict authoritative snapshot reconciliation. This is a concrete client gap, not evidence that the server returns a current snapshot in its error DTO.
- SPEC-015 rows NEXORA-AT-125 and NEXORA-AT-126 remain `DESIGN_COMPLETE_BLOCKED`; SPEC-016 SYNC fixture contract calls for a controlled response barrier, session generation, request order, mutation operation ID, version and expected client state. Existing AT-122/124/127 evidence is not a substitute and was not rerun.
- Master Specification v1.0 states that implementation work remains prohibited until explicit Master Specification v1.0 approval (see its API/implementation gate and G10 approval status). The inspected canonical specification records G10 as `IN PROGRESS`, and this repository crosswalk did not identify an exact approved Master Specification v1.0 commit/owner approval. A general request to continue the project does not waive that explicit normative gate.

### Decision and scope boundary
- Do not change `src/api.ts`, `src/App.tsx`, server routes, persistence, operation/idempotency behavior or AT-125/126 tests until the required Master Specification v1.0 approval is recorded.
- AT-125 additionally depends on an approved operation identity/status contract and server-side idempotency/reconciliation support; do not invent an endpoint, response DTO or retention policy.
- AT-126's client-side 409 reconciliation is a valid bounded implementation candidate once the normative implementation gate is cleared. Expected behavior: preserve the original conflict, perform only an authoritative read refresh, show the conflict reason, keep the failed mutation un-replayed, and require a new explicit user action based on refreshed state.
- Do not start AC-CR-SYNC-013 / AT-146 here; it is a separate bounded-bootstrap/resource-separation scope and must not be conflated with Wave 2 AT-145.
- PR #37 remains OPEN / DRAFT / NOT MERGED. No CI was triggered by this read-only crosswalk. No merge performed.

### Next action
Resolve and record the formal Master Specification v1.0 approval gate and, for AT-125, the approved operation identity/status contract. Until then, keep the implementation blocked; continue only read-only traceability work that does not change normative requirements or code.


## 5.109. YCR continuation reconciliation — exact CI #1408 and Master Spec approval correction — 2026-12-08

**Task:** `YCR-CONTINUATION-RECONCILIATION-02`  
**Purpose:** reconcile the latest P3 journal entry against GitHub, correct the Master Specification approval statement in §5.108, and preserve the canonical Wave 1 package order.  
**Status:** `BLOCKED` for new P3 implementation; read-only reconciliation and CI verification completed. No application code or test files changed.

### Exact GitHub and CI state
- Canonical `main`: `e78c0ac8af7f92cc30b51112e89553915b673883`.
- Canonical `main` journal blob: `4b0acf8c757836425b695c2f61d754f2059307d3`; its active package header and §5.95 designate W1-P2 as the current owner-facing package.
- W1-P2 PR #36: OPEN / DRAFT / NOT MERGED; exact head `6b6059371cec50c63310edb35e839833ca59ef8a`; CI #1401 / run `48141144540`: SUCCESS on that exact head. No submitted review was found. The PR description and §5.99–5.103 retain unresolved cross-domain ACL/domain and owner-decision blockers; W1-P2 is not DONE_VERIFIED.
- W1-P3 PR #37: OPEN / DRAFT / NOT MERGED; exact head `776e717895c3537676e8111049742662b6b13bbd`; CI #1408 / run `48144121381`: SUCCESS on that exact head. Its single job passed TypeScript, server tests, browser acceptance, build, production-start smoke, evidence uploads and cleanup.
- CI #1407 was CANCELLED after superseding push and is not a failure or final-head evidence. No CI was manually dispatched or rerun.
- No PR was merged.

### Correction to §5.108 — Master Specification approval record
- The previous statement that no exact Master Specification v1.0 owner approval could be identified was inaccurate.
- The canonical Master Specification file `docs/history/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md` explicitly records **OWNER APPROVED** for normative content SHA-1 `75e2847947d9ec588c7e03269d10161bef052024`. The current Git blob is `4a89e8af32b919902ea67c3c7735d86506bdcd3c`.
- However, the same document is internally inconsistent about the remaining gate: §11 lists G10 — Final consistency and approval as `IN PROGRESS`; §162 still lists items before formal v1.0 approval; §221 says implementation remains prohibited until v1.0 approval; §309 says implementation remains subject to separate implementation authorization.
- Correct disposition: an explicit owner approval of the normative specification baseline **is recorded**, but the document's G10/final-approval and implementation-authorization language is not reconciled. Do not claim that the implementation gate is unambiguously cleared from the header alone. §5.108's “no approval record identified” claim is superseded by this correction.
- SPEC-015 (`docs/spec/NEXORA_EXECUTABLE_TEST_INVENTORY_DRAFT.md`) records owner approval for NEXORA-AT-127 only; AT-125 and AT-126 remain `DESIGN_COMPLETE_BLOCKED`. SPEC-016 (`docs/spec/NEXORA_TEST_DATA_FIXTURE_BLUEPRINT_DRAFT.md`) approval covers reusable harness/fixture implementation, not blanket application behavior changes or all 148 test rows.

### Canonical package order and anti-duplicate decision
- The canonical `main` execution state and §5.92/§5.95 retain W1-P2 ACL / DATA ACCESS MATRIX as the active owner-facing package. The separate P3 branch/PR does not change the canonical package order.
- P1 bounded scope is already merged and must not be repeated. P2 implementation and bounded review already exist on PR #36; do not repeat those changes or their completed CI. The remaining P2 gaps are the documented quote/current-assignee and reassignment flows, seller/counterparty/artifact domains, offboarding reassignment, impersonation exit and criterion-level AT-084–095 evidence/review.
- P3 freshness and AT-124 duplicate-submit slices already exist on PR #37 and have successful exact-head CI. Do not repeat them. AT-125/126 have only a read-only crosswalk; no operation-status/idempotency contract is approved for AT-125, and the 409 reconciliation contract for AT-126 is not yet evidenced by a dedicated authoritative-refresh path.
- Do not start AT-125/126 implementation or jump to P4/P5 while the canonical W1-P2 package remains unresolved and the Master Spec's G10/implementation-authorization contradiction remains open. No new AC, test ID, roadmap or tracker is created.

### Next permitted step
Continue the existing W1-P2 closeout through its already documented independent review and owner/domain blockers; separately reconcile the Master Specification G10/final-approval wording against its explicit owner-approval record before authorizing additional implementation. Keep PR #36 and #37 open Drafts; no merge without separate owner approval.

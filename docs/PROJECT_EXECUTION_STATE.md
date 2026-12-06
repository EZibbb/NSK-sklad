# NEXORA — журнал текущего исполнения

**Репозиторий:** `EZibbb/NSK-sklad`  
**Ветка:** `main`  
**Регламент:** [PROJECT_WORK_PROTOCOL.md](PROJECT_WORK_PROTOCOL.md) — обязателен перед каждым действием  
**Roadmap и прямые ссылки на ТЗ:** [Implementation audit report, разделы 5–6](history/NEXORA_IMPLEMENTATION_AUDIT_REPORT_2026-12-05.md)  
**Нормативное ТЗ:** [Master Technical Specification v1.0](history/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md)

> Этот файл — единственный источник текущего состояния работ. Не создавать параллельные execution tracker или статусные документы. История ниже дополняется после каждого шага; текущая задача всегда одна.

## 1. Текущее положение

- **Общий этап:** подготовка к реализации.
- **Текущая Wave:** Wave 1 — shared platform, identity, authorization, synchronization and audit foundations.
- **Активная задача:** `W1-PREP-01` — подготовить bounded Wave 1 implementation package с доказательной привязкой к исходному коду.
- **Статус:** `IN_PROGRESS` — read-only обследование исходников начато; bounded package ещё не готов.
- **Код:** изменения не разрешены в рамках этой задачи.
- **Тесты/build:** не запускать в рамках этой задачи.
- **Следующий разрешённый шаг:** read-only обследовать текущие исходники и тесты Wave 1, затем подготовить точный change package; запросить отдельное явное разрешение до любых изменений кода.

## 2. Подтверждённая исходная база

| Объект | Состояние / ссылка |
|---|---|
| Master Technical Specification v1.0 | Утверждена владельцем как нормативное ТЗ; утверждение не доказывает реализацию |
| Acceptance criteria | 148 основных AC в [SPEC-002](spec/NEXORA_ACCEPTANCE_CRITERIA_CATALOGUE_DRAFT.md) |
| Implementation baseline | [CSV, 148 строк](history/NEXORA_IMPLEMENTATION_AUDIT_BASELINE_2026-12-05.csv) |
| Detailed audit and roadmap | [Audit report + Wave 0–8 + direct traceability](history/NEXORA_IMPLEMENTATION_AUDIT_REPORT_2026-12-05.md) |
| Test design | [SPEC-015](spec/NEXORA_EXECUTABLE_TEST_INVENTORY_DRAFT.md) |
| Fixture blueprint | [SPEC-016](spec/NEXORA_TEST_DATA_FIXTURE_BLUEPRINT_DRAFT.md) |
| Baseline statuses | GAP 97; PARTIAL 50; NOT_VERIFIED 0; BLOCKED 1; IMPLEMENTED_VERIFIED 0 |

Статусы baseline относятся к оценке реализации на дату аудита. Их нельзя трактовать как процент готовности документации или как подтверждение завершённой реализации.

## 3. Активная задача — W1-PREP-01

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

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
- **Статус:** `PLANNED` — подготовка пакета ещё не завершена.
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

# DOCS_MAP — Какой документ для чего
# @file: DOCS_MAP

> **Решение D006:** при любом сомнении куда что записывать — открой этот файл. Один документ ≠ свалка. Каждый имеет цель.

---

## Принцип

> **Одна цель → один документ.** Если запись подходит к 2+ документам — значит цель размыта. Уточни.

---

## Карта документов

### Системные (мозг проекта)

| Документ | Цель | Что туда писать | Что НЕ писать |
|---|---|---|---|
| `CLAUDE.md` | Главный маршрутизатор, читается первым | Ссылки на ключевые файлы + правила выжимка | Подробности процесса |
| `_claude/INSTRUCTIONS.md` | Свод правил работы агента | Режимы / верификация / эскалация / запреты | Конкретные задачи |
| `_claude/WORKFLOW.md` | Методология задач | Шаблон чеклиста / уровни / 6-шаговый отчёт | Конкретные задачи |
| `_claude/NAV_INDEX.md` | Индекс «где какой файл» | Список файлов с описанием | Содержание этих файлов |
| `_claude/SESSION_CONTEXT.md` | Журнал работы | `@last` + LOG + статус проекта | Принятые решения (туда `decisions.md`) |
| `_claude/SKILL_MAP.md` | Карта скиллов с триггерами | Какой скилл когда вызвать | Содержимое скиллов |
| `_claude/DOCS_MAP.md` | Этот файл — карта целей | Куда что писать | — |

### Задачи

| Документ | Цель | Что туда |
|---|---|---|
| `_claude/tasks/README.md` | Методология иерархии | Принципы (атомарность, иерархия, статусы) |
| `_claude/tasks/active.md` | Активные задачи | Все от глобальных этапов до атомарных подзадач |
| `_claude/tasks/done.md` | Архив выполненных | Завершённые задачи с описанием результата |

### Исследование и решения

| Документ | Цель | Что туда |
|---|---|---|
| `_claude/research/decisions.md` | D### registry | Все принятые решения + D-кандидаты с триггерами активации |
| `_claude/research/inbox.md` | Входящие материалы | Ссылки / заметки / идеи к разбору. После разбора → переносится в concept/ или decisions.md |
| `_claude/research/notes/` | Свободные заметки | Опционально — длинные исследовательские записи |

### Концепция продукта (наполняется в Этапе 1)

| Документ | Цель |
|---|---|
| `_claude/concept/01_overview.md` | Что за продукт, целевая аудитория, value prop |
| `_claude/concept/02_architecture.md` | Системная архитектура |
| `_claude/concept/03_features/` | Каталог фич по доменам |
| `_claude/concept/04_monetization.md` | Тарифы, биллинг |
| `_claude/concept/05_roadmap.md` | Этапы развития |
| `_claude/concept/06_agents_spec.md` | ТЗ AI-агентов (если применимо) |
| `_claude/concept/07_tech_stack.md` | Технологический стек |
| `_claude/concept/07_data_models.md` | Модели данных |
| `_claude/concept/08_ui_wireframes.md` | UI/UX концепт |
| `_claude/concept/clients/[name].md` | Кейсы пилотных клиентов |

### Проектная документация NEXORA (`docs/`)

| Документ | Цель |
|---|---|
| `docs/spec/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md` | Нормативное ТЗ — что система обязана делать |
| `docs/spec/NEXORA_IMPLEMENTATION_AUDIT_REPORT_2026-12-05.md` | Roadmap Wave 0–8 и трассировка волна → ТЗ → AC → тесты |
| `docs/spec/NEXORA_IMPLEMENTATION_AUDIT_BASELINE_2026-12-05.csv` | Построчный статус 148 AC |
| `docs/spec/NEXORA_ACCEPTANCE_CRITERIA_CATALOGUE_DRAFT.md` | Критерии приёмки (AC-ID) |
| `docs/spec/NEXORA_EXECUTABLE_TEST_INVENTORY_DRAFT.md` | Контракт тестов (AT-ID) |
| `docs/spec/NEXORA_TEST_DATA_FIXTURE_BLUEPRINT_DRAFT.md` | Фикстуры и тестовые данные |
| `docs/spec/NEXORA_{API_CONTRACT,DATA_MODEL,ROLE_PERMISSION_MATRIX,SECURITY_SESSION_ARCHITECTURE,DOMAIN_STATE_MACHINES,SERVER_AUTHORIZATION_AUDIT}_DRAFT.md` | Технические спецификации |
| `docs/spec/*_SOURCE_RECONCILIATION_DRAFT.md`, `*_QUALITY_AUDIT_*`, `*_HARNESS_GAP_*` | Вспомогательные сверки (читать по необходимости) |
| `docs/spec/2026-12-02_NSCom_STOCK_FLOW_RULES.md`, `..._MVP_STATUS.md` | Правила остатков/резервов/транзита и состав MVP |
| `docs/archive/` | **Только история:** полный журнал исполнения, старый регламент, аудитные чекпойнты, фазы сбора требований, выгрузка чата, шаблон-bootstrap. Не читать без нужды, искать через Grep |

> **Правило:** новые трекеры и журналы статуса вне `_claude/` не создавать. Статус — `SESSION_CONTEXT.md` + `tasks/`; решения — `research/decisions.md`.

### Knowledge graph

| Документ | Цель |
|---|---|
| `graphify-out/graph.html` | Интерактивная визуализация |
| `graphify-out/GRAPH_REPORT.md` | Сводка по графу |
| `graphify-out/graph.json` | Сырые данные |

---

## Типовые ситуации

| Хочу записать | Куда |
|---|---|
| Новое архитектурное решение | `_claude/research/decisions.md` → новый D### |
| Кандидат на решение (надо обсудить) | `_claude/research/decisions.md` → D-кандидаты |
| Ссылку на полезную статью / видео | `_claude/research/inbox.md` |
| Идею к разбору позже | `_claude/research/inbox.md` |
| Новую активную задачу | `_claude/tasks/active.md` |
| Завершённую задачу | `_claude/tasks/done.md` + `[x]` в active.md |
| «Что мы сегодня делали» | `_claude/SESSION_CONTEXT.md` → LOG + обновить `@last` |
| Описание новой фичи продукта | `_claude/concept/03_features/...` (по домену) |
| Новое правило работы со мной (Claude) | Memory (`save user memory`) или `INSTRUCTIONS.md` если общее |
| Описание нового скилла | `_claude/SKILL_MAP.md` |
| Заметку «не забыть на потом» | `_claude/research/inbox.md` |

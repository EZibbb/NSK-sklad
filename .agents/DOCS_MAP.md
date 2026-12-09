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
| `AGENTS.md` | Главный маршрутизатор (автозагрузка Antigravity) |
| `.agents/rules/discipline.md` | Постоянные правила дисциплины (автозагрузка Antigravity) | Ссылки на ключевые файлы + правила выжимка | Подробности процесса |
| `.agents/INSTRUCTIONS.md` | Свод правил работы агента | Режимы / верификация / эскалация / запреты | Конкретные задачи |
| `.agents/WORKFLOW.md` | Методология задач | Шаблон чеклиста / уровни / 6-шаговый отчёт | Конкретные задачи |
| `.agents/NAV_INDEX.md` | Индекс «где какой файл» | Список файлов с описанием | Содержание этих файлов |
| `.agents/SESSION_CONTEXT.md` | Журнал работы | `@last` + LOG + статус проекта | Принятые решения (туда `decisions.md`) |
| `.agents/DOCS_MAP.md` | Этот файл — карта целей | Куда что писать | — |

### Задачи

| Документ | Цель | Что туда |
|---|---|---|
| `.agents/tasks/README.md` | Методология иерархии | Принципы (атомарность, иерархия, статусы) |
| `.agents/tasks/active.md` | Активные задачи | Все от глобальных этапов до атомарных подзадач |
| `.agents/tasks/done.md` | Архив выполненных | Завершённые задачи с описанием результата |

### Исследование и решения

| Документ | Цель | Что туда |
|---|---|---|
| `.agents/research/decisions.md` | D### registry | Все принятые решения + D-кандидаты с триггерами активации |
| `.agents/research/inbox.md` | Входящие материалы | Ссылки / заметки / идеи к разбору. После разбора → переносится в concept/ или decisions.md |
| `.agents/research/notes/` | Свободные заметки | Опционально — длинные исследовательские записи |

### Концепция продукта (наполняется в Этапе 1)

| Документ | Цель |
|---|---|
| `.agents/concept/01_overview.md` | Что за продукт, целевая аудитория, value prop |
| `.agents/concept/02_architecture.md` | Системная архитектура |
| `.agents/concept/03_features/` | Каталог фич по доменам |
| `.agents/concept/04_monetization.md` | Тарифы, биллинг |
| `.agents/concept/05_roadmap.md` | Этапы развития |
| `.agents/concept/06_agents_spec.md` | ТЗ AI-агентов (если применимо) |
| `.agents/concept/07_tech_stack.md` | Технологический стек |
| `.agents/concept/07_data_models.md` | Модели данных |
| `.agents/concept/08_ui_wireframes.md` | UI/UX концепт |
| `.agents/concept/clients/[name].md` | Кейсы пилотных клиентов |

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

> **Правило:** новые трекеры и журналы статуса вне `.agents/` не создавать. Статус — `SESSION_CONTEXT.md` + `tasks/`; решения — `research/decisions.md`.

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
| Новое архитектурное решение | `.agents/research/decisions.md` → новый D### |
| Кандидат на решение (надо обсудить) | `.agents/research/decisions.md` → D-кандидаты |
| Ссылку на полезную статью / видео | `.agents/research/inbox.md` |
| Идею к разбору позже | `.agents/research/inbox.md` |
| Новую активную задачу | `.agents/tasks/active.md` |
| Завершённую задачу | `.agents/tasks/done.md` + `[x]` в active.md |
| «Что мы сегодня делали» | `.agents/SESSION_CONTEXT.md` → LOG + обновить `@last` |
| Описание новой фичи продукта | `.agents/concept/03_features/...` (по домену) |
| Новое правило работы со мной (Claude) | Memory (`save user memory`) или `INSTRUCTIONS.md` если общее |
| Описание нового скилла | `.agents/SKILL_MAP.md` |
| Заметку «не забыть на потом» | `.agents/research/inbox.md` |

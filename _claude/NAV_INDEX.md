# NAV_INDEX — Где какой файл лежит
# @file: NAV_INDEX

> Индекс проекта NEXORA (OpticStock / NSK-sklad). Обновляется по ходу — каждый раз когда добавляется новый файл уровня каркаса.

---

## Корневые файлы

| Файл | Что |
|---|---|
| `CLAUDE.md` | Главный маршрутизатор. Стартовое чтение в каждой сессии |
| `.gitignore` | Generic исключения для git |
| `.graphifyignore` | Исключения для knowledge-graph builder |
| `skills-lock.json` | Зафиксированный список скиллов |

---

## `_claude/` — мозг проекта

| Файл | Что |
|---|---|
| `INSTRUCTIONS.md` | Свод правил работы (режимы, верификация, эскалация, аудит) |
| `WORKFLOW.md` | Методология задач (чеклист + уровни + @last формат) |
| `NAV_INDEX.md` | Этот файл — индекс |
| `SESSION_CONTEXT.md` | Журнал сессий + @last |
| `SKILL_MAP.md` | Карта скиллов с триггерами активации |
| `DOCS_MAP.md` | «Какой документ для чего» |
| `tasks/README.md` | Методология иерархии задач |
| `tasks/active.md` | Активные задачи (от глобальных этапов до атомарных) |
| `tasks/done.md` | Выполненные задачи |
| `research/decisions.md` | D### registry — все принятые решения и D-кандидаты |
| `research/inbox.md` | Входящие материалы (ссылки, заметки, идеи к разбору) |
| `research/notes/` | Свободные исследовательские заметки (опционально) |
| `concept/` | Концепт-документы (создаются в Этапе 1 — заполни по ходу) |

---

## `concept/` — концепция продукта

| Файл | Что |
|---|---|
| `01_overview.md` | Что за продукт, источники истины |
| `05_roadmap.md` | Wave 0–8 |
| `07_tech_stack.md` | Стек и команды |

---

## `docs/` — проектная документация

| Путь | Что |
|---|---|
| `docs/spec/` | Рабочие спецификации (Master Spec, AC, тесты, API, модель данных, роли) — карта в `DOCS_MAP.md` |
| `docs/archive/` | Архив: `history/`, `PROJECT_EXECUTION_STATE_FULL.md`, `PROJECT_WORK_PROTOCOL_OLD.md`, `template/` |

## Код

| Путь | Что |
|---|---|
| `server.ts`, `server/` | HTTP/API, store, БД, тесты |
| `src/`, `shared/` | UI, общие типы |
| `e2e/`, `.github/workflows/ci.yml` | e2e и CI |

---

## `graphify-out/` — knowledge graph

> Создаётся при первом запуске `/graphify`. Не редактировать руками.

| Файл | Что |
|---|---|
| `graph.html` | Интерактивная визуализация (открывать в браузере) |
| `graph.json` | Сырые данные графа |
| `GRAPH_REPORT.md` | Сводка: god nodes / communities / surprising connections |
| `manifest.json` | Diff с прошлым запуском |
| `cost.json` | Кумулятивный счётчик токенов |
| `cache/` | Кеш для `--update` (не трогать) |

---

## `.claude/` — настройки Claude Code

| Файл | Что |
|---|---|
| `settings.json` | Hooks + permissions allowlist |
| `hooks/markdown_changed.py` | Ставит флаг при правке markdown |
| `hooks/graph_stale_check.py` | Напоминает «граф устарел» при завершении сессии |
| `skills/` | Junction-link на `~/.claude/skills/` (создаётся per-machine) |

---

## `backups/decisions/`

> Снапшоты `_claude/` после ключевых этапов. Формат: `YYYY-MM-DD_короткое_описание/`. В каждой папке — `_АКТУАЛЬНЫЙ.md` с описанием что именно бэкапилось.

---

## Маркерная система `@section:`

> Большие файлы (>200 строк) помечаются маркерами `@section: BLOCK_NAME` для быстрой навигации через Grep.

Список маркеров заполнить по ходу:

| Файл | Маркеры |
|---|---|
| (пусто) | — |

---

## Команды быстрого доступа

- `НАЧАЛО` → читаю `SESSION_CONTEXT.md → @last`
- `ИНДЕКС` → показываю этот файл
- `КОНЦЕПТ` → открываю `_claude/concept/01_overview.md`
- `/graphify --update` → переиндексация графа

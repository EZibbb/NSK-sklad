# TASKS — Активные задачи проекта NEXORA (OpticStock / NSK-sklad)
# @file: tasks_active

> Иерархия: этап → пакет → атомарная задача. Методология: `_claude/tasks/README.md`.
> Статусы: `[ ]` не начата · `[/]` в работе · `[x]` выполнена → done.md · `[?]` заблокирована · `[-]` отменена
> Источник волн: `docs/spec/NEXORA_IMPLEMENTATION_AUDIT_REPORT_2026-12-05.md` §2. Критерии: `docs/spec/NEXORA_ACCEPTANCE_CRITERIA_CATALOGUE_DRAFT.md`. Тесты: `docs/spec/NEXORA_EXECUTABLE_TEST_INVENTORY_DRAFT.md`.

---

## 🧭 ЭТАП 0 — МИГРАЦИЯ ДОКУМЕНТАЦИИ НА ШАБЛОН

- [/] 0.1 Перевод проекта на структуру CLAUDE_TEMPLATE (ветка `restructure/claude-template`)
  - [x] 0.1.1 Развернуть структуру шаблона в корне, заменить placeholders
  - [x] 0.1.2 Архивировать старые журналы/аудиты в `docs/archive/` (git mv)
  - [x] 0.1.3 Собрать рабочие документы в `docs/spec/`
  - [x] 0.1.4 Исправить относительные ссылки
  - [ ] 0.1.5 Владелец проверяет и мерджит ветку в `main`
  - [ ] 0.1.6 Перенести 9 правил из `memory/MEMORY_TEMPLATE.md` в auto-memory Claude Code
  - [ ] 0.1.7 Обновить CI/README при необходимости (CI не зависит от docs/)

---

## 🏗️ ЭТАП 1 — РЕАЛИЗАЦИЯ ПО ВОЛНАМ (roadmap)

- [x] Wave 0 — release decisions (контракт реализации; частично открыты owner decisions)
- [/] **Wave 1 — shared platform, identity, ACL, sync, audit**
  - [x] W1-ID-FOUNDATION-01, W1-TENANT-DATA-01, W1-WH-GRANTS-01 — DONE_VERIFIED (bounded)
  - [x] W1-P1 PLATFORM / RUNTIME + MIGRATION GATE — DONE_VERIFIED (PR #35)
  - [/] **W1-P2 ACL / DATA ACCESS MATRIX** — AC-CR-ACL-001–012 / AT-084–095
  - [ ] W1-P3 — (включает внутренний тест AT-131; AC-CR-SYNC-011 остаётся NOT_VERIFIED)
  - [ ] Остальные пакеты Wave 1 (W1-P4, W1-P5) — см. `docs/archive/PROJECT_EXECUTION_STATE_FULL.md`, «пять execution bundles»
- [ ] Wave 2 — product identity, taxonomy, catalogue, safe CSV
- [ ] Wave 3 — stock core, reservations, transfers, inventory, ledger
- [ ] Wave 4 — supplier inbound and transit
- [ ] Wave 5 — financial engine and quote domain
- [ ] Wave 6 — official PDF documents and artifacts
- [ ] Wave 7 — quote registry, search, pagination, dashboard
- [ ] Wave 8 — production ops, backup/restore, release sign-off

---

## 📌 НЕЗАКРЫТЫЕ МЕЛОЧИ (M / W)

| ID | Тема |
|---|---|
| M-001 | `package.json` name = `react-example` → переименовать (при касании) |
| M-002 | Корневой `README.md` проекта (как запустить, куда смотреть) |
| M-003 | Master Spec и 15 спецификаций в статусе DRAFT — утвердить у владельца |

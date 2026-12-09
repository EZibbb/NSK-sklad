# TASKS — Активные задачи проекта NEXORA (OpticStock / NSK-sklad)
# @file: tasks_active

> Иерархия: этап → пакет → атомарная задача. Методология: `.agents/tasks/README.md`.
> Статусы: `[ ]` не начата · `[/]` в работе · `[x]` выполнена → done.md · `[?]` заблокирована · `[-]` отменена
> Источник волн: `docs/spec/NEXORA_IMPLEMENTATION_AUDIT_REPORT_2026-12-05.md` §2. Критерии: `docs/spec/NEXORA_ACCEPTANCE_CRITERIA_CATALOGUE_DRAFT.md`. Тесты: `docs/spec/NEXORA_EXECUTABLE_TEST_INVENTORY_DRAFT.md`.

---

## 🧭 ЭТАП 0 — МИГРАЦИЯ ДОКУМЕНТАЦИИ ПОД ANTIGRAVITY

- [x] 0.1 Перевод проекта на структуру `.agents/` + `AGENTS.md` (смержено в `main`)
  - [x] 0.1.1 Развернуть нативную структуру Antigravity (`AGENTS.md`, `.agents/rules/discipline.md`, `.agents/*`)
  - [x] 0.1.2 Архивировать старые журналы, аудиты и Claude-Code-файлы в `docs/archive/` (`git mv`, без удаления)
  - [x] 0.1.3 Собрать рабочие спецификации в `docs/spec/`
  - [x] 0.1.4 Убрать жёсткие пути VM и обновить внутренние ссылки
  - [x] 0.1.5 Смержено в `main`

---

## 🏗️ ЭТАП 1 — РЕАЛИЗАЦИЯ ПО ВОЛНАМ (roadmap)

- [x] Wave 0 — release decisions (контракт реализации; частично открыты owner decisions)
- [/] **Wave 1 — shared platform, identity, ACL, sync, audit**
  - [x] W1-ID-FOUNDATION-01, W1-TENANT-DATA-01, W1-WH-GRANTS-01 — DONE_VERIFIED (bounded)
  - [x] W1-P1 PLATFORM / RUNTIME + MIGRATION GATE — DONE_VERIFIED (PR #35)
  - [/] **W1-P2 ACL / DATA ACCESS MATRIX** — bounded legacy/warehouse/manager ACL slice смержен (PR #36, `1163e77`); `NS-473` закрыт решением `D003` (re-auth); коммерческие домены (КП/seller/counterparty/revisions) ждут Wave 5–6 (`D-001..D-003`)
  - [x] **W1-P3 API COMMANDS + CLIENT SYNC** — bounded tech slices закрыты: freshness + `AT-124` (PR #37), `AT-125`/`AT-126` (PR #38), `AT-131` (PR #39), `AT-146` bounded bootstrap + пагинация (PR #43, `e6b97c7`)
  - [/] **W1-P4 SECURITY / SESSION / NETWORK BOUNDARY** — `AT-132/133/136` (PR #40) и `AT-138/140` (PR #41) смержены; `D004` (`NS-210`) и `D005` (`NS-218`) утверждены → осталось внедрить `D004` (JSON 2MB / CSV 10MB / 120 rpm)
  - [/] **W1-P5 AUDIT INTEGRITY / RETENTION / EXPORT** — `AT-142/144` (PR #42) смержен; `D006` (`NS-025/048`) утверждён → осталось внедрить `AUDIT_HMAC_SECRET` и политику 5 лет + legal hold (`AT-143`)
- [/] **Wave 2 — product identity, taxonomy, catalogue, safe CSV** (`AC-CR-PRD-001–012`, `AC-CR-CSV-001–010`)
  - [ ] `W2-P1` — стабильная идентичность товара, tenant-scoped уникальность SKU (активные + архивные), archive/restore и защита исторических ссылок
  - [ ] `W2-P2` — контролируемая таксономия (category → subcategory → subgroup), валидация parent-child, семантика preserve/clear
  - [ ] `W2-P3` — история версий товара и immutable snapshots + детерминированный каталог
  - [ ] `W2-P4` — безопасный CSV (единый версионированный шаблон, preview/validate/confirm token + digest, запрет обычного `replace_all`, защита от формул)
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

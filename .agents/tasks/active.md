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
- [x] **Wave 1 — shared platform, identity, ACL, sync, security, audit** (кодовая часть закрыта в PR #35–#44, `D003–D006`; перенесено в `done.md`)
  - [x] W1-ID-FOUNDATION-01, W1-TENANT-DATA-01, W1-WH-GRANTS-01, W1-P1 (PR #35)
  - [x] W1-P2 ACL — legacy/warehouse/manager slice (PR #36) + `D003` (`NS-473`); коммерческие домены КП/seller/counterparty → Wave 5–6 (`D-001..D-003`)
  - [x] W1-P3 API Commands + Client Sync — freshness + `AT-124` (PR #37), `AT-125`/`AT-126` (PR #38), `AT-131` (PR #39), `AT-146` bounded bootstrap + пагинация (PR #43)
  - [x] W1-P4 Security / Session / Network — headers/CSP/no-store `AT-132/133/136` (PR #40), URL safety + CI `npm audit` `AT-138/140` (PR #41), `D004` payload `2mb`/`10mb` + `413` + `120 rpm` (PR #44); prod Nginx/TLS acceptance → Wave 8 (`D005`)
  - [x] W1-P5 Audit Integrity / Retention / Export — append-only `audit_events` hash-chain + миграция `0014` (`AT-142/144`, PR #42), `D006` `AUDIT_HMAC_SECRET` + миграция `0015` 5-yr retention & legal hold (`AT-143`, PR #44)
- [/] **Wave 2 — product identity, taxonomy, catalogue, safe CSV** (`AC-CR-PRD-001–012`, `AC-CR-CSV-001–010`)
  - [x] `W2-P1` — стабильная идентичность товара, tenant-scoped уникальность SKU (активные + архивные), `saleState` (`D007`), archive/restore и защита исторических ссылок (PR #45, `04551fa`, перенесено в `done.md`)
  - [x] `W2-P2` — контролируемая таксономия (category → subcategory → subgroup, строгий справочник `D008`), валидация parent-child, явные алиасы, семантика preserve/clear (`AC-CR-PRD-012` / `AT-050`, перенесено в `done.md`)
  - [/] `W2-P3` — история версий товара и immutable snapshots + детерминированный каталог (`W2-P3a` `AC-CR-PRD-004..010` выполнен; остался `W2-P3b` `AC-CR-PRD-011` серверная пагинация каталога в UI)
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
| M-005 | `CatalogView.tsx`: добавить бейдж «Не продаётся» и блокировку кнопки «В резерв» в основном каталоге для `saleState === 'not_for_sale'` (серверная блокировка 409 уже работает) |
| M-006 | `AdminControlView.tsx`: отдельная вкладка управления справочником таксономии (переименование, перенос parent, архив/восстановление узлов, управление алиасами — серверный API `/api/taxonomy/*` и клиент `src/api.ts` уже готовы, создание новых узлов уже есть в `ProductEditModal`) |
| M-007 | UI-просмотрщик истории версий товара и сравнения/реконструкции в `AdminControlView` / `Modals` (серверный API `/api/products/:id/history*` и клиент `src/api.ts` готовы) |

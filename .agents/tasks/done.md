# TASKS — Выполненные задачи проекта NEXORA (OpticStock / NSK-sklad)
# @file: tasks_done

> Архив завершённых задач. Сюда переносится `[x]` из `active.md` с описанием **что именно** было сделано.

---

## ДО МИГРАЦИИ (история до 2026-12-09)

Подробно — `docs/archive/PROJECT_EXECUTION_STATE_FULL.md` (§5.1–§5.95), искать Grep по ID пакета.

- W1-ID-FOUNDATION-01 — DONE_VERIFIED
- W1-TENANT-DATA-01 — DONE_VERIFIED (§5.21; уникальность SKU отложена в Wave 2)
- W1-WH-GRANTS-01 — DONE_VERIFIED
- W1-SNAPSHOT-REQUEST-ORDER-01, W1-API-ERROR-CONTRACT-01, W1-SYNC-AUX-RESOURCE-STATES-01 (PR #32, CI #1333), W1-MODAL-ACCESSIBILITY-AT129 (PR #33, CI #1340) — DONE_VERIFIED (bounded)
- W1-F-CLIENT-01 — закрыт
- W1-P1 PLATFORM / RUNTIME + MIGRATION GATE — DONE_VERIFIED, PR #35, merge `b2a694b`, CI #1363 SUCCESS

## 2026-12-09 — Миграция документации
- Структура Antigravity (`AGENTS.md`, `.agents/rules/discipline.md`, `.agents/`) развёрнута в корне, старые документы архивированы в `docs/archive/` (`D001`, `D002`).

## 2026-12-09 / 2026-12-11 — Закрытие кодовой части Wave 1 (PR #36–#44)
- Очищены 35 смерженных веток на `origin` (PR #1–#35).
- **W1-P2 ACL:** PR #36 (`1163e77`, миграция `0013` creator attribution, Manager/Warehousekeeper ACL & redaction) + решение `D003` (`NS-473` re-auth выход из impersonation).
- **W1-P3 Sync:** PR #37 (`62d3741`, freshness + `AT-124`), PR #38 (`7a49d72`, `AT-125` unknown outcome + `operationRef`, `AT-126` 409 conflict reconciliation), PR #39 (`3a3330f`, `AT-131` `ScreenStatePanel`), PR #43 (`e6b97c7`, `AT-146` bounded `/api/bootstrap`, пагинация `/api/transfers` и `/api/reserves` + фикс `M-004` `tx.immediate()` в `issueSession`).
- **W1-P4 Security:** PR #40 (`0d98068`, HTTP security headers/CSP/no-store + `AT-132/133/136`), PR #41 (`0d2c4cb`, `AT-138` `shared/urlSafety.ts` + `AT-140` CI `npm audit`), PR #44 (`0cc9348`, `D004` payload `2mb`/`10mb`, `413 PAYLOAD_TOO_LARGE`, `120 req/min` session rate limiter) + решение `D005` (`NS-218` Linux VPS + Nginx/Caddy + Let's Encrypt).
- **W1-P5 Audit:** PR #42 (`c0e8055`, миграция `0014` append-only `audit_events` hash-chain, независимый верификатор и экспорт `AT-142/144`), PR #44 (`0cc9348`, `D006` `AUDIT_HMAC_SECRET` + миграция `0015` 5-year retention & legal hold `AT-143`).

## 2026-12-11 — Wave 2
- **W2-P1 Product Identity, SKU Uniqueness & Archive/Restore (`AC-CR-PRD-001..003`, `AT-040..042`, `D007`):** миграция `0016_product_identity_and_lifecycle` (fail-closed preflight на дубликаты SKU, `sku_normalized` + `UNIQUE INDEX (tenant_id, sku_normalized)` по active+archived, `sale_state` `sellable`/`not_for_sale`, метаданные архивации/восстановления, триггеры запрета hard delete и мутации `id`/`tenant_id`); opaque `prd-${randomUUID()}` ID; `archiveProduct` с жёсткой проверкой buckets/reserves/transfers/inbound review; `restoreProduct` с сохранением `id` и `product_restore` аудитом; `GET /api/products/:id`, `POST /api/products/:id/archive`, `POST /api/products/:id/restore`, фильтр `status=active|archived|all`; UI управления архивом и `saleState` в `AdminControlView`; автотесты `server/productLifecycle.test.ts` (store + DB + HTTP).

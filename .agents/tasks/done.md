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
- Структура CLAUDE_TEMPLATE развёрнута в корне, старые документы архивированы (подробно — `SESSION_CONTEXT.md` @last).

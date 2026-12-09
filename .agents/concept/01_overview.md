# 01 — Обзор продукта NEXORA (OpticStock / NSK-sklad)
# @file: concept_overview

**Что:** веб-система учёта оптических трансиверов. Склады: Москва, Санкт-Петербург, Ростов-на-Дону.
**Функции:** остатки, резервы (часть физического остатка), внутренние перемещения, входящий транзит от завода, 4 категории цен USD/RUB, ролевой доступ (multi-tenant), аудит, CSV-импорт/экспорт, коммерческие предложения (КП) с PDF.
**Правила склада:** `docs/spec/2026-12-02_NSCom_STOCK_FLOW_RULES.md`. **Состав MVP:** `docs/spec/2026-12-02_NSCom_MVP_STATUS.md`.

## Где что (источники истины)
| Что | Документ |
|---|---|
| Нормативное ТЗ (DRAFT) | `docs/spec/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md` |
| Критерии приёмки (AC-ID) | `docs/spec/NEXORA_ACCEPTANCE_CRITERIA_CATALOGUE_DRAFT.md` |
| Тесты (AT-ID) / фикстуры | `docs/spec/NEXORA_EXECUTABLE_TEST_INVENTORY_DRAFT.md`, `..._TEST_DATA_FIXTURE_BLUEPRINT_DRAFT.md` |
| API / модель данных / роли / безопасность / состояния | `docs/spec/NEXORA_API_CONTRACT_DRAFT.md`, `..._DATA_MODEL_DRAFT.md`, `..._ROLE_PERMISSION_MATRIX_DRAFT.md`, `..._SECURITY_SESSION_ARCHITECTURE_DRAFT.md`, `..._DOMAIN_STATE_MACHINES_DRAFT.md` |
| Фактический статус 148 AC | `docs/spec/NEXORA_IMPLEMENTATION_AUDIT_BASELINE_2026-12-05.csv` |

**Приоритет при конфликте:** Master Spec и AC > roadmap > audit CSV/report. Конфликт — не решать молча, записать в `decisions.md`.

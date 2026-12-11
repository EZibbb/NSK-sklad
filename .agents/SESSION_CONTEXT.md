# SESSION_CONTEXT — Контекст проекта NEXORA (OpticStock / NSK-sklad)
# @file: SESSION_CONTEXT
# Grep "@last" → последняя запись

---

## СТАТУС ПРОЕКТА

| Параметр | Значение |
|---|---|
| Этап | **Реализация, Wave 2** — `W2-P1` реализован и проверен (`work/w2-p1-product-identity-lifecycle`) |
| Активный пакет | **Wave 2 — `W2-P2` Controlled Taxonomy & Preserve/Clear Edit Semantics** (`AC-CR-PRD-012`) |
| Последний закрытый пакет | `W2-P1` (миграция `0016`, `D007`, `AT-040..042`, `server/productLifecycle.test.ts`, локальные `lint` + `test` + `build` + `prod-smoke` зелёные) |
| Рабочее имя | **NEXORA** (OpticStock / NSK-sklad) |
| Что за продукт | Складской учёт оптических трансиверов + коммерческие предложения (Москва / СПб / Ростов) |
| Среда агента | **Antigravity** (`AGENTS.md` + `.agents/rules/discipline.md` подхватываются автоматически) |
| Нормативное ТЗ | `docs/spec/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md` (DRAFT, не утверждено владельцем) |
| Закрытые решения | D000–D002, D003 (`NS-473`), D004 (`NS-210`), D005 (`NS-218`), D006 (`NS-025/048`), **D007 (`CR-PRD §13`)** |
| Следующий шаг | Дождаться зелёного CI / мержа PR `W2-P1`, затем аудит и чеклист **`W2-P2`** (контролируемая таксономия `category → subcategory → subgroup`, parent-child валидация, preserve/clear) |
| Последняя сессия | Сессия 3 — реализация `W2-P1` (`D007`, миграция `0016`, `AT-040..042`) |

> Полная хронология прежних шагов (`§5.1–§5.104+`): `docs/archive/PROJECT_EXECUTION_STATE_FULL.md`. Открывать только за конкретной справкой через Grep.

---

## @last
Дата: 2026-12-11
Сессия: 3 — **реализация пакета Wave 2 `W2-P1` (Product Identity, Tenant-Scoped SKU Uniqueness, `saleState` по `D007`, Archive/Restore & Hard-Delete Protection)**.

Что сделано:
  - Утверждено и записано решение **`D007`** (`.agents/research/decisions.md`): `isArchived` + отдельный `saleState: 'sellable' | 'not_for_sale'` + жёсткий запрет архивирования (`409`) при любых ненулевых `stock`/`transit`/`reserve`, активных резервах, перемещениях `in_transit` или открытых `inbound_transit_review_items`.
  - Добавлена миграция **`0016_product_identity_and_lifecycle`** (`server/db.ts`): fail-closed preflight на дубликаты `sku_normalized`, `UNIQUE INDEX uq_products_tenant_sku_norm` (active + archived), `sale_state`, метаданные архивации/восстановления, триггеры запрета hard delete и мутации `id`/`tenant_id`.
  - Переведена генерация `product.id` на opaque `prd-${randomUUID()}` (`server/store.ts`, `server/csvParser.ts`); добавлены `getProductById`, `archiveProduct`, `restoreProduct`, фильтрация `status=active|archived|all` и `saleState`, блокировка новых резервов для `not_for_sale`.
  - Добавлены роуты `GET /api/products/:id`, `POST /api/products/:id/archive`, `POST /api/products/:id/restore`, UI-управление архивом и `saleState` в `AdminControlView` и метка `product_restore` в `AuditView`.
  - Добавлен набор тестов `server/productLifecycle.test.ts` (`AT-040`, `AT-041`, `AT-042`, `D007`) и обновлены 2 legacy-теста в `server/store.test.ts`; локально пройдены `npm run lint`, `npm test` (все 10 наборов, включая 141 store + productLifecycle + integration + migrations), `npm run build` и `npm run test:production-start`.

Открытые / следующие шаги:
  - Смержить PR **`W2-P1`** после зелёного CI и перейти к **`W2-P2`** (контролируемая таксономия `category → subcategory → subgroup`, parent-child валидация, семантика preserve/clear).

---

## LOG — дневник сессии

> Фиксирую значимые события **по ходу** сессии.

### Сессия 1 — 2026-12-09

- [2026-12-09 10:58] Задача владельца: переформатировать проект по структуре шаблона, лишнее убрать из рабочей зоны без удаления.
- [2026-12-09 11:02] Решения владельца: архив вместо удаления; структура в корень; журналы сократить, полный — в архив. → D001.
- [2026-12-09 11:03] Создана ветка `restructure/claude-template`, развёрнута структура, архивированы старые документы (`docs/archive/`).
- [2026-12-09 11:12] Решение владельца: адаптировать структуру сразу нативно под Antigravity (`AGENTS.md`, `.agents/rules/discipline.md`, перенос `_claude/` → `.agents/`, без жёстких путей). → D002.
- [2026-12-09 11:15] Ветка `restructure/claude-template` смержена в `main` по подтверждению владельца.

### Сессия 2 — 2026-12-09 / 2026-12-11

- [2026-12-09 11:25] Настроен GitHub SSH (`ssh.github.com:443`), проверен `Node v22.23.5`, пересобраны `better-sqlite3`/`esbuild` под `npm 12`, `lint`/`test` зелёные.
- [2026-12-09 11:35] По подтверждению владельца удалены 35 уже смерженных веток с `origin` (PR #1–#35). На `origin` остались `main`, PR #36 (`work/w1-p2-acl-data-access-matrix`) и PR #37 (`work/w1-p3-client-freshness`).
- [2026-12-09 11:36] В PR #36 (`work/w1-p2-acl-data-access-matrix`) влит `main`, решён единственный конфликт в `docs/archive/PROJECT_WORK_PROTOCOL_OLD.md`; локально пройдены `npm run lint`, `npm test` (140 store + integration + migrations) и `npm run build`.
- [2026-12-09 11:41] PR #36 (`W1-P2` bounded ACL slice) переведён из Draft и squash-merged в `main` (`1163e77`) по подтверждению владельца после зелёного CI; ветка `work/w1-p2-acl-data-access-matrix` удалена.
- [2026-12-09 11:42] В PR #37 (`work/w1-p3-client-freshness`) влит `main` (включая PR #36), конфликт в `docs/archive/PROJECT_EXECUTION_STATE_FULL.md` решён хронологически; локально пройдены `npm run lint`, `npm test` и `npm run build`.
- [2026-12-09 11:46] PR #37 (`W1-P3` snapshot freshness + AT-124) переведён из Draft и squash-merged в `main` (`62d3741`) после зелёного CI; ветка `work/w1-p3-client-freshness` удалена. На `origin` осталась только `main`.
- [2026-12-09 12:01] PR #38 (`W1-P3` `AT-125` unknown outcome + `AT-126` 409 conflict reconciliation) прошёл CI (включая Playwright E2E `AT-125` и `AT-126`) и squash-merged в `main` (`7a49d72`); ветка `work/w1-p3-unknown-outcome-conflict` удалена.
- [2026-12-09 12:15] PR #39 (`W1-P3` `AT-131` единый контракт экранных состояний `ScreenStatePanel` + E2E) прошёл CI за 1m35s и squash-merged в `main` (`3a3330f`); ветка `work/w1-p3-screen-states-at131` удалена.
- [2026-12-09 12:38] PR #40 (`W1-P4` HTTP security headers, CSP, API `no-store`, `AT-132/133/136`) прошёл CI за 1m58s и squash-merged в `main` (`0d98068`); ветка `work/w1-p4-security-headers-csp` удалена.
- [2026-12-09 12:45] PR #41 (`W1-P4` `AT-138` политика URL + `AT-140` CI `npm audit`) прошёл CI за 1m34s и squash-merged в `main` (`0d2c4cb`); ветка `work/w1-p4-url-policy-and-dep-audit` удалена.
- [2026-12-09 12:52] PR #42 (`W1-P5` append-only `audit_events` hash-chain, миграция `0014`, независимый верификатор и экспорт `AT-142/144`) прошёл CI за 1m24s и squash-merged в `main` (`c0e8055`); ветка `work/w1-p5-audit-hash-chain` удалена.
- [2026-12-09 13:00] PR #43 (`W1-P3` `AT-146` bounded bootstrap + пагинация transfers/reserves + фикс `M-004` `tx.immediate()`) прошёл CI за 1m32s и squash-merged в `main` (`e6b97c7`); ветка `work/w1-p3-bounded-bootstrap-at146` удалена.
- [2026-12-09 13:04] Владелец утвердил 4 ключевых решения Wave 1: `NS-473` (re-auth), `NS-210` (JSON 2MB / CSV 10MB / 120 rpm), `NS-218` (VPS + Nginx/Caddy + Let's Encrypt), `NS-025/048` (5 лет + legal hold + HMAC-SHA256). → `D003–D006` в `.agents/research/decisions.md`.
- [2026-12-11 09:20] PR #44 (финал Wave 1 по `D004` + `D006`: payload `2mb`/`10mb`, `413`, `120 rpm`, HMAC-SHA256, миграция `0015` 5-yr retention + legal hold `AT-143`, `D-005` PostgreSQL) прошёл CI за 1m41s и squash-merged в `main` (`0cc9348`). Кодовая часть Wave 1 полностью закрыта; переход к Wave 2.

### Сессия 3 — 2026-12-11 · Wave 2 (`W2-P1`)

- [2026-12-11 10:50] Владелец утвердил `D007` (CR-PRD §13: `isArchived` + отдельный `saleState: 'sellable' | 'not_for_sale'` + жёсткий запрет архивирования при ненулевых buckets / открытых документах) и чеклист `W2-P1` → `.agents/research/decisions.md` (`D007`), ветка `work/w2-p1-product-identity-lifecycle`.
- [2026-12-11 11:05] Реализован пакет `W2-P1` (миграция `0016`, `sku_normalized`, opaque UUID IDs, `saleState`, `archiveProduct`/`restoreProduct`, `BEFORE DELETE` триггер, HTTP API + Admin UI + `server/productLifecycle.test.ts`); `lint`, все тесты, `build` и `test:production-start` зелёные → `.agents/tasks/done.md`.

---

## АРХИВ ПРЕДЫДУЩИХ @last

### @prev_last_2026-12-11_session2
Сессия 2 — закрытие всей кодовой части Wave 1 (9 зелёных PR подряд: PR #36–#44, `D003–D006`) и переход к Wave 2 (`c7dafce`).

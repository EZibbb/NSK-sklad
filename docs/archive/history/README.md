# NEXORA — история проекта

## Обязательное управление исполнением NEXORA

- [Обязательный регламент работы](../PROJECT_WORK_PROTOCOL_OLD.md) — исполнитель обязан читать перед каждым действием; определяет цепочку документов, проверки, правила разрешений и фиксации.
- [Единый журнал текущего исполнения](../PROJECT_EXECUTION_STATE_FULL.md) — единственный источник активной задачи, её статуса, доказательств, результата и следующего шага.


Эта папка — постоянный журнал технического состояния, аудита, решений и выполненных этапов NEXORA.

## Документы

- [Финальная контрольная точка Source-to-Canonical Traceability, 2026-12-04](NEXORA_FINAL_SOURCE_TRACEABILITY_CHECKPOINT_2026-12-04.md) — все 568/568 строк рассмотрены; 454 семантически сопоставлены без блокирующего решения, 114 требуют дедуплицированных решений владельца; ограничения и следующие этапы.
- [NEXORA — requirement-by-requirement review log](NEXORA_REQUIREMENT_REVIEW_LOG.md) — история пакетов и контрольные счётчики; source traceability 568/568 завершена, owner decisions остаются открыты.
- [NEXORA — requirement review tracker](NEXORA_REQUIREMENT_REVIEW_TRACKER.csv) — единственный построчный master tracker, 568 исходных строк.

- [Контрольная точка аудита NEXORA, 2026-12-02](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md) — актуальная сводка read-only аудита, scope NSCOM MVP, складские правила, матрица NS-001…NS-016, auth/permissions, FX, SQLite schema/migrations, write paths, транзакции, тесты целостности, CSV/import risks, UI и ролевые сценарии, жизненный цикл товаров/сотрудников и сессий, матрица API permissions, аудит коммерческих предложений и резервов, складов и реестра входящего транзита, журнал аудита и CSV export (лимит 10 000 строк), backup/restore production gates, жизненный цикл товаров и риски архивации, категории/склады/массовые цены/CSV round-trip, UI/доступность/пользовательские сценарии, профиль/сотрудники/FX/CSV/входящий транзит, складские операции/целостность остатков, согласованный scope коммерческих предложений; мастер-ТЗ v1.0 ещё не утверждено.


- [Блок 69 — управление продавцами, шаблонами и фирменными активами](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#69-аудит-управления-шаблонами-фирменными-активами-и-настройками-продавца--2026-12-03) — seller registry, manager ACL, versioned templates, immutable assets, publication workflow and audit trail; NS-521…NS-534.

- [Блок 70 — связь КП со складскими резервами, исполнение, отмена и возврат](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#блок-70-сквозной-аудит-связи-кп-со-складскими-резервами-исполнения-отмены-и-возврата--2026-12-03) — quote/revision/line linkage, multi-warehouse allocation, partial fulfillment, release reasons, customer returns, idempotency and stock invariants; NS-535…NS-548.

- [Блок 71 — ручные корректировки, возвраты, инвентаризация и сверка журнала](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#блок-71-сквозной-аудит-ручных-корректировок-возвратов-инвентаризации-и-сверки-складского-журнала--2026-12-03) — stock adjustment, customer/supplier returns, write-off, inventory count, reversal, ledger integrity and reconciliation; NS-549…NS-562.

- [Блок 68 — печатная форма КП, PDF/DOCX/XLSX и защищённое хранение](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#68-аудит-печатной-формы-коммерческого-предложения-pdf-docxxlsx-графические-активы-и-воспроизводимость--2026-12-03) — документная структура, immutable PDF artifact, renderer/template versions, brand asset upload, private storage, ACL и проверка воспроизводимости; NS-506…NS-520.

- [Блок 67 — карточка КП и редактор строк](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#67-аудит-карточки-кп-и-редактора-товарных-строк--2026-12-03) — quote header/line model, product and party snapshots, UOM, decimal-safe pricing, draft persistence; NS-490…NS-505.

- [Блок 66 — реестр КП, поиск и пагинация](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#66-аудит-реестра-кп-список-поиск-фильтры-пагинация-и-рабочие-показатели--2026-12-03) — quote registry contract, ACL-scoped filters/totals, stable pagination, manager/director dashboards, currency-safe metrics; NS-478…NS-489.

- [Блок 65 — права доступа и владение КП](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#65-сквозной-аудит-прав-и-владения-коммерческими-документами-менеджеры-продавцы-impersonation-и-файлы--2026-12-03) — role permissions vs record ACL, manager ownership, seller allowlist, impersonation attribution, artifact access; NS-464…NS-477.

- [Блок 64 — жизненный цикл выпуска КП](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#64-аудит-жизненного-цикла-кп-нумерация-выпуск-отправка-отмена-и-связь-с-резервом--2026-12-03) — quote state machine, official numbering, immutable revisions, sent/cancelled events, idempotency, quote-to-reservation linkage, stock side-effect isolation; NS-449…NS-463.

- [Блок 63 — шаблоны и оформление КП](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#63-аудит-шаблонов-и-оформления-коммерческих-предложений-preview-pdfdocxxlsx-assets-и-локаль--2026-12-03) — quote preview, PDF/DOCX/XLSX generation gap, seller branding assets, secure file storage, locale/timezone, immutable template/artifact versions; NS-436…NS-448.

- [Блок 62 — реквизиты продавцов и контрагентов](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#62-аудит-состава-и-реквизитов-кп-продавцы-контрагенты-адреса-контакты-и-версии-справочников--2026-12-03) — CompanyProfile, seller/counterparty registries, legal/bank/tax requisites, snapshots, version history, access matrix; NS-423…NS-435.

- [NSCOM — правила остатков, резерва и входящего транзита, 2026-12-02](../../spec/2026-12-02_NSCom_STOCK_FLOW_RULES.md) — подтверждённая семантика склада Ростова, пустых складов Москвы/Санкт-Петербурга, резерва как части физического остатка, входящего транзита от завода и отличия от внутренних перемещений.

- [NSCOM MVP — строгий CSV-импорт и остатки по складам, 2026-12-02](2026-12-02_NSCom_CSV_IMPORT_STATUS.md) — PR #19, правила колонок складов, шаблон Excel-compatible CSV, безопасный пропуск старого seed, результаты локальных проверок и CI.

- [NSCOM MVP — состояние на 2026-12-02](../../spec/2026-12-02_NSCom_MVP_STATUS.md) — согласованный объём MVP, подтверждение каталога NSK, merge профиля компании, результаты проверок и оставшиеся задачи до production.

- [Текущее состояние](CURRENT_STATE.md) — актуальная точка проекта, выполненные этапы и ближайшие задачи.
- [Baseline и результаты аудита от 2026-12-01](2026-12-01_BASELINE_AND_AUDIT.md) — исходные показатели CI/build, инвентаризация ресурсов и зависимостей, архитектурные наблюдения.
- [Журнал CI и организации работы от 2026-12-01](2026-12-01_CI_AND_WORKFLOW.md) — настройка GitHub Actions, PR #3 и правила безопасной работы.
- [Проверка runtime, ресурсов и зависимостей от 2026-12-01](2026-12-01_RUNTIME_ASSETS_DEPENDENCY_REVIEW.md) — AI Studio/env, PNG, прямые использования зависимостей и deployment-ограничения.
- [Уточнение deployment-статуса от 2026-12-01](2026-12-01_DEPLOYMENT_STATUS.md) — подтверждение, что приложение ещё не размещено, и уточнение следующих шагов.
- [Удаление неиспользуемых зависимостей и lockfile от 2026-12-01](2026-12-01_DEPENDENCY_CLEANUP_AND_LOCKFILE.md) — PR #4, проверки npm/CI и merge в main.
- [Контекст переписки и передачи работы от 2026-12-01](2026-12-01_CHAT_CONTEXT.md) — договорённости с владельцем, рабочие правила, выполненные этапы и точка продолжения.
- [Аудит SQLite, запросов и snapshot/API от 2026-12-01](2026-12-01_SQLITE_QUERY_AND_SNAPSHOT_AUDIT.md) — схема, индексы, полная загрузка ledger через snapshot, пагинация и план измерений.
- [Runtime-диагностика SQLite от 2026-12-01](2026-12-01_SQLITE_RUNTIME_DIAGNOSTICS.md) — синтетическая in-memory база, EXPLAIN QUERY PLAN, замеры median/p95 и ограничения.
- [Удаление полного ledger из initial snapshot от 2026-12-01](2026-12-01_SNAPSHOT_LEDGER_OPTIMIZATION.md) — аудит потребителей, PR #5, изменение контракта snapshot и CI.
- [HTTP integration tests авторизации от 2026-12-01](2026-12-01_HTTP_AUTH_INTEGRATION_TESTS.md) — изолированный HTTP test harness, 13 проверок маршрутов авторизации, CI и merge PR #6.
- [Аудит авторизации и ролевого доступа от 2026-12-01](2026-12-01_AUTHORIZATION_AND_ROLE_ACCESS_AUDIT.md) — проверка `/api/state`, списка сотрудников, переключения профиля, middleware и rate limit.

- [HTTP session lifecycle tests и merge PR #7 от 2026-12-01](2026-12-01_HTTP_SESSION_LIFECYCLE_PR7.md) — проверки отзыва HTTP-сессий при смене роли, отключении и удалении сотрудника.
- [HTTP CSRF и login rate-limit tests, PR #8 от 2026-12-01](2026-12-01_HTTP_CSRF_RATE_LIMIT_PR8.md) — 67 HTTP assertions, Origin/CSRF checks, invalid-login parity, rate-limit boundary/reset и merge.
- [Минимизация раскрытия метаданных сотрудников, PR #9 от 2026-12-01](2026-12-01_HTTP_ACCOUNT_METADATA_PR9.md) — минимальные account hints, ограничение доступа к team directory и merge.
- [Усиление login rate limiter, PR #10 от 2026-12-01](2026-12-01_LOGIN_RATE_LIMIT_HARDENING_PR10.md) — IP-level и account-level ограничения, bounded in-memory состояние, тесты и merge.
- [Аудит trust proxy и client IP от 2026-12-01](2026-12-01_TRUST_PROXY_CLIENT_IP_AUDIT.md) — оценка `trust proxy = 1`, риски X-Forwarded-For и условия безопасной настройки.
- [Аудит парольной политики от 2026-12-01](2026-12-01_PASSWORD_POLICY_AUDIT.md) — исходное состояние, scrypt, отсутствие blocklist/MFA.
- [Политика паролей и реализация, PR #11 от 2026-12-01](2026-12-01_PASSWORD_POLICY_PR11.md) — минимум 8, максимум 128 символов, совместимость со старыми паролями, тесты и merge.\n- [Однократная первичная настройка, PR #12 от 2026-12-01](2026-12-01_INITIAL_SETUP_BOOTSTRAP_PR12.md) — конкурентные HTTP setup requests, гарантия одного успеха и HTTP 409 для второго запроса.

- [Межпроцессная гонка первичной настройки, PR #14 от 2026-12-01](2026-12-01_INITIAL_SETUP_MULTIPROCESS_RACE_PR14.md) — переход на IMMEDIATE transaction, воспроизводимый тест двух Node-процессов, CI и merge.

## Правила ведения истории

1. После каждой содержательной рабочей сессии добавлять отдельный Markdown-журнал с датой в имени.
2. Обновлять `CURRENT_STATE.md`, когда меняются статус, приоритеты, результаты проверок или следующий шаг.
3. Не переписывать старые журналы задним числом. Исправления оформлять отдельным уточнением или новым документом.
4. Фиксировать проверенные факты отдельно от гипотез и кандидатов на улучшение.
5. Указывать commit SHA, PR и CI run, когда они относятся к результату.
6. Не записывать секреты, токены, пароли, содержимое .env и персональные данные.
7. Документацию в `docs/history/` разрешено коммитить напрямую в `main` без отдельного PR.
8. Изменения исходного кода выполняются по прежнему процессу: отдельная ветка → PR → успешный CI → слияние только после явного разрешения владельца проекта.

## Источник истины

- GitHub — история кода, документации, коммитов, веток, PR и CI.
- `docs/history/` — история решений и состояние аудита.
- При начале новой рабочей сессии сначала читать этот README и `CURRENT_STATE.md`, затем при необходимости открывать соответствующие исторические документы.

- [NEXORA — аудит безопасности клиентского приложения, browser storage и XSS, 2026-12-02](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#43-аудит-безопасности-клиентского-приложения-браузерного-хранения-и-xss--2026-12-02) — DOM sinks, React escaping, browser storage, cookie/Bearer session, CSRF, logout/session reset, CSP/security headers, Google Fonts, downloads и dependency advisory policy; NS-231…NS-240.

- [NEXORA — аудит файлового хранения, CSV upload/export и резервного восстановления, 2026-12-02](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#44-аудит-файлового-хранения-csv-uploadexport-и-резервного-восстановления--2026-12-02) — SQLite WAL backup, restore drills, RPO/RTO, DB_PATH и filesystem permissions, legacy JSON migration, CSV size/memory limits, exports и Formula Injection; NS-241…NS-252.

**Последнее обновление:** 2026-12-02 (переименование продукта в NEXORA; read-only аудит бизнес-правил, auth, API permissions и production readiness NSCOM).


- [NEXORA — дополнительная проверка складских API, CSV и CI, 2026-12-02](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#15-дополнительная-проверка-складских-маршрутов-csv-и-эксплуатационной-конфигурации--2026-12-02) — актуализация покрытия HTTP permissions, округления количеств, CSV import modes, inbound transit и production readiness.

- [NEXORA — дополнительный аудит целостности складских операций, 2026-12-02](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#30-аудит-целостности-складских-операций-и-конкурентного-доступа--2026-12-02) — резервы, приход/списание, внутренние перемещения, строгие целые количества, SQLite constraints, конкурентные сценарии и fault-injection; NS-084…NS-091.

- [NEXORA — аудит серверных API permissions и повторных запросов, 2026-12-02](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#31-аудит-серверных-api-permissions-повторных-запросов-и-actor-attribution--2026-12-02) — ролевая матрица, HTTP integration coverage, transfer approvals, idempotency, actor attribution, CSV preview-confirm и export scope; NS-092…NS-099.

- [NEXORA — аудит жизненного цикла товара и исторических ссылок, 2026-12-02](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#32-аудит-жизненного-цикла-товара-архивирования-и-исторических-ссылок--2026-12-02) — создание/изменение карточки, архивация с остатками, restore, product snapshots, история и DB references; NS-100…NS-109.

- [NEXORA — аудит архитектуры коммерческих предложений, 2026-12-02](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#33-аудит-архитектурной-основы-коммерческих-предложений-кп--2026-12-02) — цены/FX snapshots, продавцы и контрагенты, связь КП с резервом, lifecycle, файлы и permissions; NS-110…NS-119.

- [NEXORA — аудит входящих поставок и транзита, 2026-12-02](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#34-аудит-входящих-поставок-от-заводапоставщика-и-реестра-транзита--2026-12-02) — реестр CSV, оформление поставок, частичная приёмка, idempotency, actor audit и reconciliation; NS-120…NS-133.

- [NEXORA — аудит складских остатков и сверки, 2026-12-02](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#35-аудит-складских-остатков-резервов-транзита-и-сверки--2026-12-02) — DB invariants, underflow, ledger reconciliation, inventory workflow; NS-134…NS-146.

- [NEXORA — аудит истории операций и восстановления, 2026-12-02](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#36-аудит-истории-операций-неизменности-журнала-и-восстановления--2026-12-02) — immutable audit, historical snapshots, CSV export limits, SQLite backup/restore; NS-147…NS-158.

- [NEXORA — аудит пользователей, ролей и сессий, 2026-12-02](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#37-аудит-пользователей-ролей-сессий-и-impersonation--2026-12-02) — RBAC, team lifecycle, sessions, CSRF, impersonation; NS-159…NS-172.

- [NEXORA — аудит производительности и масштабирования, 2026-12-02](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#38-аудит-производительности-пагинации-sqlite-и-масштабирования--2026-12-02) — full snapshot bottleneck, pagination, SQL search/indexes, SQLite concurrency; NS-173…NS-186.

- [NEXORA — аудит CSV, Excel и обмена данными, 2026-12-02](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#39-аудит-csv-excel-и-обмена-данными--2026-12-02) — SKU matching, duplicate detection, strict numeric validation, formula injection, preview integrity, idempotency, non-destructive import and large-file limits; NS-187…NS-200.
- [NEXORA — аудит HTTP API, валидации входных данных и обработки ошибок, 2026-12-02](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#40-аудит-http-api-валидации-входных-данных-и-обработки-ошибок--2026-12-02) — runtime validation, coercion boolean/numeric, transfer instantReceive, PATCH цен, parser 400/413, async Express 4 errors и HTTP API acceptance suite; NS-201…NS-210.
- [NEXORA — аудит production startup, сборки, CI и эксплуатации, 2026-12-02](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#41-аудит-production-startup-сборки-ci-и-эксплуатационного-контура--2026-12-02) — fail-closed production mode, Node runtime contract, npm ci, strict TypeScript, health/readiness, graceful shutdown и deployment topology; NS-211…NS-220.
- [NEXORA — аудит клиентской синхронизации и повторных действий, 2026-12-02](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#42-аудит-клиентской-синхронизации-повторных-действий-и-состояния-форм--2026-12-02) — mutation/refresh separation, stale snapshots, session-bound requests, modal lifecycle, conflict refresh and frontend concurrency tests; NS-221…NS-230.
- [NEXORA — аудит production security, сетевых границ и защиты от злоупотреблений, 2026-12-02](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#45-аудит-производственной-безопасности-сетевых-границ-и-защиты-от-злоупотреблений--2026-12-02) — SQLite login rate limiter и multi-process coverage, trust proxy, API DoS controls, session/password storage, setup exposure, logs/redaction, CORS и monitoring; NS-253…NS-258.
- [NEXORA — аудит отказоустойчивости, внешних зависимостей и параллельного запуска, 2026-12-02](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#46-аудит-отказоустойчивости-внешних-зависимостей-и-параллельного-запуска--2026-12-02) — FX provider outage, request latency, forced refresh, concurrent SQLite migrations, network bind/deployment contract и middleware error handling; NS-259…NS-263.
- [NEXORA — сквозной аудит ролей и серверных разрешений, 2026-12-02](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#47-сквозной-аудит-ролей-разрешений-и-серверных-границ--2026-12-02) — role matrix, route-level permissions, team snapshot minimization, ledger visibility/export, impersonation attribution и HTTP regression coverage; NS-264…NS-268.

- [NEXORA — сквозной аудит складских операций и согласованности количеств, 2026-12-02](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#48-сквозной-аудит-складских-операций-согласованности-количеств-и-транзакционных-границ--2026-12-02) — release/fulfill reserves, receive/cancel transfers, маскирующие MAX(0) updates, SQLite CHECK constraints и fault-injection; NS-269…NS-273.

- [NEXORA — аудит входящих поставок и реестра входящего транзита, 2026-12-02](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#49-аудит-входящих-поставок-от-заводапоставщика-и-реестра-входящего-транзита--2026-12-02) — CSV review registry, source hash/idempotency, недостающая inbound shipment lifecycle, partial receiving и actor attribution; NS-274…NS-282.

- [NEXORA — аудит CSV-каталога, round-trip и безопасного импорта, 2026-12-02](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#50-аудит-csv-каталога-round-trip-сопоставления-sku-и-destructive-replace_all--2026-12-02) — warehouse bucket round-trip, duplicate SKU, SKU/name conflicts, destructive replace_all, reserve > stock и preview integrity; NS-283…NS-292.

- [NEXORA — аудит идентичности товаров, архивации и ссылочной целостности, 2026-12-02](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#51-аудит-идентичности-товара-архивации-и-ссылочной-целостности--2026-12-02) — stable product ID, SKU ambiguity, archive with stock, restore workflow, document snapshots, FK policy; NS-293…NS-301.

- [NEXORA — аудит истории изменений и версионирования товарных карточек, 2026-12-02](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#52-аудит-истории-изменений-и-версионирования-товарных-карточек--2026-12-02) — product version vs history, partial diffs, bulk repricing, CSV row-level audit, historical reconstruction and immutable snapshots; NS-302…NS-312.

- [NEXORA — аудит исторических цен, резервов, валютного курса и денежной точности, 2026-12-02](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#53-аудит-исторических-цен-резервов-валютного-курса-и-точности-денежных-расчётов--2026-12-02) — dynamic reserve pricing, FX history/snapshots, currency conversion, rounding policy and future quote pricing; NS-313…NS-321.
- [NEXORA — аудит коммерческих предложений: продавцы, контрагенты, lifecycle, документы и резервы, 2026-12-03](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#54-аудит-коммерческих-предложений-nexora-продавцы-контрагенты-lifecycle-документы-и-резервы--2026-12-03) — отсутствие quote-модуля в текущей схеме/API/UI, singleton seller profile, counterparty gap, document numbering/lifecycle, immutable snapshots, PDF/DOCX/XLSX, assets, quote-reservation linkage and role matrix; NS-322…NS-338.
- [NEXORA — аудит справочников и настроек для коммерческих документов, 2026-12-03](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#55-аудит-справочников-и-настроек-для-коммерческих-документов-единицы-условия-адреса-шаблоны-и-локаль--2026-12-03) — product UOM, payment/delivery terms, seller/counterparty addresses and contacts, templates, locale/timezone and currency formatting; NS-339…NS-348.
- [NEXORA — аудит каталожных классификаторов и товарных атрибутов, 2026-12-03](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#56-аудит-каталожных-классификаторов-и-товарных-атрибутов-иерархия-csv-поиск-и-данные-для-кп--2026-12-03) — category/subgroup/subcategory as free text, subgroup CSV round-trip loss, client/server search mismatch, missing brand/model/specification/media, product snapshots; NS-349…NS-360.
- [NEXORA — аудит карточки товара и жизненного цикла номенклатуры, 2026-12-03](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#57-аудит-карточки-товара-и-жизненного-цикла-номенклатуры-для-будущих-кп--2026-12-03) — product create/edit/archive/restore, version semantics, archive with positive stock, missing media/assets and immutable quote snapshots; NS-361…NS-373.
- [NEXORA — аудит полного пути от КП к резервированию товара, 2026-12-03](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#58-аудит-полного-пути-формирования-кп-и-резервирования-товара--2026-12-03) — reserve create/release/fulfill, stock availability, pricing/FX snapshot gap, partial fulfilment, idempotency, transaction boundaries and quote-line linkage; NS-374…NS-385.
- [NEXORA — аудит прав доступа и владения КП, резервами и контрагентами, 2026-12-03](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#59-аудит-прав-доступа-и-владения-коммерческими-документами-и-резервами--2026-12-03) — role enforcement vs record ownership, all-reservations snapshot visibility, reserve release/fulfil permissions, seller/counterparty ACL, impersonation and document audit; NS-386…NS-398.
- [NEXORA — аудит жизненного цикла КП, нумерации и неизменяемости, 2026-12-03](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#60-аудит-жизненного-цикла-кп-статусов-нумерации-и-неизменяемости-документов--2026-12-03) — lifecycle state machine, official numbering, immutable revisions, seller/client/product snapshots, PDF/DOCX/XLSX artifacts, explicit sent confirmation; NS-399…NS-411.
- [NEXORA — аудит денежных правил КП: валюты, НДС, скидки, точность и FX, 2026-12-03](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#61-аудит-денежных-правил-кп-валюты-ндс-скидки-точность-и-fx--2026-12-03) — USD catalog, RUB conversion, FX history vs immutable quote snapshots, tax/discount gaps, decimal-safe money and rounding policy; NS-412…NS-422.

- [NEXORA — аудит складских документов и цепочки входящих поставок, 2026-12-03](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#блок-72-сквозной-аудит-входящих-поставок-реестра-транзита-и-складских-подтверждений--2026-12-03) — review registry vs supplier shipment, CSV hash idempotency, missing lifecycle/partial receipt/supplier return, actor audit and role/UI gaps; NS-563…NS-580.


- [NEXORA — аудит состава и реквизитов КП, 2026-12-03](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#62-аудит-состава-и-реквизитов-кп-продавцы-контрагенты-адреса-контакты-и-версии-справочников--2026-12-03) — seller/counterparty fields, requisites, contacts, versioning; NS-423…NS-435.
- [NEXORA — аудит шаблонов и оформления КП, 2026-12-03](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#63-аудит-шаблонов-и-оформления-коммерческих-предложений-preview-pdfdocxxlsx-assets-и-локаль--2026-12-03) — preview, PDF/DOCX/XLSX, brand assets, locale and timezone; NS-436…NS-448.
- [NEXORA — аудит жизненного цикла КП, 2026-12-03](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#64-аудит-жизненного-цикла-кп-нумерация-выпуск-отправка-отмена-и-связь-с-резервом--2026-12-03) — numbering, issue/send/cancel, revisions and quote-reserve linkage; NS-449…NS-463.
- [NEXORA — аудит прав и владения коммерческими документами, 2026-12-03](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#65-сквозной-аудит-прав-и-владения-коммерческими-документами-менеджеры-продавцы-impersonation-и-файлы--2026-12-03) — manager ownership, seller ACL, impersonation and artifact access; NS-464…NS-477.
- [NEXORA — аудит реестра КП, 2026-12-03](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#66-аудит-реестра-кп-список-поиск-фильтры-пагинация-и-рабочие-показатели--2026-12-03) — search, filters, pagination, ACL-scoped counts and dashboard metrics; NS-478…NS-489.
- [NEXORA — аудит редактора КП и товарных строк, 2026-12-03](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#67-аудит-карточки-кп-и-редактора-товарных-строк--2026-12-03) — quote header/lines, UOM, price snapshots, discount/tax and draft persistence; NS-490…NS-505.
- [NEXORA — аудит печатной формы КП, 2026-12-03](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md) — два раздела с номером 68; canonical PDF, snapshots, rendering, assets, storage and format parity; NS-506…NS-520. Нумерация NS в двух разделах конфликтует, см. consolidation report.
- [NEXORA — аудит шаблонов, фирменных активов и настроек продавца, 2026-12-03](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#69-аудит-управления-шаблонами-фирменными-активами-и-настройками-продавца--2026-12-03) — seller registry, template lifecycle, asset versions and audit; NS-521…NS-534.
- [NEXORA — аудит КП и складских резервов, 2026-12-03](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#блок-70-сквозной-аудит-связи-кп-со-складскими-резервами-исполнения-отмены-и-возврата--2026-12-03) — quote-linked reservations, fulfillment, release and returns; NS-535…NS-548.
- [NEXORA — аудит ручных корректировок, возвратов и инвентаризации, 2026-12-03](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md#блок-71-сквозной-аудит-ручных-корректировок-возвратов-инвентаризации-и-сверки-складского-журнала--2026-12-03) — stock adjustments, returns, inventory, ledger and reconciliation; NS-549…NS-562.
- [NEXORA — консолидация технических аудитов и требований, Phase 1](NEXORA_AUDIT_CONSOLIDATION.md) — structural inventory, duplicated audit sections, NS identifier collisions, thematic overlap clusters and canonicalization rules.

- [NEXORA — полный исходный реестр требований NS-001…NS-580](NEXORA_REQUIREMENTS_SOURCE_INVENTORY.csv) — 568 извлечённых определений, исходные разделы/строки, 543 уникальных legacy номера, 25 конфликтующих номеров; без преждевременной семантической дедупликации.
- [NEXORA — Phase 2: первичная сверка требований с кодом](NEXORA_REQUIREMENTS_VERIFICATION_PHASE2.md) — evidence crosswalk по входящему транзиту, резервам, внутренним перемещениям и КП; статусы предварительные, тесты не запускались.

- [NEXORA — разрешение коллизий legacy NS ID](NEXORA_LEGACY_ID_COLLISION_RESOLUTION.md) — разбор 25 конфликтующих номеров, разделение разных требований и 5 подтверждённых семантических групп для объединения в печатных документах КП.

- [NEXORA — семантические кластеры требований Phase 2](NEXORA_SEMANTIC_CLUSTERS_PHASE2.md) — предварительная нормализация складских инвариантов, supplier inbound, КП, денежных правил и границ между похожими, но разными процессами.

- [NEXORA — Phase 2: разбор коллизий legacy NS-084…094 и NS-506…519](NEXORA_COLLISION_RESOLUTION_PHASE2.md) — source-level mapping, working canonical keys and provisional merge/keep-separate decisions.

- [NEXORA — Canonical Requirements Register (Phase 2)](NEXORA_CANONICAL_REQUIREMENTS_PHASE2.md) — 138 draft requirements across 13 CR families, including source references, open decisions and preliminary implementation evidence.

- [NEXORA — единый реестр требований Phase 3](NEXORA_UNIFIED_REQUIREMENTS_REGISTER_PHASE3.md) — управляющая карта 13 CR-семейств, 568 исходных строк, статусы доказательств, пробелы трассировки, коллизии legacy ID и открытые решения; working draft, не Master Specification.
- [NEXORA — final legacy NS collision resolution](NEXORA_COLLISION_RESOLUTION_FINAL.md) — окончательное решение по NS-084…NS-094 и NS-506…NS-519: 50 исходных определений сведены к 44 каноническим требованиям без потери provenance.
- [NEXORA — collision canonical mapping](NEXORA_COLLISION_CANONICAL_MAPPING.csv) — построчная карта 50 source definitions с canonical key, merge/keep-separate решением и парной ссылкой.
- [NEXORA — early legacy requirement recovery](NEXORA_EARLY_LEGACY_REQUIREMENT_RECOVERY.md) — восстановленные краткие summaries NS-002…NS-016, агрегированное упоминание NS-028…NS-038 и список 22 индивидуально невосстановленных ранних записей.
- [NEXORA — requirement-by-requirement review log](NEXORA_REQUIREMENT_REVIEW_LOG.md) — контрольный журнал прохождения всех 568 исходных определений; правила статусов, критерии закрытия и история пакетов.
- [NEXORA — requirement review tracker](NEXORA_REQUIREMENT_REVIEW_TRACKER.csv) — построчный CSV-трекер с постоянными номерами 001–568 и отдельными полями семантического решения, canonical mapping, implementation evidence и owner decisions.


- `NEXORA_OWNER_DECISION_REGISTER_PHASE4.md` — consolidated draft of product-owner decisions (Phase 4); groups the 114 OWNER_DECISION_REQUIRED source rows into decision topics.

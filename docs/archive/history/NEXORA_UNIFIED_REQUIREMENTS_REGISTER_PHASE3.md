# NEXORA — ЕДИНЫЙ РЕЕСТР ТРЕБОВАНИЙ (PHASE 3 WORKING DRAFT)

Дата: 2026-12-03  
Версия: working draft 0.1  
Статус: рабочая консолидационная карта; НЕ является утверждённым MASTER TECHNICAL SPECIFICATION v1.0

## 1. Назначение и правило достоверности

Документ сводит в одну управляющую точку результаты 63 исторических аудиторских разделов, исходный построчный inventory, 13 канонических семейств, имеющийся code-evidence crosswalk, конфликты legacy ID и открытые решения владельца.

Это не декларация, что все 568 строк уже семантически объединены или что все функции проверены в коде. Статус каждого пункта ограничивается фактически имеющимися доказательствами. Исторические checkpoint, исходные формулировки NS и уже созданные документы не переписываются.

## 2. Состояние исходной базы

| Показатель | Текущее значение | Интерпретация |
|---|---:|---|
| Исторические аудиторские разделы | 63 / 63 | Все прочитаны и внесены в NEXORA_AUDIT_REVIEW_LEDGER.md |
| Диапазон аудиторских разделов | 12–72 | Два повторных номера разделов сохранены как самостоятельные записи |
| Извлечённые строки определений | 568 | NEXORA_REQUIREMENTS_SOURCE_INVENTORY.csv |
| Уникальные legacy NS IDs | 543 | Не являются гарантированно уникальными источниками при коллизии |
| Legacy IDs с повторным определением | 25 | 50 исходных строк в двух коллизионных сериях |
| Рабочие канонические семьи | 13 | CR-STK … CR-AUDIT |
| Канонические требования в Phase 2 register | 138 | Структурированы по 13 семьям; draft |
| Уникальные NEXORA-REQ keys, явно встречающиеся в Phase 2 register | 130 из 568 | Остальные 438 строк ещё не имеют подтверждённой построчной привязки по working key; часть может быть покрыта диапазонами NS и тематическим текстом, но это не заменяет точную трассировку |
| Индивидуальные определения, отсутствующие в извлечённом inventory | 22 legacy номера не восстановлены индивидуально | NS-002…NS-016 восстановлены только как краткие checkpoint summaries; NS-028…NS-038 упомянуты агрегированно; индивидуальные NS-017…022, NS-029…038 и NS-039…044 не найдены |

### 2.1. Коллизии — решение зафиксировано

Окончательное семантическое решение принято в `NEXORA_COLLISION_RESOLUTION_FINAL.md`; построчная карта всех 50 исходных определений находится в `NEXORA_COLLISION_CANONICAL_MAPPING.csv`.

- NS-084: MERGE двух определений (REQ-0047 + REQ-0058) в `NEXORA-CAN-STK-QUANTITY-001`: единый инвариант строгого finite positive integer quantity; второе определение расширяет список write paths.
- NS-085…NS-094: KEEP SEPARATE для всех 10 пар, поскольку различаются инварианты, бизнес-процессы или доказательства корректности.
- NS-506…NS-519: пять cross-ID semantic merges: document structure (REQ-0480 + 0496), canonical PDF (0482 + 0494), DOCX (0485 + 0499), XLSX (0486 + 0500), artifact ACL (0490 + 0504). Остальные определения остаются раздельными.

Итого: 50 source definitions → 44 canonical requirements (6 semantic merges); 12 source rows указывают на шесть merged canonical requirements, 38 строк остаются самостоятельными. Исходные строки не удалены.

Два прежних collision documents сохранены как исторические предложения; при конфликте приоритет имеет FINAL document и mapping CSV. Это решение об идентичности требований, а не об их реализации.

## 2.2. Контроль прохождения 568 определений

Для исключения пропусков создан постоянный журнал `NEXORA_REQUIREMENT_REVIEW_LOG.md` и построчный трекер `NEXORA_REQUIREMENT_REVIEW_TRACKER.csv`.

- Все 568 исходных строк имеют постоянные номера review_no 001–568.
- 50 строк имеют ранее принятое решение по collision resolution; это не означает полной проверки реализации или acceptance criteria.
- Batch 001 (001–010): 8 строк `SEMANTIC_REVIEWED`, 2 — `OWNER_DECISION_REQUIRED`.
- Batch 002 (011–020): 5 строк `SEMANTIC_REVIEWED`, 5 — `OWNER_DECISION_REQUIRED`.
- Batch 003 (021–030): 9 строк `SEMANTIC_REVIEWED`, 1 — `OWNER_DECISION_REQUIRED`.
- Batch 004 (031–040): 10 строк `SEMANTIC_REVIEWED`.
- Batch 005 (041–050): 10 строк `SEMANTIC_REVIEWED`; четыре collision rows (047–050) теперь также прошли полную семантическую проверку.
- Итого первично разобрано 50 строк: 42 `SEMANTIC_REVIEWED`, 8 `OWNER_DECISION_REQUIRED`; 472 строки остаются `NOT_STARTED`.
- 46 collision rows сохраняют предварительный статус и ожидают полной проверки. Ни одна строка пока не получила `REVIEW_COMPLETE`; implementation evidence остаётся `NOT_VERIFIED`.
- Для NS-061 добавлено `CR-STK-017`; Batch 004 добавил `CR-PRD-010`, `CR-SYNC-010`, `CR-SYNC-011`, `CR-SYNC-012`.
- Batch 005 новых canonical requirements не создавал: NS-078…083 покрываются существующими FX/ACL/CSV/inbound controls; NS-084…087 — существующими stock controls.
- NS-028 (review_no 009) — агрегированное описание коммерческого scope NS-028…NS-038, не 11 отдельных восстановленных определений.

После каждого пакета обновляются строки CSV, история пакетов и контрольные счётчики. Не закрывать строки только по упоминанию в других документах.

## 3. Каноническая карта требований

Текущий рабочий реестр — NEXORA_CANONICAL_REQUIREMENTS_PHASE2.md. В нём 138 отдельных CR requirements. Ниже фиксируются границы семей и статус проверки, а не статус каждого отдельного CR.

| Семейство | Граница ответственности | Текущий evidence status | Что известно / ограничение |
|---|---|---|---|
| **CR-STK** | Физические остатки, резервы, free, внутренние перемещения, корректировки, инвентаризация, ledger и сверка | PARTIALLY VERIFIED — high-priority gaps recorded | В ранее проверенных write paths найдены Math.round, MAX(0, …) и instantReceive; остаются вопросы согласованности document/bucket, concurrency, idempotency и DB constraints. Не объявлять семью реализованной целиком |
| **CR-INB** | CSV transit review, supplier shipment, dispatch, receipt, partial receipt, supplier return и incoming reconciliation | PARTIALLY IMPLEMENTED | Review registry, preview/import/list и exact-content SHA-256 dedupe существуют; shipment lifecycle, supplier receipt/return и полноценная actor attribution отсутствуют в проверенных основных поверхностях. Статусы частично предварительные |
| **CR-CSV** | Initial import, catalog update, SKU resolution, validation, preview/confirm, export и безопасный round-trip | NOT VERIFIED requirement-by-requirement | Исторически отмечены destructive replace_all, неоднозначный SKU, duplicate rows, preview/replay и export risks. Наличие CSV parser не доказывает все контракты |
| **CR-PRD** | Product identity, SKU, archive/restore, snapshots, version history и taxonomy | NOT VERIFIED | Наличие product ID/archive flag не доказывает restore, ссылочную целостность, immutable history или historical reconstruction |
| **CR-FIN** | Валюты, decimal-safe money, FX, скидки, налоги и финансовые snapshots | NOT VERIFIED | Не утверждать налоговую/валютную/округлительную политику без решения владельца; FX display не доказывает immutable applied-rate snapshot |
| **CR-QTE** | Quote entities, lines, seller/counterparty, revisions, lifecycle, numbering и связь с резервом | MISSING — high-confidence preliminary finding | Расширенный поиск на default branch не нашёл quote types/schema/routes/store/UI/dependencies. CompanyProfile — singleton installation profile, не seller registry. Вывод ограничен проверенными default-branch поверхностями |
| **CR-DOC** | PDF, DOCX/XLSX derivatives, templates, renderer, branding assets, artifact storage и download ACL | NOT VERIFIED requirement-by-requirement; absence strongly indicated | В проверенном package/schema/API scan не обнаружены quote renderer, dedicated document dependencies или artifact storage. Полный per-requirement crosswalk не завершён |
| **CR-ACL** | RBAC, server-side permissions, record ownership, seller allowlist, impersonation, offboarding и attribution | NOT VERIFIED end-to-end | Базовый RBAC/часть auth/session механизмов исторически подтверждены; это не доказывает полный route/resource/action matrix и изоляцию КП/файлов/агрегатов |
| **CR-REG** | Реестр КП, поиск, фильтры, pagination, totals, dashboard и stale-response safety | NOT VERIFIED | Самостоятельный quote registry отсутствует вместе с quote domain model; требования к поиску/агрегатам и ACL остаются проектными |
| **CR-OPS** | Deployment, runtime, SQLite migrations, backup/restore, monitoring, readiness и release gates | NOT VERIFIED end-to-end | CI/build или локальный backup не доказывают production topology, WAL-consistent backup, off-site retention и проверенный restore |
| **CR-SYNC** | Mutation/refresh separation, snapshot freshness, stale responses, session generation и form lifecycle | NOT VERIFIED as a family | Исторические клиентские findings есть; отдельный полный current-code crosswalk не завершён |
| **CR-SEC** | XSS, browser storage, cookie/CSRF, security headers/CSP, URL/file handling и dependency security | NOT VERIFIED as a family | Исторические findings есть; отдельный полный current-code/security crosswalk не завершён |
| **CR-AUDIT** | Tamper evidence, retention, audit evidence lifecycle и полный экспорт | NOT VERIFIED as a family | Бизнес-ledger и actor attribution также затрагивают CR-STK/CR-ACL; отдельные критерии доказательной целостности нельзя считать выполненными по наличию обычного журнала |

**Статусные правила:**
- IMPLEMENTED — VERIFIED только при актуальном code evidence и тестах/проверках, покрывающих критерии.
- PARTIAL — подтверждена часть поведения, но не весь контракт.
- MISSING — нужная сущность/операция не найдена в обозначенных проверенных поверхностях; обязательно указывать границы поиска.
- NOT VERIFIED — недостаточно актуальных доказательств; это не синоним отсутствия реализации.
- NEEDS OWNER DECISION — техническая формулировка зависит от бизнес-решения.
- FUTURE / OUT OF MVP — только для явно согласованного исключения из scope.
- SUPERSEDED / MERGED — только с явной ссылкой на итоговый canonical key и сохранением всех источников.

## 4. Семантические границы — что нельзя сливать

1. Incoming supplier shipment ≠ internal TransferOrder.
2. CSV transit marker/review item ≠ подтверждение dispatch ≠ supplier receipt.
3. Supplier receipt ≠ internal transfer receipt.
4. Physical stock ≠ reserve; reserve является частью stock; free = stock − reserve.
5. Incoming supplier transit не входит в physical stock/free до фактической приёмки.
6. Reserve aggregate ≠ transfer transit aggregate ≠ supplier shipment remaining quantity.
7. Idempotency ≠ concurrency safety ≠ transaction rollback ≠ DB constraints.
8. Application validation ≠ database constraints.
9. Actor attribution ≠ record-level authorization.
10. Quote revision snapshot ≠ generated PDF bytes/artifact.
11. Canonical PDF ≠ DOCX/XLSX derivative; template version ≠ renderer version.
12. Seller legal entity ≠ customer/counterparty; supplier directory не объединять с ними без отдельного решения.
13. FX display conversion ≠ immutable FX snapshot applied to a quote revision.
14. Reconciliation reports discrepancies; it must not silently repair live stock.
15. Download/preview/print ≠ explicit confirmation that a quote was sent.
16. Quote save/edit ≠ reservation creation or stock mutation.

## 5. Зафиксированные продуктовые решения и MVP boundaries

Ниже — ранее согласованные решения; они являются входными ограничениями, но не означают, что код уже реализован:
- Одна компания / одна установка. SaaS multitenancy, billing и self-service company signup — вне MVP.
- NSCOM — первая компания; NSK — бренд каталога.
- Три склада: Москва, Санкт-Петербург, Ростов-на-Дону; стартовые физические остатки находятся в Ростове.
- stock = физический остаток; reserve — часть stock; free = stock − reserve; reserve не может превышать stock.
- Incoming supplier transit не увеличивает stock/free до фактической приёмки.
- CSV не должен автоматически создавать supplier shipment и не должен разрушительно заменять существующую БД/каталог/остатки.
- Initial import — отдельный одноразовый путь с preview + confirm; повторный initial import в существующей БД запрещён.
- Внутренние перемещения и входящие поставки от поставщика — разные сущности.
- Коммерческие предложения входят в MVP; бухгалтерия, счета, полноценная CRM и банковские интеграции — вне текущего MVP.
- Резерв из КП создаётся отдельным действием; редактирование КП само не меняет stock.
- Графическая подпись/печать — изображение, не квалифицированная электронная подпись.
- Не выполнять миграции или reconciliation, автоматически меняющие реальные количества без согласованного процесса и явного одобрения.

## 6. Открытые решения владельца продукта

Эти вопросы нельзя закрывать техническими догадками. Перед Master Specification нужен единый owner-decision log с ответом, датой и последствиями.

### 6.1. Склад и поставки
- Нужен ли самостоятельный supplier purchase order в MVP или достаточно inbound shipment с внешним номером/ссылкой.
- Кто подтверждает фактическую отправку поставщиком.
- Входят ли недостача, излишек, брак, карантин и отказ от приёмки в MVP.
- Можно ли объединять несколько CSV review rows в одну поставку; допускаются ли несколько поставок на один supplier PO.
- Нужны ли supplier returns в MVP и кто подтверждает физическую отправку возврата.
- Нужна ли частичная приёмка внутренних перемещений и как подтверждается физический возврат после dispatch.
- Нужны ли инвентаризационные сессии/approval; какие корректировки требуют причины, вложения или согласования.
- Каковы полномочия на release/fulfill чужого резерва и на корректировку stock.

### 6.2. CSV и каталог
- Утвердить официальный NSCOM CSV template и точную семантику пустых ячеек.
- Утвердить доступные роли/поля экспорта и лимиты размера/строк/колонок.
- Утвердить schema versioning и поддержку старых шаблонов.
- Подтвердить запрет replace_all в MVP и критерии одноразового initial-import gate.
- Утвердить политику повторного SKU, duplicate detection и разрешения неоднозначного SKU.
- Утвердить категории/подгруппы/атрибуты и правила миграции существующих свободных значений.

### 6.3. Товарная модель и история
- Утвердить состояния товара и условия архивирования при остатках/резервах/транзите/открытых документах.
- Утвердить состав immutable snapshots и retention истории.
- Решить, входит ли полноценный version history UI/historical reconstruction в MVP.
- Утвердить обязательность UOM, brand/model/specification/media.

### 6.4. Деньги и КП
- Утвердить базовую валюту каталога и разрешённые валюты строк/КП.
- Утвердить precision/scale, округление и порядок вычислений.
- Утвердить FX provider/source, направление, stale age, fallback, manual override и права подтверждения.
- Утвердить налоговый режим продавцов, НДС, включение налога в цену и отображение.
- Утвердить типы/пределы скидок и права price override.
- Утвердить правила quote revision после prepared/sent и authority отмены.
- Решить, кто видит чужие КП: автор, назначенный менеджер, вся команда или комбинация.
- Утвердить seller allowlist/assignment и доступ менеджера к нескольким seller entities.
- Утвердить реквизиты печатной формы, обязательные поля и язык/локаль.
- Утвердить PDF обязательность, необходимость DOCX/XLSX, шаблоны, графические подписи/печати и retention assets.

### 6.5. Реестр и эксплуатация
- Утвердить колонки, поиск, фильтры, sorting и page-size/cursor policy реестра КП.
- Утвердить dashboard metrics и правила валютно-корректных агрегатов.
- Утвердить hosting/platform и single-instance topology, persistent volume и DB_PATH.
- Утвердить backup frequency, retention, off-site copy, encryption, RPO/RTO и ответственного.
- Утвердить release/rollback process, supported runtime и обязательные production smoke/restore drills.
- Утвердить security/session policy, срок хранения audit events и выход из impersonation.

## 7. Future / out of MVP — не смешивать с незавершённой реализацией

Явно зафиксированные исключения:
- SaaS multitenancy, billing, self-service company onboarding.
- Бухгалтерия, счета и банковские интеграции.
- Полноценная CRM.
- Квалифицированная электронная подпись (графическая подпись/печать не заменяет её).

Любая другая функция получает FUTURE только после явного решения владельца; отсутствие реализации само по себе не означает Future.

## 8. Текущие доказательные документы

| Документ | Назначение | Ограничение |
|---|---|---|
| NEXORA_AUDIT_REVIEW_LEDGER.md | 63/63 исторических разделов, прохождение и source ranges | Исторический журнал, не реализационный статус |
| 2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md | Исходные аудиторские наблюдения | Сохраняется без переписывания |
| NEXORA_REQUIREMENTS_SOURCE_INVENTORY.csv | 568 исходных строк с legacy ID/разделом/строкой | Пока все строки NOT_REVERIFIED / TO_CLASSIFY / PENDING_SEMANTIC_REVIEW |
| NEXORA_CANONICAL_REQUIREMENTS_PHASE2.md | 138 draft CR requirements в 13 семьях | Не все 568 источников трассированы построчно; несколько семей не проверены по коду |
| NEXORA_REQUIREMENTS_VERIFICATION_PHASE2.md | Первичный evidence crosswalk для stock/reserve/transfers, inbound registry и quote absence | Не полный crosswalk; тесты в этой фазе не запускались |
| NEXORA_SEMANTIC_CLUSTERS_PHASE2.md | Семантические границы и предварительные группы | Не финальное решение для каждой строки |
| NEXORA_LEGACY_ID_COLLISION_RESOLUTION.md | Предложение по 25 коллизионным legacy IDs | Есть противоречие с более ранним collision batch по NS-084 |
| NEXORA_COLLISION_RESOLUTION_PHASE2.md | Первая партия collision review | Необходимо согласовать с последующим resolution document |

## 9. Критерии завершения консолидации

Консолидация может быть объявлена завершённой только когда:
1. Все 568 исходных строк имеют primary family и canonical requirement key либо обоснованный статус исключения/отдельного решения.
2. Все 25 коллизионных legacy IDs имеют согласованное решение; ни одна исходная строка не потеряна.
3. NS-002…NS-022 и NS-029…NS-044 восстановлены из достоверных ранних источников либо документально признаны не восстановимыми; догадки запрещены.
4. Каждое canonical requirement имеет уникальный стабильный key, описание, source provenance и acceptance criteria.
5. Каждое требование имеет MVP/Future/owner-decision classification.
6. Каждое требование имеет evidence status с точными code/test paths, commit/ref и ограничениями проверки.
7. Открытые бизнес-вопросы представлены отдельным decision log и не подменены предположениями.
8. Повторы, связанные, но разные инварианты и cross-family dependencies явно отмечены.
9. Владелец подтверждает scope и оставшиеся решения.
10. Только после этого создаётся и утверждается NEXORA MASTER TECHNICAL SPECIFICATION v1.0.

## 10. Следующая рабочая последовательность

1. Collision resolution NS-084…NS-094 и NS-506…NS-519 завершён и зафиксирован; следующие действия — применить mapping к полной 568-row traceability matrix и проверить оставшиеся legacy source gaps.
2. Ранние summaries NS-002…NS-016 восстановлены из checkpoint; агрегированный scope NS-028…NS-038 зафиксирован. Найти первоисточники для 22 индивидуально не восстановленных NS-017…NS-022, NS-029…NS-038 и NS-039…NS-044 либо получить явное owner disposition.
3. Создать полную source-to-canonical traceability matrix для всех 568 строк, не удаляя исходные записи.
4. Завершить семантическое сравнение семей CR-CSV, CR-PRD, CR-FIN, CR-QTE, CR-DOC, CR-ACL, CR-REG, CR-OPS, CR-SYNC, CR-SEC и CR-AUDIT; CR-STK/CR-INB также пройти построчно.
5. Провести адресный code/test crosswalk по семьям, присваивая только доказуемые статусы. Тесты запускать только в согласованной проверочной фазе, не выдавать чтение тестов за их выполнение.
6. Сформировать отдельный owner-decision log; не просить владельца отвечать на вопросы до того, как они очищены от дублей и снабжены рекомендуемыми вариантами.
7. После закрытия пунктов 1–6 подготовить MASTER TECHNICAL SPECIFICATION v1.0 для утверждения.

## 11. Текущее заключение

**Исторические аудиты завершены (63/63). Консолидация требований ещё НЕ завершена.**

Уже существует сильная основа: 568 source rows, 13 CR families, 138 draft canonical requirements и предварительные evidence crosswalks. Однако 438 source rows пока не имеют явно доказанной построчной ссылки на canonical working key в Phase 2 register; 15 ранних NS summaries восстановлены только на кратком уровне, диапазон NS-028…NS-038 упомянут агрегированно, а 22 индивидуальные записи остаются невосстановленными; collision decisions требуют согласования; реализационные статусы большинства семейств не проверены.

Поэтому этот документ является управляющим рабочим реестром Phase 3 v0.1, а не разрешением начинать разработку и не утверждённым мастер-ТЗ.

Код, SQLite schema/data, каталог, остатки и пользовательские данные при подготовке этого документа не изменялись. Тесты/build/CI не запускались.


---

## 12. Актуальное уточнение статуса — 2026-12-04 (приоритет над прежними плановыми формулировками)

Построчная Source-to-Canonical Traceability завершена. Master tracker `NEXORA_REQUIREMENT_REVIEW_TRACKER.csv` содержит 568 строк и 568 уникальных review_no. Итоговые статусы после Batch 057 (review_no 561–568): 454 `SEMANTIC_REVIEWED`, 114 `OWNER_DECISION_REQUIRED`, 0 `NOT_STARTED`, 0 collision-only, 0 source-recovery, 0 in-progress. Поэтому прежние утверждения этого working register о том, что 568 строк ещё не трассированы построчно или что создание матрицы только предстоит, являются историческим baseline и более не отражают текущий статус.

**Завершено:** 63/63 исторических аудита; 568/568 source rows рассмотрены; все collision-only решения интегрированы в построчную матрицу; ни одна из 568 строк не осталась NOT_STARTED.

**Остаётся:** 114 source rows требуют owner decisions; полный implementation/evidence crosswalk по 13 CR-семействам не завершён; 22 индивидуальных ранних legacy определения (NS-017…022, NS-029…044) не восстановлены из первоисточников; MVP/Future/Deferred classification и утверждение владельца впереди. `NOT_VERIFIED` в tracker не означает `MISSING`.

Следующая последовательность: (1) deduplicated Owner Decision Register; (2) полный code/test evidence crosswalk; (3) source recovery/disposition 22 ранних записей; (4) решения владельца и MVP/Future/Deferred; (5) подготовка и утверждение `NEXORA MASTER TECHNICAL SPECIFICATION v1.0`. Разработка новых функций до утверждения мастер-ТЗ не начинается.

Подробная контрольная точка: `NEXORA_FINAL_SOURCE_TRACEABILITY_CHECKPOINT_2026-12-04.md`.

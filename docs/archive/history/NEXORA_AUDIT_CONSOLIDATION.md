# NEXORA — CONSOLIDATION OF TECHNICAL AUDITS AND REQUIREMENTS

Дата: 2026-12-03  
Статус: Phase 1 — structural inventory and collision analysis  
Источник: \`docs/history/2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md\`  
Назначение: подготовить единый непротиворечивый реестр требований для NEXORA MASTER TECHNICAL SPECIFICATION v1.0.

## 1. Правила консолидации

1. Исторические checkpoint-разделы не переписываются и не удаляются: они сохраняют контекст, доказательства и дату обнаружения.
2. Номер NS сам по себе не доказывает уникальность требования. При конфликте сохраняются обе исторические ссылки, а каноническому требованию назначается отдельный стабильный ключ вида \`NEXORA-REQ-0001\`.
3. Семантически одинаковые требования объединяются в одну каноническую запись с перечнем всех исходных NS и разделов.
4. Требования, которые похожи по теме, но защищают разные инварианты, не сливаются (например, проверка количества, транзакционность и идемпотентность — отдельные свойства).
5. Нельзя менять статус на «реализовано» только потому, что требование сформулировано или повторено в нескольких аудитах. Для статуса реализации нужны актуальная проверка кода и тестов.
6. Открытые бизнес-решения отделяются от технических требований. Неопределённое правило не превращается в реализацию по умолчанию.
7. MVP scope и явно отложенные функции сохраняются отдельно от общего backlog.

## 2. Структурная инвентаризация исходного checkpoint

Повторно прочитан полный checkpoint. Получены следующие показатели:

- Файл содержит 5 000 строк и около 617 тысяч символов на момент проверки.
- Заголовки с номерами 1–11 — исходные правила, scope, согласованные решения и стартовые заметки.
- Нумерованные аудиторские разделы идут с 12 по 72: 61 уникальный номер раздела.
- В истории есть 63 аудиторских раздела, потому что номер 30 использован дважды и номер 68 использован дважды.
- В README найдено 34 индексные записи; последние аудиты 62–71 не индексированы. Запись блока 72 добавлена ранее.
- Извлечено 568 строк-определений NS, охватывающих 543 уникальных номера.
- 25 номеров NS определены более одного раза с различным содержанием.
- NS-002…NS-022 и NS-029…NS-044 не имеют отдельных строк-определений в текущем файле. Часть ранних требований упомянута агрегированным диапазоном NS-028…NS-038; поэтому отсутствие отдельной строки не доказывает, что соответствующая идея никогда не обсуждалась. Эти номера требуют восстановления по ранним материалам/коммитам, а не автоматического заполнения.

## 3. Конфликты нумерации NS

### 3.1. Конфликт NS-084…NS-094

В первом разделе «30. Складские операции и целостность количеств» NS-084…NS-094 имеют одну последовательность значений. В следующем разделе с тем же номером 30 те же номера использованы для другого набора требований.

| Legacy ID | Первое определение | Второе определение |
|---|---|---|
| NS-084 | Строгая валидация количеств | Строгие количества с расширенным покрытием write paths |
| NS-085 | Conditional UPDATE и отказ вместо MAX(0) | Сверка активных резервов с агрегатом |
| NS-086 | Проверка reserve fulfill | Целостность внутреннего транзита |
| NS-087 | Удаление instantReceive | Конкурентная безопасность |
| NS-088 | Полный transfer workflow | Fault injection и ledger coupling |
| NS-089 | Физически корректная отмена груза | DB constraints и reconciliation |
| NS-090 | Idempotency складских действий | Исключение обходных путей workflow |
| NS-091 | Fault-injection tests | Физическая отмена перемещения |
| NS-092 | DB constraints и безопасная миграция | HTTP permission regression matrix |
| NS-093 | Обязательная причина корректировки | Transfer workflow permissions |
| NS-094 | Multi-process concurrency tests | Idempotency количественных write operations |

Эти определения нельзя считать одним и тем же требованием только из-за одинакового номера. Канонический реестр должен присвоить им разные ключи и указать соответствующий исходный раздел.

### 3.2. Конфликт NS-506…NS-519

В checkpoint два раздела 68. Оба содержат NS-506…NS-519, но их последовательности не совпадают по смыслу.

| Legacy ID | Определение в первом разделе 68 | Определение во втором разделе 68 |
|---|---|---|
| NS-506 | Структура печатного шаблона КП | Неизменяемый оригинальный PDF |
| NS-507 | Брендинг продавца | Snapshot выпущенной ревизии |
| NS-508 | Сохранение PDF artifact | Структура документа |
| NS-509 | Integrity metadata/checksum | Версии renderer/template |
| NS-510 | Неизменяемая версия шаблона | Типографика и пагинация PDF |
| NS-511 | DOCX derivative | DOCX derivative для конкретной ревизии |
| NS-512 | XLSX derivative | XLSX на основе snapshot/calculation |
| NS-513 | Защита seller assets | Private artifact storage |
| NS-514 | Deterministic fonts/locale | Безопасная загрузка brand assets |
| NS-515 | Multi-page print layout | Неизменяемые версии assets |
| NS-516 | Artifact authorization | Record-level authorization |
| NS-517 | Download не означает sent | Atomic document preparation |
| NS-518 | Failure atomicity | Artifact integrity metadata |
| NS-519 | Print regression suite | Cross-format parity |

Здесь есть близкие по смыслу пары, но есть и независимые свойства. Их нужно нормализовать в канонические требования, не уничтожая различия и не переиспользуя legacy ID как уникальный ключ.

## 4. Крупные кластеры тематического пересечения

Это предварительная карта повторов. Она не является окончательным решением о слиянии каждого требования.

| Кластер | Исходные разделы | Что повторяется |
|---|---|---|
| Входящий транзит и поставки | 21, 29, 34, 49, 72 | CSV transit markers, supplier shipment lifecycle, связь с поставкой, частичная приёмка, source provenance |
| Складские количества и инварианты | 15, 17, 30 (оба раздела), 35, 48, 70, 71, 72 | stock/reserve/free/transit, strict integer quantity, atomic writes, reconciliation, ledger |
| Внутренние перемещения | 17, 30, 35, 48 | approval, dispatch, transit, receipt, cancellation/physical return, concurrency |
| CSV/Excel и импорт | 15, 18, 27, 39, 49, 50, 72 | preview/confirm, hashing, SKU matching, import safety, source idempotency |
| Коммерческая модель КП | 24, 33, 54, 58, 60, 64, 67, 70 | quote entity, lines, seller/client snapshots, lifecycle, reserve linkage |
| Доступ к коммерческим данным | 31, 37, 47, 59, 65, 66 | role permissions, record ownership, manager scope, seller ACL, impersonation, artifact ACL |
| Документы и шаблоны КП | 54, 55, 60, 62, 63, 68 (оба раздела), 69 | PDF canonical artifact, DOCX/XLSX derivatives, templates/assets, versioning, locale, authorization |
| Денежная модель КП | 53, 54, 61, 67, 68 | FX snapshot, decimal-safe calculation, discount/tax policy, rounding, cross-format parity |
| Товарная модель | 26, 32, 51, 52, 56, 57, 67 | product identity, archive/restore, version history, category hierarchy, UOM and immutable quote snapshot |
| Журнал и доказуемость действий | 25, 31, 36, 44, 45, 48, 65, 71, 72 | actor attribution, append-only semantics, audit history, backup/recovery, operation/document linkage |

### Принцип различения повторов

Например, «частичная приёмка» в блоке 35 и «частичная приёмка входящей поставки» в блоке 72 относятся к похожему пользовательскому действию, но могут быть разными сущностями и транзакционными потоками. В каноническом реестре это одна бизнес-тема с отдельными требованиями к внутреннему transfer и supplier shipment, а не одно общее требование, стирающее различие.

Аналогично:
- idempotency не заменяет concurrency safety;
- transaction rollback не заменяет DB constraints;
- actor attribution не заменяет record-level authorization;
- immutable snapshot не заменяет immutable artifact;
- stock reconciliation не означает автоматическое исправление остатков;
- CSV transit marker не является фактической supplier shipment.

## 5. Правила статусов канонического реестра

Каждое каноническое требование получит один статус:

- **Implemented — verified:** реализовано в текущем коде и подтверждено тестами/проверкой.
- **Partially implemented:** часть поведения существует, но критерии требования покрыты не полностью.
- **Missing:** необходимой реализации не найдено.
- **Needs product decision:** нельзя завершить спецификацию без решения владельца продукта.
- **Future / out of MVP:** осознанно отложено за границы MVP.
- **Superseded / merged:** требование объединено или заменено; обязательно указывается канонический ключ.
- **Not reverified:** историческое утверждение пока не проверено повторно на актуальной версии кода.

У каждого требования будут поля: canonical key, название, описание, бизнес-правило, MVP/Future scope, роли, acceptance criteria, status, evidence (пути к коду/тестам и commit/ref), legacy NS IDs, audit sections, dependencies, open decisions.

## 6. Уже подтверждённые продуктовые ограничения, которые нельзя потерять при консолидации

- Продукт называется NEXORA.
- Одна компания / одна установка; SaaS multitenancy, billing и self-service onboarding не входят в MVP.
- Три склада: Москва, Санкт-Петербург, Ростов-на-Дону; стартовый физический товар — Ростов.
- stock — физический остаток; reserve — часть stock; free = stock - reserve.
- Incoming supplier transit не входит в stock/free до фактической приёмки.
- Внутренние перемещения и incoming supplier shipments — разные сущности и процессы.
- CSV transit marker не создаёт автоматически supplier shipment и не увеличивает stock.
- Initial CSV import не должен разрушать существующую БД/каталог/остатки; preview + confirm и запрет повторного initial import.
- Складские количества должны быть целыми положительными числами; автоматическое округление не допускается.
- Нельзя автоматически менять реальные остатки миграциями или reconciliation.
- Роли: руководитель — полный доступ; менеджер — коммерческие сценарии и просмотр складских данных; кладовщик — физические складские операции; точная матрица закрепляется в мастер-ТЗ.
- КП включены в scope; счета, бухгалтерия, полноценная CRM и банковские интеграции — не часть текущего MVP.
- Резервирование из КП — отдельное действие; редактирование/подготовка КП само не меняет остатки.
- Графическая подпись/печать не являются квалифицированной электронной подписью.
- Разработка новых функций начинается только после завершения консолидации, решения открытых вопросов и утверждения MASTER TECHNICAL SPECIFICATION v1.0.

## 7. Что ещё не сделано этой фазой

- Не выполнено полное семантическое сравнение каждой из 568 строк-определений.
- Не создан окончательный построчный реестр всех канонических требований.
- Не назначены окончательные canonical keys.
- Не перепроверен статус реализации каждого требования на текущем main.
- Не восстановлены ранние NS-002…NS-022 и NS-029…NS-044 по истории Git.
- Не закрыты открытые продуктовые решения.
- Не создана и не утверждена MASTER TECHNICAL SPECIFICATION v1.0.

Следовательно, этот документ — отчёт о структуре и качестве исходной базы требований, а не утверждённое мастер-ТЗ.

## 8. Следующий шаг — Phase 2

1. Извлечь все требования из аудитов в построчную таблицу с точным source section и legacy NS.
2. Нормализовать повторяющиеся формулировки, сохранив разные бизнес-сущности и разные инварианты.
3. Разрешить коллизии NS-084…NS-094 и NS-506…NS-519 через canonical keys, не переписывая исторические checkpoint-разделы.
4. Проверить непрерывность и происхождение legacy NS-001…NS-580; восстановить нераскрытые номера только при наличии доказательств.
5. Сопоставить каждое каноническое требование с текущими исходниками и тестами, присвоить статус.
6. Создать отдельный список открытых решений владельца продукта и список функций Future.
7. Подготовить MASTER TECHNICAL SPECIFICATION v1.0 только после завершения этих шагов.

## 9. Источники

- [Полный исторический checkpoint](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md)
- [Индекс истории аудита](README.md)

Текущий документ создан без изменений исходников приложения, схемы БД, каталога, складских остатков и пользовательских данных.


## 10. Phase 2 — выполненный первый проход

Создан построчный источник требований: \`NEXORA_REQUIREMENTS_SOURCE_INVENTORY.csv\`.

- 568 исходных определений извлечено из checkpoint.
- 543 уникальных legacy NS номера.
- 25 legacy NS номеров имеют более одного определения.
- Для каждой строки сохранены canonical working key, legacy NS, исходный заголовок, номер строки checkpoint и точный текст требования.
- Рабочий canonical key в инвентаре — технический ключ строки, а не подтверждённый результат семантического объединения. После дедупликации он будет заменён/связан с окончательным canonical requirement key.
- До проверки кода всем строкам назначен \`NOT_REVERIFIED\`; scope и semantic consolidation оставлены на классификацию.

Создан первый evidence-based crosswalk: \`NEXORA_REQUIREMENTS_VERIFICATION_PHASE2.md\`.

Первичная проверка актуальных основных файлов подтвердила:
- входящий транзит реализован как постоянный CSV review registry, но не как полноценная supplier shipment/receipt модель;
- резервирование и внутренние перемещения существуют, но обнаружены округление количества через \`Math.round\`, защитные \`MAX(0,...)\` в release/fulfill/receive/cancel, instantReceive и отсутствие частичной приёмки внутреннего transfer в просмотренных методах;
- в основных типах, миграциях и HTTP routes не обнаружены Quote/QuoteLine/QuoteDocument модели и quote API. Это предварительный вывод, подлежащий полному поиску по репозиторию.

Тесты прочитаны, но не запускались. Код приложения, БД и пользовательские данные не менялись.

### Текущий прогресс Phase 2

| Работа | Статус |
|---|---|
| Извлечь все исходные определения NS | DONE |
| Зафиксировать исходные разделы и строки | DONE |
| Выделить коллизии legacy NS | DONE |
| Первый code crosswalk для inbound/stock/quote | DONE — preliminary |
| Семантически дедуплицировать все 568 строк | PENDING |
| Проверить каждое требование по коду/тестам | PENDING |
| Восстановить происхождение ранних нераскрытых NS | PENDING |
| Финальная матрица ролей и бизнес-решений | PENDING |
| MASTER TECHNICAL SPECIFICATION v1.0 | NOT STARTED |



## 11. Phase 2 — разрешение legacy NS collisions

Создан документ \`NEXORA_LEGACY_ID_COLLISION_RESOLUTION.md\`.

Результат ручного сравнения 50 определений, входящих в 25 конфликтующих legacy ID:
- NS-084…NS-094: 22 определения → 22 отдельных канонических требования. Одинаковые номера относятся к разным бизнес-инвариантам; объединение запрещено.
- NS-506…NS-519: 28 определений → 23 канонических требования. Выявлено 5 семантических групп, которые можно объединить:
  1. структура документа КП;
  2. сохранённый оригинальный PDF для ревизии;
  3. DOCX derivative;
  4. XLSX derivative;
  5. record-level artifact authorization.
- Другие похожие темы оставлены отдельными требованиями: asset management и artifact storage, immutable template version и renderer version, font/layout, failure atomicity и integrity metadata, download-vs-sent и atomic preparation.

Это решение устраняет коллизии идентификаторов, но не присваивает статус реализации. Исторические NS и их исходные тексты сохранены.



## 12. Phase 2 — предварительная тематическая нормализация

Создан \`NEXORA_SEMANTIC_CLUSTERS_PHASE2.md\`. В документе разложены смысловые группы:
- входящий supplier transit registry, supplier shipment, receipt, reconciliation, source dedup и permissions;
- stock/reserve/free, internal transfer transit, supplier incoming transit, adjustment/returns/inventory, ledger;
- quote lifecycle, quote editor, ACL/registry, seller/counterparty, quote-reserve linkage;
- FX snapshots, decimal-safe money, tax/discount decisions, templates and artifacts.

Ключевое правило: похожие действия не объединяются, если у них разные предметные сущности или гарантии. Частичная приёмка supplier shipment не равна частичной приёмке internal transfer; idempotency не заменяет concurrency; reconciliation не исправляет остатки автоматически.

Открытые решения владельца сохранены отдельно. Неопределённые правила налогообложения, прав менеджеров, приёмки расхождений и физического возврата внутреннего груза не выведены из технических предположений.


### 10.1. Расширенная проверка коммерческих предложений

Выполнен дополнительный поиск по текущей default branch по альтернативным именам сущностей, API-маркерам и документным генераторам: proposal/commercial offer, quoteId/quoteNumber/quoteStatus, seller/counterparty IDs, PDF/DOCX/XLSX tooling. В прикладном коде результатов не найдено; единственное общее совпадение `quote` относится к экранированию кавычек CSV. Исторические документы содержат требования к КП, но не являются реализацией.

Повторно проверены `shared/types.ts`, `server/db.ts`, `server.ts`, `server/store.ts` и `package.json`. Модели, миграции, API-маршруты и хранилище КП/продавцов/контрагентов отсутствуют в проверенных основных поверхностях. `company_profile` — singleton-значение в таблице `settings`, а не справочник продавцов. В зависимостях не объявлены специализированные PDF/DOCX/XLSX генераторы.

Статус кластера «Коммерческие предложения»: **MISSING — высокая предварительная уверенность для текущей default branch на 2026-12-03**. Это не утверждение о каждой исторической ветке или внешних артефактах. Подробные поисковые термины, результаты и blob SHAs зафиксированы в `NEXORA_REQUIREMENTS_VERIFICATION_PHASE2.md`.

Тесты не запускались. Приложение, БД, каталог, остатки и пользовательские данные не изменялись.


### 10.2. Разбор двух групп коллизий legacy NS

Построчно сопоставлены исходные определения NS-084…NS-094 и NS-506…NS-519 с реестром `NEXORA_REQUIREMENTS_SOURCE_INVENTORY.csv`. Для каждой исходной строки сохранены рабочий ключ NEXORA-REQ, точная секция checkpoint и номер строки. Отдельный mapping: `NEXORA_COLLISION_RESOLUTION_PHASE2.md`.

- Batch A (NS-084…094): 11 пар. Один кандидат на объединение — две формулировки строгой валидации количеств NS-084; остальные требования защищают самостоятельные инварианты и пока остаются раздельными.
- Batch B (NS-506…519): 14 пар. Пять кандидатов на семантическое объединение, включая две перекрёстные пары (структура документа и неизменяемый PDF), а также DOCX, XLSX и ACL. Остальные требования оставлены раздельными.
- Идентификаторы NEXORA-REQ в исходном CSV пока являются ключами происхождения строк, а не утверждёнными финальными ID после дедупликации.
- Исходный checkpoint и CSV не переписывались; никакие исходные определения не удалены.

Проверено 25 пар определений в двух конфликтующих диапазонах. Повторный подсчёт всех строк CSV подтвердил, что это все 25 legacy NS номеров с дублирующимися определениями; других повторяющихся legacy NS номеров в текущем реестре не обнаружено. Тесты не запускались; приложение и данные не изменялись.


### 10.3. Первая каноническая семья требований CR-STK

Создан `NEXORA_CANONICAL_REQUIREMENTS_PHASE2.md`: 16 канонических требований по складской модели количеств, строгой валидации, атомарности, underflow, резервам, idempotency, concurrency, внутренним перемещениям, физическим возвратам, типизированным движениям, инвентаризации, ledger, reconciliation и безопасным DB-миграциям.

Каждое требование содержит source keys `NEXORA-REQ-xxxx`; legacy NS номера не используются как уникальные идентификаторы. Дублирующиеся формулировки NS-084 сведены в один инвариант с сохранением provenance. Связанные, но разные правила (например, reserve reconciliation и transit reconciliation; concurrency и idempotency) сохранены раздельно.

Это рабочая редакция, не Master Technical Specification и не подтверждение реализации. Указаны отдельные вопросы владельца по ролям инвентаризации/возвратов, правам менеджера на чужие резервы, объёму возвратов/списаний/инвентаризации в MVP и миграции DB constraints. Реализация CR-STK ещё требует полного code/test crosswalk; известные расхождения `Math.round()`, `MAX(0,...)` и `instantReceive` сохранены как preliminary findings.

Тесты не запускались. Изменения затронули только документацию.

### 10.4. Зафиксированное решение о завершении работ

По решению владельца продукта от 2026-12-03:

- Новые тематические аудиты и блоки ради увеличения счётчика не проводятся.
- Повторные аудиты уже рассмотренных тем не запускаются.
- Исторические аудиты 1–72 используются как исходная доказательная база; повторяющиеся разделы и коллизии сохраняются с явной трассировкой.
- Дальнейшая работа ограничена консолидацией уже собранных требований, устранением семантических дублей, восстановлением пропущенных ранних источников при наличии Git-доказательств, завершением code/test crosswalk и реестра открытых продуктовых решений.
- После закрытия этих пунктов формируется NEXORA MASTER TECHNICAL SPECIFICATION v1.0.
- Любая повторная проверка кода допускается только как адресное подтверждение конкретного требования, если без неё нельзя обоснованно присвоить статус реализации; она не оформляется как новый тематический аудит.

Цель решения — прекратить повторение одних и тех же исследовательских циклов и довести уже собранную базу до утверждаемой спецификации.


### 10.5. Каноническая семья CR-INB — входящие поставки и review registry

В существующий канонический реестр добавлена рабочая семья CR-INB из 12 требований:
- разделение CSV review registry, supplier order и фактической shipment;
- lifecycle оформления/закрытия review item;
- идентичность поставщика, склада и товара;
- явное подтверждение dispatch;
- частичная приёмка и remaining quantity;
- атомарное проведение receipt;
- idempotency и concurrency;
- учёт расхождений и reconciliation;
- actor/source traceability;
- exact-file и semantic deduplication;
- отдельные права supplier workflow;
- supplier return и отмена после dispatch.

Проведена семантическая консолидация источников NS-120…NS-133, NS-274…NS-282 и NS-563…NS-580. Повторяющиеся формулировки объединены только там, где защищают один инвариант; самостоятельные процессы и гарантии оставлены раздельными. Source keys сохранены, исторический inventory и checkpoint не переписывались.

Implementation crosswalk уточнён по ранее прочитанным доказательствам: CSV review registry — PARTIALLY IMPLEMENTED; transition commands и полноценная supplier shipment/receipt модель в проверенных основных поверхностях отсутствуют; exact-file dedup есть, semantic shipment dedup не подтверждён. Actor name/role передаются в import path, но не сохраняются в рассмотренном INSERT. Тесты прочитаны, но не запускались. Вывод ограничен проверенными основными файлами и не объявляется полной сертификацией репозитория.

Открытые решения владельца вынесены в канонический реестр: standalone PO, dispatch authority, допустимые receipt discrepancies, группировка review rows/PO shipments, role matrix, supplier return MVP scope и semantic business key.

Изменены только документы:
- `NEXORA_CANONICAL_REQUIREMENTS_PHASE2.md`
- `NEXORA_REQUIREMENTS_VERIFICATION_PHASE2.md`
- `NEXORA_AUDIT_CONSOLIDATION.md`

Приложение, схема БД, каталог, остатки и пользовательские данные не изменялись. Тесты не запускались.


### 10.6. Каноническая семья CR-CSV — импорт, обновление и экспорт каталога

В существующий канонический реестр добавлена рабочая семья CR-CSV из 10 требований:
- раздельные режимы initial import / non-destructive update / export и запрет destructive replace_all в MVP;
- детерминированное сопоставление по устойчивому product identity и обработка неоднозначных SKU;
- обнаружение дублей и конфликтов до confirm;
- явная семантика пустых полей и складских колонок;
- строгий CSV dialect, schema versioning и построчная диагностика;
- integrity preview-confirm с hash/token/catalog version;
- атомарность и idempotency import batch;
- построчный audit diff и расследуемость;
- полный round-trip/export scope и пагинация;
- spreadsheet formula injection protection и ресурсные лимиты.

Семантическая консолидация использовала уже собранные источники NS-027, NS-060…066, NS-071…072, NS-081…083, NS-187…200, NS-283…292 и связанные требования по export/catalog identity/taxonomy. Разные гарантии (matching, duplicate detection, preview integrity, idempotency, atomicity, audit, round-trip) оставлены отдельными критериями. Складская семантика не дублирует CR-STK; supplier transit review не дублирует CR-INB.

Implementation status CR-CSV намеренно оставлен NOT VERIFIED: наличие parser/import UI не считается доказательством выполнения всей семьи. Адресный code crosswalk и тестовая проверка ещё не выполнялись. В рамках этого шага код и тесты не менялись/не запускались.

Изменён только документ `NEXORA_CANONICAL_REQUIREMENTS_PHASE2.md` и настоящий consolidation report. Исторические аудиты, source inventory, приложение, БД, каталог, остатки и пользовательские данные не изменялись.


### 10.7. Каноническая семья CR-PRD — идентичность и история карточки товара

В существующий канонический реестр добавлена рабочая семья CR-PRD из 9 требований:
- неизменяемый внутренний product ID;
- контролируемые archive/restore transitions;
- FK/RESTRICT/soft-delete и сохранение исторических ссылок;
- immutable product snapshots в документах;
- атомарная version history с полным typed before/after;
- просмотр истории и достоверная historical reconstruction;
- защита audit/version storage от переписывания;
- batch audit для массовых изменений и continuity при импорте;
- регрессионные проверки identity/archive/versioning.

Семья консолидирует уже собранные источники NS-295…NS-313. Финансовая политика цен/FX и quote snapshots отделена от общей product identity; CSV import semantics остаётся в CR-CSV; количественные складские инварианты — в CR-STK. Source inventory и исторические аудиты не изменялись.

Implementation status CR-PRD оставлен NOT VERIFIED: адресный code/test crosswalk не выполнялся. Тесты не запускались. Код, БД, каталог, остатки и пользовательские данные не менялись.

Изменён только `NEXORA_CANONICAL_REQUIREMENTS_PHASE2.md` и настоящий consolidation report. CR-PRD является рабочим реестром требований, не утверждённым Master Specification.


### 10.8. Каноническая семья CR-FIN — денежная точность, валюты, FX, скидки и налоги

В существующий канонический реестр добавлена рабочая семья CR-FIN из 10 требований:
- разделение валюты каталога, цены строки и документа;
- decimal-safe хранение и вычисления без зависимости от JS float/SQLite REAL как единственного источника истины;
- единая политика precision, порядка вычислений и округления;
- неизменяемый FX snapshot на каждую ревизию документа;
- актуальность, stale/fallback state, история и экспорт курсов;
- полномочия, срок применимости и ручное утверждение FX;
- явная налоговая модель без предположений о ставках/режиме;
- типы, область, последовательность и права скидок;
- полный финансовый snapshot строки и документа;
- регрессионная матрица точности, округления, скидок, налогов, FX и исторической неизменности.

Семья сведена по уже собранным источникам NS-315…318, NS-412…422 и NS-490…499, включая повторные формулировки в более поздних аудитах. Финансовые гарантии отделены от структуры и lifecycle КП, общей идентичности товара CR-PRD и количественных инвариантов CR-STK. Source keys сохранены; исторический inventory и checkpoint не изменялись.

Implementation status CR-FIN оставлен NOT VERIFIED: отдельный адресный code/test crosswalk не выполнялся. Налоговые ставки, валютная политика, округление, FX authority и скидочные ограничения остаются решениями владельца продукта. Тесты не запускались.

Изменены только:
- `NEXORA_CANONICAL_REQUIREMENTS_PHASE2.md`
- настоящий consolidation report.

Приложение, БД, каталог, остатки и пользовательские данные не менялись.


### 10.9. Каноническая семья CR-QTE — доменная модель КП, редактор и жизненный цикл

В существующий канонический реестр добавлена рабочая семья CR-QTE из 9 требований:
- самостоятельная сущность КП с header, lines, versions/events и API;
- отдельный справочник организаций-продавцов;
- повторно используемый справочник контрагентов и snapshots сторон;
- структурированные строки, stable productId и UOM snapshot;
- атомарная уникальная нумерация;
- серверная state machine draft/prepared/sent/cancelled и immutable revisions;
- транзакционное сохранение draft, optimistic version conflict и idempotency;
- отдельное явное действие создания quote-linked reserve без побочного изменения stock;
- документный audit trail и регрессионная приёмка.

Семья консолидирует источники NS-110…119, NS-322…334 и NS-490…505, а также связанные определения NS-028 и повторные требования к quote identity/snapshot. Финансовая модель отнесена к CR-FIN; общая product identity — к CR-PRD; количественная семантика резерва — к CR-STK; print/PDF/DOCX/XLSX artifacts и их storage/ACL остаются отдельной документной семьёй. Source keys сохранены, исторический inventory и checkpoint не изменялись.

Implementation status CR-QTE оставлен NOT VERIFIED: адресный code/test crosswalk не выполнялся. Нумерация, lifecycle, права менеджеров, custom lines, UOM и формат документа требуют явных решений владельца. Тесты не запускались.

Изменены только:
- `NEXORA_CANONICAL_REQUIREMENTS_PHASE2.md`
- настоящий consolidation report.

Приложение, БД, каталог, остатки и пользовательские данные не менялись.


### 10.10. Каноническая семья CR-DOC — документы КП, шаблоны и фирменные активы

В существующий канонический реестр добавлена рабочая семья CR-DOC из 14 требований:
- согласованная структура печатного документа из snapshot КП;
- сохранённый canonical PDF для каждой подготовленной ревизии;
- SHA-256 и метаданные целостности артефакта;
- immutable template versions и контролируемая публикация;
- детерминированный renderer, locale, шрифты и пагинация;
- seller-specific branding и неизменяемые версии активов;
- безопасная загрузка графических активов;
- производные DOCX/XLSX из единой snapshot/calculation модели;
- приватное хранение и серверная авторизация файлов;
- атомарная подготовка документа и PDF;
- разделение download/preview/print и подтверждения отправки;
- audit/version conflict для шаблонов и активов;
- согласованное backup/restore бинарных объектов и метаданных;
- регрессионная приёмка генерации, хранения и восстановления.

Семья консолидирует уже собранные источники NS-506…NS-520 и NS-521…NS-534 с сохранением рабочих provenance keys NEXORA-REQ-0480…0522. Повторные формулировки canonical PDF, DOCX/XLSX, ACL, asset versioning и renderer metadata сведены по общему инварианту. Источники NEXORA-REQ-0306…0308 и NEXORA-REQ-0091/0093 использованы как ранние подтверждения требований к форматам, branding, file lifecycle и тестам. Коллизии legacy NS-506…NS-519 не разрешались по одному номеру: трассировка сохраняется по уникальным NEXORA-REQ keys.

Границы сохранены: quote entity/lifecycle и seller/counterparty registry остаются в CR-QTE; финансовая модель — CR-FIN; общие роли — будущая CR-ACL; общая эксплуатационная backup/restore политика — будущая CR-OPS. В CR-DOC оставлены только документные артефакты, шаблоны, брендинг, storage, artifact ACL и воспроизводимость.

Implementation status CR-DOC оставлен NOT VERIFIED: адресный code/test crosswalk не выполнялся. Тесты не запускались. Изменён только канонический реестр и настоящий consolidation report; приложение, БД, каталог, остатки и пользовательские данные не изменялись. Оба документа после записи перечитаны.


### 10.11. Каноническая семья CR-ACL — роли, владение и изоляция данных

В существующий канонический реестр добавлена CR-ACL из 12 требований по источникам NEXORA-REQ-0438…0451 (NS-464…477):
- стабильные member IDs автора/ответственного и раздельное владение;
- серверная авторизация на каждом действии и защита от IDOR;
- изоляция менеджеров по умолчанию и руководительский надзор;
- seller allowlist и минимизация данных контрагентов;
- least privilege для кладовщика;
- неизменяемая атрибуция effective actor и acting admin;
- безопасный impersonation и выход из него;
- ACL на конкретные ревизии/артефакты;
- атомарная передача портфеля при offboarding;
- регрессионная матрица по API, файлам, поиску и агрегатам.

Границы: документные артефакты и их хранение остаются в CR-DOC; quote entity/lifecycle — CR-QTE; реестр КП, поиск, фильтры, пагинация и показатели — отдельная CR-REG. CR-ACL не подменяет эти семейства и не повторяет их требования.

Implementation status CR-ACL — NOT VERIFIED: адресный code/test crosswalk не выполнялся, тесты не запускались. Решения о доступе менеджеров, seller allowlist, scope кладовщика, impersonation exit и offboarding вынесены в открытые решения владельца продукта.

Изменён только канонический реестр и настоящий consolidation report. Код, приложение, БД, каталог, остатки и пользовательские данные не менялись.


### 10.12. Каноническая семья CR-REG — реестр КП, поиск и рабочие показатели

В существующий канонический реестр добавлена отдельная семья CR-REG из 12 требований по источникам NEXORA-REQ-0452…0463 (NS-478…489):
- отдельный реестр КП с manager/director scope;
- компактный QuoteListItem DTO;
- серверный exact/text search после ACL;
- фильтры по статусам, датам, менеджеру, продавцу, контрагенту, валюте и активному резерву;
- стабильная сортировка, ограниченная пагинация и оценка cursor pagination;
- ACL-scoped totals, countByStatus, facets и dashboard aggregates;
- валютно-корректные суммы без смешивания номиналов;
- разделение статуса КП, резерва, fulfilment и фактической продажи;
- loading/empty/no-results/error/retry UX;
- защита от устаревших ответов;
- серверная защита списка и аналитики;
- регрессионная матрица поиска, фильтров, дат, пагинации, ACL и агрегатов.

Границы: quote entity и lifecycle остаются в CR-QTE; общие правила доступа — CR-ACL; денежная модель — CR-FIN; документы и файлы — CR-DOC. CR-REG использует эти зависимости, но не дублирует их.

Implementation status CR-REG — NOT VERIFIED: адресный code/test crosswalk не выполнялся, тесты не запускались. Открытые решения по колонкам, поисковым полям, фильтрам MVP, пагинации, сортировкам и dashboard-метрикам вынесены в канонический реестр.

Изменён только канонический реестр и настоящий consolidation report. Код, приложение, БД, каталог, остатки и пользовательские данные не менялись.


### 10.13. Каноническая семья CR-OPS — production deployment, эксплуатация и восстановление

В существующий канонический реестр добавлена CR-OPS из 12 требований. Консолидированы уже имеющиеся источники, прежде всего NS-052/053, NS-145, NS-154/155, NS-211…220, NS-241…247 и NS-253…258, NS-261…263; provenance сохранён по NEXORA-REQ keys в канонических требованиях.

Семья охватывает:
- SQLite-consistent backup с учётом WAL;
- retention, off-site, encryption, access controls и мониторинг backup;
- регулярные restore drills, integrity/foreign-key/ledger checks, RPO/RTO и runbook;
- поддерживаемую production topology и persistent storage;
- runtime/build/environment/release contract;
- health/readiness и graceful shutdown;
- безопасное применение миграций и upgrade/rollback;
- production smoke/release gates;
- структурированные логи, redaction и operational monitoring;
- ingress/proxy, bootstrap gate, CORS boundary и bounded abuse controls;
- эксплуатационную приёмку и повторяемые recovery drills.

Не включены в CR-OPS: складские корректировки и reconciliation (CR-STK), catalog replacement (CR-CSV), общие права (CR-ACL), FX provider lifecycle (CR-FIN), document asset retention (CR-DOC), клиентская синхронизация и отдельные browser/session security требования. Эти темы остаются в своих семьях либо требуют отдельной классификации, без искусственного расширения CR-OPS.

Implementation status CR-OPS — NOT VERIFIED: адресный code/test crosswalk не выполнялся, тесты не запускались. Конкретная hosting topology, backup schedule/retention, RPO/RTO, ключи шифрования, proxy/TLS и операционная ответственность остаются решениями владельца продукта.

Изменён только канонический реестр и настоящий consolidation report. Код, приложение, БД, каталог, остатки и пользовательские данные не менялись.


### 10.14. Канонические семьи CR-SYNC и CR-SEC; дополнительные границы

После сверки исходного inventory добавлены две самостоятельные семьи:

**CR-SYNC — клиентская синхронизация и конкурентное состояние интерфейса (9 требований).** Консолидированы NEXORA-REQ-0195…0204 (NS-221…230): разделение mutation/refresh, snapshot freshness, stale response protection, session-bound requests, modal/submitting lifecycle, retry-safe UX при неизвестном исходе мутации, conflict refresh, локальные async error/retry states, единый API error contract и frontend concurrency acceptance tests.

**CR-SEC — безопасность браузера и клиентского приложения (10 требований).** Консолидированы NEXORA-REQ-0205…0214 (NS-231…240): безопасный React rendering/XSS, browser storage allowlist, session token/CSRF architecture, полный сброс session-scoped state, security headers, CSP/origin inventory, URL/new-window policy, file handling/export security, dependency vulnerability management и production-like security acceptance.

Границы без дублирования:
- CR-SYNC-004 отвечает за отбрасывание ответов старой session generation; CR-SEC-004 — за полный сброс клиентского session-scoped state. Серверная идентичность, ACL и impersonation остаются CR-ACL.
- CR-SEC-005/010 задают security требования и проверку фактических headers/cookies; ingress, TLS/proxy, CORS, abuse controls и release/runtime gate остаются CR-OPS.
- File handling security в CR-SEC-008 связан с artifact storage/ACL CR-DOC и CSV import/export CR-CSV, но не заменяет их доменные требования.
- NEXORA-REQ-0237 (NS-263) отнесён к CR-OPS как общий middleware/runtime error boundary; отдельная CR-API не создаётся.
- NEXORA-REQ-0238…0242 (NS-264…268) остаются CR-ACL.
- NEXORA-REQ-0015 (NS-052) уже покрыт CR-OPS backup/restore; CR-AUDIT не создаётся только на основании этой строки.
- NS-025/tamper-evident audit ledger оставлен на отдельное адресное сопоставление с CR-STK-014, CR-ACL actor attribution и retention/export; новая семья пока не утверждается.

Implementation status CR-SYNC и CR-SEC — NOT VERIFIED. Code/test crosswalk не выполнялся, тесты не запускались. Изменены только документы консолидации; приложение, БД, каталог, остатки и пользовательские данные не менялись.


### 10.15. Каноническая семья CR-AUDIT — доказательная целостность, хранение и экспорт журнала

После адресной сверки NS-023…027 и связанных требований принято решение добавить отдельную CR-AUDIT из трёх требований:
- tamper-evidence для audit event streams: hash chain, signature/signed batch manifest либо внешний защищённый append-only sink/archive, с явной threat model;
- retention и проверяемый жизненный цикл audit evidence, включая связь с сохранением исторической идентичности актора;
- полный paginated audit export с явной маркировкой truncation/partial output, сохранением фильтров, диапазона и порядка.

Разделение с существующими семьями:
- NS-023 — CR-STK-003 (атомарность операции и ledger event).
- NS-024 — CR-STK-015 (read-only reconciliation).
- NS-025 — CR-AUDIT-001/002 (tamper evidence и retention).
- NS-026 — исторические snapshots соответствующих доменных семей CR-PRD/CR-STK/CR-QTE/CR-FIN/CR-DOC; общего дублирующего требования не создаём.
- NS-027 — CR-AUDIT-003; file/CSV injection и ACL остаются в CR-SEC/CR-CSV/CR-ACL.
- NS-048 — CR-ACL с cross-reference к retention CR-AUDIT-002.
- NS-052/053 — CR-OPS backup/restore и deployment.
- NS-256 — CR-OPS-010 operational logging/redaction, не audit ledger.

Ключевая граница: append-only application API и структурированная атрибуция не равны tamper-evidence. CR-STK-014 описывает ledger events и их append-only поведение; CR-ACL-008 — идентичность актора; CR-OPS — логи и backup. CR-AUDIT добавляет проверяемое обнаружение модификации/удаления/перестановки/вставки событий в пределах утверждённой threat model.

Implementation status CR-AUDIT — NOT VERIFIED. Не выбраны механизм, доверенная граница, key management и retention periods; code/test crosswalk не выполнялся, тесты не запускались. Изменены только документы консолидации, приложение и пользовательские данные не затрагивались.

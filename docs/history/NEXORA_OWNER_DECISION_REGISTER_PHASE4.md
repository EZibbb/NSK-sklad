# NEXORA Owner Decision Register — Phase 4 (Draft)

Дата: 2026-12-04. Статус: DRAFT — подготовка к утверждению владельцем продукта.

Источник: `NEXORA_REQUIREMENT_REVIEW_TRACKER.csv`. Все 568 исходных строк классифицированы; 114 строк имеют статус `OWNER_DECISION_REQUIRED`. Это не 114 независимых вопросов: ниже они объединены в тематические решения. Tracker остаётся единственным построчным источником provenance и статусов.

## 1. Уже утверждено — повторно не спрашивать

- SaaS-модель с несколькими компаниями (multi-tenant) утверждена как целевое направление; данные, пользователи, склады и документы каждой компании изолированы. Клиентам не требуется собственный сервер. Биллинг и self-service signup пока не утверждены и остаются вне согласованного MVP до отдельного решения.
- Профиль компании: название и ИНН обязательны.
- Три склада: Москва, Санкт-Петербург, Ростов-на-Дону; физический остаток MVP — Ростов, два остальных пустые.
- `stock` — физический остаток; `reserve` — часть физического остатка; `free = stock - reserve`; входящий транзит не входит в stock/free до фактической приёмки.
- CSV import: preview + confirm; повторный initial import в существующую БД запрещён; destructive reset и несанкционированные миграции остатков запрещены.
- Supplier inbound и internal transfer — разные документы/процессы.
- Директор — полный доступ и единственный утверждающий внутренние перемещения; кладовщик исполняет складские операции; менеджер — просмотр в рамках ACL.
- КП входят в MVP; полноценные CRM, счета, бухгалтерия и банковские интеграции вне MVP.
- Сохранение/редактирование КП само по себе не меняет склад; резерв создаётся отдельной явной операцией.
- Выпущенные КП и финансовые snapshots неизменяемы; UI не заменяет серверную авторизацию.
- Критичные движения остатков требуют атомарности, actor attribution, ledger trail и idempotency.
- Исторические аудиты 63/63 и source-to-canonical классификация 568/568 завершены.

## 2. Консолидированные решения владельца

Статус пунктов — **OPEN**, если явно не указано иное; утверждённые решения помечаются **УТВЕРЖДЕНО**. Предлагаемые безопасные defaults не являются утверждёнными решениями.

### A. Сотрудники, безопасность и доступ (CR-ACL / CR-SEC / CR-AUDIT)

1. **Реактивация сотрудника — УТВЕРЖДЕНО:** после реактивации сотрудник обязан пройти reset/invitation и установить новый пароль до получения доступа. Старый пароль не даёт права войти после реактивации. Политика отзыва остальных сессий остаётся отдельной частью общей session policy. Источник: NS-047.
2. **Retention сотрудников и аудита — ЧАСТИЧНО УТВЕРЖДЕНО:** история действий и стабильная историческая actor identity сохраняются; деактивация или анонимизация персональных данных не удаляет события и связи с документами/ledger. Персональные данные ограничиваются в доступе и могут анонимизироваться только по утверждённой retention/legal policy. Точный срок хранения, правовые основания, исключения и график анонимизации остаются OPEN. Источник: NS-048. Политика hard-delete товара NS-056 рассматривается отдельно в C3.
3. **Защита журнала аудита — ПРИНЦИП УТВЕРЖДЁН, техническая спецификация OPEN:** журнал должен быть append-only в обычных application/admin workflows; события нельзя незаметно редактировать или удалять; система должна обнаруживать вмешательство и позволять проверять целостность. Конкретный механизм (hash chain/signatures/protected external archive), trust boundary, классы событий и retention/archive policy ещё определить. Это не утверждение, что текущая реализация уже защищена от tampering. NS-025. Видимость ledger по ролям (NS-266) остаётся отдельным открытым решением.
4. **Auth/session policy — ЧАСТИЧНО УТВЕРЖДЕНО:** разрешены несколько одновременных сессий на разных устройствах; при смене пароля остальные активные сессии отзываются; при увольнении или блокировке сотрудника отзываются все его сессии; директор вправе принудительно завершить любую сессию сотрудника; idle timeout — 30 минут. Открыты: абсолютный TTL, список/отзыв отдельных сессий и UI, cleanup/clock-skew, MFA, password recovery/legacy policy, bootstrap account disclosure, admin cardinality, cookie/Bearer/CSRF architecture. NS-166, NS-171 и смежные решения NS-160–165, NS-233.
5. **Видимость и владение КП — ЧАСТИЧНО УТВЕРЖДЕНО:** менеджер видит только собственные КП; директор видит все КП и вправе редактировать, переназначать и отменять любые; кладовщик не имеет доступа к разделу КП. Открыты точная семантика ownership при переназначении (creator vs current assignee) и отдельные lifecycle permissions, если они не покрыты другими утверждёнными правилами. Права на резервы (NS-384, NS-393) рассматриваются отдельно и этим решением не утверждены. Источники: NS-118, NS-336, NS-388, NS-467.
6. **Seller allowlist — ЧАСТИЧНО УТВЕРЖДЕНО:** директор администрирует справочник организаций-продавцов и назначает каждому менеджеру разрешённые организации; менеджер выбирает только из назначенного списка и не может самостоятельно создавать/разрешать продавца. Открыты MVP cardinality, несколько продавцов на менеджера, default и exception. NS-392, NS-426, NS-469, NS-522.
7. **Контрагенты — ЧАСТИЧНО УТВЕРЖДЕНО:** единый общий корпоративный справочник; менеджер может добавлять и повторно использовать контрагентов; директор администрирует справочник и контролирует исправление общих реквизитов/архивацию. История КП фильтруется по правам доступа к самим КП. Открыты точные права редактирования полей и защита персональных/контактных данных. NS-391, NS-427, NS-470.
8. **Минимальные поля кладовщика — ЧАСТИЧНО УТВЕРЖДЕНО:** только минимальные складские данные для исполнения операции: товар, количество, склад, резерв и статус. Нет доступа к КП, ценам, скидкам, коммерческим условиям и ненужным реквизитам контрагента. NS-475; права на отдельные inbound workflow остаются отдельными (NS-280).
9. **Видимость ledger и export — ЧАСТИЧНО УТВЕРЖДЕНО:** директор — полный журнал и экспорт; кладовщик — только складские события/данные, необходимые для работы; менеджер — только данные в пределах собственных разрешённых операций, без административного экспорта полного журнала. Точная матрица role × event × field × filter × export и catalog CSV permissions остаются OPEN. NS-252, NS-266; NS-097 (catalog CSV) отдельно.
10. **Выход из impersonation — ЧАСТИЧНО УТВЕРЖДЕНО:** отдельная явная команда выхода возвращает директора в его собственный контекст; каждое действие сохраняет идентичность реального директора и сотрудника, от имени которого выполнялось действие. Открыты технический return mechanism (reauthentication или short-lived scoped grant), expiry и replay protection. NS-473.

### B. Production и эксплуатация (CR-OPS)

11. **Hosting/topology — НАПРАВЛЕНИЕ УТВЕРЖДЕНО:** NEXORA планируется как SaaS, размещённый и обслуживаемый оператором платформы в интернете; несколько клиентских компаний работают в общей платформенной среде с обязательной изоляцией tenant data, пользователей, складов и документов. Клиенту не требуется собственный сервер. Целевая стартовая ёмкость — 3 компании × до 10 одновременно работающих сотрудников (до 30 concurrent users суммарно); это базовый capacity target, а не запрет на рост. Конкретная cloud topology, tenant isolation enforcement, database/storage partitioning, deployment, TLS/proxy, secrets, scaling и operational owner остаются техническими задачами. Биллинг и self-service signup отдельно не утверждены. NS-053, NS-218.
12. **Backup/restore — ЧАСТИЧНО УТВЕРЖДЕНО:** директор клиентской компании должен иметь настройки пользовательских/бизнес-резервных копий своей компании: поддерживаемое место назначения и расписание. Независимо от этого SaaS-оператор обязан обеспечивать платформенные disaster-recovery backups, защиту инфраструктуры и возможность восстановления; это нельзя перекладывать на директора клиента. Конкретные destination integrations, расписание, retention, off-site, encryption/key custody, access, monitoring, restore drills и ответственные остаются OPEN. NS-052, NS-145, NS-154, NS-155, NS-242.
13. **RPO/RTO — ПРИНЦИП ПРИНЯТ, ЧИСЛЕННЫЕ ЦЕЛИ OPEN:** владелец согласился с необходимостью документированных целей восстановления и runbook; точные допустимая потеря данных (RPO), время восстановления (RTO), приоритеты и ответственные должны быть явно зафиксированы до production. Не подставлять не подтверждённые числа. NS-052, NS-145, NS-155, NS-245.
14. **Workload/resource budgets — ЧАСТИЧНО УТВЕРЖДЕНО:** базовый профиль MVP — до 3 компаний и до 10 одновременно работающих сотрудников на компанию (до 30 concurrent users суммарно). 10 сотрудников — ориентир на одну компанию, а не лимит общего числа пользователей платформы. p50/p95, memory, payload/serialization, HTTP body, CSV, concurrency headroom, request duration, rate limits и benchmark thresholds определить измерениями на этой нагрузке. NS-181, NS-184, NS-197, NS-210, NS-258, NS-292.
15. **Client platforms / API-first — НАПРАВЛЕНИЕ УТВЕРЖДЕНО:** первый релиз — веб-приложение; серверная архитектура с самого начала предоставляет документированный, версионируемый и защищённый API для будущих клиентов. В перспективе допускаются устанавливаемые Desktop-клиенты и приложения iOS/Android, работающие через тот же API и серверную бизнес-логику. Единые серверные авторизация, tenant isolation, права и источник истины; прямой доступ клиентских приложений к БД и обязательная локальная установка/локальный сервер клиента не предусматриваются. PWA может рассматриваться как промежуточный формат. Desktop/mobile не входят в первый релиз без отдельного решения. Связанные требования CR-OPS, CR-ACL, CR-SEC, CR-SYNC; архитектурные детали API contract, versioning, token/session security, idempotency, synchronization и compatibility — в Master Specification.
16. **Резервное копирование — ЧАСТИЧНО УТВЕРЖДЕНО (B6):** оператор SaaS обеспечивает автоматические платформенные резервные копии не реже одного раза в сутки и дополнительные копии базы данных в течение дня; целевой срок хранения — 30 дней; отдельные копии размещаются вне основного сервера. Это целевые требования к эксплуатации, не подтверждение существующей реализации. Детали безопасного WAL-consistent backup, частоты дополнительных копий, площадки и проверок уточняются в эксплуатационной спецификации. Связанные строки NS-052, NS-145, NS-154, NS-155.
17. **Шифрование и доступ к резервным копиям — УТВЕРЖДЕНО (B7):** резервные копии шифруются; ключи хранятся отдельно от копий; доступ предоставляется только уполномоченным операторам; создание, просмотр, восстановление и удаление копий журналируются. Директор клиентской компании не получает доступа к резервным копиям других компаний. Алгоритмы, управление ключами, роли и технические средства аудита определить в Master Specification.
18. **Цели восстановления — УТВЕРЖДЕНО (B8):** целевой RPO — не более 1 часа; целевой RTO — не более 4 часов. Это обязательные проектные цели, подлежащие подтверждению испытаниями на выбранной SaaS-инфраструктуре; не являются заявлением о достигнутых показателях. Связанные строки NS-052, NS-145, NS-154, NS-155.
19. **Проверка восстановления — УТВЕРЖДЕНО (B9):** автоматические проверки целостности резервных копий и тестовое восстановление не реже одного раза в месяц. Восстановление проверяет приложение, БД, документы и вложения, складские остатки, резервы и журнал операций; после восстановления выполняется сверка данных, результаты фиксируются в эксплуатационном журнале. Восстановление не должно реконструировать состояние путём простого суммирования ledger; применяются проверенная резервная копия и reconciliation. Связанные строки NS-052, NS-145, NS-155, NS-156, NS-334, NS-534.
20. **Мониторинг и ответственность за сбои — УТВЕРЖДЕНО (B10):** SaaS-оператор отвечает за доступность платформы, серверы, БД, резервирование и восстановление. Мониторинг охватывает доступность API, ошибки, загрузку ресурсов, свободное место, задержки запросов и сбои резервирования; критические инциденты уведомляют оператора; инциденты и восстановительные действия журналируются. Численные пороги, severity/escalation и сроки реакции остаются предметом эксплуатационного регламента. Связанные строки NS-053, NS-218, NS-258, NS-215, NS-217.

### C. Каталог, склад и supplier inbound (CR-PRD / CR-STK / CR-INB)

15. **Архивация товара:** абсолютная блокировка при stock/reserve/transit/open transfer/inbound review/documents или контролируемое исключение с approval/evidence. Никаких тихих изменений остатков. NS-054, NS-100, NS-365.
16. **Восстановление архивного товара:** роли, preconditions и допустимая процедура при stranded stock/reserve/transit/open operations; сохранять исходную identity и историю. NS-109, NS-366, NS-372.
17. **Hard delete и SKU reuse:** полномочия/evidence для exceptional hard delete; уникальность SKU среди active only или всех archived generations. NS-056, NS-108.
18. **Таксономия:** free text или managed reference data; category/subgroup/subcategory hierarchy; aliases, case/whitespace normalization, collision handling и legacy mapping. Не сливать похожие значения автоматически. NS-060, NS-349, NS-350.
19. **SKU и дубликаты:** business key, matching priority, допустимость одинакового SKU для разных товаров и supervised merge/correction. Никогда не выбирать первое совпадение молча. NS-294.
20. **UOM и quantity precision:** MVP units/default/requiredness, fractional quantities, conversions и миграция legacy balances. NS-339, NS-340, NS-495.
21. **Product attributes/media:** необходимость отдельных brand/manufacturer/model/MPN, typed attributes и media/documents в MVP или Future; определить schema, validation, visibility, uploader roles, file policy и retention. NS-355, NS-356, NS-357, NS-369.
22. **Агрегат складов:** как показывать archived warehouses в headline — включать, отдельно или оба варианта; reconciliation сохраняет все ненулевые остатки. NS-135.
23. **Инвентаризация:** входит ли в MVP; кто создаёт, сверяет и утверждает расхождения/корректировки. NS-141, NS-553.
24. **Корректировки и физический возврат:** reason taxonomy/evidence для write-off/damage/loss; подтверждение физического возврата internal transfer. Cancel status не доказывает физический возврат. NS-089, NS-091, NS-093, NS-554, NS-557.
25. **Supplier inbound scope:** самостоятельный purchase order обязателен или достаточно shipment с внешними реквизитами; нужны ли shortage/overage/damage/quarantine в MVP; включать ли supplier return и кто подтверждает отправку/возврат. NS-126, NS-553–NS-573.
26. **Supplier workflow permissions:** роли на registry view, shipment formalization, dispatch confirmation, closure, receipt и return. CSV import permission не даёт право приёмки. NS-280, NS-574.

### D. CSV и обмен данными (CR-CSV / CR-SEC)

27. **Пустые CSV ячейки:** per-field preserve/clear/invalid. Предлагаемый безопасный update default — preserve, пока не утверждено иное. NS-189.
28. **Официальный CSV template:** состав колонок, schema versioning, backward compatibility и migration policy. NS-198.
29. **Upload/export limits:** bytes, rows, columns, cell length, encodings, parser duration/memory, export size/concurrency; согласовать с HTTP limits. Formula-injection protection и явный truncation — технические инварианты. NS-197, NS-210, NS-248, NS-292.
30. **Duplicate import semantics:** file/content equivalence и business identity строк/поставок между файлами; когда block/warn/link/allow. Hash файла не заменяет semantic dedup. NS-279.
31. **CSV export permissions:** role matrix, price fields, archived records, sensitive export audit и retention. NS-097, NS-252.

### E. Финансовая политика (CR-FIN)

32. **Валюты и FX:** допустимые валюты/комбинации catalog-line-document; FX source/date, validity/stale threshold, fallback, manual override authority и freeze event. NS-315, NS-330, NS-412, NS-414, NS-496.
33. **Precision/rounding/calculation order:** scale по валюте и полю, minor units, промежуточное/финальное округление, tie-break method, порядок discount/tax/document calculations. Decimal-safe arithmetic — инвариант; policy — решение владельца. NS-316, NS-330, NS-418, NS-419.
34. **Discount policy:** типы, line/document scope, calculation base/order, allocation, limits и override authority. NS-316, NS-330, NS-416, NS-498.
35. **Tax policy:** seller-specific tax regime/rates, included vs added, exemptions, display and snapshot; универсальную ставку НДС не предполагать. NS-330, NS-415, NS-431, NS-499.
36. **Inventory/transfer valuation:** входит ли cost accounting в MVP/Future; если да — valuation basis/source/currency/FX date. Internal transfer не становится финансовой операцией автоматически; selling price не заменяет cost. NS-319, NS-320.

### F. КП, продавцы, контрагенты и документы (CR-QTE / CR-DOC)

37. **Reservation pricing:** резерв только удерживает количество с динамической оценкой или фиксирует цену; если фиксирует — момент freeze. NS-313.
38. **Reservation lifecycle:** expiry/extension, partial fulfilment, multiple warehouse allocations, partial release и поведение при отмене КП. Нельзя молча снимать активный резерв. NS-385, NS-459, NS-460.
39. **Quote numbering:** global/per-seller sequence, prefix/year/period, reset policy, draft reference и момент выдачи official number. Atomic uniqueness/non-reuse — технические инварианты. NS-326, NS-401, NS-450.
40. **Seller registry/legal forms:** одна или несколько организаций в MVP; поддерживаемые legal forms; default seller; точные реквизиты и requiredness. NS-424, NS-425, NS-426, NS-522.
41. **Counterparty profile:** duplicate identifiers/branches (включая одинаковый ИНН), legal entity/person types, required fields, multiple addresses/contacts и bank details visibility. NS-344, NS-428, NS-429, NS-430.
42. **Payment/delivery terms:** стандартные варианты, payer, lead times, dispatch origin и кто управляет справочниками; выбранные значения snapshot в КП. NS-341, NS-342.
43. **DOCX/XLSX derivatives:** нужны ли в MVP, аудитория (internal/customer), editable/read-only; PDF/revision остаётся canonical. NS-439, NS-440.
44. **Quote artifact retention:** retention/archive/cleanup draft/cancelled quotes and files; сохранять issued revision artifacts. NS-462.
45. **Company timezone/locale:** timezone для document dates/numbering/events; timestamps остаются timezone-aware. MVP UI ru-RU, если не утверждено расширение. NS-346.

### G. Реестр КП и dashboard (CR-REG)

46. **Search contract:** searchable fields и exact/prefix quote number; ACL применяется до suggestions/errors. NS-480.
47. **Filter set/defaults:** MVP filters, defaults and combinations (status/date/manager/seller/counterparty/currency/active reserve). NS-481.
48. **Pagination/sorting:** page/limit или cursor, max page size, sort allowlist и deterministic order. Bounded server pagination — инвариант. NS-482.
49. **Dashboard KPIs:** metrics/formulas/period/FX presentation. Draft/prepared/sent/cancelled, reservation, fulfilment и actual sale различать; quote total не является revenue. NS-485.

## 3. Технические инварианты — не выносить на голосование

- Серверная ACL для каждого защищённого действия; UI visibility недостаточно.
- Stock ledger и доменная операция согласованы атомарно; retries не создают повторного движения.
- Физический stock меняется только при подтверждённом физическом движении/приёмке/отправке.
- Исторические ссылки, actor identity, issued quote snapshots и ledger не теряются при archive/retention.
- Decimal-safe calculations; неизменяемый snapshot выпущенного КП.
- CSV/export безопасны: formula injection, truncation, pagination/limits и явные ошибки не должны скрываться.
- `NOT_VERIFIED` не равно `MISSING`; semantic review не доказывает реализацию.

## 4. Порядок утверждения

1. A — безопасность и ownership.
2. B — production/backup/recovery.
3. C — каталог и складские процессы.
4. D — CSV.
5. E — финансовая политика.
6. F — КП/контрагенты/документы.
7. G — реестр и dashboard.

Зависимости: seller/counterparty ACL влияет на КП; currency/tax/discount влияет на расчёты и документы; UOM влияет одновременно на склад и КП; hosting влияет на sessions/backups/resource limits.

## 5. Следующие действия после решений

1. Сопоставить утверждённый выбор с исходными строками tracker и обновить owner_decision, не теряя provenance.
2. Преобразовать выбранные варианты в acceptance criteria canonical requirements.
3. Отдельно проверить реализацию и evidence на актуальном main; не подменять `NOT_VERIFIED` предположением.
4. Подготовить `NEXORA MASTER TECHNICAL SPECIFICATION v1.0` с границами MVP/Future/Out of scope.

**ТВОЁ ДЕЙСТВИЕ:** утвердить открытые политики. На этом этапе код, SQLite, каталог и складские данные не изменяются.

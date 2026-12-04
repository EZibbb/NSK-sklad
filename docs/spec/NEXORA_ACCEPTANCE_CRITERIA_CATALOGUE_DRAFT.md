# NEXORA — Acceptance Criteria Catalogue (working draft)

Status: draft for technical review; no criterion is marked passed. Each criterion is a verification contract derived from the canonical requirement text. Positive and negative tests must run against the final API/UI and persistence layer. All implementation states remain evidence-dependent.

## AC-CR-STK-001 — Единая модель складских количеств

**Requirement source:** `CR-STK-001` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Создать два товара и три склада; выполнить supplier dispatch, internal dispatch и partial receipt на разные количества. Проверить отдельно physical stock, reserve, free, internal transit и incoming supplier transit на каждом складе, затем сверить all-warehouses totals: транзиты не попадают в physical/free, а reserve ≤ stock.

**Negative test:** Попытаться записать reserve больше physical stock, отрицательный free или включить transit в физический остаток через API. Ожидается отказ/корректное раздельное представление; ни один bucket не меняется и агрегат не маскирует типы количеств.

**Canonical requirement detail:**

Для каждой пары товар/склад система хранит раздельные целочисленные неотрицательные значения:
- physical stock — фактически находящееся на складе количество;
- reserve — часть physical stock, закреплённая активными резервами;
- free = physical stock − reserve;
- internal transit — количество по внутренним перемещениям, ещё не принятое складом назначения;
- incoming supplier transit — подтверждённое к отправке поставщиком количество, ещё не принятое физически.
Инварианты: reserve не превышает physical stock; free не может быть отрицательным. Входящий транзит поставщика и внутренний транзит не включаются в physical stock/free. Общие итоги по нескольким складам рассчитываются только по явно определённому набору складов; per-warehouse и all-warehouses представления не смешивают bucket semantics.
**Источники:** NEXORA-REQ-0108, 0109, 0110, 0114, 0116, 0117, 0568. 
**Связанные решения проекта:** physical stock/reserve/free; incoming supplier transit исключён из stock/free до фактической приёмки; три склада NEXORA с текущими физическими остатками только в Ростове.

---

## AC-CR-STK-002 — Строгая валидация количеств

**Requirement source:** `CR-STK-002` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Отправить через прямой HTTP валидные целые положительные количества в reserve, dispatch, receive и adjustment; проверить точное сохранение переданного числа без преобразования.

**Negative test:** Для каждого количественного endpoint отправить 0, -1, 1.5, NaN, Infinity, строку и отсутствующее значение. Каждый запрос должен быть отклонён сервером; bucket, документ и ledger остаются неизменными.

**Canonical requirement detail:**

Любая команда, изменяющая складские количества, принимает только конечное целое количество в допустимом для конкретной операции диапазоне. Для движений, резервирования и приёмки ноль/отрицательные/дробные/NaN/Infinity отклоняются. Запрещено молча округлять, clamp-ить или автоматически превращать некорректный ввод в допустимое количество. Валидация обязательна на сервере и в persistence boundary; UI-валидация является только дополнительной.
**Источники:** NEXORA-REQ-0047, 0058, 0079, 0108, 0110, 0112, 0544. 
**Коллизия:** две исходные формулировки NS-084 (NEXORA-REQ-0047 и 0058) объединены в один инвариант; вторая уточняет охват endpoint/store/import/future inbound.

---

## AC-CR-STK-003 — Атомарность количественных операций

**Requirement source:** `CR-STK-003` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Выполнить успешное резервирование и перемещение; проверить, что bucket, бизнес-документ, operation record и ledger event созданы в одной транзакции и согласованы.

**Negative test:** Имитировать ошибку после изменения bucket, но до вставки документа или ledger. Ожидается полный rollback: ни bucket, ни документ, ни operation record, ни ledger не содержат частичного результата.

**Canonical requirement detail:**

Каждая бизнес-операция, изменяющая bucket, документ, operation/idempotency record и ledger, выполняется атомарно. При любой ошибке все записи операции откатываются; частичный успех, потерянный ledger event или документ без соответствующего движения недопустимы. Успешная операция создаёт ровно один согласованный набор событий.
**Источники:** NEXORA-REQ-0010, 0054, 0062, 0099, 0112, 0117, 0120, 0547, 0557, 0559.

---

## AC-CR-STK-004 — Условные обновления и защита от underflow

**Requirement source:** `CR-STK-004` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** При достаточном количестве выполнить reserve, dispatch, receipt и release; проверить affected rows и точные before/after значения каждого затронутого bucket.

**Negative test:** Создать документ/состояние с недостаточным bucket либо нулевым affected-row update и выполнить операцию. Ожидается диагностируемая ошибка и rollback; значение не clamp-ится к нулю и документ не закрывается.

**Canonical requirement detail:**

Изменение reserve, internal transit, incoming transit и physical stock допускается только при выполнении условий достаточного остатка в соответствующем bucket. Условное обновление должно проверять affected rows/changes; при несоответствии операция прекращается с диагностируемой ошибкой и rollback. `MAX(0, ...)` и аналогичные clamp-операции запрещены как способ скрыть рассогласование или недостаток количества.
**Источники:** NEXORA-REQ-0048, 0049, 0059, 0060, 0063, 0112, 0113, 0534, 0537.

---

## AC-CR-STK-005 — Согласованность агрегированного резерва

**Requirement source:** `CR-STK-005` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Создать несколько активных резервов на один товар/склад, частично исполнить один и сверить сумму оставшихся quantities с reserve bucket до и после каждой операции.

**Negative test:** В тестовой БД создать расхождение между суммой активных резервов и reserve bucket; fulfill/release/change должны блокироваться, а read-only reconciliation report — показать точную разницу без автоисправления.

**Canonical requirement detail:**

Для каждого товара и склада сумма неисполненных количеств активных reservation documents должна быть равна агрегированному reserve bucket. Перед fulfill/release/change система проверяет состояние документа и bucket. Расхождение блокирует опасную операцию и попадает в read-only reconciliation report; система не маскирует расхождение и не исправляет его автоматически.
**Источники:** NEXORA-REQ-0049, 0059, 0063, 0113, 0357, 0525, 0526, 0527, 0534.

---

## AC-CR-STK-006 — Жизненный цикл резерва и частичное исполнение

**Requirement source:** `CR-STK-006` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Создать резерв на 10 единиц, исполнить 4, освободить 3; проверить fulfilled=4, released=3, remaining=3 и соответствующее уменьшение physical/reserve. Все события содержат actor/time и причину release.

**Negative test:** Повторить исполнение/освобождение сверх оставшихся 3, без причины release или параллельно двумя запросами. Запросы сверх остатка/без причины отклоняются; одни и те же единицы не списываются и не освобождаются дважды.

**Canonical requirement detail:**

Резерв хранит запрошенное/зарезервированное, исполненное, освобождённое и оставшееся количества (в объёме, соответствующем утверждённой модели). Поддерживаются создание, контролируемое изменение, частичное/полное исполнение и освобождение только неисполненного остатка. Исполнение списывает физический stock и reserve только на фактически исполненное количество, атомарно закрывая или обновляя документ. Release требует причины и actor/time. Повторные или конкурентные команды не могут исполнить/освободить одно количество дважды.
**Источники:** NEXORA-REQ-0049, 0053, 0068, 0350, 0352, 0353, 0354, 0356, 0357, 0525, 0526, 0527, 0531, 0533, 0536. 
**Открытая политика:** границы прав менеджера на свои/чужие резервы требуют отдельного решения владельца; требования к серверному ACL уже сохранены в source inventory.

---

## AC-CR-STK-007 — Идемпотентность количественных команд

**Requirement source:** `CR-STK-007` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Выполнить количественную команду с operation key K и payload P, затем повторить тот же K/P. Второй ответ совпадает с сохранённым результатом, а bucket/document/ledger изменены ровно один раз.

**Negative test:** Повторить ключ K с другим payload P2. Ожидается конфликт ключа; никаких дополнительных движений или событий не создаётся. Проверить также replay после перезапуска процесса.

**Canonical requirement detail:**

Каждая количественная write-команда имеет стабильный operation/idempotency key, уникальность в persistence layer и привязку к payload fingerprint. Повтор того же запроса возвращает ранее зафиксированный результат и не создаёт повторного движения. Повтор ключа с другим payload отклоняется как конфликт. Защита покрывает reserve, adjustment, transfer lifecycle, inbound receipt, inventory apply и CSV confirm.
**Источники:** NEXORA-REQ-0053, 0068, 0101, 0352, 0546, 0558.

---

## AC-CR-STK-008 — Конкурентная безопасность

**Requirement source:** `CR-STK-008` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Запустить через независимые DB connections/processes конкурирующие резервы на последние свободные единицы; проверить, что успешная сумма не превышает free, а проигравшая команда получает конфликт/недостаток остатка.

**Negative test:** Параллельно отправить fulfill/release одного резерва и receive/cancel одного перемещения. Ровно один допустимый переход фиксируется; нет двойного списания, отрицательного bucket или дублирующего ledger event.

**Canonical requirement detail:**

Параллельные операции не могут зарезервировать, списать, отправить или принять одни и те же единицы дважды. Используются транзакции и атомарные условные обновления с проверкой результата; определяются безопасные правила SQLITE_BUSY/retry без повторного side effect. Обязательны multi-connection/multi-process tests на последние свободные единицы и конфликтующие receive/cancel/fulfill операции.
**Источники:** NEXORA-REQ-0057, 0061, 0120, 0350, 0352, 0357, 0541, 0550, 0557, 0567.

---

## AC-CR-STK-009 — Внутреннее перемещение: отдельный workflow

**Requirement source:** `CR-STK-009` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Создать transfer request: проверить отсутствие складских движений; одобрить другим пользователем с ролью Director; dispatch должен уменьшить source physical и создать transit; выполнить два частичных receive и сверить остаток transit.

**Negative test:** Проверить self-approval, approval менеджером, dispatch без approval, receive сверх transit, нулевой/дробный receive и instantReceive bypass. Каждый запрещённый запрос отклоняется без изменения bucket/состояния.

**Canonical requirement detail:**

Внутреннее перемещение — отдельный документированный процесс request → approve/reject → dispatch → partial/full receive. Request/approval сами по себе не меняют stock. Approve/reject выполняет только руководитель; автор заявки не может одобрить собственную заявку. Перед dispatch сервер повторно проверяет свободный остаток и атомарно уменьшает physical stock источника, создавая internal transit. Приёмка переносит только фактически принятое количество в physical stock склада назначения; неполученный остаток остаётся в transit. Нельзя принять больше остатка, принять ноль/дробь или обойти workflow штатным instantReceive.
**Источники:** NEXORA-REQ-0007, 0050, 0051, 0064, 0067, 0114, 0120. 
**Коллизии:** NS-087/NS-090 содержат отдельные формулировки о bypass path; объединены в одно ограничение workflow, но трассировка обеих строк сохранена.

---

## AC-CR-STK-010 — Физическая отмена/возврат внутреннего перемещения

**Requirement source:** `CR-STK-010` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Отменить transfer до dispatch: документ закрывается без складского движения. Для уже dispatched transfer оформить отдельный return receipt на фактически измеренное количество; на source stock возвращается только подтверждённое количество.

**Negative test:** Отправить cancel для dispatched transfer и проверить, что source stock автоматически не увеличивается. Возврат без return document/измеренного количества и повторный возврат сверх фактического transit отклоняются.

**Canonical requirement detail:**

Отмена документа не является доказательством физического возврата груза. До dispatch отмена может закрыть заявку без складского движения; после dispatch требуется отдельное подтверждение фактического возврата или документированное событие потери/повреждения/частичного возврата. Количество возвращается на исходный склад только в объёме подтверждённого физического движения. Автоматическое восстановление исходного stock при cancel запрещено.
**Источники:** NEXORA-REQ-0052, 0065, 0561. 
**Открытое решение владельца:** конкретные подтверждения физического возврата и роли, которые их фиксируют, должны быть утверждены до реализации.

---

## AC-CR-STK-011 — Типизированные складские движения

**Requirement source:** `CR-STK-011` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Для supplier receipt, customer return, supplier return, write-off и damage создать соответствующие типизированные операции с товаром, складом, signed quantity, source document, reason и actor; проверить ожидаемое направление движения.

**Negative test:** Попытаться оформить customer return без физической приёмки, supplier return без подтверждённой отправки или подменить тип операции свободным текстом. Stock не меняется, команда отклоняется.

**Canonical requirement detail:**

Разные физические причины движения оформляются отдельными типами документов/workflows: supplier receipt, customer return, supplier return, write-off/damage/loss, inventory count и manual correction. Каждое движение указывает товар, склад, signed integer quantity, документ/операцию-источник, причину и актёра. Customer return увеличивает stock только после фактической приёмки; supplier return уменьшает stock только при подтверждённой физической отправке.
**Источники:** NEXORA-REQ-0537, 0538, 0539, 0542, 0545, 0547, 0560, 0561.

---

## AC-CR-STK-012 — Ручная корректировка, списание и доказательная причина

**Requirement source:** `CR-STK-012` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Выполнить manual correction и write-off с допустимым reason code, пояснением и evidence reference; сверить before/after, actor, time и склад. Исправить ошибочную операцию отдельным reversal, связанным с исходной.

**Negative test:** Попытаться выполнить adjustment без причины/обязательного комментария/evidence, изменить или удалить исходное движение либо повторно реверсировать его. Ожидается отказ; исходный ledger/document остаётся неизменным.

**Canonical requirement detail:**

Ручная корректировка, списание, повреждение/утрата и инвентаризационная разница требуют типизированной причины, обязательного пояснения и подтверждающего evidence/reference, когда это предусмотрено видом операции. Фиксируются before/after, actor, время и склад. Исправление ошибочного движения выполняется компенсирующим reversal event со ссылкой на исходную операцию; исходный документ и ledger event не редактируются и не удаляются.
**Источники:** NEXORA-REQ-0056, 0542, 0543, 0545, 0547.

---

## AC-CR-STK-013 — Инвентаризация и утверждение расхождений

**Requirement source:** `CR-STK-013` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Открыть inventory session со snapshot, внести counted quantity и variance, отправить и утвердить уполномоченным лицом; до approve stock не меняется, после apply stock и ledger меняются атомарно.

**Negative test:** Попытаться применить draft/unapproved session, утвердить собственной сессией без права или применить устаревший snapshot после параллельного движения. Запрос блокируется; stock не меняется.

**Canonical requirement detail:**

Инвентаризация проводится отдельной сессией: snapshot системного остатка, counted quantity, variance, причина, actor/time и статус draft/submitted/approved/applied. Расхождение не изменяет stock до утверждения уполномоченным лицом. Перед применением проверяется, что snapshot не устарел из-за параллельных движений (version/lock); применение variance и ledger event атомарны.
**Источники:** NEXORA-REQ-0115, 0116, 0120, 0540, 0541, 0545, 0550.

---

## AC-CR-STK-014 — Append-only ledger и полная атрибуция

**Requirement source:** `CR-STK-014` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Выполнить каждое движение и lifecycle transition; проверить наличие структурированного append-only event со ссылкой на документ/operation, product/warehouse, before/after, signed quantity, reason, actor ID/role/time и impersonation context.

**Negative test:** Через штатные API/DB роли попытаться UPDATE/DELETE ledger event и выполнить движение без event. Изменение/удаление запрещено; отсутствие ledger event откатывает количественную транзакцию.

**Canonical requirement detail:**

Каждое количественное изменение и значимый lifecycle transition имеют структурированное событие с документом/operation ID, товаром, складом, before/after buckets, signed quantity, reason, actor member ID, actor role, временем и impersonation context при наличии. Ledger append-only; штатное приложение не обновляет и не удаляет события. Изменение bucket и запись ledger атомарны. Исторические warehouse/product identity snapshots не должны меняться от последующего переименования.
**Источники:** NEXORA-REQ-0005, 0010, 0021, 0045, 0069, 0072, 0117, 0122, 0123, 0124, 0125, 0547, 0548.

---

## AC-CR-STK-015 — Read-only reconciliation и контролируемое восстановление

**Requirement source:** `CR-STK-015` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Запустить reconciliation на согласованной тестовой БД; получить пустой отчёт по известным проверкам, затем внести контролируемое тестовое расхождение и проверить точную диагностику и ссылки на сущности.

**Negative test:** Запустить reconciliation на данных с reserve>stock, orphan reference и transit mismatch; убедиться, что отчёт read-only и не меняет ни одного количества. Автоматическое исправление/обнуление недопустимо.

**Canonical requirement detail:**

Система предоставляет диагностический отчёт по товарам/складам: отрицательные/дробные значения, reserve > stock, активные reservations vs reserve bucket, in-transit transfers vs transit bucket, incoming shipment quantities vs receipt/ledger, orphan references, archived stock, missing buckets и opening balance + movements vs current balances. Отчёт только выявляет и объясняет расхождения; он не исправляет фактические количества. Исправление выполняется отдельным документированным correction/reversal workflow с причиной, подтверждением, правами и audit trail.
**Источники:** NEXORA-REQ-0011, 0059, 0063, 0104, 0113, 0114, 0116, 0118, 0549, 0550, 0568.

---

## AC-CR-STK-017 — Безопасное архивирование и восстановление склада

**Requirement source:** `CR-STK-017` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Архивировать склад с нулевыми buckets и без открытых связанных сущностей, затем восстановить его; проверить сохранение того же warehouse ID, bucket rows и связей.

**Negative test:** Попытаться архивировать склад с stock/reserve/transit, активным резервом, transfer или supplier shipment. Сервер отклоняет операцию и возвращает список blockers; принудительное обнуление/перенос запрещено.

**Canonical requirement detail:**

Архивация склада запрещена, пока существуют ненулевые stock/reserve/transit buckets у любых товаров, включая архивные, активные резервы, открытые внутренние перемещения, незакрытые incoming-transit review items или supplier shipments, привязанные к складу. Проверки выполняются серверно и транзакционно; UI-only blockers недостаточны. Восстановление склада возвращает тот же warehouse ID и сохраняет все существующие buckets и связи без обнуления, перераспределения или повторного создания количеств. Отчёт blocker должен показывать причину и связанные сущности; исключение допускается только через отдельно утверждённый документированный workflow, а не через принудительную архивацию.
**Источники:** NEXORA-REQ-0024 (NS-061).
**Связи:** product archive preconditions — CR-PRD-002; supplier inbound traceability — CR-INB-009; read-only reconciliation — CR-STK-015; DB integrity — CR-STK-016.

---

## AC-CR-STK-016 — Безопасные ограничения БД и миграции

**Requirement source:** `CR-STK-016` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** На копии БД выполнить read-only pre-migration audit и получить нулевой/объяснённый список нарушений; применить миграцию на тестовой копии и сверить ID, buckets, документы, ledger и контрольные суммы.

**Negative test:** При наличии legacy fractional/negative/orphan данных миграция должна остановиться или поместить строки в контролируемый exception report; запрещены округление, clamp, удаление или перепривязка без отдельного решения.

**Canonical requirement detail:**

DB-level constraints должны закреплять целочисленные неотрицательные значения и reserve <= stock, а также защищать целостность ledger и исторических ссылок. Перед внедрением ограничений требуется read-only audit существующих данных, отчёт нарушений и план совместимой миграции/rollback. Запрещено автоматически округлять, clamp-ить, удалять или перепривязывать существующие количества/документы для прохождения миграции. Любое изменение реальных остатков требует отдельного согласования владельца.
**Источники:** NEXORA-REQ-0055, 0063, 0081, 0110, 0118, 0124, 0548.
## 3. Требования, намеренно оставленные за пределами этой семьи
- Incoming supplier shipment lifecycle (supplier order vs shipment, dispatch confirmation, partial receipt, supplier identity, review registry conversion) — отдельная семья CR-INB.
- Quote-linked reservation pricing/immutable commercial snapshot — отдельная семья CR-QTE; не смешивать складской quantity invariant с коммерческой ценой.
- Product archive/restore and historical content revisions — отдельная семья CR-PRD; здесь отражены только их складские блокирующие preconditions.
- CSV import/export semantics — отдельная семья CR-CSV; здесь отражены только запреты на недопустимые изменения bucket.
## 4. Пробелы и вопросы до Master Specification
1. Утвердить точную роль/права для approve inventory variance и для подтверждения физического возврата перемещения.
2. Утвердить, может ли менеджер менять/освобождать только свои резервы или также чужие (директор — полный доступ).
3. Утвердить, нужны ли в MVP customer returns, supplier returns, write-off/damage и inventory count все сразу либо часть переносится в post-MVP. Их требования сохранены, но текущий scope ещё не утверждён.
4. Утвердить политику хранения actor identity и impersonation context в ledger.
5. Определить миграционную политику CHECK/FK/append-only enforcement после read-only data audit.
## 5. Implementation evidence status
Эта семья пока не сертифицирована по коду. Ранее зафиксированные preliminary observations остаются действующими:
- `Math.round()` встречается в reserve/transfer/adjust paths.
- `MAX(0, ...)` встречается в release/fulfill/receive/cancel paths.
- `instantReceive` присутствует в текущем transfer store flow.
- В текущей реализации требуются дальнейшие доказательства согласованности active reservation documents с aggregate reserve, а также transit с конкретными transfer documents.
- Ранее прочитанные тесты не запускались; тесты не запускались и при подготовке этой редакции.
Следующий этап: сформировать отдельную семью CR-INB для входящих поставок и review registry, затем CR-CSV/CR-PRD и полную матрицу трассировки всех 568 исходных строк.
## 6. Семья CR-INB — входящие поставки поставщика и реестр транзита
Граница семьи: CSV review registry фиксирует исходное заявление о транзите; supplier shipment документирует отдельную поставку; supplier receipt отражает фактически принятое количество. Ни одна из этих сущностей не является внутренним TransferOrder. Incoming transit не входит в physical stock/free до подтверждённой приёмки.

---

## AC-CR-INB-001 — Разделение review registry, supplier order и shipment

**Requirement source:** `CR-INB-001` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Создать CSV review item, затем отдельный supplier order и shipment с двумя строками. Зафиксировать ordered=15, dispatched=12, received=0, remaining=12; убедиться, что review item не отображается как shipment, а incoming transit возникает только после подтверждённого dispatch.

**Negative test:** Попытаться считать review item или заказ фактом отправки, создать supplier shipment через внутренний TransferOrder либо включить заказанное, но не отправленное количество в incoming transit. Сервер отклоняет переход/не меняет transit и physical stock.

**Canonical requirement detail:**

Постоянная запись CSV review registry, заказ поставщику и фактически отправленная supplier shipment — разные состояния/сущности. Review item не является документом поставки. Заказанное, подтверждённо отправленное, принятое и оставшееся количества учитываются отдельно; заказ или ожидание не считаются фактом dispatch. Supplier shipment и её строки не переиспользуют модель внутреннего TransferOrder.
**Источники:** NEXORA-REQ-0094, 0248, 0551, 0552, 0555.

---

## AC-CR-INB-002 — Жизненный цикл CSV review item

**Requirement source:** `CR-INB-002` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Для review item со статусом requires_details заполнить sender, destination warehouse, shipment date и expected arrival; оформить ровно одну shipment. Для другого item выполнить closed_without_shipment с причиной. Проверить связи, actor/time и сохранение закрытой записи.

**Negative test:** Повторить оформление одного review item двумя запросами одновременно, оформить без обязательного поля, закрыть без причины или повторно использовать закрытую запись. Допускается только одна shipment; остальные команды получают конфликт/валидационную ошибку без частичных записей.

**Canonical requirement detail:**

Review item проходит явный серверный переход из requires_details в оформленную supplier shipment либо в closed_without_shipment. Для оформления обязательны sender/supplier, destination warehouse, shipment date и expected arrival; для закрытия — непустая причина. Один review item связывается не более чем с одной shipment. Повторная/конкурентная команда не создаёт второй документ и не переиспользует закрытую запись; reopening, если разрешён, является отдельным аудируемым действием.
**Источники:** NEXORA-REQ-0046, 0095, 0096, 0249, 0553, 0105.

---

## AC-CR-INB-003 — Идентичность поставщика, склада и товара

**Requirement source:** `CR-INB-003` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Оформить shipment line по однозначному productId; сохранить supplier, destination, dates, external reference, исходный SKU/name и productId snapshot. Изменить позднее название/SKU в каталоге и убедиться, что исторический snapshot shipment не изменился.

**Negative test:** Импортировать строку с неоднозначным SKU, неизвестным товаром или подменить productId после оформления. Автоматический выбор первого совпадения запрещён; shipment не создаётся до ручного разрешения, а исходные данные не перезаписываются.

**Canonical requirement detail:**

Shipment сохраняет поставщика/отправителя, склад назначения, даты, внешний номер/ссылку документа, immutable productId и исходные SKU/name как source snapshot. Разрешение SKU выполняется однозначно; если совпадений несколько, требуется ручной выбор, молчаливый выбор первой записи запрещён. Исторические реквизиты источника не переписываются последующим изменением справочника.
**Источники:** NEXORA-REQ-0097, 0106, 0248, 0256, 0554, 0565.

---

## AC-CR-INB-004 — Подтверждение фактической отправки

**Requirement source:** `CR-INB-004` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Создать draft shipment и подтвердить dispatch отдельной командой уполномоченного актора. Проверить событие dispatch с actor/time, dispatched quantity и точное увеличение incoming transit только после подтверждения.

**Negative test:** Проверить, что CSV import, заказ, draft, expected arrival или произвольная смена status не создают incoming transit. Повторный dispatch и dispatch неуполномоченной ролью отклоняются без второго движения.

**Canonical requirement detail:**

Факт dispatch поставщиком фиксируется отдельной явной командой/событием с актором и временем. Черновик, заказ, ожидаемая дата или строка CSV сами по себе не переводят количество в подтверждённый incoming transit. Переходы статусов выполняются только серверными командами с обязательными полями, проверкой допустимости и защитой от конкурентного перехода.
**Источники:** NEXORA-REQ-0105, 0552, 0555.

---

## AC-CR-INB-005 — Частичная приёмка и remaining quantity

**Requirement source:** `CR-INB-005` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Создать отправленную line на 10 единиц; выполнить receipts 4 и 3. Проверить received total=7, remaining=3 и соответствующие transit/physical buckets; третья приёмка на 3 закрывает остаток.

**Negative test:** Отправить receipt на 0, отрицательное, дробное или 4 при remaining=3; запрос отклоняется без изменения stock, transit, receipt и ledger. Нельзя вручную поставить «полностью принято» при remaining>0.

**Canonical requirement detail:**

Одна shipment line может приниматься несколькими отдельными операциями. Система хранит заявленное/отправленное, принятое суммарно и remaining quantity раздельно. Каждая приёмка — положительное целое количество, не превышающее остаток; over-receipt запрещён. Статус ожидается/отправлено/принято частично/принято полностью выводится из подтверждённых количеств и событий, а не задаётся произвольным текстом.
**Источники:** NEXORA-REQ-0098, 0250, 0255, 0556.

---

## AC-CR-INB-006 — Атомарное проведение supplier receipt

**Requirement source:** `CR-INB-006` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Принять 4 из 10 единиц в одной транзакции. Проверить receipt=4, incoming transit уменьшен на 4, physical stock увеличен на 4, remaining=6 и создан связаный ledger event; проверить, что incoming transit не учитывался как free stock до receipt.

**Negative test:** Смоделировать сбой при вставке receipt/ledger после обновления bucket. Вся транзакция откатывается: transit, physical stock, shipment remaining, receipt и ledger остаются прежними.

**Canonical requirement detail:**

Подтверждённая приёмка в одной DB transaction создаёт receipt и ledger event, уменьшает подтверждённый incoming transit/remaining quantity и увеличивает physical stock только на фактически принятое количество. Ошибка любой части откатывает всю операцию. Incoming transit до приёмки не входит в stock/free. Требования к атомарности, строгим количествам и bucket semantics согласуются с CR-STK-001…004 и CR-STK-014.
**Источники:** NEXORA-REQ-0099, 0250, 0557, 0559.

---

## AC-CR-INB-007 — Идемпотентность и конкурентная безопасность приёмки

**Requirement source:** `CR-INB-007` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Отправить receipt с operation key K и количеством 4; повторить тот же K/payload. Вернуть сохранённый результат без повторного движения. Двумя DB connections принять оставшиеся 6 из 10 и проверить согласованный итог.

**Negative test:** Повторить K с другим payload, либо конкурентно принять 7 и 6 при remaining=10. Конфликт ключа/гонка отклоняется; принятая сумма не превышает 10, отсутствуют двойные stock/ledger записи.

**Canonical requirement detail:**

Каждая receipt operation имеет стабильный idempotency key/operation ID и уникальное ограничение в persistence layer. Повтор того же запроса не меняет stock повторно; конфликт payload под тем же ключом отклоняется. Конкурентные приёмки не могут принять больше remaining quantity. Нужны multi-connection tests и rollback/fault-injection проверки. Эти гарантии дополняют, но не заменяют друг друга.
**Источники:** NEXORA-REQ-0046, 0101, 0251, 0558, 0567.

---

## AC-CR-INB-008 — Расхождения, исходы приёмки и reconciliation

**Requirement source:** `CR-INB-008` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Для shipment 10 единиц зафиксировать receipt 7, shortage 1, damage 1 и unresolved remaining 1 отдельными исходами с причинами. Отчёт сверяет dispatched, received, discrepancy, remaining transit, stock и ledger.

**Negative test:** Попытаться записать shortage/damage путём перезаписи dispatched quantity или автоматически списать остаток при открытии отчёта. Исходные количества неизменны; reconciliation только диагностирует и не исправляет остатки.

**Canonical requirement detail:**

Недостача, излишек, повреждение/брак, отказ от приёмки и остаток в пути отражаются отдельными количествами и причинами; ими нельзя перезаписывать исходное заявленное/отправленное количество. Отчёт по shipment сверяет заявлено, отправлено, принято, расхождение, remaining transit, отменено/закрыто, receipt records, stock и ledger, выявляет orphan/mismatch и не исправляет реальные остатки автоматически.
**Источники:** NEXORA-REQ-0100, 0104, 0255, 0568.

---

## AC-CR-INB-009 — Прослеживаемость исходной строки и аудит действий

**Requirement source:** `CR-INB-009` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Импортировать файл с известным hash и row; проследить source file/hash/row через review item, shipment line и receipt. Проверить actor, timestamps, before/after, исходные значения и ссылки на связанные события.

**Negative test:** Попытаться изменить/удалить исходный snapshot или провести receipt без ссылки на shipment line/актора. Сервер запрещает изменение исторических данных; неполная аудиторская запись откатывает количественную операцию.

**Canonical requirement detail:**

Сохраняются source file/hash/row, исходные SKU/name/quantity, review item, shipment/line/receipt links, actor member ID/name/role, impersonation context при наличии, timestamps, before/after и причина закрытия/расхождения. Импорт, преобразование, закрытие, dispatch, receipt и смена реквизитов/статусов имеют аудируемые события; количественные изменения и ledger связываются атомарно.
**Источники:** NEXORA-REQ-0046, 0102, 0252, 0256, 0559, 0563.

---

## AC-CR-INB-010 — Защита от повторного источника и семантических дублей

**Requirement source:** `CR-INB-010` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Повторно импортировать тот же файл/hash/row и проверить точное распознавание дубля. Импортировать переставленные/переотформатированные строки с тем же внешним shipment ID: показать предупреждение/ручную проверку, не объединяя автоматически.

**Negative test:** Импортировать отдельную реальную поставку с теми же SKU и количеством, но другим business identity. Не объединять её по совпадению товара/количества; попытка перепривязать уже оформленный shipment или его receipts отклоняется.

**Canonical requirement detail:**

Сохраняется точная дедупликация по hash исходного файла/строки. Дополнительно проектируется проверка бизнес-идентификатора источника/поставки и review похожих записей при изменении форматирования, порядка строк или файла. Совпадение SKU и количества не является основанием автоматически объединять записи: это может быть отдельная реальная поставка. Оформленные документы и история receipt не переписываются повторным импортом.
**Источники:** NEXORA-REQ-0103, 0253, 0256, 0564.

---

## AC-CR-INB-011 — Раздельные права supplier workflow

**Requirement source:** `CR-INB-011` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Для каждой supplier-команды выполнить матрицу Director/Manager/Warehousekeeper: import, review, create shipment, confirm dispatch, receive, close/reopen, view. Проверить разрешённые комбинации и серверное enforcement на прямом HTTP endpoint.

**Negative test:** Попытаться Warehousekeeper подтвердить dispatch или Manager принять товар только на основании права CSV import; проверить прямой вызов endpoint в обход UI. Запрещённая команда возвращает 403/стандартизованную ошибку и не меняет данные. До утверждения конкретной матрицы это сценарий для проверки утверждённых ролей, не новая политика.

**Canonical requirement detail:**

Права на импорт CSV, просмотр review registry, оформление shipment, подтверждение dispatch, приёмку, закрытие/reopen и просмотр документов определяются отдельно и проверяются на сервере для каждого endpoint/command. Право импорта CSV само по себе не даёт права подтверждать физическую приёмку. Матрица ролей и исключения должны быть утверждены владельцем.
**Источники:** NEXORA-REQ-0107, 0254, 0562.

---

## AC-CR-INB-012 — Возврат поставщику и отмена после отправки

**Requirement source:** `CR-INB-012` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Отменить supplier shipment до dispatch без stock движения. Для отправленной поставки оформить supplier return и отдельное подтверждение физической отправки возврата; уменьшить physical stock только на подтверждённое количество, сохранив исходный shipment.

**Negative test:** Отменить dispatched shipment и проверить, что stock автоматически не увеличивается/не уменьшается. Попытаться провести возврат без документа/физического подтверждения или повторно отправить сверх доступного количества — отклонить без движения.

**Canonical requirement detail:**

Возврат поставщику оформляется отдельным документом; physical stock уменьшается только при подтверждённой фактической отправке. Отмена до dispatch, отмена после dispatch и подтверждённый физический возврат — разные исходы. Отмена статуса не восстанавливает и не уменьшает stock без доказанного физического движения. Scope и роли этого workflow отдельно утверждаются до реализации.
**Источники:** NEXORA-REQ-0539, 0560, 0561.
## 7. Решения владельца, открытые для CR-INB
1. Нужен ли самостоятельный supplier purchase order в MVP или достаточно shipment с внешней ссылкой/номером.
2. Кто и с какими правами подтверждает фактическую отправку поставщиком.
3. Входят ли shortage, excess, damage, quarantine и отказ от приёмки в MVP; какие количественные исходы допустимы.
4. Можно ли группировать несколько CSV review rows в одну shipment/line и допускается ли несколько shipments на один supplier PO.
5. Какие роли видят реестр, оформляют/закрывают записи, подтверждают dispatch и проводят receipt.
6. Входит ли supplier return в MVP; кто подтверждает физическую отправку возврата и reopening закрытой review item.
7. Какой business key используется для семантической дедупликации, чтобы не объединить две реальные поставки.
## 8. Предварительный implementation status CR-INB
- **PARTIALLY IMPLEMENTED:** persistent CSV transit review registry, exact-content duplicate suppression, preview/import, отображение списка.
- **MISSING в проверенных основных поверхностях:** явные переходы review item → supplier shipment / closed_without_shipment; полноценная supplier shipment/line model и receipt lifecycle с partial receipt.
- **CONFIRMED LIMIT:** текущий review import не должен трактоваться как физическая приёмка и не изменяет stock/product; тесты этого поведения прочитаны, но не запускались.
- **NOT FULLY VERIFIED:** полная матрица ролей, supplier dispatch confirmation, семантическая дедупликация, receipt concurrency/idempotency и reconciliation.
- Эти статусы являются предварительным crosswalk, не сертификацией всего репозитория. Точные ранее просмотренные ссылки и ограничения зафиксированы в `NEXORA_REQUIREMENTS_VERIFICATION_PHASE2.md`.
CR-INB — рабочая каноническая семья, не утверждённая часть Master Specification. Исходные формулировки в inventory и историческом checkpoint не изменялись.
## 9. Семья CR-CSV — безопасный импорт, обновление и экспорт каталога
Граница семьи: CSV — транспорт данных каталога и явно разрешённых складских полей, но не резервная копия БД и не механизм неявной замены каталога. Supplier transit review относится к CR-INB; правила stock/reserve/free — к CR-STK; здесь фиксируются только CSV-контракты и границы их воздействия.

---

## AC-CR-CSV-001 — Раздельные режимы и неразрушающий импорт

**Requirement source:** `CR-CSV-001` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** На пустой установке выполнить initial import один раз; затем изменить цену/описание через non-destructive update. Сверить, что product IDs, physical/reserve/transit buckets, reservations, transfers и document links до/после совпадают, а изменились только разрешённые поля каталога.

**Negative test:** Вызвать replace_all через обычный API/UI на непустом каталоге. Операция недоступна; товары, остатки, резервы, транзиты и документы остаются неизменными.

**Canonical requirement detail:**

Разделить контракты: одноразовый initial import для пустой/новой установки, non-destructive catalog/price update и export. Для NSCOM MVP destructive replace_all недоступен обычному API и UI. Обновление сохраняет стабильные product IDs, физические остатки, резервы, транзиты, документы и исторические ссылки. Любая будущая миграция/замена каталога — отдельная контролируемая операция с backup, dry-run, impact report, rollback plan и явным одобрением владельца.
**Источники:** NEXORA-REQ-0027, 0034, 0126, 0169, 0262, 0283.

---

## AC-CR-CSV-002 — Детерминированное сопоставление товара

**Requirement source:** `CR-CSV-002` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Загрузить строки с однозначным productId mapping и подтверждённой политикой SKU/name; проверить обновление именно соответствующих product IDs и сохранение связей.

**Negative test:** Загрузить строку с неоднозначным SKU, конфликтующим name или двумя кандидатами. Preview помечает её как ambiguous и требует ручного выбора; автоматическое первое/последнее совпадение и изменение identity без отдельного подтверждения не происходят.

**Canonical requirement detail:**

Сопоставление CSV-строки выполняется по устойчивому productId mapping либо по явно утверждённой точной политике SKU/name. Если SKU неоднозначен, совпадает с разными товарами или конфликтует с изменённым name, импорт блокирует строку и требует ручного выбора. Запрещено молча выбирать первый результат, применять last-write-wins или незаметно менять SKU/name. Изменение идентичности товара — отдельная подтверждаемая операция с историей.
**Источники:** NEXORA-REQ-0026, 0035, 0161, 0258, 0259, 0267, 0268.

---

## AC-CR-CSV-003 — Дубли и конфликты до подтверждения

**Requirement source:** `CR-CSV-003` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Загрузить файл с повторным SKU, повторной парой SKU+name и конфликтом с существующим каталогом. Preview показывает номера исходных строк, значения и кандидатов; после явного исправления остаются только подтверждённые операции.

**Negative test:** Попытаться подтвердить файл с неразрешёнными дублями/конфликтами или применить last-write-wins. Confirm блокируется с построчной диагностикой; каталог не меняется.

**Canonical requirement detail:**

До confirm обнаруживать повторяющиеся SKU и пары SKU+name внутри файла, повторные строки, конфликты с каталогом и неоднозначные соответствия. Preview должен показывать исходные номера строк, конфликтующие значения и кандидатов. Нельзя молча пропускать, перезаписывать или выбирать последнюю строку. Политика допустимого исправления/разрешения конфликтов должна быть явной.
**Источники:** NEXORA-REQ-0162, 0258, 0259.

---

## AC-CR-CSV-004 — Явная семантика полей и складских колонок

**Requirement source:** `CR-CSV-004` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Импортировать файл с явно заданными warehouse columns и пустыми/заполненными полями по утверждённой preserve/clear/invalid матрице. Сверить каждое поле и bucket для каждого склада, включая фиксированную MVP интерпретацию «Склад»/Ростов, Москва, Санкт-Петербург, «Резерв» и «Транзит».

**Negative test:** Передать пустую ячейку цены/описания и проверить, что значение не обнуляется вне разрешённой clear-политики; передать reserve больше physical stock или попытаться записать incoming transit как physical stock. Строка отклоняется без автоматической коррекции buckets.

**Canonical requirement detail:**

Для каждого поля определить контракт: preserve / clear / invalid для пустой ячейки; отсутствие значения не должно случайно обнулять цену или описание. Складские количества читаются только из явно названных колонок конкретных складов и по согласованному режиму. Reserve не может превышать physical stock; импорт не синтезирует физические единицы и не исправляет buckets автоматически. Incoming supplier transit не превращается в stock и не угадывает склад назначения; review registry ведётся через CR-INB. Для MVP фиксируются текущие правила: «Склад» — физический остаток Ростова, Москва и Санкт-Петербург — 0, «Резерв» — резерв Ростова, «Транзит» — отдельный supplier transit review, не автоматическая shipment.
**Источники:** NEXORA-REQ-0163, 0164, 0170, 0257, 0261, 0265.

---

## AC-CR-CSV-005 — Строгий формат, схема и диагностика

**Requirement source:** `CR-CSV-005` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Импортировать корректный UTF-8 и UTF-8 BOM файл с quoted comma, escaped quote, CRLF/LF и multiline field. Проверить точное число/содержимое полей и диагностику без потери данных.

**Negative test:** Передать незакрытую кавычку, неверную кодировку, лишнюю/недостающую колонку, повторный/неизвестный warehouse header и нечисловое количество. Импорт отклоняется с точными row/column diagnostics до любых записей.

**Canonical requirement detail:**

Опубликовать версионированный Excel-compatible CSV template с точными именами колонок, обязательностью, типами, правилами пустых значений и примерами. Документировать UTF-8/UTF-8 BOM и допустимые delimiters; корректно обрабатывать quoting, escaped quotes, CRLF/LF и multiline fields. Malformed CSV, незакрытые/недопустимые кавычки, лишние/недостающие поля, неизвестные/повторные warehouse headers и неверные числа отклоняются с диагностикой по строке и колонке. Кодировки вне UTF-8 не угадываются молча.
**Источники:** NEXORA-REQ-0165, 0172, 0260, 0326, 0327.

---

## AC-CR-CSV-006 — Preview/confirm integrity

**Requirement source:** `CR-CSV-006` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Создать preview и проверить неизменяемый plan: source hash, mode, schema/catalog versions, target warehouses, row counts, typed before/after и диагностику. Подтвердить действующим одноразовым токеном при неизменных предусловиях и сверить применённый план.

**Negative test:** Изменить файл/hash, каталог, режим или target warehouses после preview; использовать просроченный/повторный token. Confirm отклоняется и требует нового preview; частичные изменения отсутствуют.

**Canonical requirement detail:**

Preview формирует неизменяемый import plan: source hash, mode, schema version, выбранное распределение/target warehouses, catalog version, количество строк, additions/updates/skips/duplicates/ambiguous/errors и typed before/after diff. Confirm ссылается на server-side preview token/digest с ограниченным сроком и одноразовым использованием; сервер повторно проверяет hash, mode, catalog version и все preconditions атомарно. Если каталог или входные данные изменились после preview, требуется новый preview. Preview не обещает успешный commit при последующем конфликте/ошибке.
**Источники:** NEXORA-REQ-0044, 0070, 0167, 0263, 0265.

---

## AC-CR-CSV-007 — Атомарность и идемпотентность import batch

**Requirement source:** `CR-CSV-007` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Подтвердить batch с batch ID и payload fingerprint; повторить тот же confirm. Сервер возвращает прежний результат без повторного применения; успешная операция создаёт полный набор ожидаемых изменений.

**Negative test:** Вызвать сбой на середине batch и параллельно подтвердить другой batch. Проверить полный rollback либо явный conflict/serialization; повтор с тем же ID и другим payload отклоняется, частичного каталога/ledger не остаётся.

**Canonical requirement detail:**

Import batch имеет стабильный batch/operation ID, source hash, mode и payload fingerprint. Повтор того же confirm безопасно возвращает прежний результат и не применяет изменения повторно; конфликтующий payload под тем же ключом отклоняется. Все записи одной подтверждённой операции выполняются all-or-nothing с rollback при любой ошибке. Параллельные импорты сериализуются или явно конфликтуют; stock, документы и ledger не могут остаться в частично обновлённом состоянии.
**Источники:** NEXORA-REQ-0068, 0168, 0173, 0263, 0264.

---

## AC-CR-CSV-008 — Построчный результат, аудит и расследуемость

**Requirement source:** `CR-CSV-008` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Применить batch из нескольких строк с обновлением и одной пропущенной строкой. Для каждой сохранить source hash/row, actor/time, mode, productId, match strategy, status, reason и typed before/after; связать дочерние audit events с batch.

**Negative test:** Попытаться удалить/изменить историю batch или отменить импорт автоматическим обратным движением stock. История остаётся неизменяемой; компенсация выполняется только отдельной проверяемой операцией, физические остатки не переписываются.

**Canonical requirement detail:**

Сохранять import batch и построчные результаты: source file/hash, source row, actor, timestamp, mode, productId, match strategy, status, причина ошибки/skip/conflict и typed before/after для изменённых значимых полей. Массовый batch связывает дочерние события. История импорта позволяет расследовать результат и определить безопасную компенсирующую процедуру, но не переписывает складские движения и ledger. Отмена импорта не должна автоматически восстанавливать физические остатки без отдельной проверяемой операции.
**Источники:** NEXORA-REQ-0029, 0125, 0167, 0264, 0282.

---

## AC-CR-CSV-009 — Round-trip и границы export

**Requirement source:** `CR-CSV-009` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Экспортировать полный каталог с заданными scope/schema version и несколькими страницами; проверить total/hasMore или streamed completion, активные/архивные товары и включённые поля. Выполнить round-trip для разрешённых полей и проверить сохранение каждого включённого bucket.

**Negative test:** Запросить экспорт с ролью/полями вне разрешённого scope либо импортировать reserve/transit, исключённые из editable template. Доступ отклоняется/поля блокируются; усечение не маскируется успешным полным экспортом, CSV не обозначается backup.

**Canonical requirement detail:**

Экспорт явно обозначает scope, schema/version, активные/архивные товары, набор складов, назначение файла и включённые поля; CSV export не называется backup. Если buckets reserve/transit исключены из редактируемого каталожного файла, это явно обозначается и их импортное изменение блокируется. Если какие-либо складские buckets включены, round-trip должен сохранять каждый bucket по каждому складу без нарушения reservation/transfer/inbound document aggregates. Экспорт обеспечивает полный paginated/streamed результат с count/total/hasMore или эквивалентным явным сигналом; truncation не скрывается. Ролевые права и доступные ценовые поля определяются отдельно.
**Источники:** NEXORA-REQ-0014, 0028, 0071, 0127, 0132, 0257, 0326.

---

## AC-CR-CSV-010 — Безопасность вывода и ограничение ресурсов

**Requirement source:** `CR-CSV-010` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Экспортировать строки с запятыми, кавычками, CR/LF и текстовыми значениями, начинающимися с формульных префиксов. Независимый CSV parser подтверждает корректное quoting, а spreadsheet-safe output не исполняет формулы; файл в пределах лимитов проходит.

**Negative test:** Передать файл выше лимита размера/строк/колонок/ячейки или запросить чрезмерный экспорт. Операция отклоняется контролируемо до записи/исчерпания ресурсов; проверка набора более 10 000 строк подтверждает полный результат без скрытого truncation.

**Canonical requirement detail:**

CSV export нейтрализует формульные префиксы во всех пользовательских текстовых полях, корректно экранирует comma/quote/CR/LF и проверяется независимым parser/Excel-compatible fixtures. Для upload/parse/export задаются лимиты размера файла, строк, колонок, длины ячейки, времени обработки и памяти; сверхлимитный файл отклоняется до записи. Тестируются большие наборы, включая более 10 000 строк, и полная выборка без скрытого лимита.
**Источники:** NEXORA-REQ-0014, 0166, 0171, 0174, 0266, 0132.
## 10. Решения владельца, открытые для CR-CSV
1. Утвердить точный состав и названия колонок официального NSCOM template, включая stock/reserve/transit и warehouse-specific fields.
2. Утвердить точную политику пустых ячеек для каждого ценового и описательного поля.
3. Утвердить, какие роли и какие ценовые поля доступны при CSV export.
4. Утвердить лимиты upload/rows/columns/cell length/processing time исходя из реального объёма каталога и среды установки.
5. Утвердить schema versioning и правила поддержки старых шаблонов.
6. Утвердить, включаются ли reserve/transit в export; безопасный MVP default — не позволять CSV каталога перезаписывать эти агрегаты.
7. Подтвердить запрет replace_all в MVP и критерии одноразового initial import guard.
## 11. Implementation status CR-CSV
Эта семья пока не получила отдельную адресную проверку каждого требования по текущему коду. Нельзя переносить сюда статус CR-INB: наличие CSV parser/import routes не доказывает выполнение всех CSV contracts. До адресного crosswalk все требования CR-CSV имеют статус **NOT VERIFIED**; тесты по этой семье не запускались в рамках настоящей консолидации.
CR-CSV — рабочая каноническая семья, не утверждённая часть Master Specification. Исторические аудиты и source inventory не изменялись.
## 12. Семья CR-PRD — идентичность, жизненный цикл и история карточки товара
Граница семьи: stable product identity, archive/restore, ссылочная целостность и version history карточки. Денежная точность/FX и коммерческие snapshots рассматриваются в отдельной финансовой/документной семье; CSV transport — в CR-CSV; складские количественные операции — в CR-STK.

---

## AC-CR-PRD-001 — Неизменяемая внутренняя идентичность товара

**Requirement source:** `CR-PRD-001` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Создать товар, сохранить productId, затем изменить name и SKU и обновить его через CSV mapping. Проверить, что productId не меняется, а reservations/transfers/quotes/ledger references продолжают указывать на ту же сущность.

**Negative test:** Попытаться создать два товара с одним ID или конкурентно создать одинаковую identity. Уникальность обеспечивается persistence; смена SKU/name не создаёт новую сущность и не разрывает ссылки.

**Canonical requirement detail:**

Каждый товар имеет устойчивый внутренний product ID, который не зависит от SKU, name, timestamp или иных изменяемых атрибутов. SKU/name являются бизнес-полями, а не первичным ключом. Создание ID должно быть безопасно при конкурентных операциях; переименование, смена SKU и импорт не создают новую сущность и не разрывают существующие ссылки.
**Источники:** NEXORA-REQ-0267, 0268, 0283.

---

## AC-CR-PRD-002 — Управляемое архивирование и восстановление

**Requirement source:** `CR-PRD-002` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Архивировать товар без stock/reserve/transit, активных reservations, open transfers и незавершённых документов. Проверить состояние ARCHIVED, actor/time/reason; восстановить тот же productId при отсутствии SKU conflict.

**Negative test:** Попытаться архивировать товар с ненулевыми buckets или открытыми ссылками. Команда отклоняется либо направляется в отдельно утверждённый controlled workflow; hard delete и создание нового ID при restore запрещены.

**Canonical requirement detail:**

Архивирование — явный lifecycle transition, а не hard delete. Оно запрещено или требует отдельного контролируемого сценария, если у товара есть физический stock/reserve/transit, активные резервы, открытые перемещения либо незавершённые документы. «Вывести из продажи, сохранив складской учёт» — отдельное состояние/ограничение, не подмена архива. Restore возвращает тот же product ID, проверяет конфликты SKU, buckets и ссылки, фиксирует actor/time и не создаёт дубликат.
**Источники:** NEXORA-REQ-0269, 0270, 0274, 0275.

---

## AC-CR-PRD-003 — Ссылочная целостность и запрет потери истории

**Requirement source:** `CR-PRD-003` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Создать товар и связать его с reservation, transfer, ledger и документом; затем архивировать. Исторические документы продолжают разрешать product reference, архивный товар исключён из активного каталога по умолчанию.

**Negative test:** Попытаться hard-delete использованный товар или применить migration/archive, оставляющую orphan references. FK/RESTRICT/soft-delete защита блокирует операцию; количество и исторические snapshots не теряются.

**Canonical requirement detail:**

Для reservations, transfers, ledger, quotes и иных исторических документов определяется явная FK/RESTRICT/soft-delete политика. Исторически использованный товар нельзя hard-delete так, чтобы осиротели документы, движения или snapshots. Миграции и archive/restore сохраняют ссылочную целостность; архивные товары доступны из исторических документов, но не смешиваются с активным каталогом по умолчанию.
**Источники:** NEXORA-REQ-0271, 0274, 0275.

---

## AC-CR-PRD-004 — Неизменяемые snapshots товара в документах

**Requirement source:** `CR-PRD-004` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Создать reservation/transfer/quote документ с productId, SKU, name, unit и description snapshot; изменить карточку товара. Повторное открытие документа показывает исходные зафиксированные атрибуты и отдельный коммерческий snapshot по правилам quote/finance.

**Negative test:** Попытаться при чтении документа подменить snapshot текущими полями карточки или переписать исторические поля изменением товара. Документ сохраняет исходный snapshot; коммерческие поля не пересчитываются из текущего каталога.

**Canonical requirement detail:**

Резервы, перемещения, КП и иные оформленные документы сохраняют stable product ID и необходимые на момент фиксации атрибуты товара (SKU, name, unit, description и другие поля, влияющие на смысл документа). Последующие изменения карточки не переписывают исторические документы. Коммерческие цены, валюта, скидки, налоги и FX фиксируются по отдельным требованиям финансовой/quote семьи, не выводятся из текущей карточки при повторном открытии.
**Источники:** NEXORA-REQ-0272, 0285, 0291.

---

## AC-CR-PRD-005 — Атомарная неизменяемая история версий карточки

**Requirement source:** `CR-PRD-005` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Изменить одно значимое поле карточки. В одной транзакции проверить новую product version и audit snapshot с before/after, actor ID/name/role, source, reason, timestamp, correlation/impersonation context. No-op update не создаёт ложную версию.

**Negative test:** Смоделировать ошибку записи версии/audit после изменения product row. Транзакция откатывает оба изменения; невозможно сохранить изменённую карточку без соответствующего version record.

**Canonical requirement detail:**

Каждое изменение карточки создаёт version/audit record в той же DB transaction, что и изменение товара. Запись содержит product ID, before/after version, occurred_at, actor ID/name/role, source, reason, correlation ID и impersonation context при наличии. Snapshot — полный typed before/after всех значимых полей, включая SKU, name, классификацию, minStock, цены как поля карточки и archive state. Отсутствие изменения не создаёт ложного diff.
**Источники:** NEXORA-REQ-0273, 0276, 0277, 0278.

---

## AC-CR-PRD-006 — Просмотр истории и достоверное восстановление состояния

**Requirement source:** `CR-PRD-006` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Для productId запросить историю по дате/actor/source, сравнить две полные версии и восстановить read-only состояние на выбранную версию. Проверить маркировку источника и полноты reconstructed view.

**Negative test:** Запросить реконструкцию на дату, для которой отсутствует snapshot/event. Система явно указывает неполноту и не выдаёт текущую карточку за достоверное историческое состояние.

**Canonical requirement detail:**

История товара доступна по стабильному product ID с фильтрами по дате, actor и source, просмотром версий и сравнением версий. Поддерживается read-only reconstruction на дату/версию только при достаточной полноте snapshots/events; результат сообщает источник и полноту. Если данные неполны, система явно сообщает, что достоверно восстановить состояние нельзя, и не подменяет его текущей карточкой. Общий ledger остаётся журналом межсистемных событий, а не заменой product version history.
**Источники:** NEXORA-REQ-0279, 0280.

---

## AC-CR-PRD-007 — Неизменяемость audit/version storage

**Requirement source:** `CR-PRD-007` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Создать version/audit event и проверить, что его типизированный snapshot доступен для чтения и хранения; исправить ошибочное событие отдельным compensating event со ссылкой, актором и причиной.

**Negative test:** Попытаться UPDATE/DELETE существующего audit/version event через store/API/DB path. Операция блокируется ограничениями/политикой; исходная запись остаётся неизменной.

**Canonical requirement detail:**

История версий и audit events защищены от UPDATE/DELETE на уровне store и DB policy/constraints/triggers в соответствии с возможностями SQLite. Исправление ошибочного события оформляется компенсирующим событием с актором, причиной и ссылкой на исходную запись; прошлое не переписывается. Snapshot и diff хранятся в типизированном формате, не только в UI-formatted strings.
**Источники:** NEXORA-REQ-0284, 0277, 0278.

---

## AC-CR-PRD-008 — Массовые изменения и непрерывность идентичности

**Requirement source:** `CR-PRD-008` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Запустить bulk repricing/массовое обновление на выбранном наборе product IDs. Batch сохраняет точный список, отдельные before/after и итог по каждому товару; все identity/reference snapshots сохраняются.

**Negative test:** Передать в batch повторный/чужой productId, неявно расширить выборку или повторно применить batch. Сервер проверяет scope и idempotency; невыбранные товары не меняются, identity и исторические ссылки не теряются.

**Canonical requirement detail:**

Bulk repricing и другие массовые изменения оформляются как batch operation с точным списком product IDs и before/after по каждому изменённому товару. Импорт каталога не создаёт незаметный разрыв identity: сохранение, архивирование или создание новых сущностей выполняется по явной политике, связанной с CR-CSV. Исторические связи и snapshots остаются доступными.
**Источники:** NEXORA-REQ-0025, 0036, 0281, 0282, 0283.

---

## AC-CR-PRD-009 — Регрессионная проверка identity/archive/versioning

**Requirement source:** `CR-PRD-009` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Выполнить regression suite: concurrent product creation, rename/SKU change, archive/restore, snapshot immutability, FK checks, full typed diff, atomic rollback, impersonation attribution и historical reconstruction с полными fixtures. Зафиксировать результаты каждого теста.

**Negative test:** Выполнить сценарии duplicate SKU, archive при ненулевых buckets/open transfer, orphan FK, неполная история и failed audit write. Каждый запрещённый случай даёт ожидаемую ошибку и отсутствие частичной записи; CSV update_prices/replace_all проверяется на identity continuity.

**Canonical requirement detail:**

Acceptance suite должна покрывать rename/SKU change, duplicate SKU conflict, archive при stock/reserve/transit/open transfers, restore, immutable document snapshots, orphan-FK prevention, concurrent product ID creation, полный typed diff, atomic rollback, impersonation attribution и historical reconstruction при полной/неполной истории. CSV update_prices/replace_all тестируется на непрерывность identity в CR-CSV crosswalk.
**Источники:** NEXORA-REQ-0036, 0275, 0286.

---

## AC-CR-PRD-010 — Производительность и детерминированный порядок дерева каталога

**Requirement source:** `CR-PRD-010` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** На фиксированном каталожном fixture с документированными числами категорий/подкатегорий/товаров измерить построение и рендеринг дерева; сравнить порядок элементов с source order и зафиксировать времена.

**Negative test:** Изменить структуру индексации/объём данных и повторить тест. Порядок категорий, подкатегорий и товаров остаётся детерминированным; согласованный performance budget не превышен. Конкретный объём и бюджет берутся из утверждённых NS-181/NS-184, не придумываются в тесте.

**Canonical requirement detail:**

Построение и отображение иерархии каталога должно сохранять исходный порядок категорий, подкатегорий и товаров независимо от выбранной структуры индексации. Алгоритм должен масштабироваться на согласованном репрезентативном объёме каталога; приёмка фиксирует размер набора, время построения/рендеринга и отсутствие регрессии порядка. Keyed Maps или иная структура данных являются деталями реализации, а не обязательным способом.
**Источники:** NEXORA-REQ-0033 (NS-070).
**Связи:** product identity/lifecycle — CR-PRD; общий runtime/release budget — CR-OPS.

---

## AC-CR-PRD-012 — Сохранение классификации товара при редактировании

**Requirement source:** `CR-PRD-012` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Открыть существующий товар с category и subgroup, изменить несвязанное поле, сохранить и повторно открыть. Проверить, что category/subgroup сохранены в UI state, request payload и persistence без изменения.

**Negative test:** Передать несовместимую пару category/subgroup либо payload без subgroup при семантике preserve. Сервер отклоняет или требует явный выбор; не происходит молчаливого обнуления/замены классификации.

**Canonical requirement detail:**

Редактирование карточки товара должно сохранять идентичность и иерархическую классификацию товара, включая category и subgroup. Загрузка существующей карточки в форму, изменение несвязанных полей, сохранение и повторное открытие должны обеспечивать round-trip без потери, обнуления или неявной замены subgroup. Если выбранная категория несовместима с текущей подкатегорией, система должна запросить явный допустимый выбор или отклонить сохранение; молчаливое удаление значения запрещено. Проверка охватывает UI form state, request payload, серверную валидацию и persistence.
**Источник:** NEXORA-REQ-0477 (NS-503).
**Связи:** product identity — CR-PRD-001; catalog classification/import boundaries — CR-CSV; требование не относится к quote editor и не дублирует CR-PRD-010 (порядок/производительность дерева каталога) или CR-PRD-011 (серверная пагинация).
## 13. Решения владельца, открытые для CR-PRD
1. Утвердить состояния товара: active, archived и, если нужно, отдельное «не продаётся, но участвует в складском учёте».
2. Утвердить условия архивирования при ненулевых остатках, резервах, транзите и открытых документах.
3. Утвердить, какие поля входят в обязательный immutable snapshot каждого типа документа.
4. Утвердить срок/политику хранения истории и допустимость технической архивации старых audit payloads без потери доказательной целостности.
5. Утвердить роли, которым доступны просмотр истории, восстановление товара и исправления через compensating events.
6. Утвердить, входит ли полноценный version history UI и historical reconstruction в MVP или остаётся последующим этапом.
## 14. Implementation status CR-PRD
Отдельный адресный crosswalk CR-PRD по коду и тестам в рамках этого шага не выполнялся. Требования имеют статус **NOT VERIFIED**. Наличие product ID, archive flag или общих audit logs само по себе не доказывает выполнение атомарной version history, полного typed snapshot, запрета hard delete, restore semantics или historical reconstruction. Тесты не запускались.
CR-PRD — рабочая каноническая семья, не утверждённая часть Master Specification. Исходные аудиты и source inventory не изменялись.
## 15. Семья CR-FIN — денежная точность, валюты, FX, скидки и налоги
Граница семьи: точное представление и расчёт денежных значений, валютная модель, применённый FX, налоговая/скидочная политика и неизменяемый финансовый snapshot коммерческого документа. Сущность КП, lifecycle редактора, продавцы/контрагенты и права на документы относятся к отдельной quote/ACL семье; общая идентичность товара — CR-PRD; количественные складские операции — CR-STK. Неопределённые налоговые и коммерческие правила не выводятся из технических предположений.

---

## AC-CR-FIN-001 — Разделённая валютная модель

**Requirement source:** `CR-FIN-001` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Создать тестовый документ с каталоговой валютой A, валютой строки B и валютой документа C на поддерживаемых комбинациях из утверждённой конфигурации. Проверить явное направление FX, базу, отображение исходной/целевой суммы и валютные коды в API и сохранённой ревизии.

**Negative test:** Передать сумму без currency code, неразрешённую пару или применить курс в обратном направлении. Сервер отклоняет неоднозначную комбинацию; UI, API и persistence не трактуют одно число как суммы разных валют.

**Canonical requirement detail:**

Различать валюту каталожной цены, валюту отдельной строки и валюту документа. Для каждой допустимой комбинации определить направление конвертации, базовую валюту, правила пересчёта и отображения. Не допускать неявного смешения сумм в разных валютах и неоднозначной интерпретации цены.
**Источники:** NEXORA-REQ-0386, 0470.

---

## AC-CR-FIN-002 — Точная decimal-safe арифметика и хранение

**Requirement source:** `CR-FIN-002` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Рассчитать fixture с дробными unit prices, quantity и скидкой, большими значениями и точностью из currency/quantity policy. Сверить exact persisted decimal/minor units и вычисленные line/document totals до и после повторного чтения, экспорта и PDF.

**Negative test:** Подать NaN, Infinity, переполнение, лишнюю точность или сумму, не представимую по утверждённой scale. Валидация отклоняет запрос до сохранения; форматирование локали не меняет хранимое значение, SQLite REAL/JS float не используется как единственный источник итога.

**Canonical requirement detail:**

Денежные значения и промежуточные вычисления должны использовать точное decimal-представление либо целые minor units там, где это совместимо с требуемой точностью. JavaScript floating point и SQLite REAL не могут быть единственным источником истины для финансовых итогов. Точность unit price, quantity, discount, tax, line totals и document totals задаётся явно; форматирование UI/PDF не изменяет сохранённые значения.
**Источники:** NEXORA-REQ-0290, 0391, 0392, 0396, 0471.

---

## AC-CR-FIN-003 — Единая политика округления и порядок вычислений

**Requirement source:** `CR-FIN-003` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** На наборе golden vectors выполнить порядок unit price → line discount → document discount allocation → tax → line/document totals согласно утверждённой политике. Проверить tie cases, промежуточную точность, одинаковые результаты API, повторного открытия, экспорта и PDF.

**Negative test:** Передать альтернативный rounding mode/scale из клиента или сравнить два endpoint, использующих разные правила. Сервер применяет только зафиксированную версию политики; locale/browser не меняет расчёт, произвольное промежуточное округление выявляется тестом.

**Canonical requirement detail:**

Утвердить precision/scale по валютам и отдельным величинам, порядок применения скидок и налогов, точку округления unit/line/tax/document totals и метод округления (например, half-up или half-even). Все серверные расчёты, повторное открытие документа, экспорт и печатные представления используют одну зафиксированную политику. Нельзя округлять промежуточные значения произвольно или зависеть от локали интерфейса.
**Источники:** NEXORA-REQ-0290, 0392, 0393, 0396, 0471, 0479.

---

## AC-CR-FIN-004 — Неизменяемый FX snapshot на версию документа

**Requirement source:** `CR-FIN-004` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Зафиксировать quote revision с FX pair/direction, base и applied rate, source, rate timestamp, captured_at, override/markup и policy version. Обновить FX feed и каталог; повторно открыть revision и сравнить byte-for-byte финансовые snapshot fields.

**Negative test:** Попытаться пересчитать выпущенную revision по текущему FX, изменить applied rate или удалить source metadata. Историческая revision остаётся неизменной; корректировка оформляется новой revision, а не update старой.

**Canonical requirement detail:**

Для каждой подготовленной/выпущенной ревизии сохранять валютную пару и направление, базовый и фактически применённый курс, источник, дату курса, время фиксации, manual override, markup и применённую политику. Повторное открытие исторического документа не обращается к текущему курсу и не пересчитывает сохранённые суммы. Изменение курса или каталога не меняет существующую ревизию.
**Источники:** NEXORA-REQ-0289, 0387, 0394, 0470, 0475.

---

## AC-CR-FIN-005 — FX lifecycle, актуальность и история

**Requirement source:** `CR-FIN-005` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Выполнить успешное автоматическое обновление, затем имитировать source timeout и stale rate. Проверить last_success, source/rate timestamps, error state, stale/fallback marker, paginated full history и export completeness; обычный GET не инициирует refresh.

**Negative test:** Попытаться выдать последний успешный курс за свежий, обойти server-side cooldown или вызвать принудительный refresh без разрешения. API сохраняет stale status, rate limit/permission enforcement блокирует вызов и не затирает последний успешный курс.

**Canonical requirement detail:**

Для автоматического и ручного обновления курса сохранять last successful update, source, rate date/time, actor/source context, ошибки и состояние stale/fallback. Последний успешный курс нельзя выдавать за свежий; fallback должен быть явно помечен. История курса поддерживает полный просмотр, пагинацию и экспорт без скрытого truncation. Обычное чтение сохранённого курса не должно запускать внешний refresh; принудительное обновление ограничивается permission и server-side cooldown/rate limit.
**Источники:** NEXORA-REQ-0292, 0041, 0042, 0043, 0045, 0388.

---

## AC-CR-FIN-006 — Контроль применения и утверждения FX

**Requirement source:** `CR-FIN-006` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Уполномоченный пользователь задаёт допустимый manual override/markup с reason; система сохраняет source rate и applied rate раздельно, actor/time, validity и approval. Применение к документу соответствует активной политике и журналируется.

**Negative test:** Менеджер без разрешения меняет курс, override вне диапазона/срока или применяет stale rate при запрете. Сервер отклоняет действие; нельзя скрыть override под автоматическим курсом или менять ранее сохранённую revision.

**Canonical requirement detail:**

Определить полномочия на изменение/утверждение курса для коммерческого документа, срок его применимости и поведение при stale или недоступном источнике. Ручной override и markup должны быть явными, валидируемыми и аудируемыми; исходный и применённый курс сохраняются раздельно. Не подменять бизнес-решение о допустимом сроке действия техническим default.
**Источники:** NEXORA-REQ-0388, 0387, 0289.

---

## AC-CR-FIN-007 — Явная налоговая модель

**Requirement source:** `CR-FIN-007` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Использовать только тестовую tax policy fixture, помеченную как утверждённая для сценария: tax treatment, rate, inclusive/exclusive и exemption. Проверить line/document net/tax/gross и неизменяемое сохранение применённой политики в revision.

**Negative test:** Попытаться применить отсутствующую/неутверждённую ставку или поменять налоговую настройку после выпуска. До утверждения политики продуктом система не подставляет предполагаемую ставку/режим; исторический snapshot не пересчитывается.

**Canonical requirement detail:**

Налоговый режим, ставка, включение/исключение налога из цены, освобождения и способ отображения задаются по утверждённой политике продавца/документа. Система сохраняет применённые tax treatment и ставки в snapshot каждой выпущенной ревизии. До решения владельца продукта нельзя предполагать конкретный режим НДС, ставки или включение налога в цену.
**Источники:** NEXORA-REQ-0390, 0394, 0473.

---

## AC-CR-FIN-008 — Явная модель скидок

**Requirement source:** `CR-FIN-008` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Проверить разрешённые policy fixture типы скидки: percentage/fixed, line/document scope, base, order, allocation, limits and override permissions. Сверить исходный параметр, распределение по строкам и итог с golden vectors.

**Negative test:** Подать скидку выше лимита, отрицательную/невалидную сумму, неподдерживаемую комбинацию или override от неуполномоченной роли. Сервер отклоняет её без частичного сохранения; сумма документной скидки не теряется и не применяется дважды.

**Canonical requirement detail:**

Поддерживаемые типы скидки (процент/фиксированная сумма), область применения (строка/документ), база и последовательность вычисления, распределение документной скидки по строкам, лимиты и права на override должны быть определены явно. Расчёт должен быть воспроизводимым и сохранять исходные параметры скидки и результат по каждой строке/документу.
**Источники:** NEXORA-REQ-0390, 0472, 0394.

---

## AC-CR-FIN-009 — Полный неизменяемый финансовый snapshot

**Requirement source:** `CR-FIN-009` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Выпустить quote revision и проверить snapshot всех строк: quantity/UOM, unit price, price tier/source/override, currency, FX metadata, discounts, tax treatment, line net/tax/gross, charges and document totals. Изменить product, price, FX, tax and discount config; повторное открытие показывает исходный snapshot.

**Negative test:** Попытаться обновить финансовые поля исторической revision напрямую или сформировать документ из текущих карточек вместо сохранённых значений. API запрещает mutation; исправление создаёт новую revision с отдельной историей.

**Canonical requirement detail:**

Каждая подготовленная/выпущенная ревизия коммерческого документа сохраняет точные значения quantity и UOM, unit price, price tier/source/override, currency, FX metadata, discount, tax treatment, net/tax/gross по строкам, дополнительные начисления и итоги документа. Снимок не зависит от последующих изменений карточки товара, каталожной цены, курса, налоговой настройки или скидочной политики. Исправление оформляется новой ревизией по quote workflow.
**Источники:** NEXORA-REQ-0291, 0387, 0394, 0465, 0470, 0475.

---

## AC-CR-FIN-010 — Регрессионная матрица финансовых расчётов

**Requirement source:** `CR-FIN-010` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Запустить parameterized regression suite на fractional prices/quantities, max values, rounding ties, line/document discounts, approved tax fixtures, FX direction/stale/fallback/override, historical reopen, locale variants, rollback and idempotent save/issue. Сохранить expected/actual evidence для каждого vector.

**Negative test:** Для каждого набора повторить граничные и некорректные входы, отключить FX source, изменить каталог после issue и повторить confirm. Проверить единый отказ/rollback, отсутствие двойного выпуска и неизменность ранее выпущенных сумм.

**Canonical requirement detail:**

Acceptance tests покрывают дробные цены и допустимую точность quantity, большие суммы и границы диапазонов, tie cases округления, скидки строки/документа, налоги и смешанные ставки после утверждения политики, валютные пары и FX direction, stale/fallback/override, повторное открытие исторической ревизии, изменение каталога/FX после выпуска, точное хранение и независимость от локализованного форматирования. Проверяются rollback и идемпотентность сохранения/выпуска документа.
**Источники:** NEXORA-REQ-0395, 0479, 0396.
## 16. Решения владельца, открытые для CR-FIN
1. Утвердить базовую валюту каталога и допустимые валюты строк/документов (в исторических требованиях фигурируют USD/RUB, но это не заменяет окончательного решения).
2. Утвердить precision/scale для каждой валюты, цены единицы, скидок, промежуточных вычислений и итогов.
3. Утвердить метод и точки округления, включая распределение документной скидки и налога по строкам.
4. Утвердить FX source, направление, период применимости, допустимый stale age, fallback, manual override, markup и полномочия на подтверждение.
5. Утвердить налоговую политику по продавцам: режим, ставки, включение налога в цену, освобождения и отображение.
6. Утвердить типы/пределы скидок, последовательность применения и роли, которым разрешён override.
7. Утвердить, какие финансовые поля и курсовая история доступны каждой роли и в экспорте.
8. Утвердить, какие точные финансовые значения и метаданные обязательны в каждой сохраняемой/выпущенной ревизии КП.
## 17. Implementation status CR-FIN
Адресный code/test crosswalk CR-FIN в рамках настоящего шага не выполнялся. Все требования имеют статус **NOT VERIFIED**. Нельзя считать наличие FX display, цены в карточке или арифметики в UI доказательством точного финансового хранения, единой политики округления, исторического FX snapshot или неизменяемого финансового снимка документа. Тесты не запускались.
CR-FIN — рабочая каноническая семья, не утверждённая часть Master Technical Specification. Источники и исторические аудиты сохранены без изменений.
## 18. Семья CR-QTE — доменная модель КП, редактор и жизненный цикл
Граница семьи: самостоятельная сущность коммерческого предложения, продавцы/контрагенты, структурированные строки, сохранение draft, нумерация, версии и серверный lifecycle. Денежная точность, валюты, FX, скидки и налоги относятся к CR-FIN; неизменяемые snapshots товара и общая история карточки — к CR-PRD; разрешения ролей и доступ к чужим документам должны быть дополнительно сведены в отдельную ACL-семью; генерация и хранение файлов — отдельная документная семья. Резерв из КП остаётся отдельным явным действием и не является побочным эффектом редактирования/выпуска.

---

## AC-CR-QTE-001 — Самостоятельная доменная модель коммерческого предложения

**Requirement source:** `CR-QTE-001` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Создать quote через API с header, несколькими lines, продавцом, покупателем, ответственным, датами, сроком, условиями; получить его по устойчивому ID и проверить отдельные records, versions/events и ссылки.

**Negative test:** Попытаться представить quote только как reservation comment, ledger row или набор файлов; создать line без quote/header либо quote без устойчивого ID. Серверная доменная модель отклоняет несвязанные/неполные сущности.

**Canonical requirement detail:**

КП должно быть отдельной бизнес-сущностью с устойчивым ID, header, lines, versions/events и серверными API. Оно не является комментарием к резерву, записью ledger или набором несвязанных файлов. Header хранит продавца, покупателя, ответственного менеджера, статус, даты, срок действия, условия и комментарии; строки имеют собственные устойчивые идентификаторы и структурированные ссылки/значения.
**Источники:** NEXORA-REQ-0084, 0302, 0464, 0465.

---

## AC-CR-QTE-002 — Справочник организаций-продавцов

**Requirement source:** `CR-QTE-002` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Director создаёт две seller entities с разными IDs/requisites/status/brand assets; выбрать одну в draft и зафиксировать seller snapshot. Изменение карточки продавца не меняет сохранённый snapshot; проверяется доступность по утверждённой manager allowlist.

**Negative test:** Попытаться создать вторую организацию через singleton company profile, изменить реквизиты без права или выбрать неразрешённого продавца. Сервер отклоняет действие и не подменяет seller identity в quote.

**Canonical requirement detail:**

Поддерживать несколько организаций-продавцов (юридические лица/ИП) с устойчивыми ID, реквизитами, статусом активности и связанными брендовыми активами. Справочник не подменяется singleton company profile установки. Руководитель управляет организациями; доступность каждой организации менеджерам определяется отдельной утверждённой политикой. При выборе продавца в КП фиксируется его snapshot.
**Источники:** NEXORA-REQ-0085, 0296, 0297, 0467.

---

## AC-CR-QTE-003 — Справочник контрагентов и историческая идентичность сторон

**Requirement source:** `CR-QTE-003` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Создать counterparty с устойчивым ID и валидированными реквизитами; использовать в нескольких quotes. Изменить карточку, затем открыть ранее prepared/sent revisions и проверить прежний buyer/seller snapshot и историю.

**Negative test:** Попытаться переписать реквизиты стороны в исторической revision, создать дубль по повторному submit или получить чужую историю quote. Snapshot неизменен, дубли/доступ ограничиваются серверными правилами и ACL.

**Canonical requirement detail:**

Поддерживать повторно используемые карточки контрагентов с устойчивым ID, валидируемыми реквизитами, поиском и историей КП. Изменение карточки контрагента не переписывает уже подготовленные/отправленные документы; каждая фиксируемая ревизия сохраняет snapshot покупателя и продавца с реквизитами на момент фиксации.
**Источники:** NEXORA-REQ-0086, 0298, 0299, 0468.

---

## AC-CR-QTE-004 — Структурированные строки и стабильные ссылки

**Requirement source:** `CR-QTE-004` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Добавить строку с productId, UOM code/name, quantity and product snapshot; добавить разрешённую custom line без product reference. При неоднозначном SKU выполнить ручной выбор, затем проверить стабильную ссылку после rename/SKU change.

**Negative test:** Отправить строку только с неоднозначным SKU и без productId, подменить UOM либо связать custom line с фиктивным товаром. Сервер требует явного разрешения и валидирует структурированные поля; не создаёт ложную ссылку.

**Canonical requirement detail:**

Строка КП связывается с товаром по стабильному productId, а не только по SKU; неоднозначный SKU требует явного выбора. Хранить snapshot товара и единицы измерения, включая code/name UOM. Модель должна явно поддерживать согласованный сценарий custom lines без ложной ссылки на каталог. Для строк сохраняются quantity и структурированные коммерческие поля; финансовая точность и денежные правила определяются CR-FIN.
**Источники:** NEXORA-REQ-0291, 0302, 0465, 0466, 0469, 0476.

---

## AC-CR-QTE-005 — Атомарная уникальная нумерация КП

**Requirement source:** `CR-QTE-005` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Параллельно создать/выпустить несколько quotes в одном утверждённом numbering scope. Проверить уникальные номера, формат/prefix/period/seller scope и атомарность; повтор того же operation ID возвращает прежний номер.

**Negative test:** Смоделировать collision, retry и сбой между резервированием номера и выпуском. Не возникает дубликатов и ложного issued status; поведение пропусков/резервирования соответствует утверждённой numbering policy.

**Canonical requirement detail:**

Номер документа назначается по утверждённому формату и выдаётся атомарно, с уникальным ограничением и безопасностью при параллельном создании/выпуске. Должны быть определены префикс, период, связь с продавцом и момент резервирования номера. Повторный запрос не создаёт второй документ/номер; неудачная подготовка не оставляет ложный issued/prepared статус или необъяснимую потерю последовательности.
**Источники:** NEXORA-REQ-0300, 0091.

---

## AC-CR-QTE-006 — Серверная state machine и неизменяемые ревизии

**Requirement source:** `CR-QTE-006` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Проверить разрешённые draft→prepared→sent и draft/prepared→cancelled переходы по утверждённой state machine; сохранить actor/time/reason. Изменение prepared/sent выполняется новой revision; preview/download/print не переводят документ в sent.

**Negative test:** Попытаться напрямую выставить status, изменить prepared/sent revision, отправить повторно без разрешённого перехода или отменить без обязательной причины. Сервер отклоняет переход; sent возникает только после отдельного подтверждения отправки.

**Canonical requirement detail:**

Поддержать согласованные состояния draft, prepared, sent и cancelled с явными разрешёнными переходами, проверками preconditions, actor/time и обязательными причинами там, где они нужны. Draft можно редактировать по утверждённым правилам; prepared/sent revision неизменяема. Исправление выполняется новой ревизией/документом, а не переписыванием выпущенной версии. Preview, download и print сами по себе не означают отправку; sent требует отдельного подтверждения/события отправки.
**Источники:** NEXORA-REQ-0091, 0301, 0305, 0475, 0491.

---

## AC-CR-QTE-007 — Транзакционное сохранение draft и конкурентное редактирование

**Requirement source:** `CR-QTE-007` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Сохранить header и все lines одной транзакцией; выполнить idempotent повтор save и два параллельных изменения одной версии. Проверить сохранение одного согласованного draft и явный version conflict без потери обновлений.

**Negative test:** Смоделировать ошибку вставки одной line, отправить stale version или повторить operation key с другим payload. Транзакция полностью откатывается либо возвращает conflict; orphan header/line и silent last-write-wins отсутствуют.

**Canonical requirement detail:**

Header и все строки draft сохраняются согласованно в одной транзакции. Поддержать unsaved state, optimistic version/conflict detection и idempotent save. Частично записанный header без строк или строки без документа недопустимы. Параллельное редактирование должно обнаруживать конфликт версии, а не молча перетирать изменения. Сервер повторно валидирует ссылки и обязательные поля.
**Источники:** NEXORA-REQ-0474, 0476, 0305.

---

## AC-CR-QTE-008 — Связь КП с резервом как отдельная команда

**Requirement source:** `CR-QTE-008` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Из quote revision выбрать конкретную line, productId, warehouse и quantity и отдельно вызвать create reservation. Проверить ссылку на quote/revision/line и actor context; до отдельной команды stock/reserve не меняются.

**Negative test:** Сохранить, отредактировать, preview, скачать или выпустить quote без reservation command и сверить stock ledger/buckets до/после. Попытаться создать резерв без line/warehouse/quantity или повторно — действие отсутствует/отклоняется без движения.

**Canonical requirement detail:**

Создание резерва из КП выполняется только отдельным явным действием после выбора строки, товара, склада и количества. Связь сохраняет quote ID, revision/version и line reference, а также actor/manager context. Сохранение, редактирование, preview и выпуск КП сами по себе не меняют физический stock или reserve. Жизненный цикл и количественные гарантии самого резерва регулируются CR-STK.
**Источники:** NEXORA-REQ-0090, 0116.

---

## AC-CR-QTE-009 — Документные события, аудит и регрессионная приёмка

**Requirement source:** `CR-QTE-009` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Пройти lifecycle и audit regression: draft create/edit, override reference, prepare, issue, send confirmation, cancel, reissue; проверить actor/time/before-after/revision/reason, numbering, permissions, snapshots и отсутствие stock movements.

**Negative test:** Подделать audit actor, пропустить событие, изменить историю или вызвать lifecycle/stock mutation напрямую без прав. Сервер отклоняет действие/откатывает транзакцию; quote events остаются отдельными от warehouse ledger.

**Canonical requirement detail:**

Фиксировать создание/изменение draft, price override reference, подготовку, выпуск, подтверждение отправки и отмену с actor, timestamp, before/after, revision и причиной/контекстом при необходимости. Документные события не смешивать с ledger складских движений. Acceptance tests покрывают нумерацию при конкуренции, lifecycle transitions, draft transaction rollback, version conflict, idempotency, snapshots после изменения каталога/продавца/контрагента, права, отмену/повторный выпуск и отсутствие изменения stock при редактировании/выпуске.
**Источники:** NEXORA-REQ-0093, 0300, 0301, 0474, 0478, 0479.
## 19. Решения владельца, открытые для CR-QTE
1. Утвердить формат номера КП, период/префикс, разрез по продавцу и момент присвоения номера.
2. Утвердить точные поля header, обязательность комментариев/условий и допустимые custom lines.
3. Утвердить структуру и обязательные поля карточек продавца и контрагента, включая несколько юрлиц/ИП.
4. Утвердить, какие продавцы доступны каждому менеджеру и может ли менеджер просматривать/редактировать чужие КП.
5. Утвердить точные переходы draft/prepared/sent/cancelled, возможность повторного выпуска и правила новой ревизии.
6. Утвердить, кто и каким действием подтверждает отправку, и какие channel/recipient details фиксируются.
7. Утвердить UOM catalogue и допустимую точность количества в строках; не выводить её из складской integer quantity policy без решения.
8. Утвердить, входят ли custom lines в MVP и какие ограничения к ним применяются.
9. Утвердить, входит ли quote-linked reserve action в первый MVP релиз; количественные правила при этом остаются в CR-STK.
## 20. Implementation status CR-QTE
Адресный code/test crosswalk CR-QTE в рамках настоящего шага не выполнялся. Все требования имеют статус **NOT VERIFIED**. Наличие отдельных UI-полей, текстового комментария или генерации файла не доказывает существование транзакционной модели КП, server-side lifecycle, versioning, атомарной нумерации, структурированных продавцов/контрагентов или audit trail. Тесты не запускались.
CR-QTE — рабочая каноническая семья, не утверждённая часть Master Technical Specification. Финансовая арифметика относится к CR-FIN; генерация и безопасность артефактов рассматриваются отдельно.
## 21. Семья CR-DOC — документы КП, печатные артефакты, шаблоны и фирменные активы

---

## AC-CR-DOC-001 — Согласованная структура печатного документа

**Requirement source:** `CR-DOC-001` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Печатная форма КП строится из утверждённой структуры: сведения продавца и покупателя, номер и ревизия, дата, строки, количества и единицы, финансовые итоги, коммерческие условия, срок действия и контакты. Юридически значимые формулировки, реквизиты и обязательные поля утверждаются владельцем; renderer не должен придумывать их или подменять данные установки данными продавца. Структура использует соответствующий immutable snapshot КП и согласованную финансовую модель CR-FIN.
**Источники:** NEXORA-REQ-0480, 0496, 0306, 0091.

---

## AC-CR-DOC-002 — Канонический PDF каждой подготовленной ревизии

**Requirement source:** `CR-DOC-002` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Для каждой успешно подготовленной/выпущенной ревизии сохраняется оригинальный PDF как канонический бинарный артефакт, созданный из immutable quote revision snapshot. Повторное открытие, скачивание или печать возвращают сохранённые bytes и не запускают скрытую генерацию. Изменения каталога, продавца, контрагента, FX, шаблона или брендинга не переписывают ранее созданный документ; исправление оформляется новой ревизией по CR-QTE.
**Источники:** NEXORA-REQ-0482, 0494, 0495, 0520, 0087, 0088, 0091.

---

## AC-CR-DOC-003 — Целостность и метаданные артефакта

**Requirement source:** `CR-DOC-003` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Для каждого бинарного документа сохраняются SHA-256, MIME type, byte size, время и актёр генерации, quote/revision ID, template version, renderer version и необходимые параметры воспроизводимости. Перед выдачей/восстановлением выполняется проверка checksum и соответствия метаданных; повреждённый или подменённый файл не выдаётся как достоверный артефакт. Hash не заменяет авторизацию и не является электронной подписью.
**Источники:** NEXORA-REQ-0483, 0506, 0091.

---

## AC-CR-DOC-004 — Неизменяемые версии шаблонов и публикация

**Requirement source:** `CR-DOC-004` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Шаблон имеет устойчивый ID и неизменяемые версии с состояниями draft/published/retired. Опубликованная версия не редактируется; изменение создаёт новую версию. Публикация требует preview, validation и явного разрешённого действия. Для каждой организации-продавца задаётся отдельный default template; смена назначения влияет только на новые документы. Уже созданная ревизия сохраняет точный template version ID.
**Источники:** NEXORA-REQ-0484, 0497, 0513, 0514, 0515, 0520.

---

## AC-CR-DOC-005 — Детерминированный renderer, локаль и пагинация

**Requirement source:** `CR-DOC-005` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Генерация фиксирует renderer/build version, template version, calculation version, locale, timezone, валютные и форматные параметры. Кириллические шрифты должны корректно встраиваться; форматирование дат, чисел и валют не зависит от текущих настроек среды после выпуска. Макет A4 поддерживает многостраничные таблицы, повтор заголовков, перенос длинного текста, нумерацию страниц и размещение итогов/подписей без обрезания. Повторный рендер из того же snapshot и тех же версий должен давать воспроизводимый результат в пределах утверждённой политики.
**Источники:** NEXORA-REQ-0488, 0489, 0497, 0498.

---

## AC-CR-DOC-006 — Привязка брендинга и неизменяемые версии активов

**Requirement source:** `CR-DOC-006` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Логотип, графическая подпись и изображение печати принадлежат конкретной организации-продавцу и не подменяются брендингом NEXORA или другой организации. Использованный в документе asset фиксируется по устойчивому ID и immutable version/checksum. Обновление создаёт новую версию; архивирование исключает актив из новых документов, но сохраняет его для исторических ревизий и восстановления. Документ сохраняет ссылки на точные версии активов.
**Источники:** NEXORA-REQ-0481, 0487, 0503, 0516, 0517, 0520, 0307, 0085.

---

## AC-CR-DOC-007 — Безопасная загрузка графических активов

**Requirement source:** `CR-DOC-007` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Загрузка логотипов, подписей и печатей проверяет фактическую сигнатуру файла, допустимый MIME/формат, размер, разрешение и габариты изображения. Используются безопасные серверные имена; запрещено доверять пользовательскому имени, расширению или заявленному MIME как единственному основанию проверки. Для каждой версии сохраняются checksum и аудит загрузки/изменения. Бинарные данные и секреты не включаются в обычный audit diff.
**Источники:** NEXORA-REQ-0487, 0502, 0516, 0519, 0307.

---

## AC-CR-DOC-008 — Производные DOCX и XLSX из единой модели

**Requirement source:** `CR-DOC-008` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

DOCX и XLSX являются опциональными производными конкретной ревизии, а не самостоятельным источником истины и не заменой канонического PDF. Все форматы используют один immutable snapshot и одну calculation model. В XLSX фиксированные значения и итоги должны совпадать с документом; формулы, пересчитываемые внешним редактором, не меняют финансовые данные КП. Повторный экспорт явно привязан к той же ревизии и не переписывает оригинальный PDF.
**Источники:** NEXORA-REQ-0485, 0486, 0499, 0500, 0507, 0306.

---

## AC-CR-DOC-009 — Приватное хранение и серверная авторизация артефактов

**Requirement source:** `CR-DOC-009` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Документы, шаблоны и фирменные активы хранятся вне публичного web root и не раскрывают физические storage paths или публичные постоянные URL. Сервер проверяет доступ к конкретному КП, ревизии, шаблону и активу при каждом list/preview/download/print/re-export запросе. Проверка только на UI недостаточна. Авторизация учитывает record-level ACL и доступ к seller organization; точная ролевая матрица консолидируется отдельно в CR-ACL.
**Источники:** NEXORA-REQ-0490, 0501, 0504, 0512, 0518, 0308.

---

## AC-CR-DOC-010 — Атомарная подготовка документа и артефакта

**Requirement source:** `CR-DOC-010` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Подготовка/выпуск КП и сохранение обязательного канонического PDF должны иметь согласованный результат. Сбой renderer, файлового хранилища или записи метаданных не оставляет ложный prepared/issued статус, документ без обязательного артефакта или частично опубликованный файл. Используется staged write с проверкой целостности и атомарной фиксацией статуса/ссылки; повтор команды безопасен и не создаёт дубликатов. Правила номера и бизнес-lifecycle остаются в CR-QTE.
**Источники:** NEXORA-REQ-0492, 0505, 0300, 0308.

---

## AC-CR-DOC-011 — Разделение preview/download и факта отправки

**Requirement source:** `CR-DOC-011` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Preview, download и print являются операциями доступа к артефакту и сами по себе не меняют статус КП на sent. Отправка фиксируется отдельным явным действием/событием с actor, временем, каналом и получателем; документный файл может быть скачан без утверждения, что он был отправлен. События доступа и события отправки различаются в аудите.
**Источники:** NEXORA-REQ-0491, 0091, 0301.

---

## AC-CR-DOC-012 — Версионность, аудит и конкурентные изменения настроек

**Requirement source:** `CR-DOC-012` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Изменения шаблонов, активов и настроек их привязки фиксируют actor, impersonatedBy при наличии, время, entity/version ID и безопасный diff. Параллельное изменение seller/template/asset обнаруживает version conflict и требует повторного чтения/согласования вместо молчаливой перезаписи. Подготовленная ревизия сохраняет seller/template/renderer/asset version references; изменение текущих справочников не меняет историю. Управление самим seller registry относится к CR-QTE, общая матрица ролей — к CR-ACL.
**Источники:** NEXORA-REQ-0519, 0520, 0521, 0503, 0516.

---

## AC-CR-DOC-013 — Согласованное резервное копирование и восстановление файлов

**Requirement source:** `CR-DOC-013` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Backup/restore должен согласованно сохранять бинарные документы и активы, их метаданные, версии, checksum и ссылки на ревизии/шаблоны. После восстановления выполняется проверка целостности и ссылочной согласованности; отсутствие или повреждение файла выявляется как диагностируемая ошибка, а не маскируется успешной выдачей. Общая политика backup, retention и disaster recovery относится к CR-OPS; здесь фиксируется обязательная согласованность документных данных и бинарных объектов.
**Источники:** NEXORA-REQ-0522, 0308.

---

## AC-CR-DOC-014 — Регрессионная приёмка генерации и хранения

**Requirement source:** `CR-DOC-014` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Набор тестов покрывает golden outputs, кириллицу, длинные значения, пагинацию, валюты и согласованность totals между форматами, snapshot isolation, immutable template/asset versions, checksum, upload validation, private storage, ACL, повторное скачивание без регенерации, failed-render rollback, backup/restore и отсутствие ложного sent status при download. Проверки должны включать ошибки и восстановление, а не только успешную генерацию.
**Источники:** NEXORA-REQ-0493, 0508, 0306, 0307, 0308.
## 22. Границы CR-DOC и открытые решения
CR-DOC охватывает печатные артефакты КП, версии шаблонов, renderer, seller branding assets, файловое хранение, авторизацию доступа к артефактам, целостность и воспроизводимость. Не дублируются:
- сущность КП, нумерация и lifecycle — CR-QTE;
- seller/counterparty registry и их бизнес-реквизиты — CR-QTE;
- денежные расчёты, FX, налоги, скидки и округление — CR-FIN;
- общая ролевая матрица и права на записи — отдельная CR-ACL;
- общая backup/restore и эксплуатационная политика — отдельная CR-OPS;
- складские движения и резервы — CR-STK.
Открытые решения владельца до Master Specification:
1. Утвердить состав и юридически значимые формулировки печатной формы, обязательные реквизиты и условия.
2. Утвердить, какие форматы входят в MVP: обязательный PDF и необходимость DOCX/XLSX.
3. Утвердить базовый шаблон, доступные настройки и порядок публикации/назначения шаблона продавцу.
4. Утвердить допустимые форматы/размеры/разрешения логотипов, подписей и печатей, а также правила хранения/retention.
5. Утвердить, требуется ли воспроизводимость бинарных bytes или визуально-логическая эквивалентность при повторной генерации; в любом случае сохранённый canonical PDF не перегенерируется при скачивании.
6. Утвердить, какие события preview/download/print журналируются и срок хранения событий доступа.
7. Подтвердить, что графические подписи/печати являются только изображениями и не считаются квалифицированной электронной подписью.
## 23. Implementation status CR-DOC
Адресный code/test crosswalk CR-DOC не выполнялся. Все требования имеют статус **NOT VERIFIED**. Наличие общего экспорта или графического файла само по себе не доказывает сохранение immutable PDF, версионность renderer/template/assets, приватное хранение, ACL, атомарную подготовку или согласованное восстановление. Тесты не запускались; код и пользовательские данные не изменялись.
## 24. Семья CR-ACL — роли, владение, изоляция данных и impersonation
Граница семьи: общие правила авторизации и владения коммерческими данными, включая серверную проверку прав, seller allowlist, минимизацию данных, attribution и impersonation. Конкретный доступ к бинарным файлам/ревизиям реализуется совместно с CR-DOC, но общий принцип ACL и субъектов доступа определяется здесь. Реестр КП и его UX/поиск остаются отдельной CR-REG.

---

## AC-CR-ACL-001 — Стабильная идентичность субъекта и владение записью

**Requirement source:** `CR-ACL-001` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Для каждой коммерческой записи хранить стабильные member IDs автора и текущего ответственного менеджера отдельно. Отображаемые имена, email и изменяемые атрибуты не являются ACL ключами. Передача ответственности — самостоятельная операция; исторический автор не переписывается.
**Источники:** NEXORA-REQ-0438, 0439.

---

## AC-CR-ACL-002 — Серверная авторизация на каждом действии

**Requirement source:** `CR-ACL-002` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Все read/write/list/prepare/send/cancel/assign/download/export endpoints проверяют права на сервере для конкретного пользователя, роли, записи и действия. Скрытие кнопок на клиенте не является защитой. Запрещены IDOR, доступ по угадываемому ID и обход ACL через альтернативные маршруты.
**Источники:** NEXORA-REQ-0440, 0448, 0462.

---

## AC-CR-ACL-003 — Изоляция менеджеров по умолчанию

**Requirement source:** `CR-ACL-003` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Менеджер по умолчанию получает доступ только к созданным им или назначенным ему документам и связанным данным. Общий доступ к чужому портфелю включается только отдельным утверждённым правилом/разрешением. Проверка охватывает карточку, историю, суммы, статусы, вложения, поиск и агрегаты.
**Источники:** NEXORA-REQ-0441, 0462.

---

## AC-CR-ACL-004 — Руководительский надзор и делегирование

**Requirement source:** `CR-ACL-004` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Руководитель имеет полный предусмотренный продуктом обзор, может управлять назначениями, seller registry и разрешёнными исключениями доступа. Действия над чужими документами должны оставаться атрибутированными фактическому руководителю, а не автору исходной записи.
**Источники:** NEXORA-REQ-0442, 0445.

---

## AC-CR-ACL-005 — Ограничение организаций-продавцов для менеджера

**Requirement source:** `CR-ACL-005` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Доступ менеджера к конкретной организации-продавцу проверяется сервером при создании, редактировании и выпуске КП. Изменение allowlist доступно только уполномоченной роли и журналируется. Состав seller allowlist и исключения требуют бизнес-утверждения.
**Источники:** NEXORA-REQ-0443.

---

## AC-CR-ACL-006 — Минимизация данных контрагентов

**Requirement source:** `CR-ACL-006` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Справочник контрагентов и история взаимодействий не раскрывают менеджеру чужую клиентскую историю без разрешения. Поиск, автодополнение, история КП, карточки и экспорт применяют тот же scope ACL; нельзя раскрывать факт существования скрытой записи через totals/facets/errors.
**Источники:** NEXORA-REQ-0444.

---

## AC-CR-ACL-007 — Минимальные складские права

**Requirement source:** `CR-ACL-007` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Кладовщик получает только минимальные данные, необходимые для исполнения связанного резерва/складской операции. Коммерческие цены, скидки, маржа и лишние реквизиты контрагента скрыты, если они не нужны для его функции. Проверка выполняется на уровне DTO/API, а не только интерфейса.
**Источники:** NEXORA-REQ-0449.

---

## AC-CR-ACL-008 — Достоверная атрибуция действий

**Requirement source:** `CR-ACL-008` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Каждое значимое коммерческое событие сохраняет stable effective actor member ID, snapshot роли, действие и время. При административном impersonation отдельно сохраняются acting admin ID и effective employee ID. Отображаемые имена — только исторические подписи, не идентификаторы полномочий.
**Источники:** NEXORA-REQ-0040, 0045, 0445, 0446.

---

## AC-CR-ACL-009 — Безопасный impersonation

**Requirement source:** `CR-ACL-009` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Impersonation не расширяет права до прав администратора: запросы исполняются в effective employee scope, при этом acting admin сохраняется в аудите. Выход из impersonation требует повторной аутентификации руководителя либо отдельного короткоживущего защищённого return grant. Не допускается сохранение неограниченной admin session в impersonated context.
**Источники:** NEXORA-REQ-0040, 0446, 0447.

---

## AC-CR-ACL-010 — Доступ к ревизиям и артефактам

**Requirement source:** `CR-ACL-010` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Права проверяются на конкретную quote revision и каждый связанный файл при preview/download/export. Артефакты не публикуются по постоянным публичным URL; временные ссылки, если применяются, должны быть ограничены по времени и scope. Детали хранения и целостности остаются в CR-DOC.
**Источники:** NEXORA-REQ-0448.

---

## AC-CR-ACL-011 — Offboarding и передача портфеля

**Requirement source:** `CR-ACL-011` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Отключение сотрудника не удаляет документы и не меняет исторического автора. Передача назначенных документов другому сотруднику выполняется атомарно, с проверкой полномочий и неизменяемым audit event; необходимо определить поведение для неподтверждённых/активных задач.
**Источники:** NEXORA-REQ-0450.

---

## AC-CR-ACL-012 — Регрессионная матрица ACL

**Requirement source:** `CR-ACL-012` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Тесты покрывают IDOR по всем маршрутам, manager A/B isolation, seller allowlist, counterparty history, revision/artifact access, least privilege кладовщика, disabled user, reassignment, impersonation attribution/exit и попытки повышения прав. Проверяются list/search/export/aggregates и прямые API вызовы, а не только UI.
**Источники:** NEXORA-REQ-0451.
## 25. Решения владельца, открытые для CR-ACL
1. Подтвердить правило владения КП: автор, назначенный менеджер или оба субъекта имеют доступ; уточнить поведение после reassignment.
2. Решить, нужен ли менеджерам доступ к чужим КП по общему разрешению или только по явному назначению.
3. Утвердить seller allowlist: кто назначает продавцов менеджерам и может ли один менеджер работать с несколькими продавцами.
4. Определить scope руководительского доступа и какие исключения могут делегироваться.
5. Утвердить минимальный набор данных КП/контрагента, доступный кладовщику для исполнения резерва.
6. Выбрать безопасный механизм выхода из impersonation и срок/ограничения return grant, если он используется.
7. Определить процесс reassignment при увольнении/блокировке сотрудника и обработку активных документов.
8. Утвердить журналируемые действия, срок хранения и доступ к audit trail.
## 26. Implementation status CR-ACL
Адресный code/test crosswalk CR-ACL не выполнялся. Все требования имеют статус **NOT VERIFIED**. Наличие UI ролей или отдельных проверок маршрутов не доказывает сквозную серверную изоляцию всех операций, файлов, агрегатов и поисковых поверхностей. Тесты не запускались. CR-ACL — рабочая каноническая семья, не утверждённая часть Master Technical Specification.
## 27. Семья CR-REG — реестр КП, поиск, фильтрация и рабочие показатели
CR-REG описывает пользовательский и серверный read-model реестра коммерческих предложений. Она зависит от доменной модели и lifecycle CR-QTE, а все выдаваемые записи, строки, фильтры, facets и агрегаты обязаны соблюдать серверные правила CR-ACL. Финансовые суммы и валютные группы согласуются с CR-FIN. Семья не дублирует создание/редактирование КП (CR-QTE), общую авторизацию (CR-ACL) или документные файлы (CR-DOC).

---

## AC-CR-REG-001 — Отдельный реестр КП и scope выдачи

**Requirement source:** `CR-REG-001` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Предусмотреть отдельный реестр КП с представлениями и объёмом данных для менеджера и руководителя. Scope определяется серверной авторизацией CR-ACL до выполнения поиска, подсчётов, фильтрации и агрегаций. Клиент не может расширить scope параметрами запроса.
**Источники:** NEXORA-REQ-0452.

---

## AC-CR-REG-002 — Компактная модель строки списка

**Requirement source:** `CR-REG-002` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Для списка использовать компактный QuoteListItem DTO с полями, необходимыми для строки/карточки реестра. Не возвращать полную quote entity, все ревизии, бинарные данные артефактов или ненужные большие вложенные структуры. Детали загружаются отдельным авторизованным запросом.
**Источники:** NEXORA-REQ-0453.

---

## AC-CR-REG-003 — Серверный поиск

**Requirement source:** `CR-REG-003` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Поддержать точный поиск по номеру КП и текстовый поиск по утверждённым полям. Поиск выполняется на сервере только внутри ACL scope пользователя; скрытые записи не должны влиять на выдаваемые результаты, подсказки, facets или сообщения об ошибках.
**Источники:** NEXORA-REQ-0454, 0462.

---

## AC-CR-REG-004 — Фильтры реестра

**Requirement source:** `CR-REG-004` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Предусмотреть фильтрацию по статусу, диапазону дат, менеджеру, организации-продавцу, контрагенту, валюте и наличию активного резерва. Доступность фильтров и значений определяется ролью и ACL; окончательный состав, значения по умолчанию и сочетания фильтров фиксируются в Master Specification.
**Источники:** NEXORA-REQ-0455.

---

## AC-CR-REG-005 — Стабильная пагинация и сортировка

**Requirement source:** `CR-REG-005` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Ограничить размер страницы серверным max cap. Разрешать сортировку только по allowlist полей. Сортировка должна иметь стабильный tie-breaker, чтобы записи с одинаковым основным значением не прыгали между страницами. Оценить cursor pagination при конкурентном добавлении/изменении записей; выбранный контракт закрепить в API и UX.
**Источники:** NEXORA-REQ-0456.

---

## AC-CR-REG-006 — ACL-scoped totals и facets

**Requirement source:** `CR-REG-006` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

total, countByStatus, facets и dashboard aggregates вычисляются только по доступным пользователю записям. Запрещено раскрывать существование чужих КП через счётчики, фильтры, подсказки, диапазоны или агрегаты.
**Источники:** NEXORA-REQ-0457, 0462.

---

## AC-CR-REG-007 — Валютно-корректные агрегаты

**Requirement source:** `CR-REG-007` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Суммы группируются отдельно по валютам. Нельзя складывать номиналы разных валют или показывать единый общий итог без утверждённой конвертации и согласованного FX snapshot из CR-FIN. Отсутствие FX не должно приводить к молчаливому пересчёту или ложному total.
**Источники:** NEXORA-REQ-0458.

---

## AC-CR-REG-008 — Семантика статусов и dashboard

**Requirement source:** `CR-REG-008` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Показатели различают статусы КП (draft/prepared/sent/cancelled), наличие и состояние резерва, fulfilment и фактическую продажу. Сумма КП не является выручкой; отправленное предложение, резерв, исполнение и продажа — разные бизнес-факты. Метрики и подписи не должны смешивать эти понятия.
**Источники:** NEXORA-REQ-0459.

---

## AC-CR-REG-009 — Состояния интерфейса списка

**Requirement source:** `CR-REG-009` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Реестр корректно отображает loading, empty, no-results, error и retry. При обновлении данных сохраняются применимые фильтры и поисковый запрос; refresh не должен незаметно сбрасывать контекст или показывать данные вне текущего scope.
**Источники:** NEXORA-REQ-0460.

---

## AC-CR-REG-010 — Защита от устаревших запросов

**Requirement source:** `CR-REG-010` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

При изменении пользователя, поиска, фильтров или страницы предыдущие запросы отменяются либо их ответы игнорируются. Поздний ответ старого запроса не должен перезаписывать более актуальный результат или смешивать данные разных ACL scopes.
**Источники:** NEXORA-REQ-0461.

---

## AC-CR-REG-011 — Безопасность списка и аналитики

**Requirement source:** `CR-REG-011` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Все list/search/filter/facets/totals/dashboard endpoints применяют ACL на сервере. Не раскрывать менеджеру чужие total, facets, имена контрагентов, суммы, статусы или иные косвенные признаки. Нельзя полагаться на фильтрацию только в UI или на клиентские параметры owner/manager ID.
**Источники:** NEXORA-REQ-0462.

---

## AC-CR-REG-012 — Регрессионная матрица реестра

**Requirement source:** `CR-REG-012` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Тесты покрывают exact/text search, каждый фильтр и комбинации, границы дат и timezone, ограничения пагинации, конкурентные вставки/обновления, стабильную сортировку, устаревшие запросы, manager isolation, отсутствие утечек в totals/facets и валютно-корректные dashboard aggregates.
**Источники:** NEXORA-REQ-0463.
## 28. Решения владельца, открытые для CR-REG
1. Утвердить состав колонок и доступных действий в менеджерском и руководительском реестрах.
2. Утвердить точные поля текстового поиска и поведение поиска по номеру (точное совпадение, префикс или оба режима).
3. Утвердить набор фильтров MVP, значения по умолчанию и правила их сочетания.
4. Выбрать контракт пагинации: page/limit со стабильным tie-breaker либо cursor pagination; установить max page size.
5. Утвердить сортировки и начальный порядок списка.
6. Определить перечень dashboard-показателей и формулы, не смешивающие quote amount, reservation, fulfilment и revenue.
7. Утвердить представление агрегатов по валютам и допустимость FX-конвертации в аналитике.
8. Определить, какие фильтры и агрегаты доступны менеджеру, а какие только руководителю, в пределах CR-ACL.
## 29. Implementation status CR-REG
Адресный code/test crosswalk CR-REG не выполнялся. Все требования имеют статус **NOT VERIFIED**. Наличие экрана списка или клиентской фильтрации не доказывает серверный ACL scope, корректность пагинации, валютную семантику агрегатов или защиту от stale responses. Тесты не запускались. CR-REG — рабочая каноническая семья, не утверждённая часть Master Technical Specification.
## 30. Семья CR-OPS — production deployment, эксплуатация и восстановление
CR-OPS фиксирует эксплуатационные гарантии установки NEXORA: запуск, топологию, persistent storage, SQLite lifecycle, backup/restore, диагностику, мониторинг и release safety. Это не обещание SaaS/multitenancy и не требование к конкретному облачному провайдеру. Целевая MVP-топология и операционные параметры должны быть утверждены до production deployment.

---

## AC-CR-OPS-001 — SQLite-consistent backup

**Requirement source:** `CR-OPS-001` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Резервное копирование SQLite должно быть согласовано с WAL и активными соединениями: использовать поддерживаемый online backup API либо документированную безопасную offline-процедуру. Запрещено считать копирование только основного файла базы корректным backup при активном WAL. Создание backup-артефакта должно быть атомарным и сопровождаться проверкой целостности.
**Источники:** NEXORA-REQ-0015, 0119, 0128, 0215.

---

## AC-CR-OPS-002 — Политика хранения и защиты backup

**Requirement source:** `CR-OPS-002` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Определить расписание, retention tiers, off-site копию, шифрование при хранении и передаче, минимальные права доступа, владельца процесса и безопасное удаление устаревших копий. Backup не должен храниться только на том же ephemeral volume, что и рабочая БД.
**Источники:** NEXORA-REQ-0015, 0128, 0216, 0220.

---

## AC-CR-OPS-003 — Мониторинг резервного копирования

**Requirement source:** `CR-OPS-003` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Для каждой копии фиксировать время, размер, checksum, длительность и результат. Обнаруживать пропуск расписания, нулевой/аномальный размер, ошибки и нехватку места; формировать alert без попадания секретов или бизнес-данных в диагностические сообщения.
**Источники:** NEXORA-REQ-0217.

---

## AC-CR-OPS-004 — Проверяемое восстановление и RPO/RTO

**Requirement source:** `CR-OPS-004` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Регулярно выполнять restore drill в изолированной среде. Проверять SQLite integrity_check и foreign_key_check, применимость миграций, целостность ledger, согласованность складских buckets и файловых артефактов, а также API smoke tests. Утвердить RPO/RTO, ответственных и recovery runbook. Восстановление не должно «дорисовывать» остатки суммированием неполного ledger: авторитетная точка восстановления — проверенная копия БД с последующей сверкой; расхождения исправляются отдельными утверждёнными корректирующими операциями.
**Источники:** NEXORA-REQ-0015, 0119, 0129, 0130, 0218, 0219.

---

## AC-CR-OPS-005 — Поддерживаемая production topology

**Requirement source:** `CR-OPS-005` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

До запуска определить hosting topology, единственный согласованный persistent volume и DB_PATH, service account и права файловой системы для DB/WAL/SHM/backup. Для SQLite WAL документировать поддерживаемое размещение на локальном persistent storage; не использовать неподдерживаемый shared/network filesystem без отдельной проверки locking semantics. Зафиксировать ingress/proxy/TLS/firewall и запрет прямого origin access, если доверенная граница — ingress.
**Источники:** NEXORA-REQ-0016, 0192, 0236.

---

## AC-CR-OPS-006 — Runtime, build и release contract

**Requirement source:** `CR-OPS-006` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Закрепить поддерживаемый диапазон Node.js, engines, lockfile и единый production start command. CI/release использует воспроизводимую установку npm ci, собирает production dist и запускает именно production command. При NODE_ENV=production отсутствие обязательного dist/runtime assets должно завершать startup понятной ошибкой; dev middleware не запускается в production. Environment contract перечисляет обязательные/необязательные переменные, типы, defaults и startup validation.
**Источники:** NEXORA-REQ-0185, 0186, 0187, 0193.

---

## AC-CR-OPS-007 — Health, readiness и graceful shutdown

**Requirement source:** `CR-OPS-007` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Предоставить безопасные liveness/readiness endpoints. Readiness подтверждает завершение обязательных миграций и доступность SQLite, не раскрывая учётные или бизнес-данные. При SIGTERM/SIGINT сервер прекращает приём новых соединений, завершает in-flight requests, закрывает соединения с БД и останавливается в пределах grace period платформы.
**Источники:** NEXORA-REQ-0189, 0190.

---

## AC-CR-OPS-008 — Миграции и безопасное обновление

**Requirement source:** `CR-OPS-008` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Миграции выполняются контролируемым единственным runner до обслуживания запросов либо с повторной проверкой migration marker внутри защищённой write transaction после получения блокировки. Конкурентный запуск двух процессов не должен повторно применять миграцию или повреждать схему/данные. Для release определить upgrade/rollback procedure и проверку совместимости backup. Legacy import/migration при повреждённом или неожиданном формате завершается явной диагностикой и безопасной остановкой; исходник сохраняется до успешной проверки результата.
**Источники:** NEXORA-REQ-0016, 0192, 0221, 0235.

---

## AC-CR-OPS-009 — Production smoke tests и release gate

**Requirement source:** `CR-OPS-009` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Release pipeline проверяет production build/start, SPA route, health/readiness, инициализацию БД, корректную работу persistent storage и ожидаемый отказ при отсутствующем dist. Перед production deployment должны быть проверены TLS/proxy/firewall, initial setup gate, backup/restore, upgrade/rollback и назначен операционный ответственный. Smoke test не заменяет полноценные бизнес- и security-тесты.
**Источники:** NEXORA-REQ-0016, 0039, 0191, 0192.

---

## AC-CR-OPS-010 — Структурированная диагностика и мониторинг

**Requirement source:** `CR-OPS-010` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Ввести структурированные operational events с request/correlation ID и redaction credentials, cookies, Authorization, session tokens и чувствительных персональных/бизнес-данных. Не логировать тела login/setup запросов, секреты, SQL или stack trace в клиентские ответы. Мониторить 5xx, 401/403/429, заполнение rate-limit storage, SQLite contention/перегрузку, ошибки auth/setup и backup; определить thresholds, retention и ответственных.
**Источники:** NEXORA-REQ-0230, 0232.

---

## AC-CR-OPS-011 — Сетевая граница, bootstrap и ограничение злоупотреблений

**Requirement source:** `CR-OPS-011` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Документировать ingress/proxy topology, доверенные proxy hops и очистку forwarded headers; закрыть прямой доступ к origin. Same-origin — базовая модель; отдельный frontend origin допускается только с точным CORS allowlist и credential/CSRF contract. Первичное создание административной учётной записи должно быть защищено deployment bootstrap gate или закрытым setup window до внешней публикации. Для чувствительных и ресурсоёмких маршрутов определить per-IP/per-session rate limits, concurrency/request-duration и bounded request/payload limits; значения утвердить после выбора deployment и ожидаемой нагрузки.
**Источники:** NEXORA-REQ-0184, 0222, 0227, 0228, 0229, 0231.

---

## AC-CR-OPS-012 — Эксплуатационная приёмка и recovery drills

**Requirement source:** `CR-OPS-012` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Поддерживать повторяемые проверки backup/restore, startup/readiness, graceful shutdown, migration concurrency, proxy trust, production smoke, лимитов запросов и мониторинга. Фиксировать результат, версию приложения/схемы, длительность и обнаруженные отклонения. Критерии production readiness не считаются выполненными по факту наличия CI или health endpoint без успешной проверки полного сценария восстановления.
**Источники:** NEXORA-REQ-0015, 0119, 0129, 0191, 0218, 0235, 0236.
## 31. Границы CR-OPS и открытые решения
CR-OPS не поглощает:
- бизнес-сверку остатков и корректирующие складские документы — CR-STK;
- импорт/замену каталога и preview-confirm — CR-CSV;
- права на записи и impersonation — CR-ACL;
- безопасность клиентских сессий, XSS, CSP и браузерного storage — отдельная security-тема, требующая отдельной консолидации;
- FX provider fallback и refresh semantics — CR-FIN;
- backup и retention бинарных документов/брендинговых активов — CR-DOC, с общей инфраструктурной политикой CR-OPS;
- client snapshot freshness и stale response handling — отдельная клиентская sync-тема, если не покрыта уже существующими источниками.
Открытые решения владельца продукта до Master Specification:
1. Утвердить hosting/platform и точную single-instance topology для MVP.
2. Утвердить расположение persistent volume, DB_PATH, файловых активов и backup destination.
3. Утвердить backup frequency, retention tiers, off-site policy и ответственного.
4. Утвердить RPO/RTO и расписание restore drills.
5. Утвердить encryption/key management и круг лиц с доступом к backup.
6. Утвердить supported Node.js range, deployment command и release/rollback process.
7. Утвердить ingress/proxy/TLS topology, сетевые ограничения и bootstrap gate.
8. Утвердить мониторинг, alert thresholds, log retention и on-call/операционного ответственного.
## 32. Implementation status CR-OPS
Адресный code/test crosswalk CR-OPS не выполнялся. Все требования имеют статус **NOT VERIFIED**. Наличие отдельных CI scripts, health routes или локальной SQLite backup функции само по себе не доказывает production topology, корректность WAL backup, off-site retention, успешное восстановление, RPO/RTO или безопасное обновление. Тесты не запускались. CR-OPS — рабочая каноническая семья, не утверждённая часть Master Technical Specification.
## 33. Семья CR-SYNC — клиентская синхронизация и конкурентное состояние интерфейса
CR-SYNC фиксирует корректность клиентского состояния при асинхронных запросах и мутациях. Она не заменяет серверную атомарность/идемпотентность CR-STK, права CR-ACL или предметные правила CR-REG.

---

## AC-CR-SYNC-001 — Разделение результата мутации и refresh

**Requirement source:** `CR-SYNC-001` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Успех серверной мутации и последующее обновление snapshot — два независимых результата. Ошибка GET/refresh после успешной мутации не должна отображаться как отказ самой операции; UI показывает отдельное состояние несинхронизированного экрана и предлагает безопасное обновление.
**Источники:** NEXORA-REQ-0195.

---

## AC-CR-SYNC-002 — Явное состояние свежести snapshot

**Requirement source:** `CR-SYNC-002` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Клиент централизованно представляет состояния fresh/loading/stale/error и время последнего успешного обновления; повторная синхронизация не должна стирать последний достоверный snapshot без явной политики.
**Источники:** NEXORA-REQ-0196.

---

## AC-CR-SYNC-003 — Защита от устаревших ответов

**Requirement source:** `CR-SYNC-003` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Каждый read request имеет generation/version или эквивалентный механизм. Ответ более старого запроса не может перезаписать более новый snapshot, список, фильтрованный результат или состояние экрана.
**Источники:** NEXORA-REQ-0197; связанное требование списка КП — CR-REG.

---

## AC-CR-SYNC-004 — Изоляция запросов по поколению клиентской сессии

**Requirement source:** `CR-SYNC-004` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Ответы запросов, отправленных в предыдущем session/user context, игнорируются после logout/login, истечения сессии или impersonation switch. Клиент не применяет старый ответ к новому actor context.
**Источники:** NEXORA-REQ-0198; связанные серверные правила идентичности/impersonation — CR-ACL; политика полного сброса чувствительного session state — CR-SEC-004.

---

## AC-CR-SYNC-005 — Единая политика submitting для форм и модальных окон

**Requirement source:** `CR-SYNC-005` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Во время отправки блокируется повторное открытие идентичной операции и задаётся единая политика Escape/close/cancel. Если закрытие допускается, интерфейс явно сообщает о незавершённом запросе и не теряет его состояние молча.
**Источники:** NEXORA-REQ-0199.

---

## AC-CR-SYNC-006 — Безопасное поведение при неизвестном результате мутации

**Requirement source:** `CR-SYNC-006` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

При timeout/обрыве после отправки write-запроса UI обозначает результат как неизвестный, поскольку сервер мог выполнить операцию. До повторной отправки предлагается проверить актуальное состояние; повторный POST не должен поощряться без idempotency key. Серверная гарантия повторной команды остаётся в CR-STK и соответствующих доменных семьях.
**Источники:** NEXORA-REQ-0200.

---

## AC-CR-SYNC-007 — Обновление snapshot при конфликте бизнес-состояния

**Requirement source:** `CR-SYNC-007` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

При конфликте остатка/резерва/перемещения клиент получает актуальное состояние и объяснение отказа. Повторное подтверждение изменяющей операции остаётся явным действием пользователя; автоматический повтор мутации запрещён.
**Источники:** NEXORA-REQ-0201.

---

## AC-CR-SYNC-008 — Локальные состояния ошибок вспомогательных данных и единый API error contract

**Requirement source:** `CR-SYNC-008` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Загрузка справочников, actors и фильтров имеет локальные loading/error/retry состояния. API client различает offline/network/timeout/abort/HTTP/parser errors, передаёт correlation ID и не раскрывает внутренние детали; abort отделяется от неизвестного результата уже отправленной мутации.
**Источники:** NEXORA-REQ-0031, NEXORA-REQ-0202, NEXORA-REQ-0203.

---

## AC-CR-SYNC-009 — Приёмочные тесты клиентской конкурентности

**Requirement source:** `CR-SYNC-009` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Тесты покрывают обратный порядок GET responses, refresh failure после успешной мутации, смену сессии во время запроса, double submit/close, stale stock conflict, timeout/retry. Проверяется отсутствие ложного success/failure и повторных side effects.
**Источники:** NEXORA-REQ-0037, 0204.

---

## AC-CR-SYNC-010 — Доступный жизненный цикл модальных окон

**Requirement source:** `CR-SYNC-010` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Каждое модальное окно должно иметь предсказуемый keyboard/screen-reader lifecycle: initial focus на осмысленном элементе, удержание фокуса внутри открытого modal, явную Escape/close policy, возврат фокуса к вызывающему элементу и доступное имя/labelled-by. Нельзя полагаться только на визуальное оформление. Приёмка включает keyboard-only и screen-reader-oriented checks для критичных сценариев.
**Источники:** NEXORA-REQ-0032 (NS-069).
**Связи:** submitting/close policy — CR-SYNC-005; list/dialog state — CR-REG-009.

---

## AC-CR-SYNC-011 — Достоверная обратная связь и clipboard lifecycle

**Requirement source:** `CR-SYNC-011` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Уведомления имеют уникальную identity и управляемый lifecycle: замена/параллельные сообщения не должны конфликтовать, timeout/listener cleanup обязателен. Clipboard success показывается только после подтверждённого успешного browser operation; при отказе или отсутствии permission предлагается безопасный fallback и честное сообщение об ошибке. Не допускается ложное подтверждение копирования.
**Источники:** NEXORA-REQ-0031 (NS-068).
**Связи:** API/local error states — CR-SYNC-008; безопасные URL/file/clipboard boundaries — CR-SEC.

---

## AC-CR-SYNC-012 — Единый контракт экранных состояний

**Requirement source:** `CR-SYNC-012` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Ключевые экраны и операции используют согласованные loading, empty, error и success states. Повторное отправление блокируется, пока идентичная операция выполняется; retry доступен только при безопасном/известном состоянии и не должен автоматически повторять неизвестную write mutation. E2E-приёмка покрывает основные сценарии, включая disabled submit, retry и переходы между состояниями.
**Источники:** NEXORA-REQ-0038 (NS-075).
**Связи:** mutation/submitting — CR-SYNC-005/006; error contract — CR-SYNC-008; list state — CR-REG-009.
**Implementation status CR-SYNC:** NOT VERIFIED. Адресный code/test crosswalk не выполнялся; тесты не запускались.
## 34. Семья CR-SEC — безопасность браузера и клиентского приложения
CR-SEC охватывает browser/app security controls. Серверная авторизация ресурсов, ролей и impersonation остаётся в CR-ACL; production ingress, CORS boundary, abuse controls, redacted operational logging и security monitoring остаются в CR-OPS. Состояние freshness и конкурентность запросов относятся к CR-SYNC.

---

## AC-CR-SEC-001 — Безопасный вывод пользовательского и импортированного содержимого

**Requirement source:** `CR-SEC-001` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Пользовательские/импортированные значения выводятся через безопасные React text/attribute APIs. Raw HTML запрещён по умолчанию; исключение требует отдельного threat review, sanitizer policy и DOM-XSS tests.
**Источники:** NEXORA-REQ-0205.

---

## AC-CR-SEC-002 — Allowlist браузерного хранения

**Requirement source:** `CR-SEC-002` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Определяется allowlist данных для localStorage/sessionStorage/IndexedDB. Session tokens, passwords и чувствительные складские/коммерческие данные не помещаются в persistent browser storage без отдельного согласования и threat model.
**Источники:** NEXORA-REQ-0206.

---

## AC-CR-SEC-003 — Архитектура session token и CSRF

**Requirement source:** `CR-SEC-003` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Утверждается единая cookie/Bearer модель. Для cookie фиксируются HttpOnly, Secure, SameSite, Path, lifetime, rotation/revocation и CSRF contract. In-memory bearer не считается защитой от XSS.
**Источники:** NEXORA-REQ-0207.

---

## AC-CR-SEC-004 — Полный сброс session-scoped client state

**Requirement source:** `CR-SEC-004` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Logout, expiry, login и impersonation switch атомарно сбрасывают/переинициализируют snapshot, actor/role/permissions, открытые формы, фильтры и вложенные экраны. Запросы старой session generation игнорируются; generation guard реализуется по CR-SYNC-004.
**Источники:** NEXORA-REQ-0208.

---

## AC-CR-SEC-005 — Базовые security response headers

**Requirement source:** `CR-SEC-005` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Определяются и проверяются CSP, frame-ancestors (либо X-Frame-Options), X-Content-Type-Options, Referrer-Policy и при необходимости Permissions-Policy. Источник заголовков — приложение или документированный trusted proxy; production verification относится к release checks CR-OPS.
**Источники:** NEXORA-REQ-0209.

---

## AC-CR-SEC-006 — CSP и inventory внешних origins

**Requirement source:** `CR-SEC-006` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Фиксируется allowlist script/style/font/image/connect origins. Внешние шрифты и иные зависимости осознанно разрешаются CSP либо self-hosted; широкие unsafe-inline/unsafe-eval исключения без обоснования запрещены.
**Источники:** NEXORA-REQ-0210.

---

## AC-CR-SEC-007 — Безопасная политика URL и новых окон

**Requirement source:** `CR-SEC-007` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Внешние/user-controlled URL валидируются по разрешённым схемам и назначениям; javascript: и неизвестные схемы запрещены. Для target=_blank обязательны noopener/noreferrer и тесты небезопасных URL.
**Источники:** NEXORA-REQ-0211.

---

## AC-CR-SEC-008 — Безопасная обработка файлов и экспортируемого содержимого

**Requirement source:** `CR-SEC-008` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Для upload/download задаются ограничения размера, MIME/type sniffing и content validation, access control, безопасные имена, retention/deletion, защита от path traversal и active content. CSV formula injection покрывается отдельно. Пересечения по хранению и ACL артефактов уточняются в CR-DOC; CSV contract — CR-CSV.
**Источники:** NEXORA-REQ-0212.

---

## AC-CR-SEC-009 — Управление уязвимостями зависимостей

**Requirement source:** `CR-SEC-009` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Задаётся регулярный review production/development dependencies по npm audit/OSV/GitHub Advisory, severity/SLA policy, обновление lockfile и CI gate. Integrity hash не заменяет vulnerability scanning.
**Источники:** NEXORA-REQ-0213.

---

## AC-CR-SEC-010 — Production-like security acceptance

**Requirement source:** `CR-SEC-010` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Проверяются фактические headers, cookie attributes, TLS/proxy behavior, logout/revocation, XSS rendering, URL schemes, upload/download boundaries и session switch/reset в production-like среде. Сетевые ingress/CORS/abuse controls остаются CR-OPS.
**Источники:** NEXORA-REQ-0214.
**Implementation status CR-SEC:** NOT VERIFIED. Адресный code/test crosswalk не выполнялся; тесты не запускались.
## 35. Дополнительная классификация и границы
- NEXORA-REQ-0237 (NS-263, middleware error handling) остаётся в CR-OPS: это общий HTTP/runtime error boundary, включая API, static serving и dev middleware, а не отдельная клиентская security-семья. Уточнение: финальный error handler должен получать ошибки от всех middleware/routes; stack/SQL не раскрываются клиенту. Проверки относятся к production/runtime acceptance CR-OPS.
- NEXORA-REQ-0238…0242 (NS-264…268) остаются в CR-ACL: role/resource/action matrix, HTTP regression, минимизация account-switch metadata и actor attribution при impersonation.
- NEXORA-REQ-0015 (NS-052) уже покрыт CR-OPS backup/restore; отдельную CR-AUDIT не создаём на основании одной backup-строки.
- NS-025/tamper-evident audit ledger не добавляется в CR-SEC или CR-OPS автоматически. Это самостоятельное требование доказательной целостности журнала, требующее отдельного сопоставления с CR-STK-014, CR-ACL actor attribution и retention/export прежде, чем решать, нужна ли отдельная семья.
## 36. Семья CR-AUDIT — доказательная целостность, хранение и экспорт журнала
CR-AUDIT описывает доверие к историческим audit events и возможность независимо проверить/выгрузить их. Это не заменяет предметный ledger CR-STK, actor authorization/identity CR-ACL или operational logs/backup CR-OPS.

---

## AC-CR-AUDIT-001 — Защита журнала от незаметной модификации

**Requirement source:** `CR-AUDIT-001` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Append-only на уровне application API является необходимым, но недостаточным условием. Для выбранных audit event streams требуется threat model и проверяемый tamper-evidence механизм: hash chain, цифровая подпись/подписанные batch manifests либо отправка в отдельный защищённый append-only sink/archive. Механизм должен позволять обнаружить удаление, изменение, перестановку и вставку событий в пределах заявленной модели угроз. Нельзя объявлять журнал tamper-proof без описания доверенной границы и защиты ключей/внешнего хранилища.
**Источники:** NEXORA-REQ-0012 (NS-025).
**Связи:** CR-STK-014 задаёт содержимое и append-only характер складского ledger; CR-ACL-008 — actor attribution. CR-AUDIT добавляет проверяемость целостности, не дублируя эти требования.

---

## AC-CR-AUDIT-002 — Политика хранения и проверяемого жизненного цикла audit evidence

**Requirement source:** `CR-AUDIT-002` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Определить классы событий, retention period, архивирование, доступ, экспорт, защиту от преждевременного удаления и процедуру проверки целостности после переноса/восстановления. Сроки хранения и допустимая анонимизация должны учитывать необходимость сохранять историческую идентичность актора и ссылки на исходные документы. Конкретные сроки и правовые основания не выводятся автоматически — это решение владельца продукта.
**Источники:** NEXORA-REQ-0012; связанное требование actor history — NEXORA-REQ-0005 (NS-048).
**Связи:** backup/restore инфраструктура — CR-OPS; actor identity/offboarding — CR-ACL.

---

## AC-CR-AUDIT-003 — Полный и однозначный экспорт audit history

**Requirement source:** `CR-AUDIT-003` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Экспорт журнала должен поддерживать полный paginated result без скрытого truncation; если лимит или частичная выгрузка всё же применены, интерфейс и файл обязаны явно указать неполноту и продолжение. Сохраняются фильтры, временной диапазон, порядок, идентификатор выгрузки и metadata, достаточные для повторной проверки scope. Экспорт не должен молча исключать страницы или скрывать записи из-за внутренних лимитов.
**Источники:** NEXORA-REQ-0014 (NS-027).
**Связи:** CSV formula injection и безопасная обработка файлов — CR-SEC/CR-CSV; ACL-scoped access — CR-ACL; если выгружаются складские ledger records, применяется CR-STK-014.
### 36.1. Источники, оставленные в доменных семьях
- NEXORA-REQ-0010 (NS-023): атомарность критичной операции и ledger event — CR-STK-003; не отдельная audit requirement.
- NEXORA-REQ-0011 (NS-024): read-only reconciliation — CR-STK-015.
- NEXORA-REQ-0013 (NS-026): исторические snapshots остаются в соответствующих доменных семьях: товар/склад — CR-PRD/CR-STK, клиент/цена/КП — CR-QTE/CR-FIN, печатный артефакт — CR-DOC. Не создавать общий дублирующий snapshot requirement.
- NEXORA-REQ-0005 (NS-048): сохранение исторической идентичности сотрудника/актора при offboarding — CR-ACL; сроки хранения cross-reference к CR-AUDIT-002.
- NEXORA-REQ-0015/0016 (NS-052/053): backup, restore и deployment — CR-OPS.
- NEXORA-REQ-0230 (NS-256): безопасные operational logs/redaction — CR-OPS-010, не audit ledger.
**Implementation status CR-AUDIT:** NOT VERIFIED. Threat model, storage design, key management, retention periods и completeness of export не подтверждены адресным code/test crosswalk; тесты не запускались.
---
## Дополнение Batch 015 — листовые требования по производительности и спискам
Эти требования добавлены по результатам построчной трассировки NS-173…NS-176. Они расширяют рабочий канонический реестр; implementation status остаётся NOT VERIFIED. Это не утверждение реализации и не утверждение Master Technical Specification.

---

## AC-CR-PRD-011 — Серверная пагинация каталога в основном UI

**Requirement source:** `CR-PRD-011` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** При начальной загрузке, поиске, фильтре и переходе между страницами проверить, что UI использует paginated products API, получает только нужную страницу и stock summary, а результаты/total/next page согласованы.

**Negative test:** Проверить network/API contract: /api/state не загружает полный каталог и все stock buckets для построения основного UI; клиент не использует скрытый fallback на полный snapshot, а фильтры/поиск не пропускают записи между страницами.

**Canonical requirement detail:**

Основной интерфейс каталога использует серверный paginated products API с поиском и фильтрами; /api/state не загружает полный каталог и все stock buckets для построения каталога. Страница включает только необходимые product rows и связанные stock summaries. Клиент не должен незаметно переключаться на полный snapshot как альтернативный путь. Приёмка проверяет начальную загрузку, поиск/фильтры, переходы страниц и отсутствие полной коллекции в bootstrap.
**Источник:** NEXORA-REQ-0147 (NS-173).
**Связи:** CR-PRD-010 (каталожный UX/производительность), CR-SYNC (загрузка и freshness).

---

## AC-CR-SYNC-013 — Ограниченный bootstrap и разделение ресурсов

**Requirement source:** `CR-SYNC-013` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Exercise the complete permitted workflow with valid data and authorized role(s); verify persisted state, returned representation, linked records and history match the canonical rule.

**Negative test:** Attempt each forbidden transition, unauthorized role/tenant access, invalid boundary value, duplicate/replayed mutation and stale/conflicting update applicable to this requirement; verify rejection without partial state change or information leakage.

**Canonical requirement detail:**

Bootstrap /api/state возвращает только минимальные данные установки, необходимые для запуска оболочки: профильные справочники, FX, метаданные складов и агрегаты/counts, ограниченные ролью. Каталог, transfers, reservations, ledger и другие растущие коллекции загружаются отдельными авторизованными и ограниченными endpoint. Запрещены неограниченные коллекции в bootstrap. Для каждого ресурса определяются контракт загрузки, loading/error/empty и обновление после mutation.
**Источник:** NEXORA-REQ-0148 (NS-174).
**Связи:** CR-SYNC-001/002/008; серверный scope — CR-ACL.

---

## AC-CR-STK-018 — Серверная пагинация и поиск внутренних перемещений

**Requirement source:** `CR-STK-018` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Запросить список transfers с фильтрами status/warehouse/date/search и несколькими cursor pages; проверить стабильную сортировку, уникальный tie-breaker, ограничение page size и permissions.

**Negative test:** Передать неизвестный фильтр, чрезмерный page size, подменённый cursor или запросить чужой tenant/warehouse scope. Сервер отклоняет или безопасно ограничивает запрос; не выдаёт полный неограниченный список.

**Canonical requirement detail:**

Список внутренних перемещений загружается отдельным серверным endpoint с allowlisted filters по status, warehouse, search и date. API применяет серверные permissions, ограничивает page size и обеспечивает стабильную сортировку/cursor с уникальным tie-breaker. По умолчанию загружаются активные и последние документы; полная история доступна отдельным запросом. Не допускается неограниченная загрузка всех transfers в bootstrap или повторное скачивание полной истории после каждой mutation.
**Источник:** NEXORA-REQ-0149 (NS-175).
**Связи:** CR-STK-009/010 (lifecycle), CR-ACL (permissions), CR-SYNC (resource refresh).

---

## AC-CR-STK-019 — Серверная пагинация и поиск резервов

**Requirement source:** `CR-STK-019` in canonical Phase 2 register.  
**Verification status:** NOT_VERIFIED.

**Acceptance condition:** The application MUST satisfy every normative rule and invariant in the canonical requirement below, consistently across UI, API and persistence wherever applicable. Authorization MUST be enforced server-side; state changes MUST be atomic and auditable where the requirement concerns business records.

**Positive test:** Запросить reservations с allowlisted filters status/warehouse/client/number/date и пройти несколько cursor pages; проверить стабильный порядок, page size и разрешённый объём данных для роли.

**Negative test:** Передать недопустимый фильтр, cursor от другого scope, чрезмерный page size или запросить чужие резервы. Доступ отклоняется/ограничивается сервером без утечки данных.

**Canonical requirement detail:**

Список резервов загружается отдельным серверным endpoint с allowlisted filters по status, warehouse, client, number и date. API применяет серверные permissions, ограничивает page size и обеспечивает стабильную сортировку/cursor с уникальным tie-breaker. По умолчанию загружаются активные и последние резервы; полная история доступна отдельным запросом. Не допускается неограниченная загрузка всех reservations в bootstrap или повторное скачивание полной истории после каждой mutation.
**Источник:** NEXORA-REQ-0150 (NS-176).
**Связи:** CR-STK-006 (reservation semantics), CR-ACL (permissions), CR-SYNC (resource refresh).

---



# Appendix — Family-level criteria for legacy/family-only source mappings

## AC-CR-STK-FAMILY — Stock, reservations and movements

**Scope:** Family-level traceability criterion for source rows mapped to the STK domain where the tracker has a legacy or family-only canonical key rather than a numbered CR key. This criterion supplements, and does not replace, the detailed numbered criteria.

**Verification status:** NOT_VERIFIED.

**Positive test:** Verify the end-to-end business workflow and all domain invariants assigned to STK in the canonical register using authorized roles, valid data and persisted history.

**Negative test:** Verify forbidden transitions, unauthorized role/tenant access, invalid values, duplicate/replayed requests and stale-state mutations are rejected without partial writes or data leakage, as applicable to the source row.

---

## AC-CR-INB-FAMILY — Supplier inbound and transit

**Scope:** Family-level traceability criterion for source rows mapped to the INB domain where the tracker has a legacy or family-only canonical key rather than a numbered CR key. This criterion supplements, and does not replace, the detailed numbered criteria.

**Verification status:** NOT_VERIFIED.

**Positive test:** Verify the end-to-end business workflow and all domain invariants assigned to INB in the canonical register using authorized roles, valid data and persisted history.

**Negative test:** Verify forbidden transitions, unauthorized role/tenant access, invalid values, duplicate/replayed requests and stale-state mutations are rejected without partial writes or data leakage, as applicable to the source row.

---

## AC-CR-CSV-FAMILY — Safe catalog import and export

**Scope:** Family-level traceability criterion for source rows mapped to the CSV domain where the tracker has a legacy or family-only canonical key rather than a numbered CR key. This criterion supplements, and does not replace, the detailed numbered criteria.

**Verification status:** NOT_VERIFIED.

**Positive test:** Verify the end-to-end business workflow and all domain invariants assigned to CSV in the canonical register using authorized roles, valid data and persisted history.

**Negative test:** Verify forbidden transitions, unauthorized role/tenant access, invalid values, duplicate/replayed requests and stale-state mutations are rejected without partial writes or data leakage, as applicable to the source row.

---

## AC-CR-PRD-FAMILY — Product identity, taxonomy and lifecycle

**Scope:** Family-level traceability criterion for source rows mapped to the PRD domain where the tracker has a legacy or family-only canonical key rather than a numbered CR key. This criterion supplements, and does not replace, the detailed numbered criteria.

**Verification status:** NOT_VERIFIED.

**Positive test:** Verify the end-to-end business workflow and all domain invariants assigned to PRD in the canonical register using authorized roles, valid data and persisted history.

**Negative test:** Verify forbidden transitions, unauthorized role/tenant access, invalid values, duplicate/replayed requests and stale-state mutations are rejected without partial writes or data leakage, as applicable to the source row.

---

## AC-CR-FIN-FAMILY — Currency, FX and commercial calculations

**Scope:** Family-level traceability criterion for source rows mapped to the FIN domain where the tracker has a legacy or family-only canonical key rather than a numbered CR key. This criterion supplements, and does not replace, the detailed numbered criteria.

**Verification status:** NOT_VERIFIED.

**Positive test:** Verify the end-to-end business workflow and all domain invariants assigned to FIN in the canonical register using authorized roles, valid data and persisted history.

**Negative test:** Verify forbidden transitions, unauthorized role/tenant access, invalid values, duplicate/replayed requests and stale-state mutations are rejected without partial writes or data leakage, as applicable to the source row.

---

## AC-CR-QTE-FAMILY — Quotes, sellers and counterparties

**Scope:** Family-level traceability criterion for source rows mapped to the QTE domain where the tracker has a legacy or family-only canonical key rather than a numbered CR key. This criterion supplements, and does not replace, the detailed numbered criteria.

**Verification status:** NOT_VERIFIED.

**Positive test:** Verify the end-to-end business workflow and all domain invariants assigned to QTE in the canonical register using authorized roles, valid data and persisted history.

**Negative test:** Verify forbidden transitions, unauthorized role/tenant access, invalid values, duplicate/replayed requests and stale-state mutations are rejected without partial writes or data leakage, as applicable to the source row.

---

## AC-CR-DOC-FAMILY — Documents and revision-linked artifacts

**Scope:** Family-level traceability criterion for source rows mapped to the DOC domain where the tracker has a legacy or family-only canonical key rather than a numbered CR key. This criterion supplements, and does not replace, the detailed numbered criteria.

**Verification status:** NOT_VERIFIED.

**Positive test:** Verify the end-to-end business workflow and all domain invariants assigned to DOC in the canonical register using authorized roles, valid data and persisted history.

**Negative test:** Verify forbidden transitions, unauthorized role/tenant access, invalid values, duplicate/replayed requests and stale-state mutations are rejected without partial writes or data leakage, as applicable to the source row.

---

## AC-CR-ACL-FAMILY — Roles, ownership, tenant isolation and impersonation

**Scope:** Family-level traceability criterion for source rows mapped to the ACL domain where the tracker has a legacy or family-only canonical key rather than a numbered CR key. This criterion supplements, and does not replace, the detailed numbered criteria.

**Verification status:** NOT_VERIFIED.

**Positive test:** Verify the end-to-end business workflow and all domain invariants assigned to ACL in the canonical register using authorized roles, valid data and persisted history.

**Negative test:** Verify forbidden transitions, unauthorized role/tenant access, invalid values, duplicate/replayed requests and stale-state mutations are rejected without partial writes or data leakage, as applicable to the source row.

---

## AC-CR-REG-FAMILY — Quote registry, search and dashboard

**Scope:** Family-level traceability criterion for source rows mapped to the REG domain where the tracker has a legacy or family-only canonical key rather than a numbered CR key. This criterion supplements, and does not replace, the detailed numbered criteria.

**Verification status:** NOT_VERIFIED.

**Positive test:** Verify the end-to-end business workflow and all domain invariants assigned to REG in the canonical register using authorized roles, valid data and persisted history.

**Negative test:** Verify forbidden transitions, unauthorized role/tenant access, invalid values, duplicate/replayed requests and stale-state mutations are rejected without partial writes or data leakage, as applicable to the source row.

---

## AC-CR-OPS-FAMILY — SaaS deployment and operations

**Scope:** Family-level traceability criterion for source rows mapped to the OPS domain where the tracker has a legacy or family-only canonical key rather than a numbered CR key. This criterion supplements, and does not replace, the detailed numbered criteria.

**Verification status:** NOT_VERIFIED.

**Positive test:** Verify the end-to-end business workflow and all domain invariants assigned to OPS in the canonical register using authorized roles, valid data and persisted history.

**Negative test:** Verify forbidden transitions, unauthorized role/tenant access, invalid values, duplicate/replayed requests and stale-state mutations are rejected without partial writes or data leakage, as applicable to the source row.

---

## AC-CR-SYNC-FAMILY — Client synchronization and concurrency

**Scope:** Family-level traceability criterion for source rows mapped to the SYNC domain where the tracker has a legacy or family-only canonical key rather than a numbered CR key. This criterion supplements, and does not replace, the detailed numbered criteria.

**Verification status:** NOT_VERIFIED.

**Positive test:** Verify the end-to-end business workflow and all domain invariants assigned to SYNC in the canonical register using authorized roles, valid data and persisted history.

**Negative test:** Verify forbidden transitions, unauthorized role/tenant access, invalid values, duplicate/replayed requests and stale-state mutations are rejected without partial writes or data leakage, as applicable to the source row.

---

## AC-CR-SEC-FAMILY — Authentication and client security

**Scope:** Family-level traceability criterion for source rows mapped to the SEC domain where the tracker has a legacy or family-only canonical key rather than a numbered CR key. This criterion supplements, and does not replace, the detailed numbered criteria.

**Verification status:** NOT_VERIFIED.

**Positive test:** Verify the end-to-end business workflow and all domain invariants assigned to SEC in the canonical register using authorized roles, valid data and persisted history.

**Negative test:** Verify forbidden transitions, unauthorized role/tenant access, invalid values, duplicate/replayed requests and stale-state mutations are rejected without partial writes or data leakage, as applicable to the source row.

---

## AC-CR-AUDIT-FAMILY — Audit integrity, retention and export

**Scope:** Family-level traceability criterion for source rows mapped to the AUDIT domain where the tracker has a legacy or family-only canonical key rather than a numbered CR key. This criterion supplements, and does not replace, the detailed numbered criteria.

**Verification status:** NOT_VERIFIED.

**Positive test:** Verify the end-to-end business workflow and all domain invariants assigned to AUDIT in the canonical register using authorized roles, valid data and persisted history.

**Negative test:** Verify forbidden transitions, unauthorized role/tenant access, invalid values, duplicate/replayed requests and stale-state mutations are rejected without partial writes or data leakage, as applicable to the source row.

---

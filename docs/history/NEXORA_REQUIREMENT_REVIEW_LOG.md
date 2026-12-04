# NEXORA — REQUIREMENT-BY-REQUIREMENT REVIEW LOG

Дата создания: 2026-12-03  
Статус: SOURCE TRACEABILITY COMPLETE (568/568); OWNER DECISIONS OPEN  
Источник строк: `NEXORA_REQUIREMENTS_SOURCE_INVENTORY.csv`  
Построчный журнал: `NEXORA_REQUIREMENT_REVIEW_TRACKER.csv`

## 1. Назначение

Этот документ и связанный CSV являются единственным контрольным журналом прохождения 568 исходных определений требований. Каждое определение имеет постоянный номер review_no (001–568) и отдельную строку. Ни одно определение не считается пройденным только потому, что его упомянули в сводке, аудите, семантическом кластере или другом требовании.

После каждого пакета работы:
1. Обновить статусы каждой затронутой строки в CSV.
2. Заполнить каноническую семью и canonical requirement key (или зафиксировать, почему привязка пока невозможна).
3. Зафиксировать решение: KEEP SEPARATE / MERGE / SPLIT / NEEDS OWNER DECISION / NEEDS SOURCE.
4. Отдельно указать implementation status и конкретные evidence refs; semantic review не означает implementation verification.
5. Записать дату, краткую заметку и следующий шаг.
6. Пересчитать сводные счётчики и обновить этот документ.
7. Перечитать CSV и журнал из GitHub, проверить SHA, количество строк и статусы.

## 2. Начальный baseline

| Показатель | На старте |
|---|---:|
| Исходных определений в inventory | 568 |
| Строк в tracker (без header) | 568 |
| Пронумеровано | 568 / 568 |
| Уже разрешено в рамках collision review | 50 |
| Из них MERGED source rows | 12 |
| Из них KEEP SEPARATE source rows | 38 |
| Полный индивидуальный review завершён | 0 / 568 |
| Остальные строки ожидают первичного review | 508 |

**Важное разграничение:** 50 collision rows уже получили семантическое решение, но это не означает, что для них выполнена полная проверка acceptance criteria, scope, canonical family и implementation evidence. Они остаются частью 568 и должны пройти остальные проверки.

## 3. Статусы tracker

- `NOT_STARTED` — строка ещё не разобрана.
- `IN_PROGRESS` — определение разбирается; финального решения пока нет.
- `SEMANTIC_REVIEWED_COLLISION` — только collision disposition уже зафиксирован; полная проверка ещё требуется.
- `SEMANTIC_REVIEWED` — смысл, границы и canonical mapping проверены.
- `OWNER_DECISION_REQUIRED` — требуется решение владельца продукта.
- `SOURCE_RECOVERY_REQUIRED` — требуется первоисточник или восстановление provenance.
- `REVIEW_COMPLETE` — все обязательные поля рассмотрены, привязка/решение и доказательства зафиксированы; открытые owner decisions явно отмечены и не скрыты.

Implementation status ведётся независимо: `IMPLEMENTED`, `PARTIALLY_IMPLEMENTED`, `MISSING`, `NOT_VERIFIED`, `NOT_APPLICABLE`, `NEEDS_OWNER_DECISION`. Нельзя переводить `NOT_VERIFIED` в `MISSING` без достаточной проверки.

## 4. Правила MERGE / KEEP SEPARATE

- Одинаковый legacy NS не является доказательством идентичности.
- MERGE допускается только при совпадении семантики и acceptance outcome; все исходные строки остаются в CSV и ссылаются на один canonical key.
- Разные actors, lifecycle transitions, invariants, failure modes, permissions или acceptance evidence обычно требуют отдельных canonical requirements.
- Один исходный пункт может быть SPLIT, если содержит несколько независимых проверяемых outcomes; связь исходной строки с каждым дочерним canonical key должна быть записана явно в reviewer_notes или отдельном crosswalk.
- Никаких догадок для отсутствующих ранних источников. Использовать SOURCE_RECOVERY_REQUIRED / OWNER_DECISION_REQUIRED.

## 5. Обязательные критерии закрытия одной строки

Строка получает `REVIEW_COMPLETE` только когда зафиксированы:
- точный смысл исходного требования и его provenance;
- canonical family и canonical requirement key, либо аргументированное решение о необходимости owner decision/source recovery;
- решение по дублированию/разделению;
- MVP / Future / Out of scope / Owner decision (если поле scope требует уточнения);
- acceptance criteria или ссылка на место, где они сформулированы;
- implementation status и доказательства кода/тестов либо честный NOT_VERIFIED;
- зависимости, конфликты и открытые вопросы;
- дата и reviewer note.

`REVIEW_COMPLETE` означает завершённую проверку и прозрачную фиксацию результата, а не обязательную реализацию требования.

## 6. История пакетов

| Пакет | Review numbers | Статус | Результат / commit |
|---|---|---|---|
| Initialization | 001–568 | TRACKER CREATED | 568 строк пронумерованы; 50 collision dispositions импортированы из final mapping; commit `93bb9d058387d042414c4e375cb5eb6e4b11ad25` |
| Batch 001 | 001–010 | REVIEWED / OWNER DECISIONS OPEN | 10 строк разобраны; 8 SEMANTIC_REVIEWED, 2 OWNER_DECISION_REQUIRED; implementation status для всех оставлен NOT_VERIFIED; commit `671549155ec452517456bf6eee3242c5c09584e7` |
| Batch 002 | 011–020 | REVIEWED / OWNER DECISIONS OPEN | 10 строк разобраны; 5 SEMANTIC_REVIEWED, 5 OWNER_DECISION_REQUIRED; implementation status для всех оставлен NOT_VERIFIED; commit `e2e787e3f5b3182865a5ab4e963e8af56df59e0b` |
| Batch 003 | 021–030 | REVIEWED / OWNER DECISION OPEN | 10 строк разобраны; 9 SEMANTIC_REVIEWED, 1 OWNER_DECISION_REQUIRED; добавлено новое каноническое CR-STK-017; implementation status для всех оставлен NOT_VERIFIED; tracker commit `e4c15bfc5eb5de49a914fe8d3b9d4be05c43b25d` |
| Batch 004 | 031–040 | REVIEWED | 10 строк разобраны; 10 SEMANTIC_REVIEWED; добавлены CR-PRD-010 и CR-SYNC-010/011/012; повторы NS-071/073/074/076 сведены с существующими требованиями; implementation status для всех оставлен NOT_VERIFIED; tracker commit `0d70eaba099a649c162ef34d8b1cb3c84af6da81` |
| Batch 005 | 041–050 | REVIEWED | 10 строк разобраны; 10 SEMANTIC_REVIEWED; NS-084 collision merge полностью проверен; NS-085/086/087 сохранены как отдельные инварианты; NS-078…083 привязаны к FX/CSV/ACL/inbound canonical controls; implementation status NOT_VERIFIED; tracker commit `1efd90ee13053e8e14582d87d0baf3effef5b5a6` |

Следующие пакеты добавляются в эту таблицу после обновления CSV и повторной проверки из GitHub. Нельзя объявлять пакет завершённым, если его изменения не записаны и не перечитаны.
| Batch 006 | 051–060 | REVIEWED / OWNER DECISIONS OPEN | 10 строк разобраны; 8 SEMANTIC_REVIEWED, 2 OWNER_DECISION_REQUIRED; NS-084 merge подтверждён с NEXORA-REQ-0047; NS-085/086 оставлены отдельными bucket invariants; NS-088…094 получили полную проверку; implementation status NOT_VERIFIED; tracker commit будет указан после записи |

## 6.1. Текущий счётчик после Batch 006

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 36 |
| SEMANTIC_REVIEWED | 50 |
| OWNER_DECISION_REQUIRED | 10 |
| NOT_STARTED | 472 |
| **Всего** | **568** |

Batch 006: review_no 051–060 (8 SEMANTIC_REVIEWED и 2 OWNER_DECISION_REQUIRED). Полностью разобрано 60 строк: 50 SEMANTIC_REVIEWED и 10 OWNER_DECISION_REQUIRED; 36 collision rows ожидают полного review; 472 строки NOT_STARTED. Два owner decisions добавлены из NS-089 (физическая отмена/возврат перемещения) и NS-093 (справочник причин ручной корректировки). Все десять строк имеют implementation status NOT_VERIFIED; REVIEW_COMPLETE пока не присвоен ни одной строке.

Семантические разграничения: idempotency ≠ transaction/fault rollback ≠ multi-process concurrency; application quantity validation ≠ DB constraints; reserve aggregate consistency ≠ transit bucket consistency; transfer workflow ≠ physical return policy. NS-084 подтверждён как merge NEXORA-REQ-0047 + NEXORA-REQ-0058 в CR-STK-002. Новые canonical families/requirements не создавались: используются существующие working keys и CR-STK/CR-ACL/CR-AUDIT/CR-OPS/CR-INB mappings.



## 6.1. Текущий счётчик после Batch 005

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 46 |
| SEMANTIC_REVIEWED | 42 |
| OWNER_DECISION_REQUIRED | 8 |
| NOT_STARTED | 472 |
| **Всего** | **568** |

Batch 001: review_no 001–010 (8 semantic, 2 owner decisions). Batch 002: 011–020 (5 semantic, 5 owner decisions). Batch 003: 021–030 (9 semantic, 1 owner decision). Batch 004: 031–040 (10 semantic). Batch 005: 041–050 (10 semantic; из них 4 ранее имели только collision disposition и теперь прошли полную семантическую проверку). Итого первично разобрано 50 строк: 42 SEMANTIC_REVIEWED и 8 OWNER_DECISION_REQUIRED; ещё 46 collision rows ждут полного review; 472 строки NOT_STARTED.

Восемь открытых owner decisions без изменения: NS-047 reactivation credential policy; NS-048 employee/audit retention and anonymization; NS-025 audit threat model/tamper evidence; NS-052 backup RPO/RTO and operational policy; NS-053 production hosting/topology and accountable owner; NS-054 product archive blockers vs controlled exception; NS-056 product retention/hard-delete policy; NS-060 category/subgroup taxonomy (free text vs managed reference data).

В Batch 005 новые canonical requirements не создавались: NS-078…083 уже покрыты CR-FIN-005, CR-ACL-002/008, CR-CSV-006/007 и CR-INB-002/007/009; NS-084…087 привязаны к CR-STK-002/004/005/006/009. NS-084 подтверждён как семантический merge REQ-0047 + REQ-0058; NS-085/086/087 сохраняют отдельные инварианты. Все reviewed rows имеют implementation status NOT_VERIFIED; REVIEW_COMPLETE пока не присвоен ни одной строке.

## 7. Отдельный backlog ранних legacy definitions

Ранние определения, отсутствующие как отдельные строки в 568-row inventory, не теряются и не смешиваются с нумерацией 001–568. Их recovery ведётся отдельно в `NEXORA_EARLY_LEGACY_REQUIREMENT_RECOVERY.md`. В частности, краткие summaries NS-002…NS-016 и агрегированное упоминание NS-028…NS-038 не считаются полными индивидуальными записями требований.

## 8. Правило продолжения работы

В начале каждого следующего пакета читать этот журнал и CSV, продолжать с первого подходящего незавершённого review_no, не повторять уже закрытые строки без причины. В конце пакета:
- обновить tracker;
- обновить историю пакетов и счётчики;
- сохранить commit SHA;
- повторно fetch-нуть оба документа и проверить фактическое содержимое.


| Batch 007 | 061–070 | REVIEWED / OWNER DECISION OPEN | 10 строк разобраны; 9 SEMANTIC_REVIEWED, 1 OWNER_DECISION_REQUIRED; NS-090 merged с CR-STK-009; NS-094 и NS-096 связаны с существующими cross-family idempotency/CSV contracts; implementation NOT_VERIFIED |

## 6.2. Текущий счётчик после Batch 007

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 28 |
| SEMANTIC_REVIEWED | 59 |
| OWNER_DECISION_REQUIRED | 11 |
| NOT_STARTED | 470 |
| **Всего** | **568** |

Batch 007: review_no 061–070 (9 SEMANTIC_REVIEWED и 1 OWNER_DECISION_REQUIRED). Полностью разобрано 70 строк: 59 SEMANTIC_REVIEWED и 11 OWNER_DECISION_REQUIRED; 28 collision rows ожидают полного review; 470 строк NOT_STARTED. NS-091 повторно подтверждает уже открытое owner decision по физическому возврату перемещения (не создаёт второй вопрос). NS-090 и NS-094/096 не породили дублирующих canonical requirements: трассированы к CR-STK-009, CR-STK-007, CR-CSV-006/007 и CR-INB-007.

Разделения: concurrency ≠ idempotent replay ≠ fault-injection; DB-level constraints/reconciliation ≠ API validation; generic HTTP permission regression ≠ transfer-specific transition permissions; inbound actor provenance ≠ generic actor attribution; preview-confirm binding включает exact payload/diff and catalog preconditions и зависит от CSV batch idempotency. Все десять implementation statuses остаются NOT_VERIFIED. REVIEW_COMPLETE не присваивался.

Код, схема/данные БД, каталог и складские остатки не изменяются в рамках этого документального этапа.


| Batch 008 | 071–080 | REVIEWED / OWNER DECISIONS OPEN | 10 строк разобраны; 8 SEMANTIC_REVIEWED, 2 OWNER_DECISION_REQUIRED; NS-097 оставлен открытым в рамках существующего export-role/price-field policy; NS-100 связан с существующим NS-054 archive exception decision; implementation NOT_VERIFIED |

## 6.3. Текущий счётчик после Batch 008

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 28 |
| SEMANTIC_REVIEWED | 67 |
| OWNER_DECISION_REQUIRED | 13 |
| NOT_STARTED | 460 |
| **Всего** | **568** |

Batch 008: review_no 071–080 (8 SEMANTIC_REVIEWED и 2 OWNER_DECISION_REQUIRED). Полностью разобрано 80 строк: 67 SEMANTIC_REVIEWED и 13 OWNER_DECISION_REQUIRED; 28 collision rows ожидают полного review; 460 строк NOT_STARTED. NS-097 требует отдельного решения владельца по ролям, которым разрешён экспорт каталога, и перечню ценовых полей в CSV. NS-100 не создаёт второй owner question: он уточняет существующий NS-054 о блокировках архивации товара и допустимых контролируемых исключениях. NS-098 трассирован к CR-STK-014/CR-ACL-008; NS-099 — отдельная сквозная direct-HTTP regression suite; NS-101…106 распределены по CR-PRD lifecycle, snapshot, history, diff, validation и identity contracts.

Разделения: export authorization ≠ обычное catalog read; actor attribution ≠ record authorization; adversarial HTTP acceptance suite ≠ единичный ACL/idempotency invariant; product archive ≠ warehouse archive; restore ≠ SKU reuse policy; immutable product snapshot ≠ generated document artifact; product timeline ≠ immutable version record; initial stock validation ≠ subsequent stock movement validation. Все десять implementation statuses остаются NOT_VERIFIED. REVIEW_COMPLETE не присваивался.

Код, SQLite schema/data, каталог, складские остатки и пользовательские данные не изменялись. Тесты/build/CI не запускались.


| Batch 009 | 081–090 | REVIEWED / OWNER DECISIONS OPEN | 10 строк разобраны; 8 SEMANTIC_REVIEWED, 2 OWNER_DECISION_REQUIRED; NS-108 SKU reuse и NS-109 privileged recovery оставлены на утверждение владельца; NS-115 разложен на существующие CR-FIN contracts; implementation NOT_VERIFIED |

## 6.4. Текущий счётчик после Batch 009

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 28 |
| SEMANTIC_REVIEWED | 75 |
| OWNER_DECISION_REQUIRED | 15 |
| NOT_STARTED | 450 |
| **Всего** | **568** |

Batch 009: review_no 081–090 (8 SEMANTIC_REVIEWED и 2 OWNER_DECISION_REQUIRED). Полностью разобрано 90 строк: 75 SEMANTIC_REVIEWED и 15 OWNER_DECISION_REQUIRED; 28 collision rows ожидают полного review; 450 строк NOT_STARTED. NS-108 требует отдельного решения о повторном использовании SKU между активными и архивными поколениями. NS-109 требует решения о ролях и допустимых действиях привилегированного восстановления товара с stranded stock; это не дублирует NS-054, который касается условий блокировки архивации. NS-115 — SPLIT на существующие CR-FIN-001/002/003/004/007/008/009/010 и CR-QTE-006; новые canonical requirements не создавались.

Разделения: product FK/history integrity ≠ archive policy; immutable product ID ≠ SKU reuse business policy; archived-product recovery ≠ ordinary product restore/archive; quote domain model ≠ document artifacts; seller organization ≠ buyer/counterparty ≠ supplier; quote revision snapshot ≠ PDF artifact; current-source independence ≠ snapshot field definition; monetary model/precision/rounding/FX/tax/discount remain separate controls; quote-to-reserve command ≠ ordinary quote mutation. Все десять implementation statuses остаются NOT_VERIFIED. REVIEW_COMPLETE не присваивался.

Код, SQLite schema/data, каталог, складские остатки и пользовательские данные не изменялись. Тесты/build/CI не запускались.

| Batch 010 | 091–100 | REVIEWED / OWNER DECISIONS OPEN | 10 строк разобраны; 8 SEMANTIC_REVIEWED, 2 OWNER_DECISION_REQUIRED; NS-118 cross-manager quote visibility и NS-126 discrepancy/quarantine scope оставлены на решение владельца; implementation NOT_VERIFIED |

## 6.5. Текущий счётчик после Batch 010

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 28 |
| SEMANTIC_REVIEWED | 83 |
| OWNER_DECISION_REQUIRED | 17 |
| NOT_STARTED | 440 |
| **Всего** | **568** |

Batch 010: review_no 091–100 (8 SEMANTIC_REVIEWED и 2 OWNER_DECISION_REQUIRED). Полностью разобрано 100 строк: 83 SEMANTIC_REVIEWED и 17 OWNER_DECISION_REQUIRED; 28 collision rows ожидают полного review; 440 строк NOT_STARTED. NS-118 сохраняет открытое решение о видимости/редактировании КП других менеджеров и не создаёт новый независимый вопрос: базовые server-side permissions, ownership, artifact access и actor audit разделены по CR-ACL/CR-QTE/CR-DOC/CR-AUDIT. NS-126 связан с уже открытым решением о том, входят ли недостача/излишек/повреждение/брак/отказ/карантин в MVP; частичная приёмка отдельно остаётся согласованным требованием.

NS-117 разложен на quote lifecycle, immutable revision/document artifacts, artifact integrity/storage/access, derivatives and regression acceptance; графическая подпись/печать не квалифицированная электронная подпись. NS-119 — сквозная регрессионная матрица по quote snapshots/lifecycle, financial calculations, ACL, artifacts, quote-linked reserve и запрету stock mutation при обычном редактировании/выпуске КП. NS-120 подтверждён как отдельная supplier shipment/shipment-line модель, не внутренний TransferOrder. NS-121 разделён на lifecycle conversion, source lineage/product identity, atomic linkage, idempotency and permissions. NS-122 — отдельное закрытие review item без поставки с обязательной причиной и аудируемым reopening. NS-123 — разрешение SKU в immutable productId и сохранение source snapshot. NS-124 — несколько частичных приёмок и контроль remaining quantity. NS-125 — атомарное проведение фактической приёмки в physical stock и ledger. Новые canonical requirements не создавались; использованы существующие CR-QTE, CR-DOC, CR-FIN, CR-ACL, CR-STK, CR-INB и CR-AUDIT controls.

Все десять implementation statuses остаются NOT_VERIFIED: текущий пакет выполнил семантическую трассировку исходных требований, но не повторял полный code/test verification. Наличие предварительных Phase 2 evidence notes не заменяет актуальную проверку каждого acceptance criterion; NOT_VERIFIED не означает MISSING. REVIEW_COMPLETE не присваивался.

Код, SQLite schema/data, каталог, складские остатки и пользовательские данные не изменялись. Тесты/build/CI не запускались.

| Batch 011 | 101–110 | REVIEWED / OWNER DECISION OPEN | 10 строк разобраны; 9 SEMANTIC_REVIEWED, 1 OWNER_DECISION_REQUIRED; NS-135 оставлен на решение владельца о default all-warehouses aggregate и архивных складах; implementation NOT_VERIFIED |

## 6.6. Текущий счётчик после Batch 011

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 28 |
| SEMANTIC_REVIEWED | 92 |
| OWNER_DECISION_REQUIRED | 18 |
| NOT_STARTED | 430 |
| **Всего** | **568** |

Batch 011: review_no 101–110 (9 SEMANTIC_REVIEWED и 1 OWNER_DECISION_REQUIRED). Полностью разобрано 110 строк: 92 SEMANTIC_REVIEWED и 18 OWNER_DECISION_REQUIRED; 28 collision rows ожидают полного review; 430 строк NOT_STARTED. NS-135 — единственное новое owner decision этого пакета: определить default scope/presentation all-warehouses aggregate для physical/reserved/free. Архивные склады обязательно остаются видимыми в per-warehouse и полном reconciliation; вопрос касается только headline operational aggregate (active-only, all warehouses или обе явно обозначенные проекции).

NS-127 трассирован к CR-INB-007 и CR-STK-003: idempotency key, payload conflict, unique persistence constraint, concurrency и rollback — отдельные гарантии; точная CSV deduplication их не заменяет. NS-128 разделён на inbound lineage/audit, actor attribution, ledger evidence и tamper-evidence. NS-129 — semantic/business-source dedup отдельно от exact file hash; автоматическое объединение только по SKU/quantity запрещено. NS-130 — shipment-level reconciliation отдельно от global stock reconciliation, оба отчёта read-only. NS-131 — state machine/status constraints отдельно от authorization and transaction boundaries. NS-132 — supplier directory/external references и historical sender snapshot; supplier не объединяется автоматически с seller/buyer directory КП. NS-133 — сквозная acceptance matrix разложена по role permissions, partial receipt, idempotency, concurrency, fault injection и migration compatibility; существующее направление ролей (директор — полный доступ, кладовщик — операционные действия, менеджер — просмотр) не смешивается с отдельным решением о том, кто подтверждает dispatch и нужен ли самостоятельный PO в MVP.

NS-134 подтверждён как формальная модель buckets: physical stock, reserve, free, internal transit и incoming supplier quantity; supplier incoming не входит в stock/free до фактической приёмки. NS-136 связан с CR-STK-016/002: DB constraints дополняют серверную валидацию; до миграции нужен read-only violation report и безопасный план, без автоматического исправления количеств. Новых canonical requirements/families не создавалось; использованы существующие CR-INB, CR-STK, CR-PRD, CR-ACL и CR-OPS controls.

Все десять implementation statuses остаются NOT_VERIFIED. Это семантическая трассировка; повторная проверка реализации, запуск тестов и migration/restore checks в этом пакете не проводились. REVIEW_COMPLETE не присваивался. Код, SQLite schema/data, каталог, складские остатки и пользовательские данные не изменялись. Тесты/build/CI не запускались.

| Batch 012 | 111–120 | REVIEWED / OWNER DECISIONS OPEN | 10 строк разобраны: 8 SEMANTIC_REVIEWED, 2 OWNER_DECISION_REQUIRED; NS-141 оставлен на решение о включении inventory count в MVP и полномочиях утверждения; NS-145 связан с существующим backup/RPO/RTO decision; implementation NOT_VERIFIED |

## 6.5. Текущий счётчик после Batch 012

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 28 |
| SEMANTIC_REVIEWED | 100 |
| OWNER_DECISION_REQUIRED | 20 |
| NOT_STARTED | 420 |
| **Всего** | **568** |

Batch 012: review_no 111–120 (8 SEMANTIC_REVIEWED и 2 OWNER_DECISION_REQUIRED). Всего обработано 120 строк: 100 SEMANTIC_REVIEWED, 20 OWNER_DECISION_REQUIRED и 28 collision-only rows; 420 строк NOT_STARTED. NS-137 отнесён к строгой валидации количеств; NS-138 — к underflow/conditional update; NS-139 и NS-140 сохраняют отдельные reservation/transfer reconciliation invariants; NS-142 — read-only reconciliation; NS-143 — полнота предметного ledger; NS-144 — контролируемое correction workflow; NS-146 — fault/concurrency acceptance tests. NS-141 требует решения о MVP и approval authority для инвентаризации. NS-145 не создаёт новый вопрос: связан с ранее открытыми RPO/RTO, backup policy и ответственным за restore. Все десять implementation statuses оставлены NOT_VERIFIED; REVIEW_COMPLETE не присваивался. Код, SQLite, каталог и остатки не изменялись; тесты/build/CI/restore drill не запускались.

| Batch 013 | 121–130 | REVIEWED / OWNER DECISIONS OPEN | 10 строк разобраны: 8 SEMANTIC_REVIEWED, 2 OWNER_DECISION_REQUIRED; NS-154/155 связаны с существующим NS-052 backup/RPO/RTO decision; implementation NOT_VERIFIED |

## 6.6. Текущий счётчик после Batch 013

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 28 |
| SEMANTIC_REVIEWED | 108 |
| OWNER_DECISION_REQUIRED | 22 |
| NOT_STARTED | 410 |
| **Всего** | **568** |

Batch 013: review_no 121–130 (8 SEMANTIC_REVIEWED и 2 OWNER_DECISION_REQUIRED). Всего обработано 130 строк: 108 SEMANTIC_REVIEWED, 22 OWNER_DECISION_REQUIRED и 28 collision-only rows; 410 строк NOT_STARTED. NS-147 трассирован к immutable product history/versioning; NS-148 — к immutable warehouse identity snapshots; NS-149 — к полноте before/after quantity ledger; NS-150 — к tamper-evident integrity; NS-151 — к cross-domain lifecycle audit; NS-152 — к non-destructive catalog replacement; NS-153 — к полному audit export; NS-156 — к восстановлению из проверенной backup, а не из неполного ledger. NS-154/155 требуют решений о backup schedule/retention/off-site/encryption/owner и RPO/RTO/restore cadence; они объединены с существующим NS-052 и не создают отдельного дублирующего бизнес-вопроса. Все десять implementation statuses оставлены NOT_VERIFIED; REVIEW_COMPLETE не присваивался. Код, SQLite, каталог, остатки и пользовательские данные не изменялись; тесты/build/CI/backup/restore drill не запускались.

| Batch 014 | 131–140 | REVIEWED / OWNER DECISIONS OPEN | 10 строк разобраны: 4 SEMANTIC_REVIEWED, 6 OWNER_DECISION_REQUIRED; NS-160/161/162/164/165/166 требуют явных решений по least privilege, account enumeration, admin cardinality, password lifecycle, MFA и session policy; implementation NOT_VERIFIED |

## 6.7. Текущий счётчик после Batch 014

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 28 |
| SEMANTIC_REVIEWED | 112 |
| OWNER_DECISION_REQUIRED | 28 |
| NOT_STARTED | 400 |
| **Всего** | **568** |

Batch 014: review_no 131–140 (4 SEMANTIC_REVIEWED и 6 OWNER_DECISION_REQUIRED). Всего обработано 140 строк: 112 SEMANTIC_REVIEWED, 28 OWNER_DECISION_REQUIRED и 28 collision-only rows; 400 строк NOT_STARTED. NS-157 отнесён к сохранению исторических ссылок и запрету orphan references; NS-158 — к regression suite полного audit export; NS-159 — к endpoint×role×action server-side RBAC matrix; NS-163 — к immutable employee/member identity и actor attribution. NS-160 требует утвердить read least privilege по FX history, ledger, warehouses, CSV export и account hints; NS-161 — решить account enumeration в bootstrap; NS-162 — определить допустимую cardinality активных admin; NS-164 — утвердить password lifecycle/legacy sunset; NS-165 — принять решение о MFA scope/method; NS-166 — утвердить session inventory/revocation/device/idle policy. Owner decisions не трактуются как уже утверждённые решения. Все десять implementation statuses оставлены NOT_VERIFIED либо NEEDS_OWNER_DECISION; REVIEW_COMPLETE не присваивался. Код, SQLite, каталог, остатки и учётные записи не изменялись; тесты/build/CI не запускались.

| Batch 015 | 141–150 | REVIEWED / ONE OWNER DECISION OPEN | 10 строк разобраны: 9 SEMANTIC_REVIEWED, 1 OWNER_DECISION_REQUIRED; NS-171 оставляет открытыми absolute TTL, idle timeout, cleanup cadence и clock-skew policy. Добавлены CR-PRD-011, CR-SYNC-013, CR-STK-018 и CR-STK-019 в canonical register. |

## 6.8. Текущий счётчик после Batch 015

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 28 |
| SEMANTIC_REVIEWED | 121 |
| OWNER_DECISION_REQUIRED | 29 |
| NOT_STARTED | 390 |
| **Всего** | **568** |

Batch 015: review_no 141–150 (9 SEMANTIC_REVIEWED и 1 OWNER_DECISION_REQUIRED). Всего обработано 150 строк: 121 SEMANTIC_REVIEWED, 29 OWNER_DECISION_REQUIRED и 28 collision-only rows; 390 строк NOT_STARTED. NS-167 консолидирован с impersonation/actor attribution (CR-ACL-008/009), NS-169 — с account lifecycle audit attribution/evidence (CR-ACL-008/011, CR-AUDIT-002), NS-170 — с session revocation race acceptance (CR-ACL-012/CR-SEC-003/CR-SYNC-004), NS-172 — с интегрированной security regression suite (CR-ACL-012/CR-SEC-010/CR-OPS-012). NS-168 выделен как deployment-specific CSRF/proxy acceptance. NS-171 остаётся owner decision по absolute TTL, idle timeout, cleanup и clock skew; связан с NS-166, а не считается решённым. NS-173…NS-176 потребовали четырёх недостающих листовых канонических требований: CR-PRD-011 (подключение каталога к paginated API), CR-SYNC-013 (bounded bootstrap/resource split), CR-STK-018 (transfer pagination) и CR-STK-019 (reservation pagination). Они добавлены в рабочий canonical register. Все implementation statuses оставлены NOT_VERIFIED либо NEEDS_OWNER_DECISION; REVIEW_COMPLETE не присваивался. Код, SQLite, каталог, остатки и учётные записи не изменялись; тесты/build/CI/benchmark не запускались.

| Batch 016 | 151–160 | REVIEWED / OWNER DECISIONS OPEN | 10 строк разобраны: 8 SEMANTIC_REVIEWED, 2 OWNER_DECISION_REQUIRED; NS-181 требует утвердить workload profiles и p50/p95 latency/memory/payload budgets; NS-184 — численные bootstrap/resource payload и serialization budgets. Новых canonical requirements не создавалось. |

## 6.9. Текущий счётчик после Batch 016

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 28 |
| SEMANTIC_REVIEWED | 129 |
| OWNER_DECISION_REQUIRED | 31 |
| NOT_STARTED | 380 |
| **Всего** | **568** |

Batch 016: review_no 151–160 (8 SEMANTIC_REVIEWED и 2 OWNER_DECISION_REQUIRED). Полностью семантически разобрано 160 строк (129 SEMANTIC_REVIEWED и 31 OWNER_DECISION_REQUIRED); отдельно остаются 28 collision-only rows, ожидающих полной проверки, и 380 NOT_STARTED. NS-177 — инкрементальное обновление затронутого ресурса после mutation (CR-SYNC-001/002/006/013); NS-178 — измеряемая стратегия SKU/name search (CR-PRD-010/011, CR-SYNC-013); NS-179 — стабильный cursor/keyset pagination с unique tie-breaker для больших журналов и документов (CR-STK-018/019, CR-AUDIT-003, CR-REG-004, CR-SYNC-003); NS-180 — EXPLAIN QUERY PLAN acceptance для критичных запросов (CR-OPS-010/012 и затронутые resource families); NS-182 — клиентская virtualization и ограничение DOM/computation (CR-PRD-010/011, CR-STK-018/019, CR-SYNC-013); NS-183 — evidence-driven index governance и безопасные обратимые миграции (CR-OPS-008/010/012); NS-185 — измерение SQLite read/write contention, busy timeout/retry, long transactions и event-loop latency (CR-OPS-005/008/010/012); NS-186 — воспроизводимая performance regression suite и CI smoke profiles (CR-OPS-009/010/012). NS-181 оставлен OWNER_DECISION_REQUIRED до утверждения ожидаемого профиля нагрузки и p50/p95 latency, memory и payload budgets; NS-184 — до утверждения численных лимитов bootstrap/resource payload и времени сериализации. Все implementation statuses оставлены NOT_VERIFIED либо NEEDS_OWNER_DECISION; REVIEW_COMPLETE не присваивался. Новые canonical requirements не создавались: использованы существующие CR families/keys. Код, SQLite, каталог, остатки и пользовательские данные не изменялись; тесты/build/CI/benchmark не запускались.

| Batch 017 | 161–170 | REVIEWED / OWNER DECISION OPEN | 10 строк CSV-аудита разобраны: 9 SEMANTIC_REVIEWED, 1 OWNER_DECISION_REQUIRED. NS-187…NS-196 сопоставлены с существующими CR-CSV-001…010, CR-PRD, CR-STK, CR-INB, CR-OPS и CR-SEC; новых canonical requirements не создавалось. |

## 6.10. Текущий счётчик после Batch 017

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 28 |
| SEMANTIC_REVIEWED | 138 |
| OWNER_DECISION_REQUIRED | 32 |
| NOT_STARTED | 370 |
| **Всего** | **568** |

Batch 017: review_no 161–170 (9 SEMANTIC_REVIEWED и 1 OWNER_DECISION_REQUIRED). NS-187 — deterministic SKU/product identity matching and explicit ambiguity block → CR-CSV-002; NS-188 — duplicate and catalog-conflict detection before confirm → CR-CSV-003; NS-189 — field-by-field blank-cell policy (preserve/clear/invalid) → CR-CSV-004, оставлен OWNER_DECISION_REQUIRED и присоединён к уже существующему решению CR-CSV §10.2; NS-190 — strict numeric validation without coercive rounding/clamping → CR-CSV-004 + CR-STK-002; NS-191 — documented UTF-8 CSV dialect, delimiters, quoting and malformed-input errors → CR-CSV-005; NS-192 — formula-safe, correctly escaped spreadsheet exports → CR-CSV-010 + CR-SEC-008; NS-193 — immutable preview plan, hash, catalog version and single-use confirm token → CR-CSV-006; NS-194 — import batch idempotency and concurrency conflict handling → CR-CSV-007 + CR-STK-007/008; NS-195 — non-destructive NSCOM import preserving identities, buckets and references → CR-CSV-001 + CR-PRD/CR-STK/CR-OPS; NS-196 — explicit warehouse columns and separate supplier transit workflow → CR-CSV-004 + CR-INB-009 + CR-STK-001/002. Existing canonical keys were reused; no new canonical requirement was needed. All implementation statuses remain NOT_VERIFIED except NS-189 NEEDS_OWNER_DECISION; REVIEW_COMPLETE was not assigned. Code, SQLite, catalog, stock, user data and historical audits were not modified; tests/build/CI were not run.

| Batch 018 | 171–180 | REVIEWED / OWNER DECISIONS OPEN | 10 строк разобраны: 8 SEMANTIC_REVIEWED, 2 OWNER_DECISION_REQUIRED. NS-197/198 оставлены на утверждение численных upload limits и официального versioned template/schema policy; NS-199…206 сопоставлены с существующими CR-CSV, CR-STK, CR-ACL, CR-FIN, CR-OPS и CR-SEC. Новых canonical requirements не создавалось. |

## 6.11. Текущий счётчик после Batch 018

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 28 |
| SEMANTIC_REVIEWED | 146 |
| OWNER_DECISION_REQUIRED | 34 |
| NOT_STARTED | 360 |
| **Всего** | **568** |

Batch 018: review_no 171–180 (8 SEMANTIC_REVIEWED и 2 OWNER_DECISION_REQUIRED). NS-197 — bounded CSV upload/processing: file/row/column/cell/time and memory budgets → CR-CSV-010 + CR-OPS-011; numeric limits требуют решения владельца и консолидации с NS-181/184/210. NS-198 — versioned official CSV template/schema and backward compatibility → CR-CSV-004/005/009; owner decision required по официальным колонкам, версиям и compatibility window, связать с NS-189. NS-199 — all-or-nothing import with fault injection/rollback/FK/reconciliation/concurrency → CR-CSV-007 + CR-STK-003/008/015. NS-200 — integrated CSV golden-fixture/round-trip acceptance suite → CR-CSV-005…010 + CR-STK-001/014. NS-201 — runtime request schemas before store invocation → CR-SEC-010 + CR-ACL-002 + CR-STK-002 + CR-CSV-005. NS-202 — strict boolean and no transfer fast-path bypass → CR-STK-009/010 + CR-ACL-002 + CR-STK-002. NS-203 — strict integer quantities at HTTP boundary → CR-STK-002/003. NS-204 — fail-closed enum/filter/resource validation → CR-ACL-002 + CR-CSV-004 + CR-STK-009/018/019. NS-205 — safe PATCH omitted/null semantics and price-tier preservation → CR-FIN-002 + CR-CSV-004 + CR-PRD-001; explicitly distinct from CSV empty-cell behavior. NS-206 — stable 400/413/415 parser/request errors and sanitized 500 → CR-OPS-006/010 + CR-SEC-010. Existing canonical keys were reused; no new requirement was added. Implementation statuses remain NOT_VERIFIED except NS-197/198 NEEDS_OWNER_DECISION; REVIEW_COMPLETE was not assigned. Code, SQLite, catalog, stock, user data and historical audit source were not modified; tests/build/CI were not run.

| Batch 019 | 181–190 | REVIEWED / OWNER DECISION OPEN | 10 строк разобраны: 9 SEMANTIC_REVIEWED, 1 OWNER_DECISION_REQUIRED. NS-209 сопоставлен с уже существующим cross-domain idempotency contract CR-STK-007/CR-CSV-007/CR-INB-007 и ранее рассмотренным NS-094 (review_no 068); NS-210 присоединён к лимитам NS-197. NS-211…216 сопоставлены с CR-OPS-006/007/009/012; новых canonical requirements не создавалось. |

## 6.12. Текущий счётчик после Batch 019

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 28 |
| SEMANTIC_REVIEWED | 155 |
| OWNER_DECISION_REQUIRED | 35 |
| NOT_STARTED | 350 |
| **Всего** | **568** |

Batch 019: review_no 181–190 (9 SEMANTIC_REVIEWED и 1 OWNER_DECISION_REQUIRED). NS-207 — async Express 4 rejected-promise forwarding to central error middleware → CR-OPS-010/006; distinct from parser status contract NS-206. NS-208 — isolated-DB HTTP API acceptance suite covering valid/invalid payloads, roles, parser status and zero side effects on rejection → CR-OPS-012 + CR-SEC-010 + CR-ACL-012 + CR-STK/CR-CSV route contracts. NS-209 — idempotent POST replay and atomic persistence of key/result → MERGE into existing CR-STK-007, CR-CSV-007 and CR-INB-007 cross-domain invariant, already covered by NS-094 at review_no 068; no duplicate canonical key. NS-210 — bounded request/body/CSV/field/duration/rate processing → OWNER_DECISION_REQUIRED, consolidated with NS-197 (review_no 171) and performance budget cluster NS-181/184/210; numerical envelope depends on workload and hosting decision. NS-211 — fail-closed production startup/no Vite fallback → CR-OPS-006/009. NS-212 — Node.js runtime range/engines/production command → CR-OPS-006. NS-213 — reproducible npm ci/lockfile consistency → CR-OPS-006/009. NS-214 — staged TypeScript strictness and explicit exceptions → CR-OPS-006/009. NS-215 — safe liveness/readiness and SQLite/migration readiness → CR-OPS-007/009. NS-216 — SIGTERM/SIGINT graceful shutdown, drain requests and close DB → CR-OPS-007/012. Existing canonical requirements reused; no new CR key was created. Implementation statuses remain NOT_VERIFIED except NS-210 NEEDS_OWNER_DECISION; REVIEW_COMPLETE was not assigned. Code, configuration, SQLite, catalog, stock, user data and historical audit source were not modified; tests/build/CI and production startup were not run.


| Batch 020 | 191–200 | REVIEWED / OWNER DECISION OPEN | 10 строк production/sync аудита разобраны: 9 SEMANTIC_REVIEWED, 1 OWNER_DECISION_REQUIRED. NS-217→CR-OPS-009/012; NS-218 оставлен на утверждение deployment topology и операционного владельца с консолидацией NS-053 и backup decision cluster; NS-219/220→CR-OPS-006; NS-221…225→CR-SYNC-001…005; NS-226→CR-SYNC-006 + существующие доменные idempotency contracts CR-STK-007/CR-CSV-007/CR-INB-007. Новых canonical requirements не создавалось. |

## 6.13. Текущий счётчик после Batch 020

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 28 |
| SEMANTIC_REVIEWED | 164 |
| OWNER_DECISION_REQUIRED | 36 |
| NOT_STARTED | 340 |
| **Всего** | **568** |

Batch 020: review_no 191–200 (9 SEMANTIC_REVIEWED и 1 OWNER_DECISION_REQUIRED). NS-217 — production smoke acceptance (production build/start, SPA route, health/readiness, DB initialization and fail-closed missing-dist behavior) → CR-OPS-009/012, related runtime contract CR-OPS-006. NS-218 — deployment topology approval → OWNER_DECISION_REQUIRED, mapped to CR-OPS-006/009/012 and consolidated with existing hosting decision NS-053 plus backup/RPO/RTO owner-decision cluster NS-052/145/154/155; hosting, persistent volume/DB_PATH, trusted proxy/TLS, backup/restore, monitoring, rollback, migrations and accountable owner must not be guessed. NS-219 — typed environment contract and fail-fast startup validation → CR-OPS-006. NS-220 — scoped package/version/startup-log/operational metadata identity cleanup after release identity approval → CR-OPS-006; no broad cosmetic rename authorized. NS-221 — mutation success separated from refresh failure → CR-SYNC-001. NS-222 — centralized snapshot freshness state → CR-SYNC-002. NS-223 — stale response/request generation protection → CR-SYNC-003. NS-224 — session-generation/user-context response isolation → CR-SYNC-004, related full client session reset CR-SEC-004 and server identity controls CR-ACL. NS-225 — modal submitting/close/reopen policy → CR-SYNC-005, distinct from modal accessibility lifecycle CR-SYNC-010. NS-226 — unknown mutation outcome and safe retry UX → CR-SYNC-006 plus existing server/domain idempotency guarantees CR-STK-007/CR-CSV-007/CR-INB-007; previously consolidated idempotency invariant is not duplicated. Existing canonical requirements reused; no new CR key was created. Implementation statuses remain NOT_VERIFIED except NS-218 NEEDS_OWNER_DECISION; REVIEW_COMPLETE was not assigned. Code, configuration, SQLite, catalog, stock, user data and historical audit source were not modified; tests/build/CI were not run.


| Batch 021 | 201–210 | REVIEWED / OWNER DECISION OPEN | 10 строк sync/security аудита разобраны: 9 SEMANTIC_REVIEWED, 1 OWNER_DECISION_REQUIRED. NS-227→CR-SYNC-007 (+ stock conflict controls); NS-228/229 объединены в существующий CR-SYNC-008; NS-230→CR-SYNC-009; NS-231/232→CR-SEC-001/002; NS-233 оставлен на owner approval целевой cookie/Bearer session architecture (CR-SEC-003); NS-234→CR-SEC-004/CR-SYNC-004; NS-235→CR-SEC-005; NS-236→CR-SEC-006. Новых canonical requirements не создавалось. |

## 6.14. Текущий счётчик после Batch 021

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 28 |
| SEMANTIC_REVIEWED | 173 |
| OWNER_DECISION_REQUIRED | 37 |
| NOT_STARTED | 330 |
| **Всего** | **568** |

Batch 021: review_no 201–210 (9 SEMANTIC_REVIEWED и 1 OWNER_DECISION_REQUIRED). NS-227 — refresh snapshot after stock/reservation/transfer conflict, show current quantities and reason, require explicit user reconfirmation → CR-SYNC-007 plus stock transaction/conflict controls CR-STK-003/008; automatic mutation retry prohibited. NS-228 — local loading/error/retry feedback for auxiliary lists → MERGE into CR-SYNC-008 with NS-229. NS-229 — unified network/offline/timeout/abort/HTTP/parser error contract, correlation ID, sanitized client errors and distinction between abort and unknown write outcome → same CR-SYNC-008, operational correlation/redaction cross-reference CR-OPS-010; no duplicate requirement. NS-230 — deterministic frontend concurrency acceptance tests for out-of-order responses, mutation/refresh split, session switch, modal double-submit, stale stock conflict and timeout/retry → CR-SYNC-009. NS-231 — safe React text/attribute rendering and raw HTML threat-review exception policy → CR-SEC-001. NS-232 — browser storage allowlist and prohibition on persistent tokens/passwords/sensitive business data absent approval → CR-SEC-002. NS-233 — target cookie/Bearer session architecture and cookie/CSRF/token lifecycle policy → OWNER_DECISION_REQUIRED, CR-SEC-003 with CR-ACL-011 and CR-OPS-011 dependencies; existing dual cookie + in-memory Bearer behavior does not settle the target architecture. NS-234 — complete reset of session-scoped UI state on logout/expiry/login/impersonation → CR-SEC-004, generation guard CR-SYNC-004 and server identity CR-ACL; expands and consolidates NS-224, no duplicate key. NS-235 — security response header baseline → CR-SEC-005 with production response verification CR-OPS-009. NS-236 — CSP origin allowlist and external Google Fonts vs self-hosted choice → CR-SEC-006, distinct from header baseline. Existing canonical requirements reused; no new CR key was created. Implementation statuses remain NOT_VERIFIED except NS-233 NEEDS_OWNER_DECISION; REVIEW_COMPLETE was not assigned. Code, configuration, SQLite, catalog, stock, user data and historical audit source were not modified; tests/build/CI/security scans were not run.


| Batch 022 | 211–220 | REVIEWED / OWNER DECISIONS OPEN | 10 строк разобраны; 8 SEMANTIC_REVIEWED, 2 OWNER_DECISION_REQUIRED; NS-237→CR-SEC-007; NS-238 объединён с CR-SEC-008 и CR-CSV; NS-239→CR-SEC-009; NS-240→CR-SEC-010 + CR-OPS acceptance; NS-241…246 сведены с CR-OPS-001…005; implementation NOT_VERIFIED, кроме owner-decision rows |

## 6.23. Текущий счётчик после Batch 022

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 28 |
| SEMANTIC_REVIEWED | 181 |
| OWNER_DECISION_REQUIRED | 39 |
| NOT_STARTED | 320 |
| **Всего** | **568** |

Batch 022: review_no 211–220 (8 SEMANTIC_REVIEWED и 2 OWNER_DECISION_REQUIRED). Полностью разобрано 220 строк: 181 SEMANTIC_REVIEWED и 39 OWNER_DECISION_REQUIRED; 28 collision rows ожидают полного review; 320 строки NOT_STARTED. NS-242 (backup schedule/retention/off-site/encryption/access/owner) и NS-245 (RPO/RTO/recovery authority/responders) оставлены открытыми решениями владельца; они уточняют существующий CR-OPS-002 и CR-OPS-004, а не создают новые canonical requirements. NS-238 не дублирует CSV Formula Injection: файловые границы относятся к CR-SEC-008, CSV serializer/import semantics остаются в CR-CSV. NS-240 — cross-family production security acceptance, без отдельного дублирующего CR. Все восемь semantic-reviewed строк имеют implementation status NOT_VERIFIED; две owner-decision строки — NEEDS_OWNER_DECISION. REVIEW_COMPLETE не присваивался.

Код, конфигурация, SQLite, каталог, складские остатки и пользовательские данные не изменялись. Тесты/build/CI/security scans/backup/restore drills не запускались.


| Batch 023 | 221–230 | REVIEWED / OWNER DECISIONS OPEN | 10 строк разобраны; 8 SEMANTIC_REVIEWED, 2 OWNER_DECISION_REQUIRED; NS-247→CR-OPS-008; NS-248→CR-CSV-010/CR-SEC-008/CR-OPS-011; NS-249→CR-CSV-006/007/010; NS-250→CR-CSV-009/010; NS-251→CR-SEC-008; NS-252→CR-ACL/CR-CSV/CR-AUDIT; NS-253…256→CR-OPS-009…012 |

## 6.24. Текущий счётчик после Batch 023

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 28 |
| SEMANTIC_REVIEWED | 189 |
| OWNER_DECISION_REQUIRED | 41 |
| NOT_STARTED | 310 |
| **Всего** | **568** |

Batch 023: review_no 221–230 (8 SEMANTIC_REVIEWED и 2 OWNER_DECISION_REQUIRED). Полностью разобрано 230 строк: 189 SEMANTIC_REVIEWED и 41 OWNER_DECISION_REQUIRED; 28 collision rows ожидают полного semantic review; 310 строк NOT_STARTED. NS-248 оставлен owner decision по конкретным числовым upload/parser budgets и status contract; NS-252 — по export role/field/archive/audit matrix. Остальные требования объединены с существующими CR-OPS/CR-CSV/CR-SEC без создания дубликатов. Implementation statuses: 8 NOT_VERIFIED, 2 NEEDS_OWNER_DECISION; REVIEW_COMPLETE не присваивался.

Код, конфигурация, SQLite, каталог, остатки и пользовательские данные не изменялись. Тесты/build/CI/security scans не запускались.

| Batch 024 | 231–240 | REVIEWED / OWNER DECISIONS OPEN | 10 строк разобраны: 8 SEMANTIC_REVIEWED, 2 OWNER_DECISION_REQUIRED; NS-257→CR-OPS-011/CR-SEC-003/010; NS-258→CR-OPS-010/012 (owner decision по thresholds/retention/response owner); NS-259→CR-FIN-005/006 + CR-OPS-012; NS-260→CR-FIN-005/006 + CR-OPS-011; NS-261→CR-OPS-008/012; NS-262→CR-OPS-005/007/009/012; NS-263→CR-OPS-006/009/010 + CR-SEC-010; NS-264→CR-ACL-002/012; NS-265→CR-ACL-012/CR-OPS-012; NS-266→CR-ACL-002/008/012 + CR-AUDIT-003 (owner decision по базовой видимости журнала) |

## 6.25. Текущий счётчик после Batch 024

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 28 |
| SEMANTIC_REVIEWED | 197 |
| OWNER_DECISION_REQUIRED | 43 |
| NOT_STARTED | 300 |
| **Всего** | **568** |

Batch 024: review_no 231–240 (8 SEMANTIC_REVIEWED и 2 OWNER_DECISION_REQUIRED). Полностью разобрано 240 строк: 197 SEMANTIC_REVIEWED и 43 OWNER_DECISION_REQUIRED; 28 collision rows ожидают полного semantic review; 300 строк NOT_STARTED. NS-257 фиксирует same-origin как базовую модель и точный CORS/credential/CSRF contract для отдельного origin. NS-258 требует owner-approved thresholds, retention и operational response ownership для security/availability monitoring. NS-259 отделяет пассивную FX outage resilience (last-known-good, freshness, bounded retry/negative cache/coalescing) от NS-260, который регулирует принудительный refresh, permission, cooldown и concurrency. NS-261 связан с конкурентным startup/migration safety; NS-262 — с согласованной SQLite WAL topology, ingress/origin boundary и readiness, без предположения о фактическом hosting. NS-263 — единый middleware error propagation contract, не дубликат client-side error UX. NS-264 задаёт авторитетную role × resource × action матрицу; NS-265 — исполняемую HTTP regression suite с проверкой отсутствия side effects; NS-266 оставлен owner decision, поскольку audit block 47 не утверждает scope и поля базового журнала для менеджера/кладовщика. Новых canonical requirements не создавалось. Implementation statuses: 8 NOT_VERIFIED, 2 NEEDS_OWNER_DECISION; REVIEW_COMPLETE не присваивался.

Код, конфигурация, SQLite, каталог, складские остатки и пользовательские данные не изменялись. Тесты/build/CI/security scans, migration concurrency tests, provider outage tests и production deployment checks не запускались.

| Batch 025 | 241–250 | REVIEWED | 10 строк разобраны: 10 SEMANTIC_REVIEWED; NS-267→CR-ACL-002/012 + CR-SEC-002; NS-268→CR-ACL-008/009/012; NS-269/270→CR-STK-003/004/015; NS-271 MERGE→CR-STK-004/015; NS-272→CR-STK-016/CR-OPS-008; NS-273→CR-STK-003/007/008/015; NS-274→CR-INB-001/003; NS-275→CR-INB-002/009; NS-276→CR-INB-005/006 + CR-STK-003/004 |

## 6.26. Текущий счётчик после Batch 025

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 28 |
| SEMANTIC_REVIEWED | 207 |
| OWNER_DECISION_REQUIRED | 43 |
| NOT_STARTED | 290 |
| **Всего** | **568** |

Batch 025: review_no 241–250 (10 SEMANTIC_REVIEWED). Полностью разобрано 250 строк: 207 SEMANTIC_REVIEWED и 43 OWNER_DECISION_REQUIRED; 28 collision rows ожидают полного semantic review; 290 строк NOT_STARTED. NS-267 фиксирует минимальный account-switch response для non-admin (только id/name), но историческое исправление полного team-directory disclosure не считается текущей runtime-проверкой. NS-268 требует сохранять effective actor и acting administrator при impersonation на всех mutation/session boundaries. NS-269 и NS-270 — отдельные bucket preconditions для reserve и internal transit; mismatch должен завершаться атомарным отказом без изменения stock/status/ledger. NS-271 объединён с существующим CR-STK-004: запрет clamp arithmetic в обычных бизнес-переходах; reconciliation остаётся отдельным контролируемым процессом CR-STK-015. NS-272 дополняет DB-level constraints и безопасную миграцию по CR-STK-016/CR-OPS-008; никаких schema/data changes не выполнялось. NS-273 — fault-injection/concurrency/idempotency evidence suite. NS-274/275/276 уточняют supplier shipment entity, lifecycle review item и partial receipt; internal transfer остаётся отдельной сущностью. Новых canonical requirements не создавалось. Все 10 строк имеют implementation status NOT_VERIFIED; REVIEW_COMPLETE не присваивался.

Код, конфигурация, SQLite, каталог, складские остатки и пользовательские данные не изменялись. Тесты/build/CI, fault-injection, multi-connection, migration и supplier-receipt runtime tests не запускались.


## Batch 026 — review_no 251–260 (NS-277–NS-286)

Дата: 2026-12-03. Источники сверены с checkpoint lines 2334–2339 и 2377–2380; tracker обновлён построчно.

| review_no | Legacy | Решение | Canonical mapping |
|---:|---|---|---|
| 251 | NS-277 | KEEP SEPARATE — SEMANTIC_REVIEWED | CR-INB-006/007; CR-STK-007/008 |
| 252 | NS-278 | KEEP SEPARATE — SEMANTIC_REVIEWED | CR-INB-009; CR-ACL-008; CR-AUDIT-001/002 |
| 253 | NS-279 | NEEDS OWNER DECISION | CR-CSV-006/007; CR-INB-002 |
| 254 | NS-280 | NEEDS OWNER DECISION | CR-ACL-002/012; CR-INB-002/005/006 |
| 255 | NS-281 | KEEP SEPARATE — SEMANTIC_REVIEWED | CR-INB-006/008; CR-STK-003/004 |
| 256 | NS-282 | KEEP SEPARATE — SEMANTIC_REVIEWED | CR-INB-003/009; CR-CSV-006/007; CR-AUDIT-002 |
| 257 | NS-283 | KEEP SEPARATE — SEMANTIC_REVIEWED | CR-CSV-009/010; CR-STK-003; CR-INB-006 |
| 258 | NS-284 | KEEP SEPARATE — SEMANTIC_REVIEWED | CR-CSV-004/006 |
| 259 | NS-285 | KEEP SEPARATE — SEMANTIC_REVIEWED | CR-PRD-001/003; CR-CSV-004/006 |
| 260 | NS-286 | KEEP SEPARATE — SEMANTIC_REVIEWED | CR-CSV-003/004/006 |

Итог пакета: 8 SEMANTIC_REVIEWED, 2 OWNER_DECISION_REQUIRED; новых canonical requirements нет. NS-279 требует решения о нормализации содержимого CSV и business-key дубликатах между разными файлами; NS-280 — утверждённой role/action matrix для просмотра, оформления, закрытия и приёмки входящих поставок. Implementation status для всех десяти строк — NOT_VERIFIED либо NEEDS_OWNER_DECISION; code/test verification не выполнялась. REVIEW_COMPLETE не присваивался.

### Счётчики после Batch 026

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 28 |
| SEMANTIC_REVIEWED | 215 |
| OWNER_DECISION_REQUIRED | 45 |
| NOT_STARTED | 280 |
| SOURCE_RECOVERY_REQUIRED | 0 |
| IN_PROGRESS | 0 |
| REVIEW_COMPLETE | 0 |
| **Всего** | **568** |

Код, SQLite, каталог, остатки и пользовательские данные не изменялись. Тесты/build/CI не запускались.


## Batch 027 — review_no 261–270 (NS-287–NS-296)

Дата: 2026-12-03. Исходные определения сверены с checkpoint lines 2381–2386 и 2425–2428; контекст блоков 50–51 прочитан. Все 10 строк получили индивидуальное решение.

| review_no | Legacy | Решение | Canonical mapping |
|---:|---|---|---|
| 261 | NS-287 | KEEP SEPARATE — SEMANTIC_REVIEWED | CR-CSV-006/010; CR-STK-003/016 |
| 262 | NS-288 | KEEP SEPARATE — SEMANTIC_REVIEWED | CR-CSV-010; CR-PRD-006; CR-STK-016; CR-OPS-008 |
| 263 | NS-289 | KEEP SEPARATE — SEMANTIC_REVIEWED | CR-CSV-006/010; CR-SYNC-008; CR-OPS-008 |
| 264 | NS-290 | KEEP SEPARATE — SEMANTIC_REVIEWED | CR-CSV-009/010; CR-AUDIT-001/002; CR-ACL-008 |
| 265 | NS-291 | KEEP SEPARATE — SEMANTIC_REVIEWED | CR-CSV-006/010; CR-STK-003 |
| 266 | NS-292 | NEEDS OWNER DECISION | CR-CSV-010; CR-OPS-011/012; CR-SEC-008 |
| 267 | NS-293 | KEEP SEPARATE — SEMANTIC_REVIEWED | CR-PRD-001/002; CR-OPS-008 |
| 268 | NS-294 | NEEDS OWNER DECISION | CR-PRD-001/003; CR-CSV-004/006 |
| 269 | NS-295 | KEEP SEPARATE — SEMANTIC_REVIEWED | CR-PRD-004/005; CR-STK-003; CR-INB-003 |
| 270 | NS-296 | KEEP SEPARATE — SEMANTIC_REVIEWED | CR-PRD-005/006; CR-AUDIT-001; CR-ACL-008 |

Итог: 8 SEMANTIC_REVIEWED, 2 OWNER_DECISION_REQUIRED; новых canonical requirements нет. NS-292 объединён с существующим owner decision по лимитам CSV/HTTP/performance; NS-294 — с решениями по SKU uniqueness/reuse и matching policy. NS-288 фиксирует, что destructive replace_all не разрешён в NSCOM MVP. NS-295/296 связаны с ранее открытыми решениями по archive blockers и privileged recovery.

### Счётчики после Batch 027

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 28 |
| SEMANTIC_REVIEWED | 223 |
| OWNER_DECISION_REQUIRED | 47 |
| NOT_STARTED | 270 |
| SOURCE_RECOVERY_REQUIRED | 0 |
| IN_PROGRESS | 0 |
| REVIEW_COMPLETE | 0 |
| **Всего** | **568** |

Implementation status не повышался выше NOT_VERIFIED, кроме owner-decision строк. REVIEW_COMPLETE не присваивался. Код, SQLite, каталог, остатки и пользовательские данные не изменялись; тесты/build/CI не запускались.


## Batch 028 — review_no 271–280 (NS-297–NS-306)

Дата: 2026-12-03. Проверены полные формулировки checkpoint lines 2429–2433 и 2504–2508, а также соответствующие CR-PRD-001…009, CR-STK, CR-AUDIT и связанные финансовые/quote dependencies. Все десять source rows семантически разобраны и сопоставлены с существующими canonical requirements; новых CR не создавалось.

| review_no | Legacy | Решение | Canonical mapping |
|---:|---|---|---|
| 271 | NS-297 | MERGE — SEMANTIC_REVIEWED | CR-PRD-003; CR-STK-014/016; CR-AUDIT-001 |
| 272 | NS-298 | MERGE — SEMANTIC_REVIEWED | CR-PRD-004; CR-FIN; CR-QTE; CR-STK-014 |
| 273 | NS-299 | MERGE — SEMANTIC_REVIEWED | CR-PRD-005/007; CR-AUDIT-001; CR-ACL-008 |
| 274 | NS-300 | MERGE — SEMANTIC_REVIEWED | CR-PRD-003/006; CR-REG; CR-AUDIT-001 |
| 275 | NS-301 | MERGE — SEMANTIC_REVIEWED | CR-PRD-009; CR-CSV-010; CR-STK-016; CR-AUDIT-001 |
| 276 | NS-302 | MERGE — SEMANTIC_REVIEWED | CR-PRD-005/007; CR-AUDIT-001; CR-ACL-008 |
| 277 | NS-303 | MERGE — SEMANTIC_REVIEWED | CR-PRD-005/007; CR-FIN |
| 278 | NS-304 | MERGE — SEMANTIC_REVIEWED | CR-PRD-005/007 |
| 279 | NS-305 | MERGE — SEMANTIC_REVIEWED | CR-PRD-006/003; CR-REG; CR-AUDIT-001 |
| 280 | NS-306 | MERGE — SEMANTIC_REVIEWED | CR-PRD-006/005 |

Все десять строк являются уточнениями уже существующих канонических правил; NS-301 — набор проверок, а не отдельная бизнес-функция. Отдельно сохранено различие между product identity snapshots и коммерческими price/FX snapshots (CR-FIN/CR-QTE). Implementation status всех строк оставлен NOT_VERIFIED: текущие исторические аудиты содержат наблюдения, но в этом пакете код/тесты повторно не проверялись. REVIEW_COMPLETE не присваивался.

### Счётчики после Batch 028

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 28 |
| SEMANTIC_REVIEWED | 233 |
| OWNER_DECISION_REQUIRED | 47 |
| NOT_STARTED | 260 |
| SOURCE_RECOVERY_REQUIRED | 0 |
| IN_PROGRESS | 0 |
| REVIEW_COMPLETE | 0 |
| **Всего** | **568** |

Код, SQLite, каталог, остатки и пользовательские данные не изменялись. Тесты/build/CI не запускались.


## Batch 029 — review_no 281–290 (NS-307–NS-316)

Дата: 2026-12-03. Сверены исходные формулировки NS-307…NS-312 в checkpoint lines 2509–2514 и NS-313…NS-316 в lines 2581–2584, с контекстом аудита 53 и существующими CR-PRD/CSV/FIN/QTE/STK/AUDIT/ACL. Все десять строк получили индивидуальное решение.

| review_no | Legacy | Решение | Canonical mapping |
|---:|---|---|---|
| 281 | NS-307 | MERGE — SEMANTIC_REVIEWED | CR-PRD-008; CR-AUDIT-001 |
| 282 | NS-308 | MERGE — SEMANTIC_REVIEWED | CR-CSV-006/007/008; CR-PRD-005/008; CR-AUDIT-001 |
| 283 | NS-309 | MERGE — SEMANTIC_REVIEWED | CR-PRD-001/008; CR-CSV-001/006/007 |
| 284 | NS-310 | MERGE — SEMANTIC_REVIEWED | CR-PRD-007; CR-AUDIT-001/002 |
| 285 | NS-311 | MERGE — SEMANTIC_REVIEWED | CR-FIN-004/009; CR-FIN-007/008; CR-PRD-004; CR-QTE-004/006 |
| 286 | NS-312 | MERGE — SEMANTIC_REVIEWED | CR-PRD-009; CR-FIN-010; CR-CSV-006/007/008; CR-AUDIT-001; CR-ACL-008 |
| 287 | NS-313 | NEEDS OWNER DECISION | CR-STK-006; CR-FIN-009; CR-QTE-008 |
| 288 | NS-314 | KEEP SEPARATE — SEMANTIC_REVIEWED | CR-STK-006; CR-FIN-009; CR-AUDIT-001; CR-ACL-008 |
| 289 | NS-315 | NEEDS OWNER DECISION | CR-FIN-004/005/006; CR-QTE-006 |
| 290 | NS-316 | NEEDS OWNER DECISION | CR-FIN-002/003/007/008/009/010; CR-QTE-004/006 |

Итог: 7 SEMANTIC_REVIEWED, 3 OWNER_DECISION_REQUIRED; новых canonical requirements нет. При первичной записи пакета была обнаружена ошибка индексации полей tracker; она исправлена отдельным commit до завершения пакета. Итоговые статусы и счётчики проверены повторным чтением tracker. NS-313 оставлен на решение о том, является ли резерв ценовым обязательством и когда фиксируется цена. NS-315 требует выбора FX policy/authority/freeze point. NS-316 требует точных денежных и налоговых правил. NS-314 сохранён отдельным действием переоценки резерва, условным по решению NS-313. Implementation status reviewed rows NOT_VERIFIED; owner-decision rows NEEDS_OWNER_DECISION. REVIEW_COMPLETE не присваивался.

### Счётчики после Batch 029

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 28 |
| SEMANTIC_REVIEWED | 240 |
| OWNER_DECISION_REQUIRED | 50 |
| NOT_STARTED | 250 |
| SOURCE_RECOVERY_REQUIRED | 0 |
| IN_PROGRESS | 0 |
| REVIEW_COMPLETE | 0 |
| **Всего** | **568** |

Код, SQLite, каталог, остатки и пользовательские данные не изменялись. Тесты/build/CI не запускались.


## Batch 030 — review_no 291–300 (NS-317–NS-326)

Дата: 2026-12-03. Проверены полные исходные формулировки NS-317…NS-321 из аудита 53 (checkpoint lines 2585–2589) и NS-322…NS-326 из аудита 54 (checkpoint lines 2751–2755), включая контекст модели КП, продавцов/контрагентов, документов и валютной политики. Все десять строк получили индивидуальное семантическое решение.

| review_no | Legacy | Решение | Canonical mapping |
|---:|---|---|---|
| 291 | NS-317 | MERGE — SEMANTIC_REVIEWED | CR-QTE-004/006; CR-FIN-009; CR-PRD-004 |
| 292 | NS-318 | MERGE — SEMANTIC_REVIEWED | CR-FIN-005; CR-FIN-004/006; CR-OPS; CR-AUDIT-002/003 |
| 293 | NS-319 | NEEDS OWNER DECISION | CR-FIN-001/009; CR-STK; CR-OPS |
| 294 | NS-320 | NEEDS OWNER DECISION | CR-STK; CR-FIN-001/009 |
| 295 | NS-321 | MERGE — SEMANTIC_REVIEWED | CR-FIN-010; CR-PRD-009; CR-QTE-009; CR-STK; CR-AUDIT-001 |
| 296 | NS-322 | MERGE — SEMANTIC_REVIEWED | CR-QTE-002; CR-ACL-005/004 |
| 297 | NS-323 | MERGE — SEMANTIC_REVIEWED | CR-QTE-002; CR-PRD-004; CR-DOC-006/012 |
| 298 | NS-324 | MERGE — SEMANTIC_REVIEWED | CR-QTE-003; CR-ACL-006 |
| 299 | NS-325 | MERGE — SEMANTIC_REVIEWED | CR-QTE-003/006; CR-PRD-004; CR-AUDIT-001/002; CR-ACL-006/010 |
| 300 | NS-326 | NEEDS OWNER DECISION | CR-QTE-005; CR-ACL-004/005; CR-OPS |

Итог: 7 SEMANTIC_REVIEWED, 3 OWNER_DECISION_REQUIRED; новых canonical requirements нет. NS-319 оставлен на решение, входит ли отдельная модель purchase/landed/accounting cost в MVP или Future. NS-320 требует решения о необходимости оценки стоимости внутренних перемещений. NS-326: атомарная уникальность и concurrency semantics уже канонизированы, но схема нумерации (общая/по продавцу, префикс/год и момент выделения номера) требует владельца. Implementation status reviewed rows NOT_VERIFIED; owner-decision rows NEEDS_OWNER_DECISION. REVIEW_COMPLETE не присваивался.

### Счётчики после Batch 030

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 28 |
| SEMANTIC_REVIEWED | 247 |
| OWNER_DECISION_REQUIRED | 53 |
| NOT_STARTED | 240 |
| SOURCE_RECOVERY_REQUIRED | 0 |
| IN_PROGRESS | 0 |
| REVIEW_COMPLETE | 0 |
| **Всего** | **568** |

Код, SQLite, каталог, остатки и пользовательские данные не изменялись. Тесты/build/CI не запускались.


## Batch 031 — review_no 301–310 (NS-327–NS-336)

Дата: 2026-12-03. Проверены исходные определения NS-327…NS-336 из аудита 54 (checkpoint lines 2756–2765) и контекст разделов 54.10–54.11: quote lifecycle, структурированные строки, immutable revisions, финансовая модель, preview/edit, артефакты, branding, резервы и права. Все десять строк получили индивидуальное решение.

| review_no | Legacy | Решение | Canonical mapping |
|---:|---|---|---|
| 301 | NS-327 | MERGE — SEMANTIC_REVIEWED | CR-QTE-006/009; CR-AUDIT-001/002; CR-ACL-008 |
| 302 | NS-328 | MERGE — SEMANTIC_REVIEWED | CR-QTE-001/004/007; CR-FIN-002/003/007/008/009 |
| 303 | NS-329 | MERGE — SEMANTIC_REVIEWED | CR-QTE-006; CR-PRD-004; CR-FIN-009; CR-DOC-002/003; CR-AUDIT-001/002 |
| 304 | NS-330 | NEEDS OWNER DECISION | CR-FIN-001/002/003/004/006/007/008/009; CR-QTE-006 |
| 305 | NS-331 | MERGE — SEMANTIC_REVIEWED | CR-QTE-007/006; CR-FIN-002/003/009; CR-ACL-002/008 |
| 306 | NS-332 | MERGE — SEMANTIC_REVIEWED | CR-DOC-001/002/008/010/014; CR-QTE-006; CR-FIN-010 |
| 307 | NS-333 | MERGE — SEMANTIC_REVIEWED | CR-DOC-006/007/012; CR-ACL-002/010; CR-OPS |
| 308 | NS-334 | MERGE — SEMANTIC_REVIEWED | CR-DOC-003/009/010/013/014; CR-ACL-010; CR-OPS; CR-AUDIT-002/003 |
| 309 | NS-335 | MERGE — SEMANTIC_REVIEWED | CR-QTE-008; CR-STK-003/005/006/007/008; CR-FIN-009; CR-AUDIT-001; CR-ACL-008 |
| 310 | NS-336 | NEEDS OWNER DECISION | CR-ACL-001/002/003/004/005/010/012; CR-QTE-006; CR-REG-001/004 |

Итог: 8 SEMANTIC_REVIEWED, 2 OWNER_DECISION_REQUIRED; новых canonical requirements нет. NS-330 консолидирован с ранее открытыми решениями NS-315/316 по валютам, FX, налогам и округлению. NS-336 требует конкретной матрицы владения и видимости КП: self-only/shared, редактирование чужих черновиков, полномочия директора и seller allowlist; исключение кладовщика из quote-действий уже закреплено. NS-335 требует отдельной атомарной команды создания резерва; частичное/мультискладское резервирование и поведение при истечении/отмене КП остаются вопросами владельца. Implementation status reviewed rows NOT_VERIFIED; owner-decision rows NEEDS_OWNER_DECISION. REVIEW_COMPLETE не присваивался.

### Счётчики после Batch 031

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 28 |
| SEMANTIC_REVIEWED | 255 |
| OWNER_DECISION_REQUIRED | 55 |
| NOT_STARTED | 230 |
| SOURCE_RECOVERY_REQUIRED | 0 |
| IN_PROGRESS | 0 |
| REVIEW_COMPLETE | 0 |
| **Всего** | **568** |

Код, SQLite, каталог, остатки и пользовательские данные не изменялись. Тесты/build/CI не запускались.


## Batch 032 — review_no 311–320 (NS-337–NS-346)

Дата: 2026-12-03. Проверены определения NS-337–NS-338 из аудита 54 (checkpoint lines 2766–2767) и NS-339–NS-346 из аудита 55 (checkpoint lines 2907–2914), включая открытые вопросы и итог блока 55. Все десять строк получили индивидуальное семантическое решение.

| review_no | Legacy | Решение | Canonical mapping |
|---:|---|---|---|
| 311 | NS-337 | MERGE — SEMANTIC_REVIEWED | CR-REG-001/003/004/005/006/011/012; CR-ACL-002/003/004/005; CR-QTE-009 |
| 312 | NS-338 | MERGE — SEMANTIC_REVIEWED | CR-QTE-005/006/007/008/009; CR-DOC-007/008/009/014; CR-FIN-010; CR-STK-007/008; CR-ACL-012; CR-AUDIT-001/002 |
| 313 | NS-339 | NEEDS OWNER DECISION | CR-PRD-001/003/005; CR-QTE-004; CR-CSV |
| 314 | NS-340 | NEEDS OWNER DECISION | CR-STK-002/003/004/008/016; CR-QTE-004; CR-FIN-002/003; CR-PRD-003 |
| 315 | NS-341 | NEEDS OWNER DECISION | CR-QTE-001/006; CR-DOC-001/004/012; CR-ACL-002 |
| 316 | NS-342 | NEEDS OWNER DECISION | CR-QTE-001/006; CR-DOC-001/004/012; CR-STK-009 |
| 317 | NS-343 | MERGE — SEMANTIC_REVIEWED | CR-QTE-002; CR-ACL-002/005; CR-DOC-001/006/007/012; CR-FIN-009 |
| 318 | NS-344 | NEEDS OWNER DECISION | CR-QTE-003; CR-ACL-002/006; CR-DOC-001/012 |
| 319 | NS-345 | MERGE — SEMANTIC_REVIEWED | CR-DOC-001/004/005/010/012; CR-QTE-006; CR-ACL-002/004 |
| 320 | NS-346 | NEEDS OWNER DECISION | CR-DOC-005/012; CR-OPS-005/006/010; CR-QTE-005/009; CR-AUDIT-002 |

Итог: 4 SEMANTIC_REVIEWED, 6 OWNER_DECISION_REQUIRED; новых canonical requirements нет. Важные границы: NS-340 не разрешает менять существующие складские количества без утверждённой миграции; NS-342 — коммерческие условия доставки, не внутреннее перемещение; NS-343 расширяет уже существующий seller directory, а не создаёт новый; NS-345 требует version pinning шаблона в snapshot; NS-346 оставляет locale/timezone политику на решение владельца. NS-339/340 требуют единой политики единиц и точности для каталога, КП и склада. NS-341/342/344 требуют реальных справочных значений и схем обязательных реквизитов от владельца.

Implementation status для семантически разобранных строк — NOT_VERIFIED; для owner-decision rows — NEEDS_OWNER_DECISION. REVIEW_COMPLETE не присваивался.

### Счётчики после Batch 032

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 28 |
| SEMANTIC_REVIEWED | 259 |
| OWNER_DECISION_REQUIRED | 61 |
| NOT_STARTED | 220 |
| SOURCE_RECOVERY_REQUIRED | 0 |
| IN_PROGRESS | 0 |
| REVIEW_COMPLETE | 0 |
| **Всего** | **568** |

Код, SQLite, каталог, остатки и пользовательские данные не изменялись. Тесты/build/CI не запускались.


## Batch 033 — review_no 321–330 (NS-347–NS-356)

Дата: 2026-12-03. Проверены NS-347–NS-348 из аудита 55 (checkpoint lines 2915–2916) и NS-349–NS-356 из аудита 56 (checkpoint lines 3034–3041), включая анализ существующей taxonomy, открытые решения владельца и ограничения на миграцию.

| review_no | Legacy | Решение | Canonical mapping |
|---:|---|---|---|
| 321 | NS-347 | MERGE — SEMANTIC_REVIEWED | CR-FIN-001/002/003/007/009/010; CR-DOC-001/005/014; CR-QTE-006 |
| 322 | NS-348 | MERGE — SEMANTIC_REVIEWED | CR-ACL-002/004/005/010/012; CR-DOC-006/007/012; CR-AUDIT-001/002/003; CR-OPS |
| 323 | NS-349 | NEEDS OWNER DECISION | CR-PRD-001/003/005/008/010; CR-CSV-001/005/006/009; CR-ACL-002/004 |
| 324 | NS-350 | NEEDS OWNER DECISION | CR-PRD-003/005/008; CR-CSV-002/003/005/006/007/009 |
| 325 | NS-351 | MERGE — SEMANTIC_REVIEWED | CR-PRD-001/003/005/008/009; CR-CSV-005/006/007 |
| 326 | NS-352 | MERGE — SEMANTIC_REVIEWED | CR-CSV-001/004/005/006/007/008/009/010; CR-PRD-003/005/008 |
| 327 | NS-353 | MERGE — SEMANTIC_REVIEWED | CR-CSV-001/002/003/005/006/007/008; CR-PRD-003/008/009 |
| 328 | NS-354 | MERGE — SEMANTIC_REVIEWED | CR-PRD-010/011; CR-CSV-005/010 |
| 329 | NS-355 | NEEDS OWNER DECISION | CR-PRD-001/003/005/008; CR-CSV-005/009; CR-QTE-004 |
| 330 | NS-356 | NEEDS OWNER DECISION | CR-PRD-001/003/004/005; CR-QTE-004; CR-CSV-005/009; CR-ACL-002/003/005 |

Итог: 6 SEMANTIC_REVIEWED, 4 OWNER_DECISION_REQUIRED; новых canonical requirements нет. NS-349 продолжает ранее открытый NS-060 (free text vs managed taxonomy). NS-350 зависит от утверждённой иерархии и read-only inventory distinct values/collisions. NS-351 требует серверной целостности parent-child и защиты используемых узлов. NS-352/353 разделяют строгую схему нового CSV и ограниченную legacy compatibility с диагностикой ambiguity. NS-354 унифицирует search fields между клиентом и сервером. NS-355/356 не позволяют выдумывать атрибуты: сначала владелец подтверждает реальные поля и примеры ассортимента.

Критическое ограничение аудита: существующие свободнотекстовые значения и ID сохраняются. Никакая нормализация, переименование, объединение taxonomy values или миграция каталога в рамках этой проверки не выполняется. Для reviewed rows implementation status NOT_VERIFIED; для owner-decision rows NEEDS_OWNER_DECISION. REVIEW_COMPLETE не присваивался.

### Счётчики после Batch 033

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 28 |
| SEMANTIC_REVIEWED | 265 |
| OWNER_DECISION_REQUIRED | 65 |
| NOT_STARTED | 210 |
| SOURCE_RECOVERY_REQUIRED | 0 |
| IN_PROGRESS | 0 |
| REVIEW_COMPLETE | 0 |
| **Всего** | **568** |

Код, SQLite, каталог, остатки и пользовательские данные не изменялись. Тесты/build/CI не запускались.


## Batch 034 — review_no 331–340 (NS-357–NS-366)

Дата: 2026-12-03. Проверены NS-357–NS-360 из аудита 56 (checkpoint lines 3042–3045) и NS-361–NS-366 из аудита 57 (checkpoint lines 3144–3149), с учетом findings 57.3–57.6 и owner decisions 57.8. Все десять определений разобраны отдельно.

| review_no | Legacy | Решение | Canonical mapping |
|---:|---|---|---|
| 331 | NS-357 | NEEDS OWNER DECISION | CR-PRD-003/004/005; CR-DOC-007/009/013; CR-OPS-006/010; CR-ACL-002/010 |
| 332 | NS-358 | MERGE — SEMANTIC_REVIEWED | CR-QTE-004/006; CR-PRD-004; CR-FIN-009; CR-DOC-001/002/003; CR-AUDIT-001/002 |
| 333 | NS-359 | MERGE — SEMANTIC_REVIEWED | CR-ACL-002/004/005/007/008/012; CR-PRD-005/007/008; CR-AUDIT-001/002/003 |
| 334 | NS-360 | MERGE — SEMANTIC_REVIEWED | CR-PRD-003/005/008/009; CR-CSV-003/006/007/008; CR-ACL-004/008; CR-OPS-008 |
| 335 | NS-361 | MERGE — SEMANTIC_REVIEWED | CR-PRD-001/003/005/009; CR-ACL-002/008; CR-AUDIT-001/002 |
| 336 | NS-362 | MERGE — SEMANTIC_REVIEWED | CR-PRD-005/006/007/009; CR-SYNC; CR-ACL-002/008; CR-AUDIT-001/002 |
| 337 | NS-363 | MERGE — SEMANTIC_REVIEWED | CR-PRD-005/006/007/009; CR-AUDIT-001/002/003; CR-STK-001/010/016 |
| 338 | NS-364 | MERGE — SEMANTIC_REVIEWED | CR-PRD-005/007/008/009; CR-AUDIT-001/002/003; CR-ACL-002/008 |
| 339 | NS-365 | NEEDS OWNER DECISION | CR-PRD-002/003/009; CR-STK-002/003/004/008/016; CR-INB; CR-QTE-008; CR-ACL-002/004 |
| 340 | NS-366 | NEEDS OWNER DECISION | CR-PRD-002/003/006/007/009; CR-STK-002/003/004/008/016; CR-INB; CR-QTE-006/009; CR-AUDIT-001/002; CR-ACL-002/004 |

Итог: 7 SEMANTIC_REVIEWED, 3 OWNER_DECISION_REQUIRED; новых canonical requirements нет. NS-357: наличие media/documents в MVP и quote output не утверждено; текущий аудит не обнаружил media table/upload/storage policy, но это не является разрешением на реализацию. NS-358: quote line должен хранить immutable product/selected-attribute snapshot и рендериться без зависимости от текущей карточки. NS-359: права на товар, цену и taxonomy разделяются, audit diff охватывает subgroup и все утвержденные поля. NS-360: миграция taxonomy только после inventory, collision report, approved mapping, FK-impact и rollback; миграцию в audit phase не проводить. NS-361/362: стабильный immutable ID и optimistic concurrency. NS-363 отделяет content revisions от stock/activity history. NS-364 требует полный typed before/after diff. NS-365/366 оставляют владельцу политику archive blockers и restore eligibility/authority при ненулевых stock/reserve/transit и открытых операциях.

Критические safety invariants: archive/restore не должны сбрасывать, перемещать или перераспределять количества; исторические КП должны читаться из immutable snapshots; архивный товар не должен исчезать из исторической документации; restore сохраняет исходный ID и ссылки. Implementation status reviewed rows NOT_VERIFIED; owner-decision rows NEEDS_OWNER_DECISION. REVIEW_COMPLETE не присваивался.

### Счётчики после Batch 034

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 28 |
| SEMANTIC_REVIEWED | 272 |
| OWNER_DECISION_REQUIRED | 68 |
| NOT_STARTED | 200 |
| SOURCE_RECOVERY_REQUIRED | 0 |
| IN_PROGRESS | 0 |
| REVIEW_COMPLETE | 0 |
| **Всего** | **568** |

Код, SQLite, каталог, остатки и пользовательские данные не изменялись. Тесты/build/CI не запускались.


## Batch 035 — review_no 341–350 (NS-367–NS-376)

Дата: 2026-12-03. Проверены NS-367–NS-373 из аудита 57 (checkpoint lines 3150–3156) и NS-374–NS-376 из аудита 58 (checkpoint lines 3244–3246), с учетом findings 57.3–57.8 и 58.2–58.8. Все десять определений семантически разобраны.

| review_no | Legacy | Решение | Canonical mapping |
|---:|---|---|---|
| 341 | NS-367 | MERGE — SEMANTIC_REVIEWED | CR-PRD-002/003/005/009; CR-ACL-002/004; CR-AUDIT-001/002 |
| 342 | NS-368 | NEEDS OWNER DECISION | CR-ACL-002/004/005/008/012; CR-PRD-005/007/008; CR-AUDIT-001/002/003 |
| 343 | NS-369 | NEEDS OWNER DECISION | CR-PRD-003/004/005; CR-DOC-007/009/013; CR-OPS-006/010; CR-ACL-002/010; CR-AUDIT-001/002 |
| 344 | NS-370 | MERGE — SEMANTIC_REVIEWED | CR-QTE-004/006/008; CR-PRD-004/005; CR-FIN-009; CR-DOC-001/002/003; CR-AUDIT-001/002 |
| 345 | NS-371 | NEEDS OWNER DECISION | CR-PRD-005/006/007/009; CR-STK-001/002/003/004/008/016; CR-INB; CR-QTE-006/008/009; CR-AUDIT-001/002; CR-OPS-008 |
| 346 | NS-372 | NEEDS OWNER DECISION | CR-PRD-002/003/006/007/009; CR-STK-002/003/004/008/016; CR-INB; CR-ACL-002/004; CR-AUDIT-001/002 |
| 347 | NS-373 | MERGE — SEMANTIC_REVIEWED | CR-PRD-001/002/003/005/006/007/009; CR-STK-002/003/004/008/016; CR-INB; CR-QTE-004/006/008/009; CR-ACL-002/004/008; CR-AUDIT-001/002/003 |
| 348 | NS-374 | MERGE — SEMANTIC_REVIEWED | CR-QTE-006/008/009; CR-STK-002/003/004/008/016; CR-PRD-004/005/009; CR-ACL-002/004/008; CR-AUDIT-001/002/003 |
| 349 | NS-375 | MERGE — SEMANTIC_REVIEWED | CR-QTE-006/008/009; CR-STK-002/003/004/008/016; CR-PRD-004/005/009; CR-ACL-002/004/008; CR-AUDIT-001/002/003 |
| 350 | NS-376 | MERGE — SEMANTIC_REVIEWED | CR-STK-002/003/004/008/016; CR-QTE-006/008/009; CR-PRD-002/003/009; CR-ACL-002/004/008; CR-SYNC; CR-AUDIT-001/002/003 |

Итог: 6 SEMANTIC_REVIEWED, 4 OWNER_DECISION_REQUIRED; новых canonical requirements нет. NS-367 фиксирует архив как обратимое состояние, а не hard delete, с корректной терминологией и impact report. NS-368 оставляет владельцу утверждение role/action/field matrix, консолидируя NS-336/359. NS-369 — решение о media/document assets и их MVP/quote scope, консолидируя NS-357. NS-370 подтверждает выбор только активных товаров для новых КП и immutable historical quote-line snapshots. NS-371 требует целостности всех operational и historical references; retention/hard-delete policy требует решения владельца и консолидируется с NS-056. NS-372 — restore preconditions/authority, консолидируется с NS-365/366. NS-373 — acceptance matrix, не самостоятельная новая функция. NS-374/375/376 — quote-line reservation linkage, отдельное подтвержденное действие резерва и серверная атомарная перепроверка active product/warehouse/free quantity.

Резерв не должен создаваться сохранением/редактированием/экспортом КП. Цена и FX остаются в quote snapshot, а не в reservation. Клиентская доступность — только предварительная подсказка; сервер проверяет остаток при commit. Текущий последовательный тест не доказывает конкурентную безопасность двух HTTP-запросов/процессов. Текущее округление количества через Math.round и отсутствие idempotency key зафиксированы как дефекты/недостающие требования; не считать их исправленными. Implementation status reviewed rows NOT_VERIFIED; owner-decision rows NEEDS_OWNER_DECISION. REVIEW_COMPLETE не присваивался.

### Счётчики после Batch 035

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 28 |
| SEMANTIC_REVIEWED | 278 |
| OWNER_DECISION_REQUIRED | 72 |
| NOT_STARTED | 190 |
| SOURCE_RECOVERY_REQUIRED | 0 |
| IN_PROGRESS | 0 |
| REVIEW_COMPLETE | 0 |
| **Всего** | **568** |

Код, SQLite, каталог, остатки и пользовательские данные не изменялись. Тесты/build/CI не запускались.

## Batch 036 — review_no 351–360 (NS-377–NS-386)

Дата: 2026-12-03. Проверены NS-377–NS-385 из аудита 58 (checkpoint lines 3247–3255) и NS-386 из аудита 59 (checkpoint line 3324), с учетом требований и owner decisions разделов 58.7–58.8 и 59.6–59.7. Все десять исходных определений рассмотрены отдельно.

| review_no | Legacy | Решение | Canonical mapping |
|---:|---|---|---|
| 351 | NS-377 | MERGE — SEMANTIC_REVIEWED | CR-STK-002 |
| 352 | NS-378 | MERGE — SEMANTIC_REVIEWED | CR-STK-003/007/008 |
| 353 | NS-379 | MERGE — SEMANTIC_REVIEWED | CR-STK-006; CR-QTE-008 |
| 354 | NS-380 | MERGE — SEMANTIC_REVIEWED | CR-STK-004/006/008 |
| 355 | NS-381 | MERGE — SEMANTIC_REVIEWED | CR-QTE-004/008; CR-FIN-009; CR-STK-006 |
| 356 | NS-382 | MERGE — SEMANTIC_REVIEWED | CR-STK-014; CR-ACL-008; CR-AUDIT-001/002/003 |
| 357 | NS-383 | MERGE — SEMANTIC_REVIEWED | CR-STK-001/004/005/015/016 |
| 358 | NS-384 | NEEDS OWNER DECISION | CR-ACL-002/003/004/007/008; CR-STK-006 |
| 359 | NS-385 | NEEDS OWNER DECISION | CR-STK-006/007/014; CR-QTE-006/009 |
| 360 | NS-386 | MERGE — SEMANTIC_REVIEWED | CR-ACL-002/003/004/006/007; CR-QTE-001/006/009; CR-REG; CR-DOC |

Итог: 8 SEMANTIC_REVIEWED, 2 OWNER_DECISION_REQUIRED; новых canonical requirements нет. NS-377 полностью покрывается строгим quantity invariant CR-STK-002; не смешивать точность денежных значений с целочисленными складскими количествами. NS-378 связывает operation key, payload fingerprint, уникальность и replay результата; idempotency остается отдельной гарантией от транзакционной атомарности и multi-process concurrency. NS-379/380 уточняют существующий reservation lifecycle: requested/reserved/fulfilled/released/remaining, частичное исполнение, изменение только дельты и optimistic concurrency. NS-381 сохраняет денежный snapshot исключительно в quote line/CR-FIN, а reservation остается складским обязательством. NS-382 требует stable actor ID/time и append-only evidence, не подменяя authorization. NS-383 объединяет bucket invariants, aggregate consistency и read-only reconciliation без clamp/автоматического исправления. NS-384 консолидирован с существующими owner questions по правам менеджеров на собственные/чужие резервы и минимальным складским доступом. NS-385 требует решения владельца по сроку, моменту начала, продлению, истечению и влиянию статуса КП. NS-386 покрывается существующей server-side record ACL; list/detail/read/update/status/export/download и связанные строки/артефакты должны проверяться сервером, а UI-фильтрация не является защитой.

Implementation status для восьми семантически разобранных строк оставлен NOT_VERIFIED; для двух owner-decision rows — NEEDS_OWNER_DECISION. Предыдущие bounded code findings не трактуются как свежая проверка реализации в этом пакете. REVIEW_COMPLETE не присваивался.

### Счётчики после Batch 036

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 28 |
| SEMANTIC_REVIEWED | 286 |
| OWNER_DECISION_REQUIRED | 74 |
| NOT_STARTED | 180 |
| SOURCE_RECOVERY_REQUIRED | 0 |
| IN_PROGRESS | 0 |
| REVIEW_COMPLETE | 0 |
| **Всего** | **568** |

Код, SQLite, каталог, остатки и пользовательские данные не изменялись. Тесты/build/CI не запускались.

## Batch 037 — review_no 361–370 (NS-387–NS-396)

Дата: 2026-12-03. Проверены десять строк аудита 59, checkpoint lines 3325–3334, с учетом полного раздела 59.5–59.7 и существующих CR-ACL/CR-QTE/CR-AUDIT. Все исходные определения рассмотрены по отдельности.

| review_no | Legacy | Решение | Canonical mapping |
|---:|---|---|---|
| 361 | NS-387 | MERGE — SEMANTIC_REVIEWED | CR-ACL-001/008 |
| 362 | NS-388 | NEEDS OWNER DECISION | CR-ACL-003/004/011 |
| 363 | NS-389 | MERGE — SEMANTIC_REVIEWED | CR-ACL-004/002; CR-QTE-001/009 |
| 364 | NS-390 | MERGE — SEMANTIC_REVIEWED | CR-ACL-007/002; CR-QTE-008 |
| 365 | NS-391 | NEEDS OWNER DECISION | CR-ACL-006/002; CR-QTE-003 |
| 366 | NS-392 | NEEDS OWNER DECISION | CR-ACL-005/002; CR-QTE-002 |
| 367 | NS-393 | NEEDS OWNER DECISION | CR-ACL-001/002/003/007/008; CR-STK-006 |
| 368 | NS-394 | MERGE — SEMANTIC_REVIEWED | CR-QTE-009; CR-ACL-008/009; CR-AUDIT-001/002/003 |
| 369 | NS-395 | MERGE — SEMANTIC_REVIEWED | CR-ACL-008/009; CR-QTE-009; CR-AUDIT-001 |
| 370 | NS-396 | MERGE — SEMANTIC_REVIEWED | CR-ACL-012 and related ACL controls |

Итог: 6 SEMANTIC_REVIEWED, 4 OWNER_DECISION_REQUIRED; новых canonical requirements нет. NS-387 требует стабильного owner_member_id и actor IDs, отделяя автора от текущего ответственного и не используя display name/login как ACL key. NS-388 — решение own-only vs company-wide manager visibility и правила reassignment/delegation; own-only остается безопасным default до утверждения. NS-389 подтверждает руководительский обзор компании, но глобальный просмотр не означает неограниченное делегированное редактирование. NS-390 требует минимизации складского DTO/API: кладовщик получает только поля для исполнения, без цен/скидок/маржи и ненужных реквизитов. NS-391 оставляет владельцу выбор общего корпоративного справочника контрагентов или per-manager ownership и точную матрицу операций/контактных данных. NS-392 требует seller allowlist на backend; владелец утверждает назначение, множественный доступ и исключения. NS-393 разделяет стабильного creator identity и текущего ответственного, но права менеджеров на чужие резервы и полномочия кладовщика остаются owner decision и консолидируются с NS-384. NS-394 требует неизменяемой истории версий/событий КП с actor/effective role/impersonator/time/operation ID/structured diff; не смешивать с stock ledger. NS-395 сохраняет одновременно acting admin и effective employee. NS-396 — интеграционная матрица прямых API проверок по роли, ownership, действиям и IDOR; наличие тестового требования не означает существование тестов.

Owner decisions по NS-388, NS-391, NS-392 и NS-393 консолидированы с существующими ACL owner questions; отдельные дубли не создавались. Implementation status для шести semantic rows — NOT_VERIFIED; для четырех owner-decision rows — NEEDS_OWNER_DECISION. Quote module remains absent in previously bounded default-branch scan; this package is semantic consolidation, not a fresh implementation verification. REVIEW_COMPLETE не присваивался.

### Счётчики после Batch 037

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 28 |
| SEMANTIC_REVIEWED | 292 |
| OWNER_DECISION_REQUIRED | 78 |
| NOT_STARTED | 170 |
| SOURCE_RECOVERY_REQUIRED | 0 |
| IN_PROGRESS | 0 |
| REVIEW_COMPLETE | 0 |
| **Всего** | **568** |

Код, SQLite, каталог, остатки и пользовательские данные не изменялись. Тесты/build/CI не запускались.

## Batch 038 — review_no 371–380 (NS-397–NS-406)

Дата: 2026-12-03. Проверены NS-397/398 из аудита 59 (checkpoint lines 3335–3336) и NS-399…406 из аудита 60 (checkpoint lines 3403–3410), включая контекст 60.3–60.8 и существующие канонические CR-QTE/CR-DOC/CR-ACL/CR-FIN/CR-SEC/CR-OPS. Все десять определений рассмотрены отдельно.

| review_no | Legacy | Решение | Canonical mapping |
|---:|---|---|---|
| 371 | NS-397 | MERGE — SEMANTIC_REVIEWED | CR-ACL-007/002/006; CR-DOC-009 |
| 372 | NS-398 | MERGE — SEMANTIC_REVIEWED | CR-ACL-011/012; CR-SEC-003; CR-SYNC |
| 373 | NS-399 | MERGE — SEMANTIC_REVIEWED | CR-QTE-006/009 |
| 374 | NS-400 | MERGE — SEMANTIC_REVIEWED | CR-QTE-006/009; CR-DOC-002/003 |
| 375 | NS-401 | NEEDS OWNER DECISION | CR-QTE-005/006 |
| 376 | NS-402 | MERGE — SEMANTIC_REVIEWED | CR-QTE-005/009 |
| 377 | NS-403 | MERGE — SEMANTIC_REVIEWED | CR-QTE-003/004/006; CR-FIN; CR-DOC-002/003 |
| 378 | NS-404 | MERGE — SEMANTIC_REVIEWED | CR-DOC-004/006/005/003/012 |
| 379 | NS-405 | MERGE — SEMANTIC_REVIEWED | CR-DOC-002/003/009/013 |
| 380 | NS-406 | MERGE — SEMANTIC_REVIEWED | CR-DOC-002/003/008/014 |

Итог: 9 SEMANTIC_REVIEWED, 1 OWNER_DECISION_REQUIRED; новых canonical requirements нет. NS-397 уточняет серверную минимизацию полей в DTO/API, включая косвенные утечки через поиск, totals, экспорт и артефакты; UI hide/show не является ACL. NS-398 объединён с offboarding/session invalidation и ACL regression: смена роли/деактивация должны немедленно лишать действующие сессии устаревших прав; конкретные TTL/MFA/device policies остаются отдельными owner decisions. NS-399 задаёт серверную state machine КП; preview/download не меняют статус. NS-400 требует неизменяемости выпущенной ревизии и бинарного оригинала; исправление создаёт новую ревизию/связанный документ. NS-401 требует различать внутренний ID, draft reference и официальный номер, но точный момент выделения official number и необходимость draft reference остаются решением владельца, консолидированным с NS-326 (review_no 300). NS-402 покрывает техническую атомарность и уникальность нумерации; формат, seller/year scope и момент allocation не выводятся автоматически. NS-403 фиксирует полный snapshot сторон, строк и финансовых значений на каждую выпущенную ревизию, не создавая общий дублирующий snapshot requirement. NS-404 требует immutable version references для шаблонов, брендинга и ресурсов рендеринга. NS-405 сохраняет исходный выпущенный PDF (и только утверждённые optional derivatives) с метаданными и checksum в private storage. NS-406 разделяет выдачу оригинальных bytes и явную генерацию нового derivative, не меняющую original/status/content.

Owner decision по NS-401 консолидирован с NS-326; рекомендация выдавать официальный номер при первом prepared выпуске остаётся рекомендацией, не утверждённым решением. Implementation status для девяти semantic rows — NOT_VERIFIED; для NS-401 — NEEDS_OWNER_DECISION. Ранее в checkpoint зафиксировано отсутствие quote domain model и document artifact subsystem; этот пакет выполняет семантическую трассировку, а не свежую проверку кода. REVIEW_COMPLETE не присваивался.

### Счётчики после Batch 038

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 28 |
| SEMANTIC_REVIEWED | 301 |
| OWNER_DECISION_REQUIRED | 79 |
| NOT_STARTED | 160 |
| SOURCE_RECOVERY_REQUIRED | 0 |
| IN_PROGRESS | 0 |
| REVIEW_COMPLETE | 0 |
| **Всего** | **568** |

Код, SQLite, каталог, остатки и пользовательские данные не изменялись. Тесты/build/CI не запускались.

## Batch 039 — review_no 381–390 (NS-407–NS-416)

Дата: 2026-12-03. Проверены NS-407…411 из аудита 60 (checkpoint lines 3411–3415) и NS-412…416 из аудита 61 (checkpoint lines 3502–3506), включая контекст lifecycle, currency/FX, налоговой модели и скидок, а также существующие CR-QTE/CR-DOC/CR-ACL/CR-OPS/CR-FIN. Все десять строк рассмотрены отдельно.

| review_no | Legacy | Решение | Canonical mapping |
|---:|---|---|---|
| 381 | NS-407 | MERGE — SEMANTIC_REVIEWED | CR-QTE-006/009; CR-DOC-011 |
| 382 | NS-408 | MERGE — SEMANTIC_REVIEWED | CR-QTE-006/009; CR-DOC-002/003 |
| 383 | NS-409 | MERGE — SEMANTIC_REVIEWED | CR-QTE-006/009; CR-DOC-002/003 |
| 384 | NS-410 | MERGE — SEMANTIC_REVIEWED | CR-DOC-003/007/009/010/013/014; CR-ACL-002; CR-OPS |
| 385 | NS-411 | MERGE — SEMANTIC_REVIEWED | CR-QTE-009; CR-DOC-014; CR-FIN-010; CR-ACL-012 |
| 386 | NS-412 | NEEDS OWNER DECISION | CR-FIN-001/009 |
| 387 | NS-413 | MERGE — SEMANTIC_REVIEWED | CR-FIN-004/009; CR-QTE-006 |
| 388 | NS-414 | NEEDS OWNER DECISION | CR-FIN-005/006 |
| 389 | NS-415 | NEEDS OWNER DECISION | CR-FIN-007/009 |
| 390 | NS-416 | NEEDS OWNER DECISION | CR-FIN-008/009 |

Итог: 6 SEMANTIC_REVIEWED, 4 OWNER_DECISION_REQUIRED; новых canonical requirements нет. NS-407 подтверждает, что sent — отдельное явное событие сотрудника, а не следствие скачивания/экспорта; actor/time/channel/recipient/revision фиксируются отдельно от access/download events. NS-408 требует причины и отдельного события отмены prepared/sent при сохранении исходной ревизии, PDF и истории отправки. NS-409 требует явных типизированных связей corrected/replaces/supersedes между ревизиями/КП, не переписывающих старый документ. NS-410 сводит private storage вне web root, непредсказуемые серверные ключи, MIME/size validation, checksum, per-object ACL и согласованный backup/restore к существующим CR-DOC/ACL/OPS. NS-411 — сквозная acceptance матрица разрешённых/запрещённых переходов, повторов команд, конкурентной нумерации, отмены/повторной отправки и immutable snapshots; это обязанность тестирования, не утверждение о существующих тестах. NS-412 разделяет catalog currency, line currency и document currency, но допустимые комбинации и конвертация требуют решения владельца. NS-413 требует immutable FX provenance на каждую выпущенную ревизию; точная политика источника/override уже консолидирована с NS-315/330. NS-414 оставляет открытыми полномочия на FX approval, срок актуальности и stale/unavailable fallback. NS-415 требует утвердить tax regime/rates/inclusion/exemptions per seller; универсальную ставку НДС предполагать нельзя. NS-416 требует утвердить типы/область/порядок скидок, распределение документной скидки и полномочия override.

Четыре owner-decision строки консолидированы с существующими решениями CR-FIN §16 и NS-315/316/330; новых независимых owner questions не добавлено. Implementation status для шести semantic rows — NOT_VERIFIED; для четырёх owner-decision rows — NEEDS_OWNER_DECISION. Ранее checkpoint фиксирует отсутствие полноценной quote financial/tax/discount model; данный пакет выполняет семантическую трассировку, а не свежую проверку кода. REVIEW_COMPLETE не присваивался.

### Счётчики после Batch 039

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 28 |
| SEMANTIC_REVIEWED | 307 |
| OWNER_DECISION_REQUIRED | 83 |
| NOT_STARTED | 150 |
| SOURCE_RECOVERY_REQUIRED | 0 |
| IN_PROGRESS | 0 |
| REVIEW_COMPLETE | 0 |
| **Всего** | **568** |

Код, SQLite, каталог, остатки и пользовательские данные не изменялись. Тесты/build/CI не запускались.

## Batch 040 — review_no 391–400 (NS-417–NS-426)

Дата: 2026-12-03. Проверены NS-417…422 из аудита 61 (checkpoint lines 3507–3512) и NS-423…426 из аудита 62 (checkpoint lines 3630–3633), с контекстом финансовой модели, продавцов, реквизитов и разграничения профиля установки. Все десять строк рассмотрены отдельно.

| review_no | Legacy | Решение | Canonical mapping |
|---:|---|---|---|
| 391 | NS-417 | MERGE — SEMANTIC_REVIEWED | CR-FIN-002 |
| 392 | NS-418 | NEEDS OWNER DECISION | CR-FIN-002/003 |
| 393 | NS-419 | NEEDS OWNER DECISION | CR-FIN-003 |
| 394 | NS-420 | MERGE — SEMANTIC_REVIEWED | CR-FIN-009; CR-QTE-006/003/004 |
| 395 | NS-421 | MERGE — SEMANTIC_REVIEWED | CR-FIN-010; CR-QTE-009; CR-DOC-014 |
| 396 | NS-422 | MERGE — SEMANTIC_REVIEWED | CR-FIN-002/003; CR-DOC-005 |
| 397 | NS-423 | KEEP SEPARATE — SEMANTIC_REVIEWED | CR-OPS-009; CR-QTE-002 |
| 398 | NS-424 | NEEDS OWNER DECISION | CR-QTE-002 |
| 399 | NS-425 | NEEDS OWNER DECISION | CR-QTE-002; CR-FIN-007; CR-DOC-001; CR-ACL-002/006 |
| 400 | NS-426 | NEEDS OWNER DECISION | CR-QTE-002; CR-ACL-005 |

Итог: 5 SEMANTIC_REVIEWED, 5 OWNER_DECISION_REQUIRED; новых canonical requirements нет. NS-417 закреплён в CR-FIN-002: финансовые значения и промежуточные расчёты требуют точного decimal/minor-unit представления; SQLite REAL/JS floating point не могут быть единственным источником истины. NS-418 оставляет владельцу точные scale/precision по валютам, unit price, скидкам, промежуточным величинам и отображению; не переносить универсальные два знака на все этапы. NS-419 требует утверждённого порядка line/discount/tax/document calculations и метода округления, без самовольного выбора half-up/half-even. NS-420 уточняет полный неизменяемый financial snapshot на каждую ревизию и объединён с CR-FIN-009/quote snapshots. NS-421 задаёт тестовую матрицу для границ точности, больших сумм, округления, скидок, налогов после утверждения политики, FX и неизменности исторического КП; тестовое требование не доказывает наличие/успешность тестов. NS-422 разделяет точные хранимые значения и локализованное округлённое отображение UI/PDF. NS-423 сохраняет отдельность CompanyProfile установки и seller registry: автоматическая миграция/тождество запрещены без явного решения. NS-424 требует выбрать поддерживаемые юридические формы продавца и условные поля; юридическую корректность должен подтвердить бухгалтер/юрист. NS-425 оставляет открытым состав и обязательность реквизитов по форме продавца, включая адреса, налоговые и банковские данные; нельзя считать КПП или банковские поля универсально обязательными. NS-426 требует утвердить реальный список продавцов, default assignment и доступность по менеджерам; сама поддержка нескольких записей не решает бизнес-политику.

Пять owner-decision строк консолидированы с существующими решениями NS-315/316/330 (денежная точность, округление, расчёты), NS-344/425/430/431 (seller requisites/tax/bank policy), NS-392 (seller allowlist) и NS-415 (налоговый профиль). Новых независимых owner questions не добавлено. Implementation status для пяти semantic rows — NOT_VERIFIED; для пяти owner-decision rows — NEEDS_OWNER_DECISION. Checkpoint ранее указывает, что decimal-safe quote calculations и полная налоговая/скидочная модель отсутствуют; данный пакет выполняет семантическую трассировку, а не свежую проверку кода. REVIEW_COMPLETE не присваивался.

### Счётчики после Batch 040

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 28 |
| SEMANTIC_REVIEWED | 312 |
| OWNER_DECISION_REQUIRED | 88 |
| NOT_STARTED | 140 |
| SOURCE_RECOVERY_REQUIRED | 0 |
| IN_PROGRESS | 0 |
| REVIEW_COMPLETE | 0 |
| **Всего** | **568** |

Код, SQLite, каталог, остатки и пользовательские данные не изменялись. Тесты/build/CI не запускались.

## Batch 041 — review_no 401–410 (NS-427–NS-436)

Дата: 2026-12-03. Проверены NS-427…NS-435 из аудита 62 (checkpoint lines 3634–3642) и NS-436 из аудита 63 (checkpoint line 3764), с контекстом открытых решений по справочнику контрагентов, seller requisites, snapshots, истории и шаблонам КП.

| review_no | Legacy | Решение | Canonical mapping |
|---:|---|---|---|
| 401 | NS-427 | NEEDS OWNER DECISION | CR-QTE-003; CR-ACL-006 |
| 402 | NS-428 | NEEDS OWNER DECISION | CR-QTE-003; CR-ACL-006 |
| 403 | NS-429 | NEEDS OWNER DECISION | CR-QTE-003; CR-DOC-001 |
| 404 | NS-430 | NEEDS OWNER DECISION | CR-QTE-002/003; CR-ACL-002/006; CR-DOC-001/009 |
| 405 | NS-431 | NEEDS OWNER DECISION | CR-FIN-007; CR-QTE-002 |
| 406 | NS-432 | MERGE — SEMANTIC_REVIEWED | CR-QTE-003; CR-DOC-001/002/003 |
| 407 | NS-433 | MERGE — SEMANTIC_REVIEWED | CR-QTE-003; CR-AUDIT-001/002; CR-ACL-008 |
| 408 | NS-434 | MERGE — SEMANTIC_REVIEWED | CR-QTE-003; CR-DOC-002/009 |
| 409 | NS-435 | NEEDS OWNER DECISION | CR-QTE-003; CR-ACL-002/006/012; CR-AUDIT-001 |
| 410 | NS-436 | MERGE — SEMANTIC_REVIEWED | CR-DOC-004 |

Итог: 4 SEMANTIC_REVIEWED, 6 OWNER_DECISION_REQUIRED; новых canonical requirements нет. NS-427 требует повторно используемый справочник контрагентов, но owner должен утвердить shared-vs-personal scope, доступ менеджеров и полномочия create/edit/archive (консолидировано с NS-391). NS-428 требует нормализации идентификаторов и обнаружения вероятных дубликатов без необратимого автоматического слияния; ключи идентичности, филиалы с одним ИНН и процесс merge требуют решения. NS-429 требует несколько адресов и контактов и выбор нужных для каждого КП, но типы/назначение/default rules/cardinality остаются открытыми. NS-430 оставляет на утверждение состав банковских полей, необходимость нескольких счетов, отображение в КП и field-level visibility; чувствительные значения требуют server ACL и минимизации. NS-431 связывает налоговый профиль продавца с CR-FIN-007/NS-415; налоговые режимы/ставки/включение налога утверждаются по продавцу с бухгалтерской проверкой. NS-432 расширяет уже существующий immutable party snapshot точными реквизитами, реально использованными в выпущенной ревизии. NS-433 требует версионную историю изменений master data с actor/time/before-after и маскированием чувствительных полей; это не новый общий audit ledger. NS-434 запрещает ломать исторические quote references при архивировании/удалении карточек; архив влияет на новые выборы, но не скрывает старые КП и документы. NS-435 требует серверную валидацию и тесты по типам субъектов, дублям, архиву, snapshots и запрету доступа; окончательная field × role × action matrix зависит от уже открытых owner decisions. NS-436 напрямую покрывается CR-DOC-004: опубликованные версии шаблонов неизменяемы, изменение создаёт новую версию, а quote revision фиксирует точную template version.

Шесть owner-decision строк консолидированы с существующими решениями NS-391 (общий/персональный справочник и права), NS-344/425/430 (реквизиты/дубли/банковские поля), NS-392 (seller allowlist) и NS-415 (налоговый профиль). Новых независимых owner questions не добавлено. Implementation status для четырёх semantic rows — NOT_VERIFIED; для шести owner-decision rows — NEEDS_OWNER_DECISION. Checkpoint сообщает, что полноценный quote module/templates/preview/PDF/DOCX/XLSX не обнаружены; это историческое свидетельство, не свежая проверка кода. REVIEW_COMPLETE не присваивался.

### Счётчики после Batch 041

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 28 |
| SEMANTIC_REVIEWED | 316 |
| OWNER_DECISION_REQUIRED | 94 |
| NOT_STARTED | 130 |
| SOURCE_RECOVERY_REQUIRED | 0 |
| IN_PROGRESS | 0 |
| REVIEW_COMPLETE | 0 |
| **Всего** | **568** |

Код, SQLite, каталог, остатки и пользовательские данные не изменялись. Тесты/build/CI не запускались.

## Batch 042 — review_no 411–420 (NS-437–NS-446)

Дата: 2026-12-03. Проверены NS-437…NS-446 из аудита 63 (checkpoint lines 3765–3774), с учётом требований 63.4–63.6 к PDF/DOCX/XLSX, брендингу, файловой безопасности, locale/timezone и неизменяемости артефактов.

| review_no | Legacy | Решение | Canonical mapping |
|---:|---|---|---|
| 411 | NS-437 | MERGE — SEMANTIC_REVIEWED | CR-DOC-005 |
| 412 | NS-438 | MERGE — SEMANTIC_REVIEWED | CR-DOC-002/003 |
| 413 | NS-439 | NEEDS OWNER DECISION | CR-DOC-008 |
| 414 | NS-440 | NEEDS OWNER DECISION | CR-DOC-008 |
| 415 | NS-441 | MERGE — SEMANTIC_REVIEWED | CR-DOC-006 |
| 416 | NS-442 | MERGE — SEMANTIC_REVIEWED | CR-DOC-007/009; CR-ACL-002 |
| 417 | NS-443 | MERGE — SEMANTIC_REVIEWED | CR-DOC-001/006 |
| 418 | NS-444 | MERGE — SEMANTIC_REVIEWED | CR-DOC-005 |
| 419 | NS-445 | MERGE — SEMANTIC_REVIEWED | CR-DOC-005 |
| 420 | NS-446 | MERGE — SEMANTIC_REVIEWED | CR-DOC-002/003/004/006 |

Итог: 8 SEMANTIC_REVIEWED, 2 OWNER_DECISION_REQUIRED; новых canonical requirements нет. NS-437 закрепляет единый renderer и один immutable quote snapshot/revision для preview и экспортируемого файла; preview не должен иметь отдельную расходящуюся логику. NS-438 объединён с каноническим PDF и integrity metadata: сохраняются оригинальные bytes, MIME/size/checksum, actor/time, templateVersion и quoteRevisionId. NS-439 оставляет владельцу решение, нужен ли редактируемый DOCX в MVP, для кого и в каком workflow; если нужен — только derivative конкретной ревизии, не меняющий выпущенное КП. NS-440 аналогично требует решения о необходимости XLSX, аудитории и редактируемости; утверждённые суммы остаются значениями snapshot, пользовательские строки защищаются от formula injection. NS-441 объединён с seller-scoped immutable branding assets: логотип/изображение подписи/печати привязаны к продавцу и версии asset. NS-442 объединяет безопасную загрузку и приватную выдачу: файлы вне public static, content-based MIME/signature checks, size/decode limits и серверный ACL. NS-443 закрепляет, что графическая подпись/печать — только визуальное оформление, не электронная/квалифицированная подпись, не криптографическое доказательство и не подтверждение полномочий. NS-444 фиксирует language/locale/IANA timezone и форматирование на ревизии; date-only значения не должны проходить через timezone conversion. NS-445 — acceptance часть детерминированного PDF renderer: встроенные шрифты, кириллица/символы валют, переносы, таблицы и пагинация. NS-446 объединяет immutable версии шаблонов/assets и сохранение исходного PDF: старые документы скачиваются без скрытой регенерации; rebuild допускается только отдельным derivative с причиной.

Две owner-decision строки относятся к уже существующим вопросам необходимости DOCX/XLSX (NS-439/440); новых независимых owner questions не добавлено. Implementation status для восьми semantic rows — NOT_VERIFIED; для двух owner-decision rows — NEEDS_OWNER_DECISION. Исторический checkpoint сообщает, что quote module, preview, PDF/DOCX/XLSX и seller branding assets в репозитории не обнаружены; это историческая crosswalk-информация, не свежая проверка кода. REVIEW_COMPLETE не присваивался.

### Счётчики после Batch 042

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 28 |
| SEMANTIC_REVIEWED | 324 |
| OWNER_DECISION_REQUIRED | 96 |
| NOT_STARTED | 120 |
| SOURCE_RECOVERY_REQUIRED | 0 |
| IN_PROGRESS | 0 |
| REVIEW_COMPLETE | 0 |
| **Всего** | **568** |

Код, SQLite, каталог, остатки и пользовательские данные не изменялись. Тесты/build/CI не запускались.

## Batch 043 — review_no 421–430 (NS-447–NS-456)

Дата: 2026-12-03. Проверены NS-447–NS-448 из блока 63 и NS-449–NS-456 из блока 64 по checkpoint lines 3775–3776 и 3882–3889, включая исходный контекст lifecycle, нумерации, ревизий, подготовки, отправки, отмены и коммерческих событий.

| review_no | Legacy | Решение | Canonical mapping |
|---:|---|---|---|
| 421 | NS-447 | MERGE — SEMANTIC_REVIEWED | CR-DOC-009/012; CR-ACL-002/010; CR-AUDIT-002 |
| 422 | NS-448 | MERGE — SEMANTIC_REVIEWED | CR-DOC-014 |
| 423 | NS-449 | MERGE — SEMANTIC_REVIEWED | CR-QTE-006 |
| 424 | NS-450 | NEEDS OWNER DECISION | CR-QTE-005 |
| 425 | NS-451 | MERGE — SEMANTIC_REVIEWED | CR-QTE-006 |
| 426 | NS-452 | MERGE — SEMANTIC_REVIEWED | CR-QTE-005/007; CR-DOC-010 |
| 427 | NS-453 | MERGE — SEMANTIC_REVIEWED | CR-QTE-003/004/006; CR-FIN-009; CR-DOC-002/004/005/006/010 |
| 428 | NS-454 | MERGE — SEMANTIC_REVIEWED | CR-QTE-006/009; CR-DOC-011; CR-AUDIT-002 |
| 429 | NS-455 | MERGE — SEMANTIC_REVIEWED | CR-QTE-006/009; CR-DOC-002/003 |
| 430 | NS-456 | MERGE — SEMANTIC_REVIEWED | CR-QTE-009; CR-AUDIT-001/002 |

Итог: 9 SEMANTIC_REVIEWED, 1 OWNER_DECISION_REQUIRED; новых canonical requirements нет. NS-447 требует серверной проверки прав для preview/export/download/print и изменения шаблонов/assets, а события доступа к чувствительным файлам должны попадать в аудит. Это композиция CR-DOC/CR-ACL/CR-AUDIT, а не отдельная матрица доступа. NS-448 объединён с CR-DOC-014: synthetic fixtures и regression tests должны проверять кириллицу, длинные таблицы, page breaks, totals, checksum и повторное скачивание. NS-449 закрепляет серверную state machine draft/prepared/sent/cancelled с явными разрешёнными переходами. NS-450 требует атомарной уникальной нумерации и запрета повторного использования, но человекочитаемый формат (общий или per-seller, префикс/год/серия) остаётся открытым; это консолидировано с NS-326/NS-401, без нового owner question. NS-451 разделяет quote identity и immutable revisions: подготовленные/отправленные ревизии не редактируются на месте, исправление создаёт связанную новую ревизию. NS-452 требует идемпотентной подготовки без дублей номера/revision/PDF и объединяет quote version checks с атомарной подготовкой артефакта. NS-453 фиксирует согласованный prepared snapshot сторон, товарных строк, финансовых значений, условий и точных версий шаблонов/assets/locale вместе с успешным canonical PDF; финансовые инварианты остаются CR-FIN-009, файловая атомарность — CR-DOC-010. NS-454 — только явное подтверждение ручной отправки конкретной ревизии с actor/time/channel/recipient; скачивание/preview не являются отправкой. NS-455 требует причины аннулирования, сохранения номера, ревизии, PDF и истории; поведение активного резерва при отмене остаётся отдельным вопросом NS-460. NS-456 требует отдельный коммерческий event stream с before/after, actor/time и revision links, не смешанный со складским ledger.

Единственный owner-decision row — формат официального номера КП, уже консолидированный с NS-326/NS-401. Implementation status для девяти semantic rows — NOT_VERIFIED; для NS-450 — NEEDS_OWNER_DECISION. Исторический checkpoint подтверждает отсутствие quote entities/endpoints, quote sequence и quote lifecycle в проверенной тогда реализации; наличие атомарной sequence для резервов не доказывает готовность нумерации КП. Это историческая crosswalk-информация, не свежая проверка кода. REVIEW_COMPLETE не присваивался.

### Счётчики после Batch 043

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 28 |
| SEMANTIC_REVIEWED | 333 |
| OWNER_DECISION_REQUIRED | 97 |
| NOT_STARTED | 110 |
| SOURCE_RECOVERY_REQUIRED | 0 |
| IN_PROGRESS | 0 |
| REVIEW_COMPLETE | 0 |
| **Всего** | **568** |

Код, SQLite, каталог, остатки и пользовательские данные не изменялись. Тесты/build/CI не запускались.

## Batch 044 — review_no 431–440 (NS-457–NS-466)

Дата: 2026-12-03. Проверены NS-457–NS-463 из блока 64 (checkpoint lines 3890–3896) и NS-464–NS-466 из блока 65 (lines 4023–4025), включая контекст жизненного цикла резервов, коммерческих событий, ownership и серверного ACL.

| review_no | Legacy | Решение | Canonical mapping |
|---:|---|---|---|
| 431 | NS-457 | MERGE — SEMANTIC_REVIEWED | CR-QTE-008; CR-STK-006/014 |
| 432 | NS-458 | MERGE — SEMANTIC_REVIEWED | CR-QTE-008; CR-STK-003/014 |
| 433 | NS-459 | NEEDS OWNER DECISION | CR-STK-006; CR-QTE-008 |
| 434 | NS-460 | NEEDS OWNER DECISION | CR-QTE-006/008; CR-STK-006 |
| 435 | NS-461 | MERGE — SEMANTIC_REVIEWED | CR-QTE-009; CR-STK-014; CR-AUDIT-001/002 |
| 436 | NS-462 | NEEDS OWNER DECISION | CR-DOC-009/013; CR-ACL-010; CR-OPS |
| 437 | NS-463 | MERGE — SEMANTIC_REVIEWED | CR-QTE-005/006/009; CR-ACL-002/010/012; CR-DOC-014; CR-STK-006/007/008 |
| 438 | NS-464 | MERGE — SEMANTIC_REVIEWED | CR-ACL-001 |
| 439 | NS-465 | MERGE — SEMANTIC_REVIEWED | CR-ACL-001/004/008/011; CR-AUDIT-002 |
| 440 | NS-466 | MERGE — SEMANTIC_REVIEWED | CR-ACL-002/003/004/010 |

Итог: 7 SEMANTIC_REVIEWED, 3 OWNER_DECISION_REQUIRED; новых canonical requirements нет. NS-457 требует постоянной связи резерва с quote ID, точной revision и quote line, сохраняемой после release/fulfil/cancel. NS-458 подтверждает отсутствие любых stock/reserve side effects от редактирования, подготовки, preview или скачивания КП: резерв создаётся отдельной командой. NS-459 оставляет владельцу решение по partial fulfilment/release, нескольким резервам и складам на одну строку КП; при этом верхняя граница количества по free stock и доступному количеству строки обязательна. NS-460 требует не менять активные резервы молча при отмене КП; способ обработки (ручное снятие, предупреждение, подтверждаемое пакетное действие) должен быть утверждён владельцем. NS-461 разделяет коммерческие quote events и складской ledger, допускает только явные ссылки между доменами. NS-462 подтверждает record/revision-level artifact ACL, но оставляет открытыми retention/archive/deletion сроки для draft/cancelled документов и файлов; вопрос объединён с существующими CR-DOC/CR-OPS решениями. NS-463 объединён с существующими acceptance suites: concurrency/idempotency, lifecycle, immutable revisions, ACL, связь с резервом и отсутствие складских побочных эффектов. NS-464 закрепляет стабильные created_by_member_id и assigned_manager_member_id вместо display name. NS-465 отделяет неизменяемого автора от текущего ответственного; reassignment — отдельное аудируемое действие. NS-466 требует server-side record ACL для всех операций и query paths, а не только role checks/UI hiding.

Три owner-decision rows не создают новых независимых вопросов: NS-459 консолидирован с вопросами §64.7 о резервировании из draft/prepared, partial fulfilment и нескольких резервах/складах; NS-460 — с политикой активного резерва при отмене КП; NS-462 — с существующей политикой retention/архивирования документов и CR-OPS backup/retention. Implementation status для семи semantic rows — NOT_VERIFIED; для трёх owner-decision rows — NEEDS_OWNER_DECISION. Исторический checkpoint подтверждает отсутствие quote module, quote ownership и record-level ACL в проверенной реализации; текущие общие role permissions и доступность резервов не доказывают требуемую изоляцию КП. REVIEW_COMPLETE не присваивался.

### Счётчики после Batch 044

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 28 |
| SEMANTIC_REVIEWED | 340 |
| OWNER_DECISION_REQUIRED | 100 |
| NOT_STARTED | 100 |
| SOURCE_RECOVERY_REQUIRED | 0 |
| IN_PROGRESS | 0 |
| REVIEW_COMPLETE | 0 |
| **Всего** | **568** |

Код, SQLite, каталог, остатки и пользовательские данные не изменялись. Тесты/build/CI не запускались.

## Batch 045 — review_no 441–450 (NS-467–NS-476)

Дата: 2026-12-03. Проверены десять требований блока 65, строки checkpoint 4026–4035, включая ownership, seller allowlist, counterparty ACL, actor attribution, impersonation, artifact ACL, least privilege и offboarding.

| review_no | Legacy | Решение | Canonical mapping |
|---:|---|---|---|
| 441 | NS-467 | NEEDS OWNER DECISION | CR-ACL-003 |
| 442 | NS-468 | MERGE — SEMANTIC_REVIEWED | CR-ACL-004 |
| 443 | NS-469 | NEEDS OWNER DECISION | CR-ACL-005 |
| 444 | NS-470 | NEEDS OWNER DECISION | CR-ACL-006 |
| 445 | NS-471 | MERGE — SEMANTIC_REVIEWED | CR-ACL-008; CR-AUDIT-001/002 |
| 446 | NS-472 | MERGE — SEMANTIC_REVIEWED | CR-ACL-008/009; CR-SEC-003; CR-AUDIT-001/002 |
| 447 | NS-473 | NEEDS OWNER DECISION | CR-ACL-009; CR-SEC-003 |
| 448 | NS-474 | MERGE — SEMANTIC_REVIEWED | CR-ACL-010; CR-DOC-009/012 |
| 449 | NS-475 | NEEDS OWNER DECISION | CR-ACL-007 |
| 450 | NS-476 | MERGE — SEMANTIC_REVIEWED | CR-ACL-011; CR-AUDIT-001/002 |

Итог: 5 SEMANTIC_REVIEWED, 5 OWNER_DECISION_REQUIRED; новых canonical requirements нет. NS-467 фиксирует manager isolation по умолчанию, но выбор creator/assignee/either и metadata-only visibility остаётся открытым; консолидирован с NS-118/NS-388/NS-391 и CR-ACL #1–2. NS-468 подтверждает уже принятое полномочие руководителя видеть все КП и управлять назначениями/seller registry в утверждённых пределах. NS-469 требует server-side seller allowlist, но owner должен определить назначающую роль и допустимое число seller entities на менеджера; объединено с NS-392/NS-426 и CR-ACL #3. NS-470 запрещает раскрывать чужую историю контрагентов, но точная политика общей карточки/истории/метаданных остаётся открытой; объединено с NS-391/NS-427 и CR-ACL #1–2. NS-471 закрепляет stable effective actor ID, role snapshot, action/time и acting admin ID при impersonation. NS-472 требует сохранить пару acting admin/effective employee, выполнять операции только в effective employee permissions и сохранять атрибуцию HTTP/ledger; это продолжение существующего impersonation contract. NS-473 требует безопасного выхода из impersonation через повторную аутентификацию или короткоживущий scoped return grant; механизм/срок утверждается по CR-ACL #6. NS-474 объединяет artifact-level ACL: каждый preview/download/export проверяет конкретную revision и artifact, storage key разрешает сервер, публичные пути запрещены. NS-475 требует минимального DTO для кладовщика без цен и лишних реквизитов, но состав видимых полей (только складская карточка или также номер/клиент/строка КП) утверждается по CR-ACL #5 и NS-280. NS-476 закрепляет сохранение документов и исторического автора при offboarding и атомарную аудируемую передачу текущего портфеля; полномочия/обработка активных документов уже открыты в CR-ACL #7/NS-465.

Пять owner-decision rows не создают новых независимых вопросов: они ссылаются на уже зарегистрированные решения CR-ACL #1–3, #5–6 и ранее открытые NS-118/388/391/392/426/427/280. NS-476 имеет реализуемый семантический контракт, а детали процесса остаются отдельным owner decision. Implementation status для пяти semantic rows — NOT_VERIFIED; для пяти owner-decision rows — NEEDS_OWNER_DECISION. Исторический checkpoint блока 65 указывает на отсутствие quote ownership, assigned manager, seller allowlist, counterparty ACL и artifact-level authorization; общая роль и существующая session/ledger attribution не доказывают сквозную реализацию. Это исторический crosswalk, не свежая проверка кода. REVIEW_COMPLETE не присваивался.

### Счётчики после Batch 045

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 28 |
| SEMANTIC_REVIEWED | 345 |
| OWNER_DECISION_REQUIRED | 105 |
| NOT_STARTED | 90 |
| SOURCE_RECOVERY_REQUIRED | 0 |
| IN_PROGRESS | 0 |
| REVIEW_COMPLETE | 0 |
| **Всего** | **568** |

Код, SQLite, каталог, остатки и пользовательские данные не изменялись. Тесты/build/CI не запускались.


## Batch 046 — review_no 451–460 (NS-477–NS-486)

Дата: 2026-12-04. Проверены десять определений блока 65.7–66.8 checkpoint: ACL/impersonation regression suite и целевой реестр КП, DTO, поиск, фильтры, пагинация, агрегаты, dashboard semantics и UX states.

| review_no | Legacy | Решение | Canonical mapping |
|---:|---|---|---|
| 451 | NS-477 | MERGE — SEMANTIC_REVIEWED | CR-ACL-012; CR-REG-012 |
| 452 | NS-478 | MERGE — SEMANTIC_REVIEWED | CR-REG-001 |
| 453 | NS-479 | MERGE — SEMANTIC_REVIEWED | CR-REG-002 |
| 454 | NS-480 | NEEDS OWNER DECISION | CR-REG-003 |
| 455 | NS-481 | NEEDS OWNER DECISION | CR-REG-004 |
| 456 | NS-482 | NEEDS OWNER DECISION | CR-REG-005 |
| 457 | NS-483 | MERGE — SEMANTIC_REVIEWED | CR-REG-006; CR-ACL-003/006/011 |
| 458 | NS-484 | MERGE — SEMANTIC_REVIEWED | CR-REG-007; CR-FIN-001/002/003/005 |
| 459 | NS-485 | NEEDS OWNER DECISION | CR-REG-008; CR-QTE-006/009; CR-FIN |
| 460 | NS-486 | MERGE — SEMANTIC_REVIEWED | CR-REG-009/010; CR-SYNC; CR-ACL-003 |

Итог: 6 SEMANTIC_REVIEWED и 4 OWNER_DECISION_REQUIRED; новых canonical requirements нет. NS-477 — сквозной acceptance suite, объединён с существующими ACL и registry regression suites: прямые IDOR/API вызовы, manager A/B isolation, seller allowlist, документы/ревизии/артефакты, disabled user, reassignment и impersonation attribution. NS-478 фиксирует отдельный quote registry с manager/director scope, который определяется сервером до поиска и агрегаций; существующие каталожные, ledger и reservation views не являются реестром КП. NS-479 требует компактный QuoteListItem DTO без полной истории ревизий и бинарных файлов. NS-480 закрепляет exact quote-number и text search только внутри ACL scope, но searchable fields и exact/prefix mode требуют решения владельца (CR-REG #2). NS-481 определяет кандидатные фильтры, но MVP набор, defaults, date semantics и combinations требуют утверждения (CR-REG #3). NS-482 требует max cap, allowlisted sorting и стабильный tie-breaker; page/limit vs cursor, max page size и сортировки требуют решения (CR-REG #4–5). NS-483 требует ACL-scoped total/countByStatus/facets/dashboard aggregates, без утечки скрытых записей. NS-484 требует группировать суммы по валютам и запрещает смешивать номиналы без утверждённого FX snapshot. NS-485 разделяет quote statuses, reservation, fulfilment и фактическую продажу; quote amount не является выручкой, но KPI/formulas и FX presentation утверждаются владельцем (CR-REG #6–7). NS-486 фиксирует distinct loading/empty/no-results/error/retry states, сохранение применимых фильтров и защиту от stale responses при смене поиска/фильтров/пользователя.

Четыре owner-decision rows не создают новых независимых вопросов: NS-480/481/482/485 привязаны к уже существующим решениям CR-REG #2–7. Реестр КП как отдельный модуль в историческом checkpoint не найден; описанные product/ledger pagination patterns являются только примерами, не доказательством реализации quote registry. Implementation status для шести semantic rows — NOT_VERIFIED; для четырёх owner-decision rows — NEEDS_OWNER_DECISION. REVIEW_COMPLETE не присваивался.

### Счётчики после Batch 046

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 28 |
| SEMANTIC_REVIEWED | 351 |
| OWNER_DECISION_REQUIRED | 109 |
| NOT_STARTED | 80 |
| SOURCE_RECOVERY_REQUIRED | 0 |
| IN_PROGRESS | 0 |
| REVIEW_COMPLETE | 0 |
| **Всего** | **568** |

Код, SQLite, каталог, остатки и пользовательские данные не изменялись. Тесты/build/CI не запускались.


## Batch 047 — review_no 461–470 (NS-487–NS-496)

Дата: 2026-12-04. Проверены три требования реестра КП (блок 66) и семь требований модели КП/редактора строк (блок 67), checkpoint lines 4185–4187 и 4329–4335.

| review_no | Legacy | Решение | Canonical mapping |
|---:|---|---|---|
| 461 | NS-487 | MERGE — SEMANTIC_REVIEWED | CR-REG-010; CR-SYNC |
| 462 | NS-488 | MERGE — SEMANTIC_REVIEWED | CR-REG-011; CR-ACL-003/006/011 |
| 463 | NS-489 | MERGE — SEMANTIC_REVIEWED | CR-REG-012; CR-ACL-012; CR-FIN-002/003; CR-SYNC |
| 464 | NS-490 | MERGE — SEMANTIC_REVIEWED | CR-QTE-001 |
| 465 | NS-491 | MERGE — SEMANTIC_REVIEWED | CR-QTE-004; CR-PRD-004; CR-FIN-002/003 |
| 466 | NS-492 | MERGE — SEMANTIC_REVIEWED | CR-QTE-004; CR-PRD-001/003 |
| 467 | NS-493 | MERGE — SEMANTIC_REVIEWED | CR-QTE-002; CR-ACL-005 |
| 468 | NS-494 | MERGE — SEMANTIC_REVIEWED | CR-QTE-003; CR-ACL-006 |
| 469 | NS-495 | NEEDS OWNER DECISION | CR-QTE-004; CR-FIN-002/003 |
| 470 | NS-496 | NEEDS OWNER DECISION | CR-QTE-004; CR-FIN-001/004/006 |

Итог: 8 SEMANTIC_REVIEWED и 2 OWNER_DECISION_REQUIRED; новых canonical requirements нет. NS-487 объединён с CR-REG-010/CR-SYNC: отмена или игнорирование устаревших запросов при смене поиска, фильтра, страницы или пользователя; поздний ответ не перезаписывает актуальный результат и не пересекает ACL scopes. NS-488 требует применять ACL до выдачи строк, totals, facets, customer names, amounts и statuses; это registry-specific реализация CR-REG-011 и CR-ACL. NS-489 — интеграционная регрессионная suite для поиска, фильтров, дат/timezone, bounded pagination, конкурентных вставок, стабильной сортировки, manager isolation и агрегатов; это acceptance coverage, а не отдельная фича. NS-490 закрепляет самостоятельную сущность quote header с устойчивым ID, продавцом, контрагентом, ответственным, статусом, датами, валютой, условиями, комментариями и версиями. NS-491 описывает структурированные строки КП со стабильной идентичностью, product/UOM snapshots и финансовыми полями; decimal-safe арифметика и налогово-скидочные правила остаются в CR-FIN. NS-492 требует ссылку по stable productId, явное разрешение неоднозначного SKU и корректный отдельный тип custom line без ложного каталожного FK. NS-493 подтверждает отдельный seller registry, не подменяемый installation profile; manager allowlist остаётся в CR-ACL. NS-494 требует reusable counterparty directory со stable ID и immutable party snapshot в выпущенном КП; shared-vs-personal visibility остаётся отдельным решением NS-391/427. NS-495 требует UOM catalog и snapshot code/name, но MVP список единиц, defaults, fractional precision и conversion rules должны быть утверждены владельцем (NS-339/340). NS-496 требует зафиксировать source/tier, override provenance, currency, price и FX metadata в issued revision; допустимые price sources, currency/FX policy, freeze point и override authority объединены с существующими CR-FIN решениями.

Два owner-decision rows не создают новых независимых вопросов: NS-495 консолидирован с NS-339/340; NS-496 — с NS-313/315/330/414/416/418/419. Implementation status для восьми semantic rows — NOT_VERIFIED; для двух owner-decision rows — NEEDS_OWNER_DECISION. Historical checkpoint отмечает отсутствие quote module; существующие product identity/UOM/FX механизмы сами по себе не доказывают quote snapshots. REVIEW_COMPLETE не присваивался.

### Счётчики после Batch 047

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 28 |
| SEMANTIC_REVIEWED | 359 |
| OWNER_DECISION_REQUIRED | 111 |
| NOT_STARTED | 70 |
| SOURCE_RECOVERY_REQUIRED | 0 |
| IN_PROGRESS | 0 |
| REVIEW_COMPLETE | 0 |
| **Всего** | **568** |

Код, SQLite, каталог, остатки и пользовательские данные не изменялись. Тесты/build/CI не запускались.


## Batch 048 — review_no 471–480 (NS-497–NS-506)

Дата: 2026-12-04. Проверены исходные формулировки блока 67 (checkpoint lines 4336–4344) и блока 68 (line 4455; print-template definition), с сопоставлением существующих CR-FIN/CR-QTE/CR-PRD/CR-DOC/CR-AUDIT и ранее открытых owner decisions.

| review_no | Legacy | Решение | Canonical mapping |
|---:|---|---|---|
| 471 | NS-497 | MERGE — SEMANTIC_REVIEWED | CR-FIN-002/003 |
| 472 | NS-498 | NEEDS OWNER DECISION | CR-FIN-003/008; CR-QTE-009 |
| 473 | NS-499 | NEEDS OWNER DECISION | CR-FIN-007/009 |
| 474 | NS-500 | MERGE — SEMANTIC_REVIEWED | CR-QTE-007 |
| 475 | NS-501 | MERGE — SEMANTIC_REVIEWED | CR-QTE-006; CR-FIN-009; CR-DOC-002/004 |
| 476 | NS-502 | MERGE — SEMANTIC_REVIEWED | CR-QTE-004/007; CR-FIN-002/003/007/008; CR-PRD-001 |
| 477 | NS-503 | KEEP SEPARATE — SEMANTIC_REVIEWED | CR-PRD-012 (new) |
| 478 | NS-504 | MERGE — SEMANTIC_REVIEWED | CR-QTE-009; CR-PRD-005/007; CR-AUDIT-001 |
| 479 | NS-505 | MERGE — SEMANTIC_REVIEWED | CR-FIN-002/003; CR-QTE-007/009; CR-DOC-005; CR-PRD-004; CR-SYNC |
| 480 | NS-506 | MERGE — SEMANTIC_REVIEWED | CR-DOC-001 |

Итог: 8 SEMANTIC_REVIEWED и 2 OWNER_DECISION_REQUIRED; добавлено одно новое canonical requirement CR-PRD-012. NS-497 не создаёт отдельную арифметическую модель: точное decimal representation и rounding contract уже покрыты CR-FIN-002/003. NS-498 и NS-499 консолидированы с ранее открытыми решениями о скидках (NS-316/330/416/418/419) и налоговой модели продавца (NS-415); новых независимых owner questions не добавлено. NS-500 объединён с атомарным сохранением draft/version conflict/idempotency в CR-QTE-007. NS-501 связывает неизменяемую issued revision с quote state machine, финансовым snapshot и версиями PDF/template/assets; разные уровни не сливаются в один invariant. NS-502 — серверная validation boundary по стабильным ссылкам, UOM и утверждённым финансовым правилам. NS-503 оставлен отдельным от quote editor: потеря subgroup при редактировании каталога — самостоятельный round-trip/data-preservation defect, не покрытый CR-PRD-010/011; добавлен CR-PRD-012. NS-504 требует отдельный документный audit trail, не складской ledger. NS-505 — интеграционная acceptance suite, а не отдельная runtime feature. NS-506 после полного review сохраняет collision merge provenance и трассируется к CR-DOC-001.

Owner decisions: NS-498 уточняет уже открытый discount policy backlog; NS-499 уточняет seller-specific tax profile decision NS-415. Implementation status восьми semantic rows — NOT_VERIFIED; двух owner rows — NEEDS_OWNER_DECISION. REVIEW_COMPLETE не присваивался.

### Счётчики после Batch 048

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 27 |
| SEMANTIC_REVIEWED | 367 |
| OWNER_DECISION_REQUIRED | 113 |
| NOT_STARTED | 61 |
| SOURCE_RECOVERY_REQUIRED | 0 |
| IN_PROGRESS | 0 |
| REVIEW_COMPLETE | 0 |
| **Всего** | **568** |

Implementation status не повышался: code/test verification не выполнялась. Код, конфигурация, SQLite, каталог, складские остатки и пользовательские данные не изменялись. Тесты/build/CI не запускались.


## Batch 049 — review_no 481–490 (NS-507–NS-516)

Дата: 2026-12-04. Полностью пересмотрены десять строк блока 68.8 «Требования мастер-ТЗ» по checkpoint lines 4456–4465; все десять ранее имели только collision disposition и теперь получили полное semantic review.

| review_no | Legacy | Решение | Canonical mapping |
|---:|---|---|---|
| 481 | NS-507 | KEEP SEPARATE — SEMANTIC_REVIEWED | CR-DOC-006 |
| 482 | NS-508 | MERGE — SEMANTIC_REVIEWED | CR-DOC-002 |
| 483 | NS-509 | KEEP SEPARATE — SEMANTIC_REVIEWED | CR-DOC-003 |
| 484 | NS-510 | KEEP SEPARATE — SEMANTIC_REVIEWED | CR-DOC-004; CR-DOC-006 |
| 485 | NS-511 | MERGE — SEMANTIC_REVIEWED | CR-DOC-008 |
| 486 | NS-512 | MERGE — SEMANTIC_REVIEWED | CR-DOC-008 |
| 487 | NS-513 | KEEP SEPARATE — SEMANTIC_REVIEWED | CR-DOC-007; CR-DOC-006; CR-DOC-012 |
| 488 | NS-514 | KEEP SEPARATE — SEMANTIC_REVIEWED | CR-DOC-005 |
| 489 | NS-515 | KEEP SEPARATE — SEMANTIC_REVIEWED | CR-DOC-005 |
| 490 | NS-516 | MERGE — SEMANTIC_REVIEWED | CR-DOC-009; CR-ACL-010 |

Итог: 10 SEMANTIC_REVIEWED, 0 новых owner-decision rows, новых canonical requirements нет. Collision disposition для всех десяти строк заменён полным семантическим результатом. Разграничения сохранены: seller-specific branding (481) — не общий бренд установки; canonical PDF bytes (482) — не integrity metadata/checksum (483); template version freeze (484) — не secure asset ingestion (487); DOCX и XLSX (485/486) объединены как опциональные производные из одного snapshot в CR-DOC-008; font/locale determinism (488) и multi-page layout (489) остаются отдельными acceptance invariants внутри renderer family; artifact ACL (490) реализуется совместно CR-DOC-009 и CR-ACL-010. Secure asset management NS-513 трассируется к ingestion validation, asset versioning and audit, не сливая эти разные механизмы в одну операцию.

Ранее открытые решения не дублировались: MVP-набор форматов PDF/DOCX/XLSX, обязательные seller/counterparty реквизиты, форматы/размеры активов, retention, шаблоны и политика воспроизводимости остаются в существующем CR-DOC owner-decision backlog. Implementation status всех десяти строк — NOT_VERIFIED; code/test verification не выполнялась. REVIEW_COMPLETE не присваивался.

### Счётчики после Batch 049

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 17 |
| SEMANTIC_REVIEWED | 377 |
| OWNER_DECISION_REQUIRED | 113 |
| NOT_STARTED | 61 |
| SOURCE_RECOVERY_REQUIRED | 0 |
| IN_PROGRESS | 0 |
| REVIEW_COMPLETE | 0 |
| **Всего** | **568** |

Код, конфигурация, SQLite, каталог, складские остатки и пользовательские данные не изменялись. Тесты/build/CI не запускались.


## Batch 050 — review_no 491–500 (NS-517–NS-512)

Дата: 2026-12-04. Проверены checkpoint lines 4466–4468 (NS-517–519), затем collision-merged source definitions REQ-0494…REQ-0500 по checkpoint lines 4563–4569. Сверены canonical CR-DOC и CR-QTE.

| review_no | Source | Решение | Canonical mapping |
|---:|---|---|---|
| 491 | NS-517 / REQ-0491 | MERGE — SEMANTIC_REVIEWED | CR-DOC-011; CR-QTE-006 |
| 492 | NS-518 / REQ-0492 | MERGE — SEMANTIC_REVIEWED | CR-DOC-010; CR-QTE-006 |
| 493 | NS-519 / REQ-0493 | MERGE — SEMANTIC_REVIEWED | CR-DOC-014 |
| 494 | NS-506 / REQ-0494 | MERGE — SEMANTIC_REVIEWED | CR-DOC-002 |
| 495 | NS-507 / REQ-0495 | KEEP SEPARATE — SEMANTIC_REVIEWED | CR-QTE-006; CR-DOC-002 |
| 496 | NS-508 / REQ-0496 | MERGE — SEMANTIC_REVIEWED | CR-DOC-001 |
| 497 | NS-509 / REQ-0497 | MERGE — SEMANTIC_REVIEWED | CR-DOC-004/005/012 |
| 498 | NS-510 / REQ-0498 | MERGE — SEMANTIC_REVIEWED | CR-DOC-005 |
| 499 | NS-511 / REQ-0499 | MERGE — SEMANTIC_REVIEWED | CR-DOC-008 |
| 500 | NS-512 / REQ-0500 | MERGE — SEMANTIC_REVIEWED | CR-DOC-008 |

Итог: 10 SEMANTIC_REVIEWED; 0 OWNER_DECISION_REQUIRED; новых canonical requirements нет. Семантические границы: download/preview/print ≠ send event (491); document/artifact atomicity ≠ quote state transition policy (492); regression suite — acceptance coverage, не отдельная runtime feature (493); immutable quote revision snapshot (495) отделён от сохранённых PDF bytes (494); template lifecycle (497) связан с renderer/build/locale/calculation versioning, но не смешан с общей audit/concurrency обязанностью; typography/layout (498) остаётся acceptance частью renderer contract; DOCX и XLSX (499/500) подтверждены как collision merges в CR-DOC-008.

Collision provenance сохранён: REQ-0482 + REQ-0494 → CR-DOC-002; REQ-0480 + REQ-0496 → CR-DOC-001; REQ-0485 + REQ-0499 → CR-DOC-008; REQ-0486 + REQ-0500 → CR-DOC-008. Для NS-517/518/519 используются уже существующие CR-DOC-011/010/014 и CR-QTE-006; не создаются дубли. Открытые решения о форматах MVP, юридически значимом составе формы, template governance, ориентации/макете и воспроизводимости остаются в существующем CR-DOC owner-decision backlog. Implementation status всех десяти строк — NOT_VERIFIED; code/test verification не выполнялась. REVIEW_COMPLETE не присваивался.

### Счётчики после Batch 050

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 7 |
| SEMANTIC_REVIEWED | 387 |
| OWNER_DECISION_REQUIRED | 113 |
| NOT_STARTED | 61 |
| SOURCE_RECOVERY_REQUIRED | 0 |
| IN_PROGRESS | 0 |
| REVIEW_COMPLETE | 0 |
| **Всего** | **568** |

Код, конфигурация, SQLite, каталог, складские остатки и пользовательские данные не изменялись. Тесты/build/CI не запускались.


## Batch 051 — review_no 501–510 (NS-513–NS-522)

Дата: 2026-12-04. Проверены исходные определения §68.7, checkpoint lines 4570–4577 (NS-513…NS-520), и §69.7, lines 4665–4666 (NS-521…NS-522). Сверены canonical CR-DOC, CR-QTE и CR-ACL; семь ранее collision-only строк 501–507 получили полное semantic review.

| review_no | Legacy | Решение | Canonical mapping |
|---:|---|---|---|
| 501 | NS-513 | MERGE — SEMANTIC_REVIEWED | CR-DOC-009; CR-ACL-010 |
| 502 | NS-514 | MERGE — SEMANTIC_REVIEWED | CR-DOC-007 |
| 503 | NS-515 | MERGE — SEMANTIC_REVIEWED | CR-DOC-006; CR-DOC-012 |
| 504 | NS-516 | MERGE — SEMANTIC_REVIEWED | CR-DOC-009; CR-ACL-010 |
| 505 | NS-517 | MERGE — SEMANTIC_REVIEWED | CR-DOC-010; CR-QTE-005/006 |
| 506 | NS-518 | MERGE — SEMANTIC_REVIEWED | CR-DOC-003 |
| 507 | NS-519 | MERGE — SEMANTIC_REVIEWED | CR-DOC-008; CR-FIN-002/003; CR-QTE-004/006 |
| 508 | NS-520 | MERGE — SEMANTIC_REVIEWED | CR-DOC-014 |
| 509 | NS-521 | MERGE — SEMANTIC_REVIEWED | CR-QTE-002; CR-ACL-005 |
| 510 | NS-522 | NEEDS OWNER DECISION | CR-QTE-002; CR-ACL-005 |

Итог: 9 SEMANTIC_REVIEWED и 1 OWNER_DECISION_REQUIRED; новых canonical requirements нет. Все семь collision-only строк (501–507) теперь прошли полный семантический разбор; collision-only backlog равен нулю. Разграничения: private storage (501) ≠ integrity metadata/checksum (506) ≠ ACL policy (504); secure upload validation (502) ≠ immutable asset versioning/reference freeze (503); atomic artifact preparation (505) зависит от document artifact commit и quote numbering/lifecycle, но не сливает эти обязанности; cross-format parity (507) — единый snapshot/calculation acceptance, не самостоятельный форматный runtime feature; regression suite (508) — приёмочное покрытие. Installation profile и seller legal-entity registry (509) остаются разными моделями, трассированными к CR-QTE-002/CR-ACL-005.

NS-522 не создаёт новое каноническое требование, но оставлен OWNER_DECISION_REQUIRED: checkpoint прямо задаёт вопрос, должна ли первая версия поддерживать одну или несколько организаций-продавцов. Это решение влияет на MVP scope и manager allowlist; техническую форму registry не следует путать с утверждением его стартовой cardinality. Вопрос консолидирован с существующими seller registry/allowlist decisions.

Implementation status девяти semantic rows — NOT_VERIFIED; для NS-522 — NEEDS_OWNER_DECISION. REVIEW_COMPLETE не присваивался. Code/test verification не выполнялась.

### Счётчики после Batch 051

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 0 |
| SEMANTIC_REVIEWED | 396 |
| OWNER_DECISION_REQUIRED | 114 |
| NOT_STARTED | 58 |
| SOURCE_RECOVERY_REQUIRED | 0 |
| IN_PROGRESS | 0 |
| REVIEW_COMPLETE | 0 |
| **Всего** | **568** |

Код, конфигурация, SQLite, каталог, складские остатки и пользовательские данные не изменялись. Тесты/build/CI не запускались.


## Batch 052 — review_no 511–520 (NS-523–NS-532)

Дата: 2026-12-04. Проверены исходные определения §69.7, checkpoint lines 4667–4676. Сверены canonical CR-QTE-002, CR-ACL-005, CR-DOC-004/006/007/009/012, CR-OPS-001 и CR-AUDIT-001.

| review_no | Legacy | Решение | Canonical mapping |
|---:|---|---|---|
| 511 | NS-523 | MERGE — SEMANTIC_REVIEWED | CR-QTE-002; CR-ACL-005 |
| 512 | NS-524 | MERGE — SEMANTIC_REVIEWED | CR-ACL-005; CR-DOC-009; CR-QTE-002 |
| 513 | NS-525 | MERGE — SEMANTIC_REVIEWED | CR-DOC-004 |
| 514 | NS-526 | MERGE — SEMANTIC_REVIEWED | CR-DOC-004; CR-ACL-005 |
| 515 | NS-527 | MERGE — SEMANTIC_REVIEWED | CR-DOC-004; CR-QTE-002 |
| 516 | NS-528 | MERGE — SEMANTIC_REVIEWED | CR-DOC-006; CR-DOC-007 |
| 517 | NS-529 | MERGE — SEMANTIC_REVIEWED | CR-DOC-006; CR-OPS-001 |
| 518 | NS-530 | MERGE — SEMANTIC_REVIEWED | CR-DOC-009; CR-ACL-005 |
| 519 | NS-531 | MERGE — SEMANTIC_REVIEWED | CR-DOC-012; CR-QTE-002; CR-AUDIT-001 |
| 520 | NS-532 | MERGE — SEMANTIC_REVIEWED | CR-QTE-002; CR-DOC-004/006/012 |

Итог: 10 SEMANTIC_REVIEWED, новых canonical requirements нет, owner-decision count не изменился. Все строки получили MERGE, поскольку их инварианты уже представлены в канонических требованиях; повторяющиеся формулировки о seller ACL/private storage/immutable versions не создают новые сущности или контракты.

Границы сохранены: seller registry administration (511) — CR-QTE-002 плюс полномочия CR-ACL-005; server-side seller authorization на quote/template/asset endpoints (512) — ACL enforcement, а не только UI; template lifecycle/publication/default per seller (513–515) — CR-DOC-004; immutable asset versioning (516) — CR-DOC-006, ingestion/checksum (CR-DOC-007); archive/historical retention (517) — CR-DOC-006 с backup/recovery dependency CR-OPS-001; private access (518) уже покрыт CR-DOC-009; audit attribution/safe diff (519) — CR-DOC-012/CR-AUDIT-001; frozen seller/template/renderer/asset references (520) — cross-family acceptance через CR-QTE-002 и CR-DOC-004/006/012.

Implementation status всех десяти строк — NOT_VERIFIED. REVIEW_COMPLETE не присваивался. Тесты/build/CI не запускались.

### Счётчики после Batch 052

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 0 |
| SEMANTIC_REVIEWED | 406 |
| OWNER_DECISION_REQUIRED | 114 |
| NOT_STARTED | 48 |
| SOURCE_RECOVERY_REQUIRED | 0 |
| IN_PROGRESS | 0 |
| REVIEW_COMPLETE | 0 |
| **Всего** | **568** |

Код, конфигурация, SQLite, каталог, складские остатки и пользовательские данные не изменялись. Изменены только tracker и review log.


## Batch 053 — review_no 521–530 (NS-533–NS-542)

Дата: 2026-12-04. Проверены исходные определения §69.7 (checkpoint lines 4677–4678) и §70.6 (lines 4771–4778). Сверены существующие canonical requirements CR-DOC-006/007/012, CR-OPS-001, CR-QTE-006/008, CR-STK-001/002/005/006/007/008/011/014.

| review_no | Legacy | Решение | Canonical mapping |
|---:|---|---|---|
| 521 | NS-533 | MERGE — SEMANTIC_REVIEWED | CR-DOC-012 |
| 522 | NS-534 | MERGE — SEMANTIC_REVIEWED | CR-DOC-006/007; CR-OPS-001 |
| 523 | NS-535 | MERGE — SEMANTIC_REVIEWED | CR-QTE-008; CR-STK-006 |
| 524 | NS-536 | MERGE — SEMANTIC_REVIEWED | CR-QTE-008; CR-STK-006; CR-STK-001 |
| 525 | NS-537 | MERGE — SEMANTIC_REVIEWED | CR-STK-006; CR-STK-002; CR-STK-005 |
| 526 | NS-538 | MERGE — SEMANTIC_REVIEWED | CR-STK-006/007/008 |
| 527 | NS-539 | MERGE — SEMANTIC_REVIEWED | CR-STK-006; CR-STK-014 |
| 528 | NS-540 | MERGE — SEMANTIC_REVIEWED | CR-STK-011; CR-STK-014 |
| 529 | NS-541 | MERGE — SEMANTIC_REVIEWED | CR-QTE-006/008; CR-STK-006 |
| 530 | NS-542 | MERGE — SEMANTIC_REVIEWED | CR-STK-007/008 |

Итог: 10 SEMANTIC_REVIEWED, новых canonical requirements нет; owner-decision count не изменился. Все строки выражают уже описанные канонические инварианты и были MERGE, без потери отдельных acceptance checks.

Сохранены важные границы: version conflict (521) — CR-DOC-012; согласованный backup бинарных активов и метаданных (522) — asset/version integrity CR-DOC и инфраструктурный backup CR-OPS; связь резерва с точной ревизией/строкой КП (523) — CR-QTE-008 и lifecycle CR-STK-006; несколько складских аллокаций одной строки (524) — cardinality внутри quote-linked reserve, не новый bucket; reserved/fulfilled/remaining (525) — CR-STK-006 с integer validation и bucket reconciliation; partial fulfillment (526), release after partial (527), customer return (528), cancellation decision (529) и idempotency (530) остаются отдельными проверяемыми сценариями внутри существующих lifecycle/ledger contracts.

NS-534 не считается доказательством, что существующий SQLite backup уже включает binary asset store: implementation status остаётся NOT_VERIFIED. Retention/off-site/RPO/RTO и другие инфраструктурные параметры остаются отдельными owner decisions. Аналогично customer return — требование, а не утверждение о реализации.

Implementation status всех десяти строк — NOT_VERIFIED. REVIEW_COMPLETE не присваивался. Тесты/build/CI не запускались.

### Счётчики после Batch 053

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 0 |
| SEMANTIC_REVIEWED | 416 |
| OWNER_DECISION_REQUIRED | 114 |
| NOT_STARTED | 38 |
| SOURCE_RECOVERY_REQUIRED | 0 |
| IN_PROGRESS | 0 |
| REVIEW_COMPLETE | 0 |
| **Всего** | **568** |

Код, конфигурация, SQLite, каталог, складские остатки и пользовательские данные не изменялись. Изменены только tracker и review log.


## Batch 054 — review_no 531–540 (NS-543–NS-552)

Дата: 2026-12-04. Проверены исходные определения §70.6 (checkpoint lines 4779–4784) и §71.6 (lines 4873–4876). Сверены CR-STK-004/005/006/007/008/011/013/014, CR-QTE-006/008, CR-FIN-001, CR-ACL-008/012 и CR-AUDIT-001.

| review_no | Legacy | Решение | Canonical mapping |
|---:|---|---|---|
| 531 | NS-543 | MERGE — SEMANTIC_REVIEWED | CR-STK-006; CR-ACL-008 |
| 532 | NS-544 | MERGE — SEMANTIC_REVIEWED | CR-QTE-006/008; CR-FIN-001 |
| 533 | NS-545 | MERGE — SEMANTIC_REVIEWED | CR-STK-014; CR-ACL-008; CR-AUDIT-001 |
| 534 | NS-546 | MERGE — SEMANTIC_REVIEWED | CR-STK-004/005/008 |
| 535 | NS-547 | MERGE — SEMANTIC_REVIEWED | CR-QTE-008; CR-STK-006 |
| 536 | NS-548 | MERGE — SEMANTIC_REVIEWED | CR-STK-006/007/008/014; CR-ACL-012; CR-AUDIT-001 |
| 537 | NS-549 | MERGE — SEMANTIC_REVIEWED | CR-STK-011 |
| 538 | NS-550 | MERGE — SEMANTIC_REVIEWED | CR-STK-011/014 |
| 539 | NS-551 | MERGE — SEMANTIC_REVIEWED | CR-STK-011/004/014 |
| 540 | NS-552 | MERGE — SEMANTIC_REVIEWED | CR-STK-013/004/014 |

Итог: 10 SEMANTIC_REVIEWED, новых canonical requirements нет; owner-decision count не изменился. Все строки соотносятся с существующими инвариантами, но каждая сохранена с собственными acceptance checks.

Особо отмечено: stable owner ID не подменяет отдельное решение о том, кто имеет право видеть/менять чужие резервы (531); коммерческий snapshot должен сохранять финансовые условия и FX basis, а не только ссылку на quote line (532); reservation timeline связывает количественную историю, actor/impersonatedBy и доказательную целостность (533); inventory count не меняет stock до утверждённого применения (540).

Implementation status всех десяти строк — NOT_VERIFIED. REVIEW_COMPLETE не присваивался. Тесты/build/CI не запускались.

### Счётчики после Batch 054

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED_COLLISION | 0 |
| SEMANTIC_REVIEWED | 426 |
| OWNER_DECISION_REQUIRED | 114 |
| NOT_STARTED | 28 |
| SOURCE_RECOVERY_REQUIRED | 0 |
| IN_PROGRESS | 0 |
| REVIEW_COMPLETE | 0 |
| **Всего** | **568** |

Код, конфигурация, SQLite, каталог, складские остатки и пользовательские данные не изменялись. Изменены только tracker и review log.


## Batch 055 — review_no 541–550 (NS-553–NS-562)

Дата: 2026-12-04. Проверены исходные определения блока 71.6 checkpoint lines 4873–4886; сверены полные формулировки §71.5–71.7 и canonical mappings CR-STK-002/003/007/008/011/012/013/014/015/016, CR-ACL-008/012 и CR-AUDIT-001. Все 10 строк получили SEMANTIC_REVIEWED / MERGE; новых canonical requirements не создавалось. Implementation status для всех — NOT_VERIFIED; актуальная реализация и тесты в этом пакете не проверялись.

| review_no | Legacy | Тема | Canonical mapping |
|---:|---|---|---|
| 541 | NS-553 | Inventory approval + stale snapshot/concurrency protection | CR-STK-013; CR-STK-008; CR-STK-003 |
| 542 | NS-554 | Typed write-off/damage/loss events, explanation and role approval | CR-STK-011; CR-STK-012; CR-STK-014 |
| 543 | NS-555 | Append-only correction via compensating reversal linked to original | CR-STK-012; CR-STK-014; CR-AUDIT-001 |
| 544 | NS-556 | Strict integer quantity validation; no rounding/coercion | CR-STK-002 |
| 545 | NS-557 | Mandatory reason/comment and applicable evidence | CR-STK-012; CR-STK-014 |
| 546 | NS-558 | Idempotency key and unique operation identity for stock movements | CR-STK-007; CR-STK-003 |
| 547 | NS-559 | Unified document/operation/actor/product/warehouse/source identity | CR-STK-014; CR-ACL-008 |
| 548 | NS-560 | DB-level ledger constraints/immutability and safe references | CR-STK-016; CR-STK-014 |
| 549 | NS-561 | Read-only stock reconciliation against opening balance + movements | CR-STK-015 |
| 550 | NS-562 | Cross-workflow stock movement acceptance/test matrix | CR-STK-003/007/008/011/012/013/014/015; CR-ACL-012; CR-AUDIT-001 |

Семантические разграничения: inventory snapshot approval/concurrency ≠ generic idempotency; typed write-off/damage ≠ generic manual adjustment; compensating reversal ≠ editing/deleting the original ledger event; strict integer validation ≠ DB-level integrity constraints; actor attribution ≠ record-level ACL; read-only reconciliation ≠ automatic repair. NS-553 остаётся связан с уже открытым решением NS-141 (inventory MVP/approval authority); NS-554/557 — с NS-093 (reason taxonomy, role approval and evidence policy). Это не новые независимые owner questions.

Счётчики после Batch 055:

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED | 436 |
| OWNER_DECISION_REQUIRED | 114 |
| SEMANTIC_REVIEWED_COLLISION | 0 |
| NOT_STARTED | 18 |
| SOURCE_RECOVERY_REQUIRED | 0 |
| IN_PROGRESS | 0 |
| REVIEW_COMPLETE | 0 |
| **Всего** | **568** |

Код, конфигурация, SQLite schema/data, каталог, складские остатки и пользовательские данные не изменялись. Тесты/build/CI не запускались. Следующий пакет: review_no 551–560 (NS-563–NS-572).


## Batch 056 — review_no 551–560 (NS-563–NS-572)

Дата: 2026-12-04. Проверены все десять исходных формулировок блока 72.6 checkpoint lines 4966–4975, а также контекст целевой цепочки §72.5, открытых решений §72.7 и существующие CR-INB-001…012. Все 10 строк получили SEMANTIC_REVIEWED / MERGE; новых canonical requirements не создавалось.

| review_no | Legacy | Тема | Canonical mapping |
|---:|---|---|---|
| 551 | NS-563 | Отдельная сущность supplier inbound shipment, не TransferOrder | CR-INB-001 |
| 552 | NS-564 | Разделение ordered / dispatched / received / remaining quantities | CR-INB-001 |
| 553 | NS-565 | Lifecycle CSV review item → shipment или закрытие с причиной | CR-INB-002 |
| 554 | NS-566 | Supplier, destination, productId, даты и внешний документ | CR-INB-003 |
| 555 | NS-567 | Явное подтверждение фактической отправки поставщиком | CR-INB-004 |
| 556 | NS-568 | Частичная приёмка и защита от превышения остатка | CR-INB-005 |
| 557 | NS-569 | Атомарное проведение приёмки в stock/transit/ledger | CR-INB-006 |
| 558 | NS-570 | Идемпотентность supplier receipt | CR-INB-007 |
| 559 | NS-571 | Прослеживаемость receipt до shipment line, товара, склада и актора | CR-INB-009 |
| 560 | NS-572 | Отдельный supplier return workflow и списание stock при физической отправке | CR-INB-012 |

Семантические границы сохранены: supplier shipment ≠ внутренний TransferOrder; заказ ≠ подтверждённая отправка; CSV review item ≠ shipment; file-import deduplication ≠ receipt idempotency; supplier return ≠ отмена поставки или внутреннего перемещения. Для NS-572 остаётся открытым уже зафиксированный вопрос владельца о включении supplier return в MVP и полномочиях подтверждения физической отправки возврата; отдельный новый owner question не создавался.

Implementation status всех десяти строк — NOT_VERIFIED. Это семантическая консолидация, а не повторная проверка реализации. В существующем preliminary crosswalk CR-INB отражены частично реализованный CSV review registry и отсутствующие/неподтверждённые shipment, dispatch, receipt и return workflows; статусы не повышались и не переинтерпретировались как окончательная сертификация.

### Счётчики после Batch 056

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED | 446 |
| OWNER_DECISION_REQUIRED | 114 |
| SEMANTIC_REVIEWED_COLLISION | 0 |
| NOT_STARTED | 8 |
| SOURCE_RECOVERY_REQUIRED | 0 |
| IN_PROGRESS | 0 |
| REVIEW_COMPLETE | 0 |
| **Всего** | **568** |

Код, конфигурация, SQLite schema/data, каталог, складские остатки и пользовательские данные не изменялись. Тесты/build/CI не запускались. Следующий пакет: review_no 561–570.


## Batch 057 — review_no 561–568 (NS-573–NS-580) — FINAL SOURCE ROWS

Дата: 2026-12-04. Проверены все восемь оставшихся исходных определений блока 72.6 checkpoint lines 4976–4983, с учётом целевой цепочки §72.5, owner decisions §72.7 и границ CR-INB-001…012. Все 8 строк получили SEMANTIC_REVIEWED / MERGE; новых canonical requirements не создавалось.

| review_no | Legacy | Тема | Canonical mapping |
|---:|---|---|---|
| 561 | NS-573 | Раздельные исходы отмены поставки до/после dispatch и физического возврата | CR-INB-012 |
| 562 | NS-574 | Серверная матрица прав supplier workflow | CR-INB-011 |
| 563 | NS-575 | Actor ID/time и аудит действий с review registry | CR-INB-009 |
| 564 | NS-576 | Семантическая дедупликация источника | CR-INB-010 |
| 565 | NS-577 | Однозначное сопоставление SKU → productId | CR-INB-003 |
| 566 | NS-578 | Динамический UI фактического статуса review registry | CR-INB-002 |
| 567 | NS-579 | Сквозные acceptance tests supplier workflow | CR-INB-001…012 |
| 568 | NS-580 | Сверка supplier incoming transit, receipt, stock и ledger | CR-INB-008; CR-STK-001; CR-STK-015 |

Семантические границы: отмена статуса не является физическим возвратом; CSV import permission не даёт автоматически право dispatch/receipt; actor audit не заменяет record-level ACL; exact file hash dedup не заменяет semantic source dedup; SKU/name не заменяют immutable productId; UI status не является источником истины вместо server state; acceptance tests проверяют workflow, но не создают отдельную бизнес-сущность; reconciliation выявляет расхождения, но не исправляет остатки автоматически.

Открытые вопросы по включению supplier return в MVP, полномочиям ролей, semantic business key и supplier workflow policy остаются в уже существующем consolidated CR-INB owner-decision list. Новых дублирующих вопросов не создавалось. Implementation status всех восьми строк — NOT_VERIFIED: пакет завершает семантическую трассировку источников, но не является новой проверкой реализации или запуском тестов.

### Счётчики после Batch 057 — все 568 строк классифицированы

| Tracker status | Количество |
|---|---:|
| SEMANTIC_REVIEWED | 454 |
| OWNER_DECISION_REQUIRED | 114 |
| SEMANTIC_REVIEWED_COLLISION | 0 |
| NOT_STARTED | 0 |
| SOURCE_RECOVERY_REQUIRED | 0 |
| IN_PROGRESS | 0 |
| REVIEW_COMPLETE | 0 |
| **Всего** | **568** |

**Source-to-canonical первичная классификация завершена: 568/568 (100%).** Из них 454 строки имеют завершённое семантическое сопоставление без блокирующего решения владельца; 114 строк уже разобраны и требуют утверждения/выбора владельца продукта. Эти 114 не являются непрочитанными строками. Следующий этап — свести и разрешить owner decisions, затем закрыть implementation/evidence verification и подготовить NEXORA MASTER TECHNICAL SPECIFICATION v1.0.

Код, конфигурация, SQLite schema/data, каталог, складские остатки и пользовательские данные не изменялись. Тесты/build/CI не запускались. Batch 057 закрывает последний пакет исходных 568 строк.


## Phase 4 — Consolidated Owner Decision Register — 2026-12-04

Создан единый draft-реестр `NEXORA_OWNER_DECISION_REGISTER_PHASE4.md`. Он группирует 114 tracker rows со статусом OWNER_DECISION_REQUIRED в 49 тематических решений по доменам ACL/security, OPS, product/stock/inbound, CSV, finance, quotes/documents и registry/dashboard. Уже утверждённые продуктовые правила и технические инварианты вынесены отдельно, чтобы не задавать повторные вопросы и не превращать безопасные системные требования в опциональные бизнес-решения.

Это draft для последовательного утверждения владельцем, не утверждённая политика и не Master Technical Specification. Tracker не менялся; исходные 114 статусов и provenance сохранены. Код, конфигурация, SQLite, каталог и складские данные не изменялись. Тесты/build/CI не запускались.


## Owner decision A1 — employee reactivation — 2026-12-04

Владелец утвердил: при реактивации сотрудник обязан пройти reset/invitation и установить новый пароль до входа. Старый пароль не должен авторизовать вход после реактивации. В tracker row NS-047 / review_no 004 решение записано; review_status переведён в REVIEW_COMPLETE, implementation_status оставлен NOT_VERIFIED. Политика отзыва сессий не подразумевается этим решением и остаётся отдельным вопросом общей session policy. Код и пользовательские данные не менялись; tests/build/CI не запускались.


## Owner decision A2 — employee/audit history preservation — 2026-12-04

Владелец согласовал рекомендованный принцип: история действий сотрудника и стабильная историческая actor identity сохраняются; деактивация/анонимизация персональных данных не удаляет исторические события и связи с ledger/документами. Персональные данные ограничиваются в доступе и могут анонимизироваться только в рамках утверждённой retention/legal policy. Точный срок хранения, правовые основания, исключения и график анонимизации не утверждены и остаются OPEN. NS-048 отражает частичное решение, поэтому сохраняет OWNER_DECISION_REQUIRED. NS-056 (hard-delete товара) отделён и остаётся самостоятельным продуктовым решением. Implementation status не менялся; код/данные не затрагивались; tests/build/CI не запускались.


## Owner decision A3 — audit log integrity principle — 2026-12-04

Владелец утвердил принцип защиты журнала аудита: журнал append-only для обычных application/admin workflows; существующие события нельзя незаметно редактировать или удалять; система должна обнаруживать несанкционированное изменение/удаление и поддерживать проверку целостности. Конкретный механизм (hash chain, signatures, protected external archive/sink), trust boundary, классы событий и retention/archive schedule остаются предметом технической спецификации/отдельных решений. Утверждение не означает, что текущая реализация уже tamper-proof. NS-025 отражает частичное решение и остаётся OWNER_DECISION_REQUIRED до закрытия остальных частей. NS-266 (видимость ledger по ролям) не затронут. Implementation status не менялся; код/данные не затрагивались; tests/build/CI не запускались.


## Owner decision A4 — session policy — 2026-12-04

Владелец утвердил для MVP: (1) одному сотруднику разрешены несколько активных сессий на разных устройствах; (2) при смене пароля все остальные активные сессии отзываются; (3) при увольнении или блокировке сотрудника все его активные сессии отзываются; (4) директор может принудительно завершить любую сессию сотрудника; (5) автоматический выход после 30 минут бездействия. NS-166 и NS-171 отражают частичное решение и остаются OWNER_DECISION_REQUIRED до уточнения остальных частей (absolute TTL, cleanup/clock skew, session inventory/UI, token/cookie/CSRF architecture и прочее). Implementation status не менялся; код/данные не затрагивались; tests/build/CI не запускались.


## Owner decision A5 — quote visibility and director oversight — 2026-12-04

Владелец утвердил: менеджер видит только собственные КП; директор видит все КП и может редактировать, переназначать и отменять любые КП; кладовщик не имеет доступа к разделу КП. Решение записано как частичное в NS-118, NS-336, NS-388 и NS-467: остаются уточнения creator-vs-assignee ownership после переназначения и отдельные permissions жизненного цикла (prepare/issue/send), где они не определены другими решениями. Права на резервы NS-384/NS-393 не считаются утверждёнными этим решением. Implementation status не менялся; код/данные не затрагивались; tests/build/CI не запускались.

## Process adjustment — batch owner decisions

По просьбе владельца дальнейшие owner decisions группируются блоками по 4–5 коротких пунктов в одном сообщении; ответы владельца фиксируются совместно, без повторных аудитов и без потери row-level traceability.


## Owner decisions A6–A10 — consolidated batch — 2026-12-04

**A6 Seller organizations:** director administers the seller-organization directory and assigns each manager an explicit allowlist; managers can select only assigned sellers and cannot create/self-authorize seller entities. MVP seller count, multiple sellers per manager, default and exception process remain open.

**A7 Counterparties:** one shared corporate directory. Managers may add and reuse counterparties; director administers the directory and controls shared-record correction/archive. Counterparty quote history follows quote ACL; managers see only accessible quote history, director sees all. Exact field-edit rights and personal/contact data protections remain to be detailed.

**A8 Storekeeper fields:** minimum warehouse-operational data only (product, quantity, warehouse, reserve and operation status); no quote access, prices, discounts, commercial terms or unnecessary counterparty details. Separate inbound workflow permissions are not decided by A8.

**A9 Audit ledger:** director has full ledger visibility and export; storekeeper sees only warehouse events/data required for work; manager sees only data within authorized own scope, with no administrative full-company audit export. Exact event/field/filter/export matrix remains open; catalog CSV export is separate.

**A10 Impersonation:** explicit separate exit returns director to own account/context; all impersonated actions record both real director and represented employee. Technical return mechanism, expiry and replay protection remain open.

These are partial decisions where technical sub-policies remain unresolved. No implementation status was promoted; code, database and business data were not changed; tests/build/CI were not run.


## Owner decisions B1–B4 — SaaS, backups, recovery and capacity — 2026-12-04

**B1 Hosting/topology:** owner clarified that NEXORA should be an internet-hosted SaaS product, operated on provider-managed servers; customers do not need their own server. Multiple companies use the platform with strict tenant isolation of users, products, warehouses, quotes, stock and all company data. Initial capacity target is three companies with up to ten concurrently working employees each (up to 30 concurrent users total). This is a starting capacity profile, not a permanent hard cap. Billing and self-service signup are not thereby approved. Detailed hosting topology, isolation enforcement, storage, TLS/proxy, secrets, scaling and operational ownership remain technical specification work.

**B2 Backup/restore:** owner wants the company director to configure company-level business backup/export destination and schedule. This is distinct from mandatory platform-level backups and disaster recovery, which remain the SaaS operator's responsibility. Supported destinations, schedule, retention, encryption, access, monitoring, restore drills and accountable roles remain open.

**B3 RPO/RTO:** owner accepted the need for documented recovery objectives and a runbook. Exact numeric RPO/RTO, priorities and named responders are not asserted in this record because no numeric values are confirmed here; they remain open for explicit selection.

**B4 Workload/resource budgets:** owner selected the initial target profile of three companies × ten concurrently working employees per company (30 concurrent users total). Performance, memory, payload, CSV, HTTP, rate-limit and monitoring thresholds must be benchmarked and derived from this profile, with headroom; ten users per company is a target profile, not a total platform-wide cap.

Tracker rows for NS-053, NS-218, NS-052, NS-145, NS-154, NS-155, NS-242, NS-245, NS-181, NS-184, NS-197, NS-210, NS-258 and NS-292 now carry the owner-approved direction and remaining open details. Their review/implementation statuses were not promoted; implementation remains unverified. No code, database or business data changed; tests/build/CI were not run.


## Owner decision B5 — API-first multi-client SaaS — 2026-12-04

Владелец утвердил направление: первый релиз NEXORA — веб-приложение; сервер с самого начала проектируется API-first с документированным, версионируемым и защищённым API. В перспективе допускаются устанавливаемые Desktop-клиенты и приложения iOS/Android, использующие тот же API, серверную бизнес-логику, авторизацию и tenant isolation. Клиентские приложения не обращаются напрямую к БД; отдельный локальный сервер клиента не требуется. PWA может рассматриваться как промежуточный формат. Desktop и мобильные приложения не входят в первый релиз без отдельного решения. API contract, versioning, token/session security, idempotency, synchronization и backward compatibility подлежат детализации в Master Technical Specification. Связанная tracker-строка NS-262 дополнена контекстом решения; review/implementation status не повышались. Код, БД и бизнес-данные не менялись; tests/build/CI не запускались.


## Owner decisions B6–B10 — backup, recovery and operations — 2026-12-04

Владелец утвердил пакет B6–B10:

- **B6:** ежедневные платформенные резервные копии, дополнительные копии БД в течение дня, целевое хранение 30 дней и отдельное размещение вне основного сервера.
- **B7:** шифрование копий, отдельное хранение ключей, доступ только уполномоченным операторам, аудит создания/просмотра/восстановления/удаления; директор клиента не имеет доступа к копиям других tenants.
- **B8:** целевые RPO ≤ 1 часа и RTO ≤ 4 часов; значения должны быть подтверждены испытаниями, достигнутые показатели пока не заявляются.
- **B9:** автоматические проверки целостности и тестовое восстановление не реже раза в месяц с проверкой приложения, БД, документов/вложений, остатков, резервов и ledger, последующей сверкой и записью результата.
- **B10:** SaaS-оператор отвечает за доступность платформы, серверы, БД, резервирование и восстановление; мониторинг API, ошибок, ресурсов, диска, задержек и backup failures; критические уведомления и журнал инцидентов/восстановительных действий.

Численные пороги мониторинга, сроки реакции, severity/escalation, криптографические алгоритмы, управление ключами и технические процедуры остаются предметом Master Technical Specification / эксплуатационного регламента. Связанные tracker rows NS-052, NS-145, NS-154, NS-155 и NS-258 обновлены; реализация остаётся NOT_VERIFIED. Код и данные не менялись; тесты/build/CI не запускались.


## Owner decisions B11–B15 — availability, maintenance, incident response, customer exit and scaling — 2026-12-04

Владелец утвердил пакет B11–B15:

- **B11:** целевая доступность платформы 99,5% в месяц; плановые работы могут исключаться при предварительном уведомлении; измеряются основные функции и API, простои регистрируются.
- **B12:** плановое обслуживание в периоды низкой активности, уведомление не менее чем за 48 часов; аварийное исключение; после обновлений — проверки основных функций и возможность отката.
- **B13:** целевое начало реакции P1 — 30 минут, P2 — 4 рабочих часа, P3 — 1 рабочий день. Реакция — начало работы, не срок устранения; инциденты регистрируются, после критических проводится root-cause analysis.
- **B14:** право клиента на экспорт собственных товаров, контрагентов, КП, складских данных и документов; 30 дней на получение после прекращения обслуживания; далее удаление активных данных по процедуре, резервные копии — по циклу хранения с учётом закона/legal hold; cross-tenant export запрещён.
- **B15:** начальный профиль 3 компании × 10 concurrent users не является постоянным лимитом; оператор оценивает запас мощности и обеспечивает расширение compute/storage и миграцию инфраструктуры/БД без потери данных, нарушения tenant isolation или истории операций.

SLA 99,5%, времена реакции и другие эксплуатационные параметры являются утверждёнными целями/обязательствами, но не подтверждением текущего uptime или существующей поддержки. Методика SLA, severity/coverage/escalation, точные форматы экспорта, deletion evidence, legal hold, пороги масштабирования и миграционные процедуры подлежат детализации. Tracker rows NS-052, NS-053, NS-048, NS-145, NS-218, NS-242 и NS-258 обновлены; реализация остаётся NOT_VERIFIED. Код/данные не менялись; тесты/build/CI не запускались.


## Owner decisions C1–C5 — catalog, archive, SKU and taxonomy — 2026-12-04

Владелец утвердил пакет C1–C5:

- **C1 Архивация товара:** архивирование безусловно блокируется при физическом остатке, резерве, входящем транзите, открытом перемещении, незавершённой приёмке/проверке или связанных незакрытых документах. Исключения и изменение количеств ради архивации не допускаются; история, ledger и связи сохраняются.
- **C2 Восстановление архивного товара:** контролируемое восстановление выполняет директор. Сохраняются исходный product ID, остатки, резервы, транзит и исторические связи. При конфликте активной identity или незавершённых операций восстановление блокируется до сверки. Действие и основание журналируются.
- **C3 Hard delete / SKU reuse:** штатное удаление — только архивация. Hard delete возможен лишь как исключительная административная процедура при доказанном отсутствии остатков, резервов, транзита, ledger-событий и документальных/исторических ссылок; при наличии ссылок запрещён. SKU после архивации не переиспользуется. Точные полномочия, legal basis, evidence и retention-процедура hard delete остаются для Master Spec.
- **C4 Таксономия:** категории, подгруппы и подкатегории — управляемые справочники со стабильными ID и иерархией; директор администрирует их. Регистр и лишние пробелы нормализуются для поиска; похожие значения/aliases автоматически не объединяются. Legacy значения сохраняются до проверенного mapping; исторические документы не меняются при переименовании.
- **C5 SKU и дубликаты:** SKU уникален в пределах компании среди активных и архивных товаров. Конфликт блокирует создание/импорт с явным сообщением; автоматическое объединение и молчаливый выбор первой записи запрещены. Исправления сохраняют product ID и историю.

Tracker rows NS-054, NS-100, NS-365, NS-109, NS-366, NS-372, NS-056, NS-108, NS-060, NS-349, NS-350 и NS-294 получили записи owner decision. Частичные остаточные вопросы (процедура исключительного hard delete, legacy taxonomy mapping/import migration) не закрыты искусственно; review_status не повышался, implementation_status остаётся NOT_VERIFIED. Код, конфигурация, SQLite schema/data, каталог и складские остатки не изменялись. Tests/build/CI не запускались.


## Owner decisions C6–C10 — catalog, warehouse aggregate, inventory and stock adjustments — 2026-12-04

Владелец утвердил пакет C6–C10:

- **C6 UOM и точность количества:** единица измерения обязательна для каждого товара; default — `шт.`; единый управляемый UOM-справочник администрирует директор. Для каждой UOM задаётся целочисленная или дробная точность. Пересчёт упаковок/единиц возможен только по явному коэффициенту. Изменение UOM не пересчитывает исторические остатки автоматически; legacy migration — только отдельной процедурой после сверки. Конкретный ассортимент единиц и коэффициенты детализируются в Master Specification.
- **C7 Атрибуты товара:** в MVP — отдельные необязательные поля brand, manufacturer, model/series и manufacturer part number; internal SKU остаётся отдельным. Описание — текстовое поле. Категорийные расширяемые атрибуты допустимы только при подтверждённой потребности и отдельной спецификации. Загрузка фото, datasheets, manuals и certificates отложена на следующую фазу.
- **C8 Агрегаты складов:** стандартный операционный агрегат учитывает только активные склады; архивные показываются отдельно. Директор видит активные и архивные склады. Полная сверка/отчёт по всем складам включает архивные остатки; архивация не обнуляет их.
- **C9 Инвентаризация:** отдельный inventory workflow входит в MVP. На старте фиксируется expected snapshot; кладовщик вводит counted quantity; система рассчитывает variance. Статусы: draft → submitted for approval → approved → applied. Расхождение утверждает директор. Применение — атомарно с ledger event. Устаревший snapshot после движения товара не применяется без повторной сверки/актуализации.
- **C10 Корректировки и физический возврат:** ручная корректировка требует reason code из управляемого справочника; сохраняются before/after quantity, actor, timestamp, reason и comment. Write-off, damage и loss — отдельные типы операций. Возврат после отправки/перемещения требует подтверждения физического получения; отмена документа не доказывает возврат. Partial return, damage и loss — отдельные outcomes; автоматическое восстановление остатка без физического подтверждения запрещено.

Остаточные детали не закрыты искусственно: для C6 — конкретный список UOM/коэффициентов и migration plan; для C7 — будущая схема category-specific attributes и file/media policy; для C10 — точная reason taxonomy, role approval matrix и evidence-by-operation. Tracker обновлён по строкам review_no 052, 056, 065, 109, 115, 313, 314, 329, 330, 331, 343, 469, 541, 542 и 545. C8 и C9 отмечены как семантически рассмотренные; частичные owner-decision строки оставлены открытыми там, где остаются конкретные решения/спецификация.

Implementation status не повышался: утверждение требований не является доказательством реализации. Код, конфигурация, БД, каталог и складские данные не менялись; tests/build/CI не запускались.


## Owner decisions C11–C15 — supplier inbound and CSV — 2026-12-04

Владелец утвердил пакет C11–C15:

- **C11 Supplier inbound:** в MVP самостоятельный документ Supplier Shipment; полноценный Purchase Order не обязателен, внешний номер заказа/накладной поставщика допустим. Expected, dispatched и received quantities хранятся отдельно. Поддерживаются partial receipt, shortage, overage, damage/defect и refusal с отдельными количествами/outcomes, reason и comment; damage сопровождается evidence по установленным правилам. Supplier return включён в MVP как отдельная складская операция, а не отмена поставки. Quarantine как отдельный статус/workflow отдельно не утверждён и не должен добавляться без отдельного решения.
- **C12 Supplier workflow permissions:** директор имеет полный доступ, создаёт/изменяет документы до отправки, подтверждает отправку, закрывает поставки и утверждает возврат. Кладовщик видит складские поставки, выполняет физическую приёмку, фиксирует расхождения и исполняет утверждённый возврат. Менеджер по умолчанию не имеет доступа к supplier inbound. CSV import permission не даёт права приёмки. Все права проверяются сервером на каждом действии/переходе.
- **C13 CSV empty cells:** пустая ячейка при update = PRESERVE; явная очистка необязательного поля — маркер `__CLEAR__`. Обязательные поля SKU/UOM/quantity очищать нельзя; пустые обязательные поля при create — ошибка. Preview показывает preserve/change/clear. Пустое значение не обнуляет цену/описание.
- **C14 CSV template:** официальный Excel-compatible шаблон с фиксированными machine column names и версией схемы в имени файла/UI. Старые поддерживаемые версии имеют явное сопоставление; добавление необязательных колонок допускает backward compatibility; изменение смысла/удаление требует новой версии и migration policy. Неизвестные колонки вызывают ошибку в Preview. Поддерживается UTF-8. Обязателен Preview → Confirm; destructive replace-all запрещён.
- **C15 CSV/API limits:** CSV max 10 MiB, 50,000 data rows, 100 columns, 16 KiB per cell, processing max 60 seconds, max 2 concurrent imports per company; HTTP request body max 12 MiB. Превышение отклоняется до записи без partial import; oversized body → 413, malformed CSV → 400 с понятной диагностикой. Export streaming, без silent truncation; formula-injection protection обязательна. Лимиты проверяются под нагрузкой 3 tenants × 10 concurrent users.

Tracker обновлён по review_no 100, 163, 171, 172, 184, 222, 254, 266, 560, 561 и 562. Строки supplier shipment 551–559 остаются семантически рассмотренными и сохраняют свои технические инварианты. Для C11 отдельный quarantine workflow остаётся вне утверждённого scope; при необходимости его следует вынести в отдельное owner decision.

Численные лимиты C15 утверждены как требования, но это не доказательство текущей производительности или реализации. Benchmark/load evidence, серверные ACL, CSV parser behavior, streaming export и no-partial-write tests остаются задачами технической верификации. Implementation status не повышался. Код, конфигурация, БД и данные не менялись; tests/build/CI не запускались.


## Owner decisions C16–C20 — CSV deduplication, export permissions and financial policy — 2026-12-04

Владелец утвердил пакет C16–C20.

- **C16 Duplicate import semantics:** повторная загрузка того же файла не должна повторно создавать записи или движения. Проверяются hash файла и нормализованное содержимое, однако file hash не заменяет бизнес-идентичность. Дубликаты строк/поставок определяются устойчивыми business keys; совпадение SKU само по себе не объединяет записи. Повторная обработка показывает предупреждение и результат предыдущего импорта; конфликтующие данные не перезаписываются молча. Импорт поставок/складских операций использует стабильную idempotency identity; retry после сетевого сбоя не создаёт повторного движения. Точные business keys и правила block/warn/link/allow должны быть специфицированы.
- **C17 CSV export permissions:** директор может экспортировать каталог, цены, все КП и полный ledger. Менеджер — каталог и цены только в разрешённом собственном scope, а также собственные КП; без экспорта всех КП и полного ledger. Кладовщик — только необходимые складские поля/данные в пределах разрешённых складов, без цен и КП. Серверная ACL и field projection применяются до формирования файла; чувствительные экспорты журналируются. Ограничения нельзя обойти параметрами запроса. Решение A9 о полном ledger export только для директора сохраняется.
- **C18 Currency and FX:** валюта задаётся явно для каждой коммерческой операции; основная валюта компании настраивается директором. Каталожная, строковая и документная валюты — отдельные типизированные значения. При конвертации сохраняются использованные курс и дата; в выпущенной версии КП FX snapshot неизменяем. Изменение справочного курса не переписывает выпущенные КП. Ручной override доступен только директору и журналируется. Источник курса, срок актуальности, stale threshold и поведение при недоступности источника остаются деталями Master Spec.
- **C19 Precision and rounding:** финансовые вычисления используют decimal-safe arithmetic, не binary floating-point. Точность зависит от валюты; промежуточные значения не округляются без необходимости. Этапы округления и порядок скидок/налогов/итогов описываются единым воспроизводимым calculation contract. Выпущенное КП хранит неизменяемый расчётный snapshot. Точные scale, rounding mode/tie-break и этапы округления остаются спецификацией.
- **C20 Discount policy:** поддерживаются скидки на строку и документ, в процентах или фиксированной суммой. База и результат применения явно показываются; скидка не может сделать цену/итог отрицательными. Менеджер действует в пределах лимитов/полномочий директора; директор может редактировать скидки в любых КП. Введённые значения и результат фиксируются в выпущенной версии КП. Точные пороги, порядок согласования, распределение документной скидки и взаимодействие с налогом остаются Master Spec деталями.

Tracker обновлён по review_no 071, 226, 253, 289, 290, 304, 386, 388, 390, 392, 393, 470 и 472. Implementation status не повышался. Утверждение owner policy не доказывает реализацию, корректность текущих API или вычислений. Остаются задачи спецификации и проверки: business keys/idempotency; export field matrix and server-side ACL; currency combinations and FX source/freshness; exact precision and rounding table; tax/discount calculation order and thresholds. Код, конфигурация, БД и данные не менялись; tests/build/CI не запускались.


## Owner decisions C21–C25 — tax, inventory valuation and quote reservations/numbering — 2026-12-04

Владелец утвердил пакет C21–C25:

- **C21 Tax policy:** налоговый режим seller-specific; поддерживаются налог сверху, налог включён в цену и операции без налога/с освобождением. Ставки и правовые параметры определяются настройками продавца с учётом юрисдикции, универсальная ставка не предполагается. В выпущенной версии КП сохраняются режим, ставка, база, сумма и seller tax profile; изменение настроек не меняет старые версии.
- **C22 Inventory/transfer valuation:** MVP включает количественный складской учёт; полноценный cost accounting (FIFO/weighted average) не обязателен и может быть Future. Продажная цена не равна себестоимости. Внутреннее перемещение — не финансовая операция само по себе; сохраняются товар, количество, склад-источник, склад-получатель и история. Будущая себестоимость требует отдельной методики/источника/валюты/FX date.
- **C23 Reservation pricing:** резерв удерживает количество, но не фиксирует цену. Цена резерва — динамическая оценка; цена фиксируется в выпущенной версии КП. Изменения после выпуска требуют новой версии. Резерв не равен продаже и не создаёт выручку.
- **C24 Reservation lifecycle:** утверждены состояния active, partially fulfilled, fulfilled, partially released, released, expired; сроки и продление; частичное исполнение/освобождение; запрет молчаливого снятия резерва при отмене КП; явное освобождение с причиной и audit trail; допустимость распределения по нескольким складам; запрет отрицательного доступного количества. Точные expiry/transition/allocation rules остаются в Master Spec.
- **C25 Quote numbering:** официальный номер назначается при выпуске, не при создании черновика; draft использует внутренний ID. Нумерация уникальна в пределах компании-клиента и общая для её продавцов. Номера не переиспользуются после отмены; новая версия сохраняет основной номер и получает version ID. Allocation атомарна при конкурентном выпуске. Формат/префикс/год/сброс настраиваются директором в рамках политики.

Tracker owner decisions относятся к исходникам NS-415, NS-431, NS-499; NS-319, NS-320; NS-313; NS-385, NS-459, NS-460; NS-326, NS-401, NS-450. Implementation status не повышался: owner approval не является evidence реализации. Код, конфигурация, БД, каталог и складские данные не менялись; tests/build/CI не запускались.


## Owner decisions C26–C30 — seller registry, counterparties, commercial terms and quote artifacts — 2026-12-04

Владелец утвердил пакет C26–C30:

- **C26 Seller registry:** в компании-клиенте может быть несколько организаций-продавцов со стабильными ID и отдельными реквизитами. Директор ведёт справочник и назначает менеджерам allowlist; менеджер выбирает только разрешённого продавца. Допускается продавец по умолчанию. Выпущенное КП хранит seller snapshot; архивирование не удаляет историю и блокируется при незавершённых зависимостях. Конкретные юрформы и обязательные реквизиты требуют legal/accounting validation.
- **C27 Counterparty profile:** общий справочник поддерживает юридические лица, ИП и физических лиц; идентификаторы типизированы. Совпадение ИНН не вызывает auto-merge. Филиалы могут быть связанными отдельными карточками; поддерживаются несколько адресов и контактных лиц. Банковские реквизиты чувствительны и скрыты от кладовщика. Менеджер создаёт/использует записи, директор администрирует. Исторические КП сохраняют snapshot. Точные required fields, duplicate merge workflow и полевая ACL остаются детализацией Master Spec.
- **C28 Payment/delivery terms:** директор управляет справочниками коммерческих условий оплаты и доставки. В КП фиксируются выбранные способы/сроки оплаты и доставки, плательщик, место отправки и дополнительные условия. Snapshot сохраняется в выпущенной версии; свободный текст дополняет, но не заменяет обязательные структурированные поля. Нет необоснованных автоподстановок; коммерческая доставка не смешивается с внутренним складским перемещением.
- **C29 DOCX/XLSX:** PDF — основной официальный формат КП. DOCX/XLSX не обязательны для MVP и могут появиться как производные материалы без отдельной бизнес-логики. Изменённый экспорт не меняет оригинал. Выпущенные PDF и расчётные данные сохраняются; повторная генерация не переписывает прошлую версию. При появлении XLSX обязательна защита от formula injection.
- **C30 Quote artifact retention:** для черновиков, отменённых и выпущенных КП действуют разные правила. Выпущенные версии/PDF сохраняются; отмена не удаляет историю. Черновики удаляются только по контролируемой процедуре. Файлы привязаны к ревизии; file lifecycle actions журналируются. Сроки и окончательное удаление регулируются общей retention/legal policy, B14, backup retention и legal hold; произвольная очистка запрещена.

Tracker provenance: NS-424, NS-425, NS-426, NS-522; NS-344, NS-428, NS-429, NS-430; NS-341, NS-342; NS-439, NS-440; NS-462. Approval does not prove implementation; implementation_status remains unchanged/NOT_VERIFIED. Code, database, catalog and warehouse data were not changed; tests/build/CI were not run.


## Final owner decisions C31–C35 — quote register and Dashboard — 2026-12-04

Владелец утвердил финальный пакет C31–C35:

- **C31 Search:** поиск по официальному номеру (точно/префикс), контрагенту (название/регистрационные идентификаторы), продавцу и менеджеру. Менеджер видит только доступные КП, директор — все КП компании. ACL применяется сервером до результатов, подсказок и ошибок; существование чужих КП не раскрывается.
- **C32 Filters:** MVP-фильтры: статус, период создания/выпуска, менеджер, продавец, контрагент, валюта, наличие активного резерва. Фильтры комбинируются в пределах ACL. По умолчанию последние созданные/обновлённые КП; сброс фильтров не меняет данные.
- **C33 Pagination/sorting:** bounded server pagination; загрузка всего реестра ради страницы запрещена. Серверная сортировка по дате, номеру, контрагенту, продавцу, менеджеру, статусу и сумме; стабильный уникальный tie-breaker; серверный max page size; параметры не обходят ACL. Точный API contract и численный лимит — Master Spec.
- **C34 Dashboard:** метрики за период: созданные, выпущенные, отменённые КП; активные резервы; частично/полностью исполненные КП; сумма выпущенных КП. Директор видит компанию, менеджер — разрешённые КП. Валюта либо явно обозначенная базовая валюта с FX rule; формулы и период документируются.
- **C35 Business semantics:** КП и резерв не являются продажей/выручкой; исполнение не автоматически означает продажу. Фактическая продажа учитывается только по отдельному подтверждённому бизнес-событию. Dashboard не создаёт финансовые проводки и не меняет склад.

Tracker provenance: NS-480, NS-481, NS-482, NS-485. Owner approval does not prove implementation; implementation_status was not changed. Code, database, catalog and warehouse data were not changed; tests/build/CI were not run.


## Owner decision NS-384 — reservation permissions — 2026-12-04

Владелец утвердил: менеджер создаёт и управляет резервами только в пределах доступных ему КП; директор видит и администрирует все резервы компании; кладовщик видит необходимые складские сведения и выполняет явно разрешённые физические операции, но не меняет коммерческие условия резерва. Освобождение резерва — отдельное явное действие с причиной и audit trail. Server-side ACL применяется при каждой операции независимо от UI. Точная матрица role × action × ownership × field, права после переназначения КП и складские переходы будут формализованы в Master Spec. NS-384 status: SEMANTIC_REVIEWED; implementation_status: NOT_VERIFIED. Source: audit checkpoint 58.8; NS-368/384/393.


## Phase 5 row-level reconciliation batch 1 — 2026-12-04

The following source rows were reconciled against already-approved owner decisions and moved from `OWNER_DECISION_REQUIRED` to `SEMANTIC_REVIEWED`; this closes only the owner-policy question for those source rows, not implementation verification: NS-108, NS-109, NS-294, NS-313, NS-319, NS-320, NS-339, NS-340, NS-357, NS-365, NS-366, NS-372, NS-439, NS-440, NS-460, NS-480, NS-481, NS-482, NS-485, NS-495, NS-522. The applicable approved decisions are C2, C3, C5, C6, C7, C22, C23, C26, C29 and C31–C35 as recorded in the Owner Decision Register. `implementation_status` was deliberately not changed. Remaining technical detail is carried to canonical requirements/Master Spec.


## Phase 5 row-level reconciliation batch 2 — 2026-12-04

Already-approved decisions fully cover the source-level owner-policy questions for: NS-154, NS-155, NS-245, NS-341, NS-342, NS-355, NS-369. Mapped respectively to B6–B9, B8, C1, C2, C7, C24 and C28. These rows are now `SEMANTIC_REVIEWED`; no `implementation_status` was raised. Remaining technical detail and implementation evidence are separate work.


## Phase 5 row-level reconciliation batch 3 — 2026-12-04

Already-approved owner decisions fully cover the source-level policy questions for: NS-052 (B6–B10: backup, protection, recovery objectives, restore tests and operator monitoring), NS-054 and NS-100 (C1: strict product archive blocking without exception or quantity mutation), NS-431 and NS-499 (C21: seller/jurisdiction-specific tax policy without assumed universal rates, with immutable issued-quote snapshots), and NS-459 (C24: free-stock/quote-line bounds, partial fulfilment/release and multi-warehouse allocation). These six rows were moved from `OWNER_DECISION_REQUIRED` to `SEMANTIC_REVIEWED`. Remaining technical specification, legal configuration and implementation evidence are explicitly retained as follow-up work; `implementation_status` was not changed.


## Phase 5 row-level reconciliation batch 4 — 2026-12-04

Already-approved owner decisions fully cover the source-level policy questions for: NS-392 (A6/C26), NS-401 (C25), NS-415 (C21), NS-427 (C27), NS-428 (C27), NS-429 (C27), NS-469 (A6/C26), NS-470 (A7/C27), NS-475 (A8/C17). These nine rows were moved from `OWNER_DECISION_REQUIRED` to `SEMANTIC_REVIEWED`. Remaining field-level specifications, configurable formats, legal validation and implementation evidence remain explicit follow-up work. `implementation_status` was not changed.


## Phase 5 row-level reconciliation batch 5 — 2026-12-04

Three source rows were fully covered by existing approved owner policies and moved from `OWNER_DECISION_REQUIRED` to `SEMANTIC_REVIEWED`: NS-326 and NS-450 (C25: tenant-wide official quote numbering allocated at issue, atomic, non-reusable and shared across sellers) and NS-346 (company timezone governs canonical dates/events; timezone-aware timestamps and ru-RU MVP locale). Format/configuration and implementation evidence remain follow-up work. `implementation_status` was not changed.


## Phase 5 row-level reconciliation batch 6 — 2026-12-04

Two backup/recovery source rows were fully covered by approved decisions B6–B10 and moved to `SEMANTIC_REVIEWED`: NS-145 (SQLite-consistent backup/restore gate, RPO/RTO, restore drill and operator accountability) and NS-242 (backup cadence, retention, off-site copies, encryption, access controls and process ownership). SQLite/WAL mechanics, automation and implementation evidence remain technical follow-up. `implementation_status` was not changed.


## Owner approval S1–S6 — security package — 2026-12-04

Owner approved S1–S6. Seven tracker rows were reconciled: NS-160, NS-161, NS-162, NS-165, NS-166 and NS-171 moved to `SEMANTIC_REVIEWED`; NS-164 records the approved password lifecycle portions but remains `OWNER_DECISION_REQUIRED` solely for the unselected password reuse/history policy. Closed rows were set to `NOT_VERIFIED`, not marked implemented. Full decisions and residual boundaries are recorded in `NEXORA_OWNER_DECISION_REGISTER_PHASE4.md` and Phase 5 reconciliation.


## Owner approval S7–S9 — quote and reservation access package — 2026-12-04

Owner approved S7–S9. The tracker rows NS-118, NS-336, NS-388, NS-393 and NS-467 were reconciled and moved to `SEMANTIC_REVIEWED`, with `implementation_status=NOT_VERIFIED`:
- S7 separates immutable creator identity from current assignee and makes working access follow the current assignee after director reassignment; the former assignee loses access unless explicitly re-authorized.
- S8 defines manager/director/warehousekeeper permissions for quote create, view, draft edit, issue, send, cancellation, reassignment and dictionary administration. Managers cannot directly cancel; they request director action. Warehousekeepers have no quote access.
- S9 defines immutable reservation creator identity, current responsibility following linked quote assignment, manager scope, director oversight and warehousekeeper least privilege. Release remains a separate reasoned/audited action.

NS-384 was already reconciled under its approved reservation policy and is not counted again. Exact endpoint/field/artifact ACL, warehouse transitions and positive/negative HTTP tests remain Master Spec and evidence tasks. No implementation status was upgraded and no code was changed.


## Owner approval T1–T3 — taxonomy and product attributes — 2026-12-04

Owner approved T1–T3. Tracker rows NS-060, NS-349, NS-350 and NS-356 moved to `SEMANTIC_REVIEWED`; their `implementation_status` is `NOT_VERIFIED`.
- T1: managed category→subcategory→subgroup hierarchy, stable IDs, parent-child integrity, controlled lifecycle, historical labels preserved, and no silent legacy migration.
- T2: case/whitespace normalization for matching; aliases only through reviewed explicit mappings; no automatic similarity merge; raw CSV values retained until mapping approval.
- T3: category-dependent typed attributes are allowed as a conditional extensible model. Each activated attribute needs assortment evidence and a separately approved schema; optional empty values do not block save; quote visibility is separately governed.

This closes owner-policy portions only. Legacy taxonomy inventory/mapping, CSV migration compatibility, detailed lifecycle, and concrete attribute schemas remain follow-up. NS-368 role/action matrix and NS-371 cross-domain reference retention remain open and were not changed. No code or data migration was performed; approval is not implementation evidence.


## Owner approval P1–P3 — physical stock controls and product retention — 2026-12-04

Owner approved P1–P3. Exact tracker source rows 052 (NS-089 physical return), 065 (NS-091 physical transfer return), 056 (NS-093 manual adjustment), 019 (NS-056 product deletion) and 345 (NS-371 cross-domain product references) moved to `SEMANTIC_REVIEWED`. Their `implementation_status` is `NOT_VERIFIED`.

- P1: cancellation is not physical return; restore only confirmed received quantity; partial return, damage and loss are separate auditable outcomes; record actor/time/source reference.
- P2: mandatory controlled reason code, director-administered dictionary, before/after quantity, actor/time/comment; write-off, damage, loss and surplus discovery are distinct operation types.
- P3: archive is normal removal; no hard delete with any operational/historical references; exceptional director-authorized deletion only after documented no-reference check; preserve audit/actor history and never reuse SKU.

Remaining technical work: define confirming role/evidence types, reason-code catalogue, legal retention controls and DB/reference integrity tests. Other rows sharing legacy IDs were not altered because their source definitions are different. No code or business data was changed; approval is not implementation evidence.


## Owner approval — NS-164 password reuse history — 2026-12-04

Owner approved the proposed rule: prevent reuse of the last five passwords for each employee account. Password history must be stored/handled securely; plaintext passwords must never be stored. NS-164 moved to SEMANTIC_REVIEWED with implementation_status=NOT_VERIFIED. This closes the final policy gap in S4, not implementation verification.

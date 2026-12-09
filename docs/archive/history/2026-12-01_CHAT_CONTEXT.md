# Контекст переписки и передачи работы — 2026-12-01

Этот документ сохраняет не дословную стенограмму чата, а рабочий контекст: что владелец проекта поручил сделать, какие решения согласованы, что уже выполнено, какие ограничения обязательны и с чего продолжать. Цель — чтобы при переходе в новый чат или рабочую сессию не потерялись договорённости.

## 1. Проект и репозиторий

- Проект: **OpticStock**.
- GitHub: [EZibbb/NSK-sklad](https://github.com/EZibbb/NSK-sklad), приватный репозиторий.
- Основная ветка: `main`.
- Рабочая среда владельца: GitHub Codespaces; локальной копии проекта у владельца на момент обсуждения не было.
- Приложение пока нигде не размещено. Production-хостинга и production-БД нет.
- Постоянная история решений и контекста хранится в `docs/history/` внутри репозитория.

## 2. Главная договорённость о взаимодействии

Владелец попросил вести работу поэтапно, небольшими безопасными шагами и обязательно предупреждать, когда от него требуется действие (например, открыть Codespace, выполнить команды, push, merge или подтвердить решение).

В каждом рабочем этапе явно указывать одно из двух:
- **ТВОЁ ДЕЙСТВИЕ:** чёткая инструкция, только когда действие действительно требуется.
- **ТВОЁ ДЕЙСТВИЕ: НЕ ТРЕБУЕТСЯ.** Если помощник может продолжить самостоятельно.

Владелец разрешил менять код, но только после проверки, что изменения обоснованы и не ухудшают проект. Не делать рискованных изменений ради косметики или предположений. Сначала проверять, затем менять, после изменений запускать соответствующие проверки и сравнивать результат.

## 3. Правила Git и разрешений

- Исходный код, CI и конфигурацию приложения менять только в отдельной рабочей ветке.
- Для изменений кода: ветка → коммит/push → Pull Request → успешный CI → отдельное явное разрешение владельца → merge.
- Не сливать PR с кодом без явного разрешения. Не менять `main` напрямую кодом.
- Владелец отдельно разрешил вести документацию в `docs/history/` прямыми коммитами в `main`, без отдельного PR.
- Не просить владельца делать действия, которые доступны помощнику через GitHub и могут быть безопасно выполнены самостоятельно.
- Не считать операцию завершённой, пока GitHub не подтвердил её результат и, где уместно, содержимое не перечитано обратно.

## 4. История в GitHub

Папка `docs/history/` создана по согласованию с владельцем, чтобы сохранять историю проекта и рабочий контекст независимо от конкретного чата.

Существующие документы:
- `README.md` — правила ведения истории и навигация.
- `CURRENT_STATE.md` — актуальное состояние и следующий шаг.
- `2026-12-01_BASELINE_AND_AUDIT.md` — исходный аудит и baseline.
- `2026-12-01_CI_AND_WORKFLOW.md` — настройка CI и рабочий процесс, PR #3.
- `2026-12-01_RUNTIME_ASSETS_DEPENDENCY_REVIEW.md` — runtime, env, AI Studio, assets и зависимости.
- `2026-12-01_DEPLOYMENT_STATUS.md` — подтверждение, что deployment пока отсутствует.
- `2026-12-01_DEPENDENCY_CLEANUP_AND_LOCKFILE.md` — выполнение и merge PR #4.
- `2026-12-01_SQLITE_QUERY_AND_SNAPSHOT_AUDIT.md` — статический аудит SQLite, запросов и snapshot/API.
- `2026-12-01_SQLITE_RUNTIME_DIAGNOSTICS.md` — первый runtime-этап: синтетическая SQLite, EXPLAIN QUERY PLAN и замеры.
- Этот файл — контекст переписки и передачи работы.

После каждой содержательной сессии добавлять датированный журнал с результатами и решениями; обновлять `CURRENT_STATE.md`; обновлять README, если появился новый документ. Фиксировать факты, отделяя их от гипотез. Не записывать секреты, токены, пароли, содержимое .env или персональные данные.

## 5. CI и baseline

GitHub Actions workflow `.github/workflows/ci.yml` проверяет pull request в `main` и push в `main`. Шаги: установка зависимостей, TypeScript lint/typecheck, тесты и production build. CI настроен через PR #3 и успешно прошёл после merge.

Baseline на commit `1bfbca3f9680babe94a188f0795b53513b25d62f`:
- Node.js 22.23.5, npm 10.9.9, Vite 8.4.0.
- lint прошёл.
- 64 теста прошли.
- production build прошёл.
- JS bundle 400.38 kB (gzip 104.52 kB), CSS 27.74 kB (gzip 6.15 kB), HTML 1.69 kB (gzip 0.75 kB).
- Это показатели CI build, не runtime-производительность.

Branch protection для приватного репозитория не удалось включить: GitHub сообщил о необходимости GitHub Pro или публичного репозитория. Не предлагать делать репозиторий публичным только ради branch protection; сохранять процесс PR + CI + явное разрешение на merge.

## 6. PR #4 — удаление зависимостей и lockfile

Владелец выполнил в Codespaces команды коммита и push после того, как проверки были завершены:
```bash
git add package.json package-lock.json
git commit -m "chore: remove unused dependencies and add lockfile"
git push -u origin chore/remove-unused-dependencies
```

PR #4: https://github.com/EZibbb/NSK-sklad/pull/4

В отдельной ветке `chore/remove-unused-dependencies`:
- удалены прямые зависимости `@google/genai`, `motion`, `autoprefixer`, для которых не обнаружено использования в проверенных исходниках;
- добавлен `package-lock.json` (lockfileVersion 3);
- исходники приложения не менялись.

В Codespaces на Node 22.23.5 / npm 10.9.9 проверки прошли:
- `npm ci --no-audit --no-fund`;
- `npm ls --depth=0`;
- `npm run lint`;
- `npm test` — 64/64;
- `npm run build`;
- `git diff --check`.

CI для PR #4 прошёл успешно: https://github.com/EZibbb/NSK-sklad/actions/runs/46635444532

Владелец дал явное разрешение: «Разрешаю слить PR #4». PR был слит методом Squash.
- Merge commit: `6af24d08f0c6740677ded8bcc2ed0863caed2d82`.
- PR #4 имеет статус MERGED.
- После этого обновлена документация истории.
- Push-triggered CI для документационного commit `7c8d47c6961669bb84b604ed6e65b0d1adafba7e` завершился успешно: run 46636483304, conclusion success. Это проверка push в main после обновления документации.

## 7. Текущая точка и продолжение

На момент последней проверки:
- PR #4 слит.
- `package.json` и `package-lock.json` находятся в `main`.
- История PR #4, CURRENT_STATE и README обновлены и повторно прочитаны из GitHub.
- Последний документальный commit в main после обновления README: `7c8d47c6961669bb84b604ed6e65b0d1adafba7e`.
- Последний push-triggered CI run 46636483304 завершился успешно.

Следующий шаг аудита:
1. Начать с чтения `docs/history/README.md`, `CURRENT_STATE.md` и этого документа.
2. Продолжить аудит SQLite-запросов/индексов, snapshot и API; сверять выводы с реальным кодом.
3. Предлагать небольшие, измеримые улучшения по одному, с проверкой до и после.
4. Для любого изменения кода использовать отдельную ветку и PR. Перед merge снова получить явное разрешение владельца.
5. До выбора deployment-платформы не предполагать наличие production-среды; отдельно проработать persistent storage SQLite, резервное копирование и deployment flow.

## 8. Коммуникация

Общаться с владельцем на русском языке, конкретно и по шагам. Не перегружать его параллельными поручениями. Важные решения, требующие его согласия, выделять явно. Не говорить, что действие выполнено, пока оно не подтверждено инструментально.


## 9. Рабочая сессия: аудит SQLite / snapshot / API — 2026-12-01

Владелец подтвердил продолжение работ по плану. Следующим этапом выбран статический аудит SQLite, запросов, индексов и API без изменений исходного кода.

Проверены `server/db.ts`, ключевые участки `server/store.ts`, `server.ts`, `src/api.ts`, `src/App.tsx`, `AuditView.tsx` и тесты.

Подтверждённые результаты:
- SQLite использует better-sqlite3, WAL, foreign_keys ON, busy_timeout 5000 ms и транзакционные миграции.
- Реализована серверная пагинация для `/api/ledger` и `/api/products`.
- `GET /api/state` по-прежнему возвращает все transfers, reservations и весь ledger без лимита; клиент загружает snapshot при bootstrap и отдельно запрашивает постраничный ledger в AuditView.
- Поиск каталога и журнала использует `LOWER(...) LIKE '%...%'`, что обычные B-tree индексы не ускоряют при ведущем wildcard.
- Есть индексы для action/date/actor, но планы для warehouse OR filters, сортировки и комбинированных условий надо проверить через EXPLAIN QUERY PLAN.
- Основной CatalogView использует товары из snapshot; getProductsPage присутствует и используется в AdminControlView.
- Тесты закрепляют отсутствие ограничения на хранение/выдачу ledger: тест создаёт более 600 записей и ожидает полный журнал.

Создан документ `docs/history/2026-12-01_SQLITE_QUERY_AND_SNAPSHOT_AUDIT.md`; он описывает схему, индексы, риски, что не доказано, и план измерений. Обновлены `CURRENT_STATE.md` и `README.md`.

Код не менялся. Runtime измерения и EXPLAIN QUERY PLAN ещё не выполнялись; production БД нет. Следующий шаг — подготовить отдельную временную SQLite БД с синтетическими данными и измерить snapshot, поиск, фильтры ledger и каталог до принятия решения о любых индексах или изменениях API.

CI для последнего документационного commit `8dcc0b69db42de435520e46b0294ad0c3122ce53` запущен: run [46637624204](https://github.com/EZibbb/NSK-sklad/actions/runs/46637624204). На момент записи ещё выполняется; не считать успешным до completed/success.

**Действия владельца:** на этом этапе не требуются; перед runtime-измерениями может понадобиться открыть Codespaces и выполнить подготовленный read-only сценарий по отдельной инструкции.


## 10. Рабочая сессия: runtime-диагностика SQLite — 2026-12-01

В продолжение статического аудита выполнен первый runtime-этап на временной SQLite базе в памяти. Цель — проверить планы запросов и получить baseline до возможной оптимизации. Владелец попросил зафиксировать результаты в GitHub history.

### Подготовка Codespaces

- В Codespaces использовались Node.js `v24.22.2`, npm `11.19.1`, `better-sqlite3@12.11.1`.
- При первом запуске диагностического скрипта обнаружено несовпадение native ABI: установленный бинарник был собран под Node ABI 127, активный Node 24 требовал ABI 137. Ошибка произошла при загрузке native binding, до исполнения SQL.
- Владелец выполнил `npm rebuild better-sqlite3`; проверка прошла, SQLite version `3.53.2`.
- Проверка схемы через PRAGMA прошла. Диагностический скрипт в `/tmp/opticstock-sqlite-audit.ts` был исправлен: top-level dynamic import заменён статическим импортом.
- Первый запуск после исправления завершился полностью: `DIAGNOSTIC COMPLETE`.

### Синтетическая база и результаты

Создано только в `:memory:`:
- 12 000 products;
- 36 000 stock_levels;
- 80 000 ledger;
- 3 warehouses.
Seed: 924.7 ms.

Основные медианы/p95:
- products category page: 0.175 / 0.213 ms;
- products text search: 9.135 / 13.512 ms;
- products deficit count: 8.453 / 12.553 ms;
- stock for 50 products: 0.123 / 0.188 ms;
- ledger date page: 3.342 / 8.479 ms;
- ledger warehouse OR page: 0.094 / 0.103 ms;
- ledger action page: 0.119 / 0.168 ms;
- ledger actor page: 0.135 / 0.282 ms;
- ledger text search page: 0.223 / 0.331 ms;
- full ledger SQL read (80 000 rows): 252.553 / 369.357 ms (7 samples).

EXPLAIN:
- category products использует `idx_products_active_cat`;
- action ledger использует `idx_ledger_action`;
- date ledger использует `idx_ledger_ts`, но требует временный B-tree для сортировки по id;
- warehouse OR, actor и text ledger показали `SCAN ledger`;
- product deficit выполняет correlated subquery, при этом stock_levels ищется через PK по product_id/warehouse_id;
- stock page использует PK stock_levels.

Ограничения:
- данные синтетические и не являются копией реальной базы;
- тест actor использовал упрощённое условие и не полностью совпадал с веткой `buildLedgerWhere()` для существующего team member;
- замеры страниц ledger не включали отдельный COUNT, глубокую страницу, полный mapping всех строк в LedgerEntry, JSON.stringify, HTTP/network и browser bootstrap;
- scan plan не равен доказанной медлительности: на этом seed страницы с LIMIT 50 были быстрыми;
- production deployment и production SQLite отсутствуют.

### Сверка с реальным кодом

Повторно просмотрен `server/store.ts` на main:
- `getSnapshot()` включает все записи ledger, загружая `SELECT * FROM ledger ORDER BY id DESC` и маппя каждую через `rowToLedgerEntry`;
- AuditView отдельно запрашивает постраничный ledger через `queryLedgerPaginated()`;
- `queryLedgerPaginated()` делает COUNT и отдельный page SELECT;
- `queryProductsPaginated()` также делает COUNT и page SELECT;
- реальный actor-фильтр для найденного team member: `actor_id = ? OR (actor_id IS NULL AND LOWER(actor_name) = LOWER(?))`.

### Решение и следующий шаг

Никаких индексов и запросов не менять по результатам этого прогона. Главный кандидат для дальнейшего исследования — исключение полного ledger из initial snapshot, если измерения подтвердят выигрыш; полная история должна остаться в SQLite и быть доступна через постраничный API.

Следующий диагностический этап:
1. Точные SQL/параметры для реальных action и team members.
2. Отдельные замеры COUNT и SELECT для фильтров и их комбинаций.
3. Первая и глубокая страницы ledger.
4. Mapping 80 000 строк и JSON.stringify/размер payload.
5. Проверка всех потребителей `snapshot.ledger` перед любым изменением API/UI.

**Исходники приложения не менялись.** Диагностический файл был временным в Codespaces. Никаких веток или PR с кодом не создавалось. Документация `docs/history/` обновляется напрямую в main по ранее данному владельцем разрешению; изменения кода по-прежнему требуют отдельной ветки, PR, успешного CI и явного разрешения на merge.


## 11. Рабочая сессия: второй runtime-этап SQLite — 2026-12-01

Выполнен второй этап временной диагностики на `:memory:`; исходники и постоянная БД не менялись. Seed: 12 000 товаров, 36 000 остатков, 80 000 ledger, 3 склада; 883,9 ms.

Синтетические действия и сотрудники приведены к фактическим значениям приложения. Actor-фильтр повторяет ветку найденного team member из `buildLedgerWhere()`: `actor_id = ? OR (actor_id IS NULL AND LOWER(actor_name) = LOWER(?))`. В 10% строк заполнен `details_json` для проверки parsing changes.

Результаты медиана/p95:
- COUNT всего ledger: 0,012 / 0,017 ms;
- COUNT сотрудника: 1,268 / 2,017 ms;
- первая страница 50 записей: 0,089 / 0,102 ms;
- глубокая страница OFFSET 70 000: 0,754 / 1,124 ms;
- первая страница сотрудника: 23,331 / 29,847 ms;
- глубокая страница сотрудника OFFSET 15 000: 34,651 / 38,904 ms;
- mapping 80 000 записей: 25,879 / 53,911 ms;
- JSON.stringify: 154,748 / 201,936 ms;
- сериализованный JSON-массив ledger: 27,22 MiB; changes распарсены у 8 000 строк;
- полный raw SQL-read: 251,044 / 405,746 ms.

Actor plan использует MULTI-INDEX OR по idx_ledger_actor_id, затем временный B-tree для ORDER BY. Это объясняет необходимость дополнительного анализа actor pagination, но не является разрешением добавлять индекс. Warehouse OR/text scans остаются быстрыми на первой странице этого seed.

Вывод: наиболее очевидный кандидат — убрать полный ledger из initial snapshot, сохранив его в SQLite и доступным через пагинацию. 27,22 MiB — только массив ledger, не полный API payload и не сетевой/браузерный замер. Синтетические значения не доказывают production latency.

Следующий шаг: статически проверить все обращения к `snapshot.ledger`, контракт `/api/state`, bootstrap/restore flow и тесты. Затем подготовить безопасное предложение по API/UI. Исходники не менялись; никакие ветки/PR не создавались.


## 12. Рабочая сессия: оптимизация initial snapshot / PR #5 — 2026-12-01

Проведена проверка всех внутренних потребителей `snapshot.ledger` и контракта API. Обнаружено:
- App использовал длину массива для счётчика в Sidebar и передавал массив в AuditView.
- AuditView использовал длину/первую запись как refresh key, fallback total и подпись «Все операции».
- `/api/state` копировал полный ledger для удаления `impersonatedBy` у не-администраторов.
- `/api/ledger` уже реализует пагинацию и role-based redaction через `includeImpersonatedBy: isAdmin`.

Подготовлена ветка `perf/omit-ledger-from-state-snapshot` и PR #5: https://github.com/EZibbb/NSK-sklad/pull/5

Изменение:
- `getSnapshot()` возвращает scalar `ledgerCount` вместо массива всех записей.
- Общий тип `WarehouseStateSnapshot` обновлён.
- App и Sidebar используют `ledgerCount`.
- AuditView загружает записи только через существующий paginated API; count сохраняет refresh key и подписи.
- Удалена ненужная обработка всего ledger в `/api/state`; приватное поле `impersonatedBy` по-прежнему удаляется из non-admin paginated response на сервере.
- Store tests проверяют отсутствие массива в snapshot, равенство счётчика общему числу записей и доступность истории через страницы.

CI:
- Первичный run 46645808865 выявил одну оставшуюся ссылку `ledger.length` в подписи фильтра AuditView; TypeScript check упал до тестов/build.
- Исправление внесено в PR.
- Run 46645900534 завершился success: TypeScript check, tests и production build прошли.
- Head commit: `16e6693c717047373007836768fa4caf33bc18a3`.

PR #5 остаётся open и не merged. Исходный код в main не менялся. Merge — только после отдельного явного согласия владельца. После merge нужна функциональная проверка в Codespaces (вход, Sidebar, AuditView для admin/non-admin, пагинация/фильтры и `impersonatedBy` privacy). Синтетический benchmark не является production или browser benchmark.


## 13. Слияние PR #5 — 2026-12-01

Владелец явно разрешил merge PR #5. Перед merge проверено:
- PR #5 был open, head SHA `16e6693c717047373007836768fa4caf33bc18a3`.
- Required workflow на PR завершился success (TypeScript check, tests, build), run 46645900534.
- Документационный CI на main run 46646174814 также завершился success.

PR #5 слит методом Squash. Merge commit: `8ac7cf13d6092b427601078080eb625ba0c1a546`. GitHub подтвердил `merged: true`, а текущий HEAD main совпал с merge commit. Post-merge CI run 46646384923 создан и на момент фиксации находится в очереди.

Следующий шаг: пользователь должен обновить Codespaces с main и выполнить функциональную проверку приложения (вход, Sidebar count, AuditView для admin/non-admin, фильтры, пагинация и privacy `impersonatedBy`). Не считать браузерную проверку выполненной до получения результата от пользователя.


## 14. Рабочая сессия: аудит авторизации и ролевого доступа — 2026-12-01

Проведена функциональная проверка UI и статическая проверка auth/API на актуальном `main`. Код не менялся.

### Функциональная проверка владельцем

- Приложение открывается и продолжает работать.
- Руководитель видит журнал и экспорт журнала.
- Менеджер видит журнал; кнопка экспорта журнала отсутствует, что соответствует текущему UI.
- Под ролью менеджера проверены фильтры журнала и отображение записей.
- Ошибки Vite HMR WebSocket наблюдались в DevTools, но приложение продолжало работать; это не трактуется как отказ API/backend.
- Владелец не вставлял код в DevTools Console после предупреждения Chrome; дальнейшие проверки проводятся без console paste.

### Ответ `GET /api/state` под ролью manager

Владелец просмотрел Network → `state` → Response. В `teamMembers` был полный список четырёх учётных записей (руководитель, два менеджера, кладовщик) с полями `id`, `name`, `login`, `role`, `title`, `hasPassword`, `isActive`, `createdAt`.

Хеши и пароли в ответе отсутствовали. Код подтверждает, что `rowToTeamMember()` не сериализует `password_hash` и `pin_hash`.

### Сверка исходного кода

- `GET /api/state`: `requireAuth`, затем `getSnapshot()`, без role-based удаления `teamMembers`.
- `getSnapshot()` включает `teamMembers: getTeamMembers()`.
- `GET /api/team`: `requireAuth` без `canManageTeam`.
- `POST/PATCH/DELETE /api/team`: защищены `requirePermission('canManageTeam')`.
- Клиент передаёт `snapshot.teamMembers` в `AccountSwitchModal`; окно показывает активные профили и их логины/роли. Для переключения обязательно вводится пароль выбранной учётной записи; сервер проверяет его через `authenticateWithPassword()`.
- Отдельный `POST /api/auth/impersonate` защищён `canManageTeam`.
- `requireAuth` проверяет сессию и cookie CSRF/source guard; `requirePermission` возвращает 403 при недостаточном разрешении.
- Login rate limit в `server.ts`: 10 неудачных попыток на ключ IP + нормализованный login/memberId в пределах 5 минут; счётчик хранится в памяти процесса. Несколько инстансов не анализировались.

### Оценка

Это подтверждённая выдача внутренних метаданных сотрудников всем аутентифицированным ролям, но не доказанная возможность войти в чужой аккаунт или изменять команду. Выдача списка объясняется текущей функцией переключения профиля, которая требует пароль целевой учётной записи. До продуктового решения код не менять.

Подробный отчёт: `docs/history/2026-12-01_AUTHORIZATION_AND_ROLE_ACCESS_AUDIT.md`.

### Продолжение

1. Проверить `GET /api/auth/bootstrap` до/после входа и публичные account hints.
2. Проверить тестовое покрытие 401/403, CSRF/source guard, rate limit, expiry/revocation и безопасной сериализации.
3. Зафиксировать продуктовый ответ: должны ли менеджеры и кладовщики видеть список профилей и иметь функцию переключения.
4. Не просить владельца присылать пароли, токены, cookies или Authorization headers; не использовать DevTools Console paste.
5. Изменения кода — только отдельная ветка, PR, успешный CI и явное разрешение на merge. Документацию истории разрешено обновлять напрямую в `main`.


## 15. Дополнительная проверка публичного auth bootstrap — 2026-12-01

Продолжена статическая проверка авторизации. Владелец пока не должен выполнять никаких действий в браузере или Codespaces.

Подтверждено по `server.ts`, `server/store.ts`, `shared/types.ts`, `src/components/AuthGate.tsx`:
- `GET /api/auth/bootstrap` не использует `requireAuth` и доступен до входа.
- `getAuthBootstrapState()` всегда включает список `accounts`, в том числе для неавторизованного клиента.
- `getPublicAccountHints()` возвращает все активные учётные записи с `id`, `name`, `login`, `role`, `title`, `hasPassword`.
- Пароли и password/PIN hashes не возвращаются.
- AuthGate использует список для выбора учётной записи на экране входа и для отображения полей команды при первичной настройке; доступен также ручной ввод логина.
- Значит, раскрытие account metadata до входа — преднамеренная часть текущего UX, но оно позволяет перечислять активные учётные записи и логины без аутентификации.
- Login rate limit (10 ошибок / 5 минут на ключ IP + login/memberId) не скрывает этот список, так как он отдается отдельным GET. Счётчики хранятся в памяти процесса.

В проверенном `server/store.test.ts` есть тесты setup и password authentication, но прямые тесты `getPublicAccountHints()`/`getAuthBootstrapState()` не найдены. Полная инвентаризация тестовых файлов и HTTP integration coverage ещё требуется.

Подробности и варианты UX записаны в `2026-12-01_AUTHORIZATION_AND_ROLE_ACCESS_AUDIT.md`; `CURRENT_STATE.md` обновлён. Код не менялся.

Следующий шаг: проверить все тестовые файлы и auth/session lifecycle, затем спросить владельца, приемлем ли публичный список профилей на экране входа. Возможные продуктовые варианты: сохранить список как осознанный компромисс; перейти на ручной ввод логина; или выдавать до входа только минимальные display labels. Ничего не менять без решения владельца.

Никогда не запрашивать у владельца пароли, session tokens, cookies или Authorization headers.


## 16. Инвентаризация auth tests и session lifecycle — 2026-12-01

Продолжен статический аудит. Проверены `package.json`, корневой каталог, `server/`, `server/store.test.ts`, реализация session methods в `server/store.ts`.

Подтверждено:
- `npm test` запускает только `tsx server/store.test.ts`; в проверенных корневом и `server/` каталогах отдельного HTTP integration test файла нет.
- Store tests проверяют выпуск/проверку токена, отклонение поддельного и пустого токена, сохранение сессии после повторного открытия БД, отзыв токена, отзыв всех сессий при удалении сотрудника, истечение TTL, запрет неадминского impersonation и отзыв сессий при смене пароля/роли/деактивации.
- Прямых тестов `getPublicAccountHints()` и `getAuthBootstrapState()` нет. Нет route-level integration coverage для `requireAuth`, `requirePermission`, CSRF/source guard и HTTP 401/403/429 в текущем test script.
- Сессия: 32-byte криптографически случайный base64url token; в SQLite хранится SHA-256 hash; TTL по умолчанию 7 дней; expiry/revocation/active member проверяются на валидации; истёкшие записи удаляются при выпуске новой сессии.
- Пароли: Node.js scrypt, случайная соль 16 bytes, derived key 32 bytes, сравнение timingSafeEqual. Минимальная длина — 4 символа, максимальная — 128.
- `POST /api/auth/setup` доступен без существующей сессии, но транзакционно блокируется после установки пароля активного администратора. Поскольку приложение пока не развёрнуто, это не текущая публичная экспозиция, но важный deployment gate: завершить setup в контролируемой среде до внешнего открытия приложения.

Подробности добавлены в `2026-12-01_AUTHORIZATION_AND_ROLE_ACCESS_AUDIT.md`; `CURRENT_STATE.md` обновлён. Код не менялся.

Дальше:
1. Получить продуктовое решение по account enumeration в bootstrap и функции выбора профиля.
2. Перед deployment обеспечить безопасное initial setup и рассмотреть защиту provisioning endpoint.
3. Спроектировать HTTP integration tests и прямые store tests для bootstrap hints.
4. Обсудить усиление минимальной длины пароля и rate limiting до публичного deployment.

**Действия владельца сейчас:** не требуются. Не присылать пароли, токены или cookies.


## 17. Дополнительная проверка транспорта сессии — 2026-12-01

Проверены `src/api.ts`, `server.ts` и `authenticateWithPassword()`.

- Bearer token в клиенте хранится в JS memory variable `authTokenInMemory`; localStorage/sessionStorage не используются для этого токена в проверенном API client.
- Клиент отправляет `credentials: include` и, если есть token, `Authorization: Bearer`.
- Сервер устанавливает cookie `opticstock_session` с `HttpOnly`, Path=/, Max-Age 7 дней; для HTTPS — `Secure; SameSite=None; Partitioned`, для HTTP — `SameSite=Lax`.
- Cookie-auth unsafe methods защищены `X-Requested-With: OpticStock` и same-origin host check при наличии Origin. Это статический вывод; HTTP/browser CSRF rejection tests отсутствуют.
- Ошибка неверной аутентификации унифицирована для неизвестного логина, отключённого аккаунта, отсутствующего пароля и неверного пароля; для неизвестного пользователя применяется dummy scrypt hash.
- Token возвращается login/setup response JSON и одновременно устанавливается HttpOnly cookie; клиент очищает token из памяти при logout/401.

Эти сведения добавлены в auth audit и CURRENT_STATE. Код не менялся. Продолжать статический аудит; реальные cookies, token values и заголовки владельцу не показывать и не запрашивать.


## 18. Подтверждение проверки GET /api/state и продолжение аудита — 2026-12-01

Владелец подтвердил, что приложение после просмотра Network → state → Response продолжает открываться и работать. Сообщения Vite HMR WebSocket в DevTools не привели к видимому отказу приложения; не трактовать их как доказательство ошибки backend.

Владелец предоставил фрагмент `teamMembers` из ответа менеджеру: четыре записи (admin, два manager, storekeeper), поля id/name/login/role/title/hasPassword/isActive/createdAt. Секретов и хешей в показанном фрагменте нет. Это согласуется с проверенным `rowToTeamMember()`, который сериализует безопасный DTO.

Вывод без изменений: менеджер получает метаданные команды через snapshot, потому что список используется в AccountSwitchModal; смена профиля требует пароль выбранной учётной записи. Это account metadata disclosure, но не доказательство обхода аутентификации или повышения привилегий. Изменения кода не вносились.

Документы auth audit и CURRENT_STATE уже содержат результаты bootstrap, session lifecycle, transport/CSRF и статическую матрицу API permissions. Последний commit документации на main, подтверждённый при проверке: `dc062717db90242a20faad720678ff37ecd383df` (docs: record API route permission matrix). Историю повторно прочитали из GitHub.

Следующий этап: продолжить статическую проверку auth route behavior и определить минимальный план HTTP integration tests. Вопросы, требующие продуктового решения владельца, не менять молча: публичный список аккаунтов на экране входа и список профилей для переключения. Никаких паролей, токенов, cookies или Authorization headers не запрашивать.

**Действия владельца сейчас: не требуются.**


## 19. Продолжение auth review: setup и session lifecycle — 2026-12-01

Проверены `completeInitialSetup()`, `authenticateWithPassword()`, session issue/verify/revoke и связанные routes. Setup защищён повторной проверкой внутри SQLite transaction; повторный setup после установки пароля должен вернуть 409. Login использует scrypt и dummy hash для неизвестного пользователя; ошибки неверных credentials унифицированы. Сессия: 32-byte random base64url token, хранится SHA-256 hash, TTL 7 дней; verify проверяет revoke/expiry/active member и использует актуальную роль из team_members. Изменение роли должно применяться к уже выданной сессии.

Новые hardening points: минимум пароля 4 символа; rate-limit key основан на IP + предоставленном memberId/login, что позволяет плодить уникальные ключи через произвольные ID и усиливает проблему unbounded in-memory Map. До публичного deployment нужен bounded/shared limiter с IP-level/account-level controls, усиление password policy и контролируемое закрытие setup endpoint.

Документы обновлены: `2026-12-01_AUTHORIZATION_AND_ROLE_ACCESS_AUDIT.md`, `CURRENT_STATE.md`. Код не менялся. Следующий шаг — HTTP integration test harness на отдельной временной SQLite DB; никаких рабочих credentials, cookies или tokens от владельца не запрашивать.

## 20. HTTP integration tests авторизации и merge PR #6 — 2026-12-01

В отдельной ветке `test/auth-http-integration` добавлены API-only startup mode и HTTP integration suite с отдельным процессом и временной SQLite DB. `npm test` запускает 64 store tests и 13 HTTP assertions. Владелец локально подтвердил: все тесты пройдены, `npm run lint` без ошибок. GitHub Actions check `Typecheck, tests and build` завершился success (run 46658014234).

Владелец явно разрешил merge. PR #6 объединён squash commit `dbe44fc0e37f0e3d64bb77f9d241b5859eb1d1a0`.

Подробный отчёт: `2026-12-01_HTTP_AUTH_INTEGRATION_TESTS.md`. HTTP suite проверяет 401, однократный setup/409, manager login, ряд 403 permission denials, cookie CSRF marker, admin FX update и logout token revocation. Не считать это полным auth security suite: остаются concurrent setup, invalid login parity, disabled member/role changes, mismatched Origin, Bearer/cookie distinctions, rate-limit boundary/reset/high-cardinality.

**Следующее действие владельца:** обновить Codespace на main; никаких паролей или токенов предоставлять не нужно.


## 21. HTTP session lifecycle и merge PR #7 — 2026-12-01

PR #7 был проверен и объединён Squash Merge после явного разрешения владельца. Merge commit: `9190d52beab25432219832fdc181e51f0fd136ce`. Единственный изменённый файл — `server/auth.integration.test.ts` (+77/-2); производственный код не менялся. Владелец подтвердил в Codespaces 64 store tests, 27 HTTP assertions и успешный TypeScript lint. PR CI run 46662416324 прошёл успешно. Post-merge CI run 46664081131 на момент фиксации ещё выполнялся; не заявлять его успех без повторной проверки.

Локальный Git владельца был восстановлен: `main` совпадал с `origin/main`, отдельная локальная ветка `test/auth-session-lifecycle-http` отслеживала удалённую ветку. После merge требуется обновить Codespaces на актуальный `main`, затем повторить `npm test` и `npm run lint`.

Подробный отчёт: `docs/history/2026-12-01_HTTP_SESSION_LIFECYCLE_PR7.md`.


## 22. HTTP CSRF, Origin и login rate-limit tests — merge PR #8 (2026-12-01)

В отдельной ветке `test/auth-csrf-rate-limit-http` расширен `server/auth.integration.test.ts`. Изменён только test file (+87/-2); production code не менялся.

Покрыты:
- cookie-authenticated GET без CSRF marker;
- same-origin unsafe request с marker и foreign-Origin rejection;
- cookie logout без marker;
- одинаковый публичный ответ для неизвестного аккаунта и неверного пароля;
- десять неудачных попыток на один IP+account key и 429 на следующую;
- отдельные buckets при разных caller-supplied identifiers (тест документирует ограничение текущего limiter);
- сброс failure counter после успешного входа.

Владелец обновил Codespaces до head commit `9ac2763173e1644d89c05c71aa434455135f4b66` и подтвердил:
- 64 store/SQLite tests passed;
- 67 HTTP auth integration assertions passed;
- `npm run lint` / `tsc --noEmit` прошёл.

GitHub Actions PR CI run [46665099681](https://github.com/EZibbb/NSK-sklad/actions/runs/46665099681) — completed / success. После этого владелец явно разрешил merge. PR #8 слит Squash commit `dd5c67cdeff40d2d6d411a2f51384556039576dc`; GitHub подтвердил merged=true, PR closed. Изменений production-кода нет.

Отдельно зафиксировано ограничение: смена caller-supplied memberId/login создаёт новый bucket с того же IP; rate limiter остаётся in-memory. Это не было исправлено в PR #8. До публичного deployment нужен отдельный план bounded/shared rate limiting, IP-level/account-level controls, trust proxy validation и усиления password policy.

Подробный отчёт: `2026-12-01_HTTP_CSRF_RATE_LIMIT_PR8.md`.

**Текущая точка:** PR #8 завершён. Документы истории обновлены в main. Владельцу требуется обновить Codespace на main, чтобы получить merge PR #8 и актуальные документы; после pull локально повторять тесты не обязательно, так как текущий head ветки уже прошёл полный локальный прогон и CI. Не просить владельца передавать пароли, cookies, tokens или Authorization headers.


## 23. Минимизация раскрытия метаданных сотрудников — merge PR #9 (2026-12-01)

Владелец одобрил рекомендацию сохранить удобный выбор/переключение профиля, но минимизировать раскрываемые сведения. Ветка `security/minimize-account-metadata` прошла локальные проверки владельца в Codespaces: 64 store tests, HTTP auth integration suite, `npm run lint` и `npm run build` — успешно. Сборка показала известное предупреждение Vite о `__dirname`, но завершилась успешно.

Изменения PR #9:
- Публичные account hints содержат только `id` и `name`, без login/role/title/hasPassword.
- Для первичной настройки выделен отдельный список активных не-admin аккаунтов, также только id/name, и он передаётся только пока initial setup действительно требуется.
- Не-admin роли не получают полный `teamMembers` в `/api/state`; для UI switcher используется минимальный `accountOptions`.
- `GET /api/team` защищён `canManageTeam`; администратор сохраняет доступ к полному каталогу для управления командой.
- Экран входа и переключатель продолжают показывать выбор по имени; вход/переключение по-прежнему требуют пароль. Ручной ввод логина сохранён.
- HTTP integration assertions проверяют минимальный публичный DTO и разделение доступа manager/admin.

PR #9 [security: minimize exposed account metadata](https://github.com/EZibbb/NSK-sklad/pull/9) прошёл GitHub Actions PR CI run [46668144073](https://github.com/EZibbb/NSK-sklad/actions/runs/46668144073) — success. После явного разрешения владельца PR объединён Squash merge commit `649d3555a4fbb609f837dd9156ce5f2229e7d724`.

Post-merge CI на момент записи ещё не был виден в GitHub Actions lookup и не помечается как успешный до подтверждения. Локальные проверки на ветке PR уже пройдены; после обновления Codespaces на main требуется проверить merge commit и дождаться post-merge CI.

**Текущая точка:** PR #9 объединён. Документы истории обновляются напрямую в main. Следующая задача — подтвердить post-merge CI, затем продолжить hardening login rate limiter/password policy и подготовку initial setup/deployment. Не просить владельца передавать пароли, cookies, tokens или Authorization headers.


## Merge PR #10 — 2026-12-01

Владелец подтвердил локальную проверку ветки `security/harden-login-rate-limit`: 64 SQLite/store tests, HTTP auth integration tests, lint и production build прошли. После отдельного явного подтверждения PR #10 [security: harden login rate limiting](https://github.com/EZibbb/NSK-sklad/pull/10) объединён Squash merge commit `4d09dc0e0ba3fdf1f67da33a9a41d46f28615d22`. PR был открыт и mergeable; GitHub вернул `merged=true`. Post-merge CI status lookup вернул пустые результаты, поэтому post-merge CI остаётся неподтверждённым.

Следующий этап — статический аудит `trust proxy` и источника client IP. Не делать предположений о числе/типе proxy hops до выбора hosting topology. In-memory limiter по-прежнему не синхронизирован между несколькими экземплярами; для такого deployment потребуется shared backend. Никаких секретов, cookies, tokens или Authorization headers не запрашивать.

**Действия владельца сейчас: не требуются.**


## 25. Express trust proxy review — 2026-12-01

В main найдено `app.set('trust proxy', 1)`; login limiter получает IP через `req.ip`. Это корректно только при фиксированном одном доверенном proxy hop и корректном overwrite/sanitization X-Forwarded-For на ingress. При прямом доступе к Express или при сохранении клиентского X-Forwarded-For заголовок может влиять на `req.ip`; переменная цепочка proxy hops также делает числовой trust небезопасным без подтверждённой топологии. Приложение пока не развёрнуто, поэтому реальную топологию подтвердить нельзя.

В существующем HTTP integration helper нет передачи X-Forwarded-For; тесты rate limiter не покрывают spoofed forwarded headers. Код не менялся: нельзя подобрать правильную настройку до выбора hosting/proxy. Для direct/local режима безопасен default trust proxy=false; при deployment предпочесть точный список доверенных proxy IP/subnets либо проверенное фиксированное число hops, настроить ingress overwrite и закрыть прямой доступ к origin. Добавить тесты на spoofed header и доверенную/недоверенную цепочку после фиксации topology.

Отчёт: `2026-12-01_TRUST_PROXY_CLIENT_IP_AUDIT.md`.

**Действия владельца сейчас:** не требуются; выбор hosting пока не входит в текущую задачу.


## Password policy review — 2026-12-01

В `server/store.ts` новый пароль должен иметь 4–128 символов (минимум по `trim()`); UI initial setup отражает тот же минимум. Проверка применяется при установке/смене пароля, но login не ограничивает длину уже существующего пароля. Хеширование — `scryptSync`, random salt 16 bytes, derived key 32 bytes, сравнение `timingSafeEqual`. Не найдено blocklist, MFA или composition rules.

Для single-factor password NIST SP 800-63B-4 (2025) указывает минимум 15 символов, blocklist распространённых/ожидаемых/скомпрометированных значений и отсутствие composition rules; это reference guidance, не обязательный для проекта закон. Рекомендация: перейти на 15–128 для новых/сменяемых паролей, поддержать passphrases/Unicode, без обязательных классов и периодической ротации; старые пароли не ломать внезапно, а обновлять контролируемо. Код не менялся — ждём продуктового решения владельца.

Источники: NIST FAQ https://pages.nist.gov/800-63-4-Implementation-Resources/faqs/ и SP 800-63B-4 https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-63B-4.pdf.


## Реализация парольной политики и merge PR #11 — 2026-12-01

Владелец выбрал минимум 8 символов (после обсуждения вариантов 15 и 6); максимум 128. PR #11 [security: require 8 characters for new passwords](https://github.com/EZibbb/NSK-sklad/pull/11) реализовал серверную/UI-проверку, сохранил возможность входа со старыми короткими паролями, добавил тесты границ, Unicode/passphrases и HTTP сценариев. Пробелы не обрезаются. Composition rules и периодическая ротация не добавлялись.

Владелец выполнил на feature branch в Codespaces: 66 SQLite/store tests и HTTP auth integration прошли; lint и build прошли. GitHub Actions CI run #117 также завершился успешно. После отдельного явного подтверждения PR #11 объединён Squash commit `c35a2514dc65c984d24941ac68578bafe6a8545d`; PR closed/merged=true. `server/store.ts` перечитан из main, серверная проверка 8–128 подтверждена.

Важное: Codespaces до переключения на feature branch показывал локальный `main` как `ahead 5` относительно origin/main. Не выполнять reset/force push и не отправлять локальные коммиты без предварительного анализа. После завершения PR локальная активная ветка пользователя — `security/password-minimum-8`.

Подробный отчёт: `2026-12-01_PASSWORD_POLICY_PR11.md`. Следующий security этап — trust proxy/client IP; настройку не менять до выбора и проверки hosting/proxy topology.


## Merge PR #12 — однократная первичная настройка (2026-12-01)

Владелец подтвердил локальные проверки ветки `test/initial-setup-bootstrap-guard` в Codespaces: 66 store/SQLite tests, HTTP auth integration suite, `npm run lint` и `npm run build` прошли. Сборка завершилась успешно с известным предупреждением Vite о `__dirname`.

PR #12 [test: verify one-time initial setup guard](https://github.com/EZibbb/NSK-sklad/pull/12) прошёл GitHub Actions CI [run 46729377988](https://github.com/EZibbb/NSK-sklad/actions/runs/46729377988) — success. После отдельного явного разрешения владельца PR объединён Squash commit `c1ccf3a590110c2f2518ede990c56b5a32c20e8c`; GitHub подтвердил `merged=true`, PR закрыт.

Изменён только `server/auth.integration.test.ts`; production-код не менялся. Новые HTTP assertions проверяют два одновременных initial setup запроса (ровно один успех, второй HTTP 409) и завершённое состояние bootstrap без initial-setup hints.

Подробный отчёт: `2026-12-01_INITIAL_SETUP_BOOTSTRAP_PR12.md`.

**Текущая точка:** PR #12 завершён. Перед внешним открытием приложения необходимо контролируемо завершить первичную настройку и убедиться, что bootstrap сообщает setup complete. Hosting/proxy topology всё ещё не выбрана; `trust proxy` не менять до её подтверждения. Ранее зафиксированное состояние локального Codespaces `main` как `ahead 5` не сбрасывать и не push-ить без отдельного анализа. После PR #12 локальная активная ветка пользователя — `test/initial-setup-bootstrap-guard`.



## Merge PR #13 — rollback и persistence первичной настройки (2026-12-01)

После явного подтверждения владельца PR #13 [test: cover initial setup rollback and persistence](https://github.com/EZibbb/NSK-sklad/pull/13) объединён Squash commit `727c92a941bb9ef6959d2c4ddbbdaa7460226de7`; GitHub подтвердил `merged=true`, PR закрыт.

Изменён только `server/store.test.ts`. Владелец подтвердил в Codespaces: 69 store/SQLite tests, HTTP auth integration, lint и build прошли. GitHub Actions CI run [46731115350](https://github.com/EZibbb/NSK-sklad/actions/runs/46731115350) — success. В ходе проверки выяснилось, что authenticateWithPassword закономерно возвращает 409, пока initial setup не завершён; rollback теперь проверяется по `hasPassword=false` у руководителя и сотрудников.

Подробный отчёт: `2026-12-01_INITIAL_SETUP_ROLLBACK_PR13.md`.

**Следующая точка:** отдельный тест конкуренции initial setup из двух Node-процессов на общей SQLite DB. Существующий PR #12 покрывает лишь два запроса внутри одного процесса. DEFERRED/WAL lock-upgrade риск — гипотеза, не подтверждённый дефект; сначала воспроизвести, затем принимать решение о production-изменении. Локальную историю Codespaces `main ahead 5` по-прежнему не сбрасывать и не push-ить без анализа.


## 30. Межпроцессная гонка первичной настройки и merge PR #14 — 2026-12-01

PR #14 [fix: serialize initial setup across processes](https://github.com/EZibbb/NSK-sklad/pull/14) успешно объединён Squash после явного согласия владельца. Merge commit: `8cc817385e259ddbc0835ad3d3b150141606f8cf`; GitHub подтвердил PR closed/merged=true.

Причина: DEFERRED transaction могла допустить read-to-write lock-upgrade race, когда два независимых Node-процесса одновременно выполняли initial setup на общей SQLite DB. Исправление — `tx.immediate()` в `completeInitialSetup()`; второй процесс ждёт write lock и после первого завершения получает HTTP 409. Добавлен отдельный test-only HTTP worker и межпроцессный integration test: ровно один HTTP 200 и один HTTP 409, сохранение password hash руководителя проверяется в БД.

Владелец выполнил в Codespaces на PR branch: 69 SQLite/store tests, HTTP auth integration suite включая multi-process race, `npm run lint` и `npm run build` — успешно. GitHub Actions PR CI run [46737260916](https://github.com/EZibbb/NSK-sklad/actions/runs/46737260916), run #136 — success. Workflow lookup для merge commit вернул пустой список; post-merge CI не подтверждён.

Отчёт: `docs/history/2026-12-01_INITIAL_SETUP_MULTIPROCESS_RACE_PR14.md`.

**Текущая точка:** PR #14 завершён, исправление находится в main. Следующее действие — безопасно проверить локальное состояние Codespaces и обновить его на origin/main; не сбрасывать и не push-ить ранее замеченные пять локальных commits без анализа. После обновления повторить tests/lint/build на merge commit. Действия с production не выполнять: deployment/production DB отсутствуют.


## 31. NSCOM MVP и merge профиля компании — 2026-12-02

Согласован объём MVP к 2026-12-05: одна компания NSCOM и одна установка; профиль с наименованием и ИНН обязателен; полноценная SaaS-мультитенантность, self-service регистрация и биллинг не входят в ближайший релиз. Владелец подтвердил, что существующий CSV seed с артикулами NSK — штатный каталог NSCOM; заменять его не нужно.

PR #18 [feat: add NSCOM company profile for MVP](https://github.com/EZibbb/NSK-sklad/pull/18) прошёл GitHub Actions CI run #149 (success), а владелец выполнил в Codespaces `npm test` (80 tests), multi-process initial setup race, multi-process login rate-limit, HTTP auth integration tests, `npm run lint` и `npm run build` — всё успешно. Известное предупреждение Vite о `__dirname` остаётся неблокирующим. После явного разрешения владельца PR #18 слит Squash merge commit `7f6b26c454d9aa5d61e145ccc0a541b22c1222dd`.

Профиль компании использует существующую SQLite settings table; API защищён разрешением `canManageTeam`; интерфейс находится в AdminControlView. Реальный ИНН не запрашивать в чате и не помещать в документацию — владелец вводит его в приложении.

Следующий этап: подготовить NSCOM к первому deployment — подтвердить seed-склады и команду/роли, проверить чистую установку и начальные остатки без риска для существующей БД, выбрать hosting и persistent storage для SQLite, реализовать и проверить backup/restore, выполнить deployment smoke test. Не менять `trust proxy` до подтверждения proxy topology. Текущая single-company реализация не является мультитенантностью.

Подробная запись: `2026-12-02_NSCom_MVP_STATUS.md`; краткий источник истины: `CURRENT_STATE.md`.

**Действия владельца сейчас:** документы обновлены; следующая техническая задача — аудит seed-складов и bootstrap сценария. Не выполнять production deployment и не затрагивать существующую БД без отдельной проверки и согласования.


## 32. PR #19 — обязательная складская разбивка CSV и шаблон — 2026-12-02

Владелец подтвердил, что MVP OpticStock до 2026-12-05 ограничен одной компанией NSCOM (бренд NSK), профиль компании с названием и ИНН обязателен. Для новой команды согласован состав: руководитель, менеджер 1, кладовщик; менеджер 2 не нужен. Три существующих склада NSCOM — Москва, Санкт-Петербург и Ростов-на-Дону — сохраняются.

Создан PR #19: [feat: require explicit warehouse stock columns for CSV imports](https://github.com/EZibbb/NSK-sklad/pull/19), ветка `mvp/strict-warehouse-csv-template`.

Реализовано:
- HTTP preview/import требуют отдельные колонки остатков для каждого активного склада и целое неотрицательное значение в каждой ячейке товарной строки.
- Сводная колонка без складской разбивки не принимается; автоматическое распределение 50/30/20 в строгом HTTP-пути не используется.
- Поддерживаются строки-разделы каталога без SKU при пустых остальных ячейках.
- Admin UI генерирует Excel-совместимый `opticstock-import-template.csv` с отдельной колонкой каждого активного склада, UTF-8 BOM и CRLF.
- Предусмотрены предпросмотр и подтверждение импорта.
- Старый встроенный seed CSV содержит только сводный остаток, поэтому на чистой БД он безопасно пропускается. Каталог остаётся пустым до ручного ввода или загрузки корректного файла.
- Существующие базы, остатки и команды не переписываются. Новая команда по умолчанию состоит из director, manager1 и storekeeper.

Во время проверки локальный тест HTTP auth integration сначала ссылался на удалённый из default seed аккаунт `usr-manager-2`. Тест исправлен: он создаёт отдельную временную legacy-учётную запись для проверки совместимости старого пароля. Это изменение только тестовой фикстуры.

Проверки владельца в Codespaces на commit `e9066f9b669b381b22ca881a6f80a88708c06649`:
- `npm test`: 86 store tests прошли; multi-process initial setup race, multi-process login rate-limit и HTTP auth integration прошли.
- `npm run lint`: успешно.
- `npm run build`: успешно.
- `git diff --check`: успешно.
- GitHub Actions PR CI run #160: success; открытых review threads не было.

После явного разрешения владельца PR #19 слит squash merge в `main`. Merge commit: `72f591e84ff050bfe19057197491feffbb3376ae`.

Документ с подробностями: `docs/history/2026-12-02_NSCom_CSV_IMPORT_STATUS.md`. Следующие задачи: проверить fresh-install, подготовить фактический файл каталога с остатками по каждому складу, затем определить persistent hosting/storage, backup/restore и deployment smoke test. Реальные ИНН, пароли и токены в документацию не включать.


## 33. Правила остатков, резерва и входящего транзита NSCOM — 2026-12-02

Владелец подтвердил текущую фактическую ситуацию: товар физически находится только на складе Ростова-на-Дону; склады Москвы и Санкт-Петербурга существуют, но пока пустые. В исходном CSV колонка «Склад» относится к Ростову.

«Резерв» — часть физического остатка. Например, при фактическом остатке 100 и резерве 20 свободно 80. Формула: свободный остаток = фактический остаток − резерв. Резерв не может быть отрицательным или превышать физический остаток.

«Транзит» — товар, который завод/поставщик отправляет к NSCOM. Это входящее поступление на наш склад, а не внутреннее перемещение между складами. До фактической приёмки транзит не входит в физический и свободный остаток. Требуются статусы, склад назначения, даты, поддержка частичной приёмки и защита от двойного учёта.

Внутреннее перемещение, например Ростов → Москва, — отдельный процесс, не смешивать его с поступлением от завода.

Mapping исходного CSV: «Склад» → Ростов; Москва = 0; Санкт-Петербург = 0; «Резерв» → резерв Ростова; «Транзит» → отдельный входящий транзит. Не распределять остатки автоматически. До read-only аудита текущих reservations/transfers/stock/API/UI не выполнять импорт и не менять рабочую SQLite.

Спецификация: `docs/history/2026-12-02_NSCom_STOCK_FLOW_RULES.md`. Это зафиксированные требования, а не подтверждение уже реализованной функциональности.

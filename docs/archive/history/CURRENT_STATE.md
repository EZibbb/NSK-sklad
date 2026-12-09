# NEXORA — текущее состояние проекта

## Контрольная точка NEXORA — 2026-12-04

- **Исторические аудиты:** 63/63 завершены.
- **Source-to-Canonical Traceability:** 568/568 (100%) строк рассмотрены и внесены в master tracker.
- **Семантическая классификация:** 454 `SEMANTIC_REVIEWED`; 114 `OWNER_DECISION_REQUIRED`; 0 `NOT_STARTED`.
- **Последний пакет:** Batch 057, review_no 561–568 (NS-573…NS-580).
- **Tracker:** 568 data rows, 568 unique review_no; после записи повторно загружен и проверен.
- **Review log:** содержит Batch 057 и итоговые счётчики 454 / 114 / 0.
- **Контрольные коммиты:** tracker `f3430a8950356714b23cee00b28cb42ffd6ed852`; review log `e1a4babbd21c6ec671d0c3b3d1ce8fea5e1962a2`; финальная контрольная точка `728c7521f4ff7d8bc1ce80a22e281e1a4957206c`.
- **Важно:** 100% означает рассмотрение всех source rows, а не реализацию требований. 114 строк ждут owner decisions; `NOT_VERIFIED` не означает `MISSING`.
- **Implementation verification:** полный code/test crosswalk по всем 13 CR-семействам ещё впереди. Имеющийся Phase 2 crosswalk — ограниченный первоначальный срез.
- **Не восстановленные ранние источники:** 22 индивидуальных определения NS-017…022, NS-029…044 остаются отдельным source-recovery вопросом; не входят в 568 строк и не должны реконструироваться догадками.
- **Мастер-ТЗ:** `NEXORA MASTER TECHNICAL SPECIFICATION v1.0` ещё не создано и не утверждено.

**Следующий этап:** создать дедуплицированный Owner Decision Register из 114 source rows; затем провести полный implementation/evidence crosswalk по 13 семействам, закрыть source recovery, утвердить MVP/Future/Deferred и только после этого подготовить Master Technical Specification v1.0.

Подробная фиксация: [NEXORA_FINAL_SOURCE_TRACEABILITY_CHECKPOINT_2026-12-04.md](NEXORA_FINAL_SOURCE_TRACEABILITY_CHECKPOINT_2026-12-04.md).


## Новое продуктовое решение NSCOM — остатки, резерв и входящий транзит (2026-12-02)

- Сейчас физический товар находится только в Ростове; Москва и Санкт-Петербург пока пустые.
- CSV «Склад» означает фактический остаток Ростова.
- «Резерв» — часть физического остатка; свободно = фактический остаток − резерв. Резерв не может превышать физический остаток.
- «Транзит» — товар, направленный заводом/поставщиком к NSCOM; до приёмки не входит в складской остаток.
- Входящий транзит от завода/поставщика и внутреннее перемещение между собственными складами — два отдельных процесса.
- Приёмка транзита (в том числе частичная) переводит принятое количество в физический остаток без двойного учёта.
- CSV mapping: «Склад» → Ростов; Москва = 0; Санкт-Петербург = 0; «Резерв» → резерв Ростова; «Транзит» → отдельный входящий транзит.
- Это требования, а не подтверждение текущей реализации. До read-only аудита reservations/transfers/stock/API/UI не импортировать исходный файл и не менять рабочую SQLite.
- Подробная спецификация: [правила остатков, резерва и входящего транзита](../../spec/2026-12-02_NSCom_STOCK_FLOW_RULES.md).

## Актуальное состояние NSCOM MVP — 2026-12-02
## Последнее изменение кода — PR #20 (2026-12-02)

- PR #20 [реестр входящего транзита, требующего оформления](https://github.com/EZibbb/NSK-sklad/pull/20) слит в `main`; добавлено постоянное хранение строк транзита из CSV без автоматического создания поставок и без включения этих количеств в остатки.
- Merge commit PR #20: `f5e1b1ff43a18a83305779f901139ef92afc6c95`.
- Предыдущий PR #19 [строгие остатки по каждому складу и CSV-шаблон](https://github.com/EZibbb/NSK-sklad/pull/19) остаётся базой строгого шаблона и preview/import. Merge commit: `72f591e84ff050bfe19057197491feffbb3376ae`.
- HTTP preview/import требуют отдельную колонку и неотрицательное целое значение для каждого активного склада; сводный остаток без разбивки отклоняется. Автораспределение 50/30/20 для API-импорта исключено.
- В Admin UI доступен Excel-совместимый CSV-шаблон с колонками активных складов. Импорт сохраняет предпросмотр и подтверждение.
- Старый встроенный seed содержит только сводный остаток и безопасно пропускается на чистой БД. Каталог не заполняется этим seed автоматически; существующие БД и остатки не перезаписываются.
- Новая команда по умолчанию: руководитель, менеджер 1, кладовщик. Существующие команды не изменяются.
- Владелец подтвердил в Codespaces: 86 тестов, оба multi-process теста, HTTP auth integration, lint, build и `git diff --check` прошли. GitHub Actions PR CI run #160 — success.
- Подробности: [NSCOM MVP — CSV import and warehouse stock rules](2026-12-02_NSCom_CSV_IMPORT_STATUS.md).


- Цель: MVP для одной компании NSCOM к 2026-12-05; полноценная мультитенантность/SaaS и биллинг не входят в текущий объём.
- Владелец подтвердил, что существующий CSV seed с артикулами NSK — каталог NSCOM. Не заменять и не импортировать повторно без отдельной необходимости.
- PR #18 [профиль компании NSCOM](https://github.com/EZibbb/NSK-sklad/pull/18) слит после явного разрешения владельца. Merge commit: `7f6b26c454d9aa5d61e145ccc0a541b22c1222dd`.
- Профиль хранится в SQLite `settings.company_profile`; защищённые GET/PATCH доступны руководителю (`canManageTeam`); обязательные поля — название и ИНН. Реальные реквизиты владелец вводит в приложении, не в чат/документы.
- Локальная проверка владельца в Codespaces на PR branch: 80 тестов, multi-process initial setup race, multi-process login rate-limit, HTTP auth integration, lint и build — успешно. GitHub Actions PR CI run #149 — success. Известное предупреждение Vite про `__dirname` не блокирует сборку.
- Подробная запись: [NSCOM MVP status, 2026-12-02](../../spec/2026-12-02_NSCom_MVP_STATUS.md).
- Открытые задачи до production: подтвердить seed-склады и команду/роли; проверить чистую установку и начальные остатки; определить hosting и persistent SQLite storage; сделать backup/restore; выполнить deployment smoke test; подтвердить proxy topology до настройки `trust proxy`.
- Приложение не объявляется production-развёрнутым. Профиль компании не означает мультитенантность: изоляции данных по company/tenant ID пока нет.


**Обновлено:** 2026-12-02  
**Репозиторий:** `EZibbb/NSK-sklad` (private)  
**Основная ветка:** `main`  
**Последний merge commit с изменениями кода:** `f5e1b1ff43a18a83305779f901139ef92afc6c95` (PR #20; реестр входящего транзита).

## Краткий статус

- [x] GitHub Actions CI добавлен и слит в main (PR #3).
- [x] CI после слияния прошёл успешно.
- [x] Baseline TypeScript / tests / production build снят по логам CI.
- [x] Первичная проверка конфигурации, зависимостей, ресурсов и ключевых участков приложения проведена.
- [x] Проверены AI Studio metadata и переменные окружения на прямое использование в отслеживаемых исходниках.
- [x] Проверены все 8 PNG визуально и выполнен поиск ссылок на ресурсы в исходниках.
- [x] Выполнен поиск прямых импортов `@google/genai`, `motion` и `autoprefixer`; не найдены.
- [x] Подтверждено владельцем: приложение пока нигде не размещено; production-хостинга и production-БД нет.
- [x] `package-lock.json` добавлен в PR #4 и слит в main.
- [x] Удалены неиспользуемые прямые зависимости `@google/genai`, `motion`, `autoprefixer`.
- [x] Проверены `npm ci`, `npm ls --depth=0`, lint, 64 теста, build и `git diff --check` в Codespaces.
- [x] CI для PR #4 завершился успешно.
- [x] Push-triggered CI после обновления истории в main прошёл успешно: [run 46636483304](https://github.com/EZibbb/NSK-sklad/actions/runs/46636483304).
- [x] Выполнен статический аудит SQLite, индексов, snapshot и API; результаты записаны в отдельный журнал.
- [x] PR #8 слит через Squash: HTTP CSRF/Origin, invalid-login parity и login rate-limit integration coverage расширено до 67 assertions; изменён только test file.
- [x] Владелец подтвердил в Codespaces: 64 store tests, 67 HTTP assertions и `npm run lint` прошли; PR CI run 46665099681 — success.
- [x] Первый и второй runtime-этапы SQLite-диагностики выполнены на синтетической in-memory БД; планы, COUNT/page, глубокая пагинация, mapping и JSON-сериализация сохранены в отчёте.
- [x] Подготовлено минимальное изменение initial snapshot: PR #5 слит в main через Squash merge (commit `8ac7cf13d6092b427601078080eb625ba0c1a546`); PR CI run 46645900534 успешен, post-merge CI run 46646384923 ожидает выполнения.

## Последний аудит SQLite / API

- [Статический аудит SQLite, запросов и snapshot/API](2026-12-01_SQLITE_QUERY_AND_SNAPSHOT_AUDIT.md) — схема, индексы, unbounded `/api/state` snapshot, серверная пагинация и исходные гипотезы.
- [Runtime-диагностика SQLite и EXPLAIN QUERY PLAN](2026-12-01_SQLITE_RUNTIME_DIAGNOSTICS.md) — два прогона на синтетической in-memory базе: 12 000 товаров, 36 000 строк остатков и 80 000 ledger rows. Во втором прогоне: raw SQL-read 251.044/405.746 ms, mapping 80 000 записей 25.879/53.911 ms, JSON.stringify 154.748/201.936 ms, JSON-массив ledger 27.22 MiB. Это не end-to-end измерение и не production benchmark.
- Историческое наблюдение до PR #5: `getSnapshot()` загружал и маппил весь ledger, тогда как AuditView дополнительно получал постраничный ledger. Это устранено PR #5: snapshot содержит только `ledgerCount`, полная история остаётся в SQLite и доступна через API pagination.
- Warehouse OR и text search показали scan-планы, но первые страницы оставались быстрыми. Точный actor SQL использует MULTI-INDEX OR и временный B-tree для сортировки; страница сотрудника заняла около 23–35 ms. Индексы пока не менять без дополнительного анализа.
- Проверены все внутренние потребители `snapshot.ledger`, контракт `/api/state`, AuditView, Sidebar, тесты и role-based redaction в `/api/ledger`. PR #5 слит в main: snapshot возвращает `ledgerCount`, записи журнала остаются в SQLite и выдаются через пагинацию. CI run 46645900534 успешен.

## Последний аудит авторизации и ролевого доступа

- [Аудит авторизации и ролевого доступа](2026-12-01_AUTHORIZATION_AND_ROLE_ACCESS_AUDIT.md) — проверены `/api/state`, `/api/team`, сериализация team members, переключение учётной записи, impersonation, auth middleware и login rate limit.
- Функционально подтверждено владельцем: приложение работает под ролями руководителя и менеджера; журнал доступен менеджеру, экспорт журнала скрыт.
- В ответе `GET /api/state` под ролью manager обнаружен полный список четырёх учётных записей. Хеши и пароли не передаются; объект содержит внутренние метаданные (имя, логин, роль, должность, hasPassword, isActive).
- Причина: `AccountSwitchModal` использует `snapshot.teamMembers` для выбора профиля; переключение требует пароль целевой учётной записи. Отдельный impersonation защищён `canManageTeam`.
- `GET /api/state` и `GET /api/team` требуют авторизацию, но не `canManageTeam`; изменения команды защищены этим разрешением.
- Вывод: это подтверждённое раскрытие метаданных всем аутентифицированным ролям, но не доказанная возможность входа в чужой аккаунт или изменения команды. Код пока не менять: требуется продуктово решить, кому доступно переключение профиля, и оценить минимизацию выдаваемых полей.
- Login rate limit: 10 неудачных попыток на ключ IP + login/memberId за 5 минут, хранение счётчиков in-memory. Многосерверный сценарий отдельно не проверялся.
- Дополнительно подтверждено: публичный `GET /api/auth/bootstrap` без `requireAuth` возвращает `accounts` для всех активных сотрудников с полями `id`, `name`, `login`, `role`, `title`, `hasPassword`. AuthGate использует список для выбора профиля на экране входа и первичной настройки. Credentials не раскрываются, но имеется account enumeration до входа; решение зависит от требуемого UX/уровня закрытости системы.
- `npm test` запускает только `server/store.test.ts`: есть unit-тесты token issue/verify/expiry/revoke, удаления/отключения сотрудников и impersonation, но нет прямых тестов `getPublicAccountHints()`/`getAuthBootstrapState()` и отдельного HTTP integration coverage для middleware/routes.
- Сессии: 32-byte random base64url token, в SQLite хранится SHA-256 hash, default TTL 7 дней; валидация проверяет expiry/revocation и активность сотрудника. Пароли хешируются scrypt + случайная 16-byte salt; минимальная серверная длина пароля — 4 символа.
- Клиент хранит bearer token в памяти, не в localStorage/sessionStorage; сервер устанавливает HttpOnly cookie. Для cookie-authenticated unsafe methods реализован X-Requested-With + same-origin guard. Login errors унифицированы, неизвестный аккаунт проверяется через dummy scrypt hash. Эти HTTP/browser свойства пока не подтверждены интеграционными тестами.
- `POST /api/auth/setup` доступен без сессии, но работает только пока активный admin ещё не имеет пароля. Это pre-deployment риск: первичную настройку необходимо выполнить контролируемо до внешнего открытия приложения. Сейчас production deployment отсутствует.

## Контекст и передача работы

- [Контекст переписки и передачи работы](2026-12-01_CHAT_CONTEXT.md) фиксирует договорённости владельца, правила Git/merge, выполненные этапы и точку продолжения в новом чате.
- Этот документ — краткая рабочая передача контекста, не дословная стенограмма переписки.

## Последнее изменение зависимостей

- PR #4: [удаление неиспользуемых зависимостей и добавление lockfile](https://github.com/EZibbb/NSK-sklad/pull/4) — слит в main методом Squash.
- Merge commit: `6af24d08f0c6740677ded8bcc2ed0863caed2d82`.
- CI PR #4: [run 46635444532](https://github.com/EZibbb/NSK-sklad/actions/runs/46635444532) — успешно.
- `package-lock.json` присутствует в main; lockfileVersion 3, 250 package entries.
- Удалены `@google/genai`, `motion`, `autoprefixer`; исходники приложения не менялись.
- Подробности: [журнал dependency cleanup](2026-12-01_DEPENDENCY_CLEANUP_AND_LOCKFILE.md).

## CI

Workflow: `.github/workflows/ci.yml`

- Триггеры: pull request в main и push в main.
- Node.js 22, Ubuntu, timeout 15 минут.
- Шаги: `npm install --no-audit --no-fund`, `npm run lint`, `npm test`, `npm run build`.
- Успешный run после слияния PR #3: [46619383480](https://github.com/EZibbb/NSK-sklad/actions/runs/46619383480).
- PR #3: [CI workflow](https://github.com/EZibbb/NSK-sklad/pull/3).

CI/CD: настроен CI; автоматический deployment/CD пока отсутствует в репозитории. Приложение не развёрнуто.

## Baseline

Снят на commit `1bfbca3f9680babe94a188f0795b53513b25d62f`.

- Node.js 22.23.5; npm 10.9.9; Vite 8.4.0.
- Установка: 23 секунды, 214 packages.
- Lint: успешно.
- Tests: 64 успешно.
- Build: успешно; 1 670 modules; 465 ms.
- JS: 400.38 kB (gzip 104.52 kB).
- CSS: 27.74 kB (gzip 6.15 kB).
- HTML: 1.69 kB (gzip 0.75 kB).

Эти цифры описывают CI build, а не runtime-производительность приложения. Полная таблица и ограничения измерений — в [baseline-документе](2026-12-01_BASELINE_AND_AUDIT.md).

## Подтверждённые технические замечания

- PR #5 слит в `main` (commit `8ac7cf13d6092b427601078080eb625ba0c1a546`): `getSnapshot()` возвращает `ledgerCount` вместо полного массива; AuditView получает строки через `/api/ledger` с пагинацией.
- В AuditView и AdminControlView уже есть debounce около 180 мс.
- Устаревшие запросы предотвращают обновление UI через флаг cancelled, но сам HTTP-запрос фактически не отменяется.
- В CatalogView есть повторные `.find()` при построении дерева и таймер копирования SKU, который требует проверки очистки.
- В App.tsx таймеры toast могут перекрываться.
- В server/store.ts преобразование строк БД в Product дублируется.
- `vite.config.ts` содержит специальный плагин копирования `src/assets` в `dist/src/assets`; не удалять без проверки путей.
- CSV в `public/assets/aistudio` используется для первоначального сидинга в `server/store.ts`.
- В `public/assets/aistudio` обнаружено 8 PNG общим размером 484 647 bytes (~473.3 KiB). Все визуально просмотрены; это преимущественно скриншоты/исторические заметки. Ссылок из исходников не найдено, но сохранять как исторические артефакты.
- `@google/genai`, `motion`, `autoprefixer` удалены в PR #4 после проверки отсутствия использования; `npm ci`, `npm ls --depth=0` и CI прошли.
- `metadata.json` всё ещё содержит Gemini AI Studio capability. `GEMINI_API_KEY` и `APP_URL` есть в `.env.example`, но прямое чтение в коде не найдено. Не удалять до уточнения использования AI Studio.
- `server.ts` использует `PORT` и `NODE_ENV`; `server/db.ts` использует `DB_PATH` с default `data/warehouse.sqlite`.
- В репозитории нет явного deployment manifest. Поскольку приложение пока не размещено, проверка hosting и persistent storage SQLite отложена до выбора платформы.
- `sessions` очищаются от просроченных записей при создании сессии; не считать, что очистки нет.
- Express compression middleware не обнаружен; перед развёртыванием проверить сжатие на выбранной платформе или reverse proxy.
- `server/store.ts` около 3 183 строк; декомпозицию отложить на поздний этап.

## Следующие шаги

1. Подтвердить CI на merge commit PR #9 и обновить Codespaces на актуальный `main`; локально повторить `npm test`, `npm run lint`, `npm run build`.
2. До первого deployment обеспечить контролируемое завершение `/api/auth/setup` до внешнего открытия приложения; решить, нужна ли дополнительная защита provisioning endpoint.
3. Auth hardening: актуальный SQLite IP/account rate limiter и новые пароли 8–128 символов уже реализованы; остаются проверка реального истечения 5-минутного окна, нагрузочный тест SQLite, Bearer-vs-cookie CSRF coverage и подтверждение trusted proxy topology после выбора хостинга.
4. Завершить оценку pre-deployment безопасности, backup strategy, persistent storage и deployment flow после выбора платформы.
5. Code splitting и декомпозицию крупных компонентов оставить на более поздние этапы.

## Правила изменений

- Документы в `docs/history/` можно коммитить напрямую в `main`.
- Исходный код — только через отдельную ветку и PR.
- Не сливать PR с кодом без явного разрешения владельца.
- Не работать с production DB и не удалять потенциально используемые ресурсы/зависимости без проверки.

## Важное ограничение

Branch protection для приватного репозитория не удалось включить: GitHub сообщил о необходимости GitHub Pro либо публичного репозитория. Не делать репозиторий публичным только ради branch protection.


## Дополнение: подтверждение и текущая точка аудита (2026-12-01)

- Владелец подтвердил, что приложение продолжает открываться после проверки Network response для `GET /api/state`; HMR WebSocket warnings не повлияли на доступность UI.
- Состав `teamMembers` в ответе менеджеру соответствует ранее описанному DTO: 4 аккаунта и только метаданные, без password/PIN hashes и самих паролей.
- Результаты статической проверки auth/bootstrap/session/CSRF и матрицы API permissions находятся в `2026-12-01_AUTHORIZATION_AND_ROLE_ACCESS_AUDIT.md`; код не менялся.
- Последний подтверждённый commit документации на main: `dc062717db90242a20faad720678ff37ecd383df`.
- Следующий шаг: продолжить статический auth review и подготовить план HTTP integration tests. До продуктового решения не менять account directory UX. Действия владельца не требуются.


## Новое замечание auth hardening (2026-12-01)

Дополнительно проверены cookie CSRF guard и login rate limiter. Cookie-auth unsafe requests требуют `X-Requested-With: OpticStock` и, если Origin передан, same-host Origin. Rate limiter хранит IP+login counters в глобальном Map; в текущем `server.ts` не найден общий сбор просроченных ключей, поэтому high-cardinality попытки могут накапливать записи в памяти. Это hardening concern, не подтверждённая эксплуатация. До публичного deployment проверить bounded/shared limiter и trust proxy configuration; добавить HTTP integration tests для CSRF и 401/403/429. Код не менялся.


## Продолжение auth review: setup и session lifecycle (2026-12-01)

Статически проверены `completeInitialSetup`, `authenticateWithPassword`, session issue/verify/revoke и связанные routes. Setup повторно проверяет флаг внутри SQLite transaction; после завершения повторный вызов отклоняется. Login использует scrypt + dummy hash для неизвестных аккаунтов и унифицированное сообщение ошибки. Session token — 32 random bytes, в БД хранится SHA-256 hash, TTL 7 дней; verify проверяет expiry/revoke/active member и берёт актуальную роль из team_members. Изменение роли отражается на существующем токене.

Новые hardening points: минимальная длина пароля 4 символа; rate-limit key включает IP + переданный memberId/login, поэтому вариация произвольных ID может создавать множество ключей и ослаблять IP-level throttling; Map не имеет общей очистки. До публичного deployment рекомендован bounded/shared limiter с IP-level и account-level controls, усиление password policy и закрытое окно первоначального setup.

Интеграционных HTTP tests пока нет. Следующий этап — безопасный test harness на отдельной временной SQLite DB для setup/login/logout, role changes, CSRF, 401/403/429. Код приложения не менялся; изменения остаются документационными.

## HTTP integration tests авторизации завершены (2026-12-01)

- PR #6 объединён в main: `dbe44fc0e37f0e3d64bb77f9d241b5859eb1d1a0`.
- Добавлен изолированный API-only startup mode для тестов и `server/auth.integration.test.ts`; тестовый процесс использует отдельную временную SQLite DB.
- Исторический результат первоначального PR #6: 64 store tests + 13 HTTP assertions. Текущий suite существенно расширен; см. актуальный раздел в `2026-12-01_HTTP_AUTH_INTEGRATION_TESTS.md` и контрольную точку NEXORA.
- GitHub Actions CI для PR #6: success (run 46658014234), включая TypeScript, tests и build.
- Подробности и ограничения покрытия: `2026-12-01_HTTP_AUTH_INTEGRATION_TESTS.md`.
- На момент первоначального PR #6 оставались непокрытыми concurrent setup, invalid login parity, role-change/disabled-member lifecycle, mismatched Origin и rate-limit boundary. Большинство этих сценариев позже добавлены; актуальные gaps: реальное истечение окна, нагрузочное поведение, отдельный Bearer-vs-cookie CSRF suite. Старые замечания о пароле минимум 4 и in-memory limiter superseded.
- Следующий шаг: расширить HTTP tests на перечисленные сценарии; затем отдельно предложить минимальный hardening plan. Любые изменения поведения — отдельная ветка/PR/CI/согласие владельца.
- Текущее действие владельца: после merge обновить локальный Codespace на main.


## HTTP session lifecycle и merge PR #7 — 2026-12-01

- PR #7 [test: cover HTTP auth session lifecycle after team changes](https://github.com/EZibbb/NSK-sklad/pull/7) объединён методом Squash после явного разрешения владельца.
- Merge commit: `9190d52beab25432219832fdc181e51f0fd136ce`.
- Изменён только `server/auth.integration.test.ts` (+77/-2); production code не менялся.
- Добавлены HTTP-проверки отзыва сессии при смене роли, отключении и удалении сотрудника; после смены роли повторный вход получает актуальные права.
- Локально в Codespaces подтверждены 64 store tests, 27 HTTP assertions и успешный `npm run lint`.
- PR CI run 46662416324 — success. Post-merge CI run 46664081131 на момент обновления ещё выполнялся; результат не подтверждён.
- Подробности и ограничения: [HTTP_SESSION_LIFECYCLE_PR7](2026-12-01_HTTP_SESSION_LIFECYCLE_PR7.md).

**Следующий шаг:** дождаться post-merge CI, затем обновить Codespaces на `main` и повторить `npm test` и `npm run lint`.


## HTTP CSRF, Origin и login rate-limit tests — PR #8 (2026-12-01)

- PR #8 [test: cover CSRF origin and login rate limiting](https://github.com/EZibbb/NSK-sklad/pull/8) объединён методом Squash после явного разрешения владельца.
- Merge commit: `dd5c67cdeff40d2d6d411a2f51384556039576dc`.
- Изменён только `server/auth.integration.test.ts` (+87/-2); production code не менялся.
- Добавлены проверки cookie GET, same-origin и foreign-Origin поведения, cookie logout CSRF marker, одинакового публичного ответа для unknown account/wrong password, границы 10/11 попыток, high-cardinality отдельных ключей и сброса счётчика успешным входом.
- Владелец подтвердил в Codespaces: 64 store tests, 67 HTTP assertions и `npm run lint` прошли.
- PR CI run [46665099681](https://github.com/EZibbb/NSK-sklad/actions/runs/46665099681) завершился success. Post-merge push CI на момент обновления документа отдельно не подтверждён.
- Важное зафиксированное ограничение: вариация caller-supplied memberId/login создаёт отдельные buckets с одного IP; текущий in-memory limiter этим PR не исправлялся.
- Подробности: [HTTP_CSRF_RATE_LIMIT_PR8](2026-12-01_HTTP_CSRF_RATE_LIMIT_PR8.md).

**Следующий шаг:** продолжить аудит по оставшимся auth/deployment рискам и получить продуктовые решения по account metadata/bootstrap UX. До публичного deployment отдельно спроектировать hardening login rate limiter и password policy. После обновления документации владельцу нужно обновить Codespace на `main`; запускать тесты повторно можно после pull.


## Минимизация раскрытия метаданных сотрудников — PR #9 (2026-12-01)

- PR #9 [security: minimize exposed account metadata](https://github.com/EZibbb/NSK-sklad/pull/9) объединён методом Squash после явного разрешения владельца.
- Merge commit: `649d3555a4fbb609f837dd9156ce5f2229e7d724`.
- Изменены 7 файлов: `server.ts`, `server/store.ts`, `server/auth.integration.test.ts`, `shared/types.ts`, `src/App.tsx`, `src/components/AuthGate.tsx`, `src/components/Modals.tsx`.
- Публичный `GET /api/auth/bootstrap` и варианты выбора/переключения профиля теперь отдают только `id` и `name`; логин, роль, должность и `hasPassword` больше не раскрываются в публичных hints.
- Первичная настройка получает отдельный минимальный список активных не-admin сотрудников (id/name); он выдаётся только пока требуется initial setup.
- Полный `teamMembers` в `GET /api/state` возвращается только ролям с `canManageTeam`; для остальных передаются минимальные `accountOptions`. `GET /api/team` теперь также требует `canManageTeam`.
- UI входа и смены профиля сохраняет выбор по имени и парольную проверку целевого профиля; ручной ввод логина не удалён. Полные данные команды остаются доступны руководителю для управления.
- Добавлены HTTP assertions на минимальный публичный DTO, отсутствие admin в initial-setup options, ограничение manager доступа к directory и сохранение полного team data для admin.
- Владелец подтвердил в Codespaces: 64 store tests, HTTP auth integration suite, `npm run lint` и `npm run build` завершились успешно. Vite вывел ранее известное предупреждение о `__dirname`; build завершился успешно.
- PR CI run [46668144073](https://github.com/EZibbb/NSK-sklad/actions/runs/46668144073) — success. Post-merge CI для commit `649d3555a4fbb609f837dd9156ce5f2229e7d724` на момент этой записи ещё не появился в выдаче; не считать его подтверждённым.
- Подробности: [HTTP account metadata hardening PR #9](2026-12-01_HTTP_ACCOUNT_METADATA_PR9.md).

**Следующий шаг:** дождаться post-merge CI, затем обновить Codespaces на `main` и выполнить `npm test`, `npm run lint` и `npm run build` на merge commit. Дальше продолжить оставшийся auth/deployment hardening (rate limiter, password policy, initial setup controls).


## 24. Усиление login rate limiter и merge PR #10 — 2026-12-01

PR #10 [security: harden login rate limiting](https://github.com/EZibbb/NSK-sklad/pull/10) объединён в `main` методом Squash после явного разрешения владельца. Merge commit: `4d09dc0e0ba3fdf1f67da33a9a41d46f28615d22`.

Владелец подтвердил в Codespaces на ветке PR:
- 64 SQLite/store tests passed;
- HTTP auth integration tests passed;
- `npm run lint` / `tsc --noEmit` прошёл;
- `npm run build` прошёл (1 670 modules; JS 399.80 kB / gzip 104.40 kB; известное предупреждение Vite о `__dirname`).

PR #10 устраняет подтверждённые недостатки предыдущего login limiter: добавляет независимое IP-level ограничение наряду с account/IP bucket, ограничивает/очищает in-memory состояние. Ограничение: in-memory limiter не является общим между несколькими экземплярами приложения и сбрасывается при перезапуске; для горизонтального масштабирования потребуется shared storage. Требуется отдельно проверить доверенную proxy topology и реальное извлечение client IP до публичного deployment.

Post-merge CI для commit `4d09dc0e0ba3fdf1f67da33a9a41d46f28615d22` через доступный workflow lookup не подтверждён (lookup вернул пустые runs/statuses); не помечать его как успешный без отдельной проверки в GitHub Actions. Локальные проверки владельца на PR head прошли до merge.

**Следующий этап:** аудит `trust proxy` и определение безопасного IP источника с учётом выбранной deployment topology; затем оценить password policy и shared limiter для multi-instance deployment. До публичного запуска также закрыть initial setup, persistent storage и backup/restore.

**Действия владельца сейчас:** не требуются. PR #10 уже слит; следующий запрос к владельцу — обновить Codespaces на main и повторить тесты, когда будет удобно.


## 25. Проверка Express trust proxy и client IP — 2026-12-01

Проверен актуальный `server.ts` на main (blob SHA `4ca58421a886ad55c565cb77f907fe91346b0179`). Конфигурация: `app.set('trust proxy', 1)`. Login rate limiter формирует ключ IP из `req.ip` и использует его как основание независимого IP-level bucket. В других местах `req.ip`/X-Forwarded-For для security decisions в проверенных совпадениях не обнаружены.

Вывод: значение `1` корректно только при гарантированной и проверенной топологии с ровно одним доверенным proxy hop перед Express и корректной обработкой X-Forwarded-For на proxy. Если приложение доступно напрямую либо ingress сохраняет недоверенный client-supplied X-Forwarded-For, клиент потенциально может влиять на вычисляемый `req.ip`. Если proxy hops переменны, числовое доверие по hop count также может приводить к неверной идентификации клиента. Это условный, но значимый риск конфигурации; фактическая эксплуатация не подтверждена, поскольку hosting не выбран и приложение не размещено.

HTTP auth integration harness обращается к серверу по loopback и не передаёт X-Forwarded-For; существующие rate-limit tests проверяют IP bucket, но не spoofing/forwarded-header trust. Поэтому тесты не подтверждают корректность production proxy topology.

Решение: пока не менять `trust proxy` вслепую. Для локального/direct режима безопасный Express default — не доверять forwarded headers. Для deployment нужно выбрать один из вариантов: доверять конкретным proxy IP/subnets или задать число hops только после подтверждения фиксированной цепочки; обеспечить, чтобы ingress перезаписывал/санитизировал X-Forwarded-For и исключить обход ingress к origin. После выбора платформы добавить тесты для direct request с поддельным X-Forwarded-For, корректного доверенного proxy и недоверенного дополнительного hop.

**Следующий этап:** уточнить deployment topology при выборе hosting; до этого сохранить finding как pre-deployment blocker. Код не менялся.


## 26. Аудит парольной политики — 2026-12-01

Статически проверены `server/store.ts`, `src/components/AuthGate.tsx`, `src/components/Modals.tsx` и тесты.

Текущая политика:
- `assertValidPassword()` требует от 4 до 128 символов; минимум считается после `trim()`, но исходное значение сохраняется и хешируется без trim.
- Проверка применяется к первичной настройке и созданию/смене пароля сотрудника. Login принимает любой непустой string и не повторяет minimum check, что позволяет существующим паролям продолжать работать после будущего ужесточения политики.
- UI первичной настройки также показывает минимум 4 символа и валидирует 4–128; экран смены пароля в проверенных совпадениях не показывает более строгих требований.
- Пароли хешируются через Node `scryptSync` со случайной 16-byte salt и 32-byte derived key; сравнение — `timingSafeEqual`. Хеш не возвращается в team DTO.
- Не найдено проверки по blocklist/common/compromised passwords, MFA, требований к composition classes или периодической ротации.

Оценка: минимум 4 символа слишком слаб для пароля, который является единственным фактором удалённого входа. NIST SP 800-63B-4 (июль 2025) устанавливает минимум 15 символов для single-factor passwords, рекомендует blocklist распространённых/ожидаемых/скомпрометированных паролей и запрещает composition rules; максимальную длину рекомендуется поддерживать не менее 64 символов. Это ориентир, а не автоматически обязательный для частного складского приложения норматив.

Рекомендация для продукта: новый/изменяемый пароль — минимум 15 символов, максимум 128 оставить; разрешить passphrases, пробелы и Unicode; не требовать обязательные классы символов и периодическую смену; добавить локальный список распространённых/скомпрометированных паролей (без передачи пароля внешнему сервису). Существующие учётные записи не блокировать немедленно: применять новый минимум при установке/смене, постепенно требовать обновление слабых паролей в контролируемом процессе. MFA можно рассмотреть как отдельный будущий этап.

Изменения кода не выполнялись. Требуется продуктовое решение владельца по минимуму 15 символов и сценарию постепенного обновления существующих паролей.


## 27. Политика паролей и merge PR #11 — 2026-12-01

PR #11 [security: require 8 characters for new passwords](https://github.com/EZibbb/NSK-sklad/pull/11) объединён в `main` методом Squash после явного подтверждения владельца. Merge commit: `c35a2514dc65c984d24941ac68578bafe6a8545d`.

Зафиксирована политика: новые и изменяемые пароли — 8–128 Unicode code points. Пробелы сохраняются; Unicode/passphrases разрешены; composition rules и периодическая ротация не добавлялись. Старые короткие пароли продолжают работать для входа до смены. Серверная и UI-валидация обновлены; добавлены store и HTTP integration tests.

CI run #117 прошёл успешно (typecheck, tests, build). Владелец подтвердил локально в Codespaces: 66 SQLite/store tests, HTTP auth integration, lint и build прошли. Известное предупреждение Vite о `__dirname` осталось без изменений.

Отчёт: `2026-12-01_PASSWORD_POLICY_PR11.md`.

**Важное состояние Codespaces:** перед переключением на feature branch локальный `main` показывал `ahead 5` относительно `origin/main`. Не сбрасывать и не отправлять эти коммиты; сначала отдельно исследовать локальную историю и статус. На данный момент локальная рабочая ветка пользователя — `security/password-minimum-8`, PR уже слит.

**Следующий этап:** продолжить security-аудит trust proxy/client IP и определить deployment topology до изменения proxy-настроек; затем оценить MFA, локальный password blocklist и shared rate-limit storage.


## 28. Однократная первичная настройка и merge PR #12 — 2026-12-01

PR #12 [test: verify one-time initial setup guard](https://github.com/EZibbb/NSK-sklad/pull/12) объединён в `main` методом Squash после явного подтверждения владельца. Merge commit: `c1ccf3a590110c2f2518ede990c56b5a32c20e8c`.

Изменён только `server/auth.integration.test.ts` (+28/-10); production-код и конфигурация не менялись. Добавлены HTTP integration проверки конкурентного initial setup: из двух одновременных запросов ровно один успешен, второй получает 409; после завершения настройки bootstrap больше не сообщает, что initial setup требуется, и не выдаёт setup account hints.

Владелец подтвердил в Codespaces: 66 store/SQLite tests и HTTP auth integration suite прошли, lint и build прошли. GitHub Actions PR CI [run 46729377988](https://github.com/EZibbb/NSK-sklad/actions/runs/46729377988) — completed / success. Известное предупреждение Vite о `__dirname` не блокирует build.

Отчёт: [initial setup bootstrap guard, PR #12](2026-12-01_INITIAL_SETUP_BOOTSTRAP_PR12.md).

**Следующий этап:** продолжить pre-deployment security review. Не менять `trust proxy` до выбора и проверки hosting/proxy topology. Перед внешним открытием приложения необходимо контролируемо завершить initial setup и убедиться, что bootstrap больше не предлагает настройку.


## 29. Rollback и persistence первичной настройки — merge PR #13 — 2026-12-01

PR #13 [test: cover initial setup rollback and persistence](https://github.com/EZibbb/NSK-sklad/pull/13) объединён в `main` методом Squash после явного подтверждения владельца. Merge commit: `727c92a941bb9ef6959d2c4ddbbdaa7460226de7`.

Изменён только `server/store.test.ts`. Добавлены проверки: невалидный пароль сотрудника откатывает пароль руководителя и ранее обработанного сотрудника; первичную настройку можно повторить после rollback; завершённая настройка и credentials сохраняются после закрытия и повторного открытия SQLite. Исправленная проверка rollback читает DTO команды и подтверждает `hasPassword=false`; HTTP 409 при попытке входа руководителя до завершения setup является ожидаемым поведением.

Владелец подтвердил в Codespaces: 69 store/SQLite tests, HTTP auth integration, lint и build прошли. GitHub Actions CI [run 46731115350](https://github.com/EZibbb/NSK-sklad/actions/runs/46731115350) — completed / success. Известное предупреждение Vite о `__dirname` осталось неблокирующим.

Отчёт: [initial setup rollback and persistence, PR #13](2026-12-01_INITIAL_SETUP_ROLLBACK_PR13.md).

**Следующий этап:** проверить multi-process concurrency первичной настройки на общем SQLite-файле. PR #12 покрывает только два конкурентных запроса в одном Node-процессе. Возможная проблема DEFERRED transaction / WAL пока гипотеза; добавить воспроизводимый межпроцессный тест до изменения production-кода. Hosting/proxy topology не выбрана; `trust proxy` не менять до её подтверждения.


## 30. Межпроцессная гонка первичной настройки — merge PR #14 (2026-12-01)

PR #14 [fix: serialize initial setup across processes](https://github.com/EZibbb/NSK-sklad/pull/14) объединён Squash после явного разрешения владельца. Merge commit: `8cc817385e259ddbc0835ad3d3b150141606f8cf`; GitHub подтвердил `merged=true`, PR закрыт.

В `completeInitialSetup()` транзакция переведена на `tx.immediate()`, чтобы получить SQLite write reservation до чтения bootstrap state и сериализовать первичную настройку между независимыми Node-процессами. Добавлен тестовый HTTP worker и воспроизводимый integration test на общей SQLite DB: ровно один HTTP 200 и один HTTP 409, затем проверяется сохранение credentials руководителя.

Владелец подтвердил в Codespaces: 69 SQLite/store tests и HTTP auth integration tests (включая multi-process race), lint/TypeScript check и build прошли. PR CI [run 46737260916](https://github.com/EZibbb/NSK-sklad/actions/runs/46737260916), run #136 — success. Post-merge workflow lookup для merge commit вернул пустой список; post-merge CI не отмечается как подтверждённый.

Подробности: [межпроцессная гонка initial setup, PR #14](2026-12-01_INITIAL_SETUP_MULTIPROCESS_RACE_PR14.md).

**Следующий шаг:** безопасно обновить Codespaces до актуального `origin/main`, предварительно изучив локальную ветку, рабочее дерево и commits. Ранее обнаруженный локальный `main ahead 5` не сбрасывать и не push-ить без анализа. После обновления выполнить локальные проверки на merge commit. До выбора hosting/proxy topology не менять `trust proxy`; до внешнего открытия контролируемо завершить initial setup. Production deployment/DB пока отсутствуют.


## Актуализация аудита и бренда NEXORA — 2026-12-02

- Продукт переименован владельцем из OpticStock в **NEXORA**. NSCOM остаётся первой компанией, NSK — брендом каталога. Переименование не меняет согласованный scope MVP.
- Контрольная точка аудита расширена: [NEXORA — Audit Checkpoint](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md). В ней зафиксированы findings по валютному курсу, резервам, ролевым правам, архивации складов и полноте snapshot.
- Аудит подтвердил: fallback валютного курса возвращает сохранённое значение без явного stale/error статуса; создание резерва и ручная корректировка округляют количество через Math.round; отрицательная/некорректная цена в единичном редактировании очищается в null; массовая переоценка ограничена −80…+300% и минимумом $0.01; общий /api/state snapshot по-прежнему загружает все товары, резервы и перемещения.
- Остатки старого бренда в коде пока есть: имя CSV-экспорта opticstock-audit и X-Requested-With: OpticStock. Это будет отдельная задача брендинга после утверждения мастер-ТЗ.
- Код и рабочая SQLite в рамках актуализации документации не менялись. Мастер-ТЗ ещё не подготовлено/не утверждено; разработка новых функций не начинается.


## Уточнение аудита авторизации и профиля — 2026-12-02

Более ранние замечания auth-аудита от 2026-12-01 частично устарели. В актуальном main:
- Новые пароли: 8–128 символов; старые короткие пароли поддерживаются только для legacy-входа.
- Login rate limiter хранится в SQLite, ограничивает account key (10/5 мин) и IP key (50/5 мин), очищает истёкшие записи при новой попытке и имеет защитный предел 20 000 записей/резерваций. HTTP tests включают account/IP thresholds, reset after success и multi-process rate-limit.
- HTTP tests также покрывают конкурентный initial setup (200/409), одинаковый публичный ответ на unknown user/wrong password, смену роли, деактивацию/удаление, foreign Origin и cookie CSRF marker.
- Профиль компании проверяет длину названия и формат ИНН (10/12 цифр), но не контрольные цифры. Пустой профиль не блокирует приложение: глобальный launch gate не обнаружен.
- \`trust proxy = 1\` остаётся неподтверждённым до выбора и документирования reverse proxy topology.
- SQLite: \`DB_PATH\`, WAL, foreign keys, busy_timeout 5s и транзакционные миграции. Production backup/restore и реальное тестовое восстановление ещё не организованы.
- Подробная актуальная контрольная точка: [NEXORA audit checkpoint](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md), раздел 13.


## API permissions — уточнение аудита 2026-12-02

Статическая матрица ролей и gaps HTTP test coverage добавлены в контрольную точку, раздел 14. По текущим ROLE_DEFINITIONS:
- Менеджер: просмотр, создание/снятие резервов.
- Кладовщик: права менеджера + отгрузка резервов, внутренние перемещения, ручной приход/списание.
- Руководитель: полный доступ, включая цены, каталог, FX, импорт CSV, склады, команду, профиль и экспорт аудита.

Unit tests покрывают значительную часть store business logic, но HTTP integration tests пока не доказывают все разрешённые/запрещённые комбинации для reserve, fulfill, transfer, stock adjustment, warehouse и pricing endpoints. Это отдельный пункт acceptance coverage перед production и для новых workflow.


## 2026-12-02 — дополнительная проверка складских API, CSV и CI

Read-only проверка актуального `main` уточнила:
- API guards для reserve/transfer/stock adjustment/warehouse/product/price/CSV присутствуют, но полная HTTP role × endpoint integration matrix отсутствует.
- `createReserve()`, `createTransfer()`, `adjustStock()` округляют дробные количества через `Math.round()`; строгий integer-only режим не реализован.
- Внутренний transfer receive — только полная приёмка; cancel возвращает весь объём на исходный склад без подтверждения физического возврата.
- `update_prices` обновляет карточку/цены существующего товара, не меняя его остатки; при неоднозначном SKU fallback выбирает первую активную позицию с таким SKU.
- `replace_all` разрушителен: закрывает резервы, отменяет transfers, удаляет stock и products. Одноразовый initial-import gate не обнаружен.
- Legacy startup seed по-прежнему содержит преобразование transit в internal transfer, хотя текущий summary-only seed безопасно пропускается strict warehouse-column validation.
- Inbound transit review registry существует, но полноценный inbound shipment workflow и действия lifecycle в HTTP API не найдены.
- CI проверяет lint/tests/build на Node 22; operational deployment/backup workflow не обнаружен. SQLite WAL config и test-only DB backup не являются production backup procedure.

Подробности и статусы NS-001…NS-016: [NEXORA Audit Checkpoint, раздел 15](2026-12-02_OPTICSTOCK_AUDIT_CHECKPOINT.md).

**Следующий этап:** завершить evidence matrix и подготовить короткий перечень решений владельца для мастер-ТЗ. Код и рабочая SQLite в рамках аудита не изменялись.

# OpticStock — текущее состояние проекта

**Обновлено:** 2026-12-01  
**Репозиторий:** `EZibbb/NSK-sklad` (private)  
**Основная ветка:** `main`  
**Последний commit перед обновлением документации runtime-диагностики:** `f343da13255fd8de9b193a8c93b875b71451942f`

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
- [x] Первый и второй runtime-этапы SQLite-диагностики выполнены на синтетической in-memory БД; планы, COUNT/page, глубокая пагинация, mapping и JSON-сериализация сохранены в отчёте.
- [x] Подготовлено минимальное изменение initial snapshot: PR #5 открыт, CI run 46645900534 прошёл (TypeScript, tests, build); ожидается отдельное разрешение владельца на merge.

## Последний аудит SQLite / API

- [Статический аудит SQLite, запросов и snapshot/API](2026-12-01_SQLITE_QUERY_AND_SNAPSHOT_AUDIT.md) — схема, индексы, unbounded `/api/state` snapshot, серверная пагинация и исходные гипотезы.
- [Runtime-диагностика SQLite и EXPLAIN QUERY PLAN](2026-12-01_SQLITE_RUNTIME_DIAGNOSTICS.md) — два прогона на синтетической in-memory базе: 12 000 товаров, 36 000 строк остатков и 80 000 ledger rows. Во втором прогоне: raw SQL-read 251.044/405.746 ms, mapping 80 000 записей 25.879/53.911 ms, JSON.stringify 154.748/201.936 ms, JSON-массив ledger 27.22 MiB. Это не end-to-end измерение и не production benchmark.
- Подтверждено по коду: `getSnapshot()` загружает и маппит весь ledger, тогда как AuditView дополнительно получает постраничный ledger. Главный кандидат — исследовать исключение полного ledger из initial snapshot, сохранив полную историю в SQLite и API pagination.
- Warehouse OR и text search показали scan-планы, но первые страницы оставались быстрыми. Точный actor SQL использует MULTI-INDEX OR и временный B-tree для сортировки; страница сотрудника заняла около 23–35 ms. Индексы пока не менять без дополнительного анализа.
- Проверены все внутренние потребители `snapshot.ledger`, контракт `/api/state`, AuditView, Sidebar, тесты и role-based redaction в `/api/ledger`. Подготовлен PR #5: snapshot возвращает `ledgerCount`, записи журнала остаются в SQLite и выдаются через пагинацию. CI run 46645900534 успешен; PR ещё не слит.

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

- В `main` на момент PR #5 `getSnapshot()` ещё загружает весь ledger. В отдельной ветке PR #5 заменяет массив в snapshot на `ledgerCount`; AuditView получает строки через `/api/ledger` с пагинацией. Не считать изменение частью `main`, пока PR не слит.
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

1. Получить отдельное явное решение владельца по [PR #5](https://github.com/EZibbb/NSK-sklad/pull/5); без разрешения не выполнять merge.
2. После merge проверить в Codespaces вход, sidebar count, AuditView для администратора и обычной роли, фильтры/пагинацию и отсутствие утечки `impersonatedBy`.
3. При необходимости измерить размер и время ответа `/api/state` до/после на одинаковом синтетическом наборе; не путать синтетические результаты с production.
4. Затем отдельно решить, нужен ли дальнейший анализ actor filter (23–35 ms на синтетическом наборе 80k).
5. До первого deployment выбрать платформу, persistent storage для SQLite, backup strategy и deployment flow.
6. Code splitting и декомпозицию крупных компонентов оставить на более поздние этапы.

## Правила изменений

- Документы в `docs/history/` можно коммитить напрямую в `main`.
- Исходный код — только через отдельную ветку и PR.
- Не сливать PR с кодом без явного разрешения владельца.
- Не работать с production DB и не удалять потенциально используемые ресурсы/зависимости без проверки.

## Важное ограничение

Branch protection для приватного репозитория не удалось включить: GitHub сообщил о необходимости GitHub Pro либо публичного репозитория. Не делать репозиторий публичным только ради branch protection.

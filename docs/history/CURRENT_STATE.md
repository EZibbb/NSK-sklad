# OpticStock — текущее состояние проекта

**Обновлено:** 2026-12-01  
**Репозиторий:** `EZibbb/NSK-sklad` (private)  
**Основная ветка:** `main`  
**Последний подтверждённый commit приложения (код):** `1bfbca3f9680babe94a188f0795b53513b25d62f`

## Краткий статус

- [x] GitHub Actions CI добавлен и слит в main (PR #3).
- [x] CI после слияния прошёл успешно.
- [x] Baseline TypeScript / tests / production build снят по логам CI.
- [x] Первичная проверка конфигурации, зависимостей, ресурсов и ключевых участков приложения проведена.
- [x] Проверены AI Studio metadata и переменные окружения на прямое использование в отслеживаемых исходниках.
- [x] Проверены все 8 PNG визуально и выполнен поиск ссылок на ресурсы в исходниках.
- [x] Выполнен поиск прямых импортов `@google/genai`, `motion` и `autoprefixer`; не найдены.
- [x] Подтверждено владельцем: приложение пока нигде не размещено; production-хостинга и production-БД нет.
- [ ] Lock-файл npm не создан; переход на `npm ci` не выполнен.
- [ ] Полный dependency graph через `npm ls` не проверен из-за отсутствия lock-файла и локальной установки.
- [ ] Оптимизационные изменения исходного кода не начинались.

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

- `getSnapshot()` в `server/store.ts` загружает весь ledger; клиент использует `snapshot.ledger.length` и передаёт ledger в AuditView. Endpoint `/api/ledger` уже имеет серверную пагинацию.
- В AuditView и AdminControlView уже есть debounce около 180 мс.
- Устаревшие запросы предотвращают обновление UI через флаг cancelled, но сам HTTP-запрос фактически не отменяется.
- В CatalogView есть повторные `.find()` при построении дерева и таймер копирования SKU, который требует проверки очистки.
- В App.tsx таймеры toast могут перекрываться.
- В server/store.ts преобразование строк БД в Product дублируется.
- `vite.config.ts` содержит специальный плагин копирования `src/assets` в `dist/src/assets`; не удалять без проверки путей.
- CSV в `public/assets/aistudio` используется для первоначального сидинга в `server/store.ts`.
- В `public/assets/aistudio` обнаружено 8 PNG общим размером 484 647 bytes (~473.3 KiB). Все визуально просмотрены; это преимущественно скриншоты/исторические заметки. Ссылок из исходников не найдено, но сохранять как исторические артефакты.
- `@google/genai`, `motion`, `autoprefixer` не имеют прямых импортов в проверенных отслеживаемых исходниках/конфигурациях. Это кандидаты на удаление, но полный dependency graph не проверен; не удалять до проверки lockfile, npm ls и CI.
- `metadata.json` всё ещё содержит Gemini AI Studio capability. `GEMINI_API_KEY` и `APP_URL` есть в `.env.example`, но прямое чтение в коде не найдено. Не удалять до уточнения использования AI Studio.
- `server.ts` использует `PORT` и `NODE_ENV`; `server/db.ts` использует `DB_PATH` с default `data/warehouse.sqlite`.
- В репозитории нет явного deployment manifest. Поскольку приложение пока не размещено, проверка hosting и persistent storage SQLite отложена до выбора платформы.
- `sessions` очищаются от просроченных записей при создании сессии; не считать, что очистки нет.
- Express compression middleware не обнаружен; перед развёртыванием проверить сжатие на выбранной платформе или reverse proxy.
- `server/store.ts` около 3 183 строк; декомпозицию отложить на поздний этап.

## Следующие шаги

1. Получить корректный `package-lock.json` через npm в checkout проекта на Node 22.23.5 / npm 10.9.9.
2. Проверить `npm ci`, `npm ls --depth=0`, lint, tests и build.
3. Подготовить отдельный PR на удаление зависимостей только если dependency graph и CI подтвердят безопасность.
4. Продолжить аудит SQLite-запросов/индексов и snapshot/API.
5. После этого — небольшие измеряемые улучшения UI/API/SQLite, каждое отдельно и с CI.
6. До первого deployment выбрать платформу, persistent storage для SQLite, backup strategy и deployment flow.
7. Code splitting и декомпозицию крупных компонентов оставить на более поздние этапы.

## Правила изменений

- Документы в `docs/history/` можно коммитить напрямую в `main`.
- Исходный код — только через отдельную ветку и PR.
- Не сливать PR с кодом без явного разрешения владельца.
- Не работать с production DB и не удалять потенциально используемые ресурсы/зависимости без проверки.

## Важное ограничение

Branch protection для приватного репозитория не удалось включить: GitHub сообщил о необходимости GitHub Pro либо публичного репозитория. Не делать репозиторий публичным только ради branch protection.

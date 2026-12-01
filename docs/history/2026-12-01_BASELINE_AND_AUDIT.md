# OpticStock — baseline и результаты технического аудита

**Дата:** 2026-12-01  
**Репозиторий:** `EZibbb/NSK-sklad`  
**Проверенный commit:** `1bfbca3f9680babe94a188f0795b53513b25d62f`  
**CI run:** [46619383480](https://github.com/EZibbb/NSK-sklad/actions/runs/46619383480)

## 1. Baseline CI

### Окружение

| Параметр | Значение |
|---|---|
| Runner | Ubuntu 26.04.1 (`ubuntu-26.04`) |
| Node.js | 22.23.5 |
| npm | 10.9.9 |
| Vite | 8.4.0 |

### Результаты

| Этап | Результат |
|---|---|
| `npm install --no-audit --no-fund` | Успешно, 23 секунды, 214 packages |
| `npm run lint` | Успешно (`tsc --noEmit`) |
| `npm test` | Успешно, 64 теста |
| `npm run build` | Успешно |
| Vite build | 1 670 modules, 465 ms |

### Production bundle

| Файл | Размер | Gzip |
|---|---:|---:|
| `dist/index.html` | 1.69 kB | 0.75 kB |
| `dist/assets/index-HzY4a7u4.css` | 27.74 kB | 6.15 kB |
| `dist/assets/index-DJxjLl6g.js` | 400.38 kB | 104.52 kB |

Это показатели CI-сборки, а не измерения времени загрузки, runtime-производительности браузера или production-сервера.

### Ограничения

- В CI обнаружено 64 теста из `server/store.test.ts`.
- Отдельные frontend/E2E/browser tests не обнаружены.
- В корне нет `package-lock.json`, `pnpm-lock.yaml` или `yarn.lock`.
- Сейчас используется `npm install`, не `npm ci`.
- Vite предупреждает об использовании `__dirname` в `vite.config.ts`; не менять без проверки.
- В логах есть deprecated warnings для `prebuild-install` и `node-domexception`.
- В логах упоминаются Node.js 20 runtime у actions/checkout@v4 и actions/setup-node@v4, при этом runner использует Node 24; baseline прошёл успешно.

## 2. Ресурсы

В полном Git tree проверенного commit `1bfbca3...` обнаружено в `public/assets/aistudio`:

- 8 PNG;
- общий размер PNG: 484 647 bytes (~473.3 KiB);
- CSV: 46 267 bytes (~45.2 KiB).

Более ранняя оценка 7 PNG / 410.8 KiB была ошибочной; использовать уточнённые значения.

CSV явно используется в `server/store.ts` для первичного сидинга — сохранить.

Прямых ссылок на PNG в проверенных исходниках не найдено. Это не доказывает отсутствие динамического или внешнего использования. PNG не удалять до проверки runtime и путей. Попытка прочитать PNG через текстовый GitHub fetch завершилась ошибкой UTF-8 decoding, поэтому сами изображения таким способом не проверены.

## 3. Vite и ресурсы

В `vite.config.ts` есть build plugin, копирующий `src/assets` в `dist/src/assets`. Комментарий указывает на необходимость сохранить root-relative production URL вида `/src/assets/images/...`. Не удалять механизм без проверки всех ссылок и production build.

В `vite.config.ts` также используется `__dirname`; Vite предупреждает, что в ESM окружении предпочтительнее `import.meta.dirname`. Отдельная проверка нужна до любых изменений.

## 4. Конфигурация AI Studio и env

- `metadata.json` содержит `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API`.
- `.env.example` описывает `GEMINI_API_KEY` и `APP_URL` как переменные AI Studio.
- В проверенных исходниках эти переменные не обнаружены.
- `DB_PATH` действительно читается в `server/db.ts`.

Возможны остатки шаблона AI Studio, но deployment/runtime ещё нужно проверить. Пока не удалять метаданные или env-документацию.

## 5. Зависимости

### Используются в просмотренных исходниках

- `dotenv`: `server.ts` импортирует `dotenv/config`.
- `lucide-react`: используется UI.
- `better-sqlite3`: используется сервером.
- `express`: используется сервером.
- `esbuild`: версия `^0.28.0` согласована с peer dependency Vite 8.4.0.

### Кандидаты для проверки, но не для немедленного удаления

- `@google/genai`: указан в dependencies, прямых импортов в просмотренных исходниках не найдено.
- `motion`: указан в dependencies, прямых импортов в просмотренных исходниках не найдено.
- `autoprefixer`: указан в devDependencies, прямого использования в просмотренных конфигурациях не найдено; Tailwind v4 / `@tailwindcss/vite` может обходиться без него, но это нужно доказать сборкой и конфигурацией.

В `server.ts` есть `await import('vite')` для dev-server path — это ожидаемый dynamic import, не считать лишней зависимостью. Поиск `motion` в AdminControlView дал false positive из-за `handleConfirmCsvImport`.

GitHub code search возвращал `total_count: 0` с `incomplete_results: true`, поэтому его нельзя использовать как доказательство отсутствия использования пакетов.

## 6. Проверенные файлы и области

Прочитаны и/или проверены:
- `package.json`, `.github/workflows/ci.yml`, `vite.config.ts`;
- `index.html`, `metadata.json`, `.env.example`, `.gitignore`;
- `src/index.css`, `src/App.tsx`, `src/api.ts`;
- основные компоненты AdminControlView, AuditView, AuthGate, CatalogView, Modals, ReservesView, Sidebar, TransfersView;
- `server.ts`, `server/store.ts`, `server/legacyImport.ts`, `server/db.ts`.

## 7. Архитектурные наблюдения

### Snapshot и ledger

- `getSnapshot()` в `server/store.ts` загружает все строки `ledger`.
- Клиент использует `snapshot.ledger.length` и передаёт `snapshot.ledger` в `AuditView`.
- `/api/ledger` уже поддерживает серверную пагинацию.
- Удаление ledger из snapshot требует согласованных изменений API, UI, типов и тестов.
- Существующий тест проверяет, что `getSnapshot()` возвращает более 600 ledger записей. При изменении контракта эту проверку следует перенести на пагинацию `/api/ledger`, а snapshot тестировать на отсутствие полного массива.
- В snapshot есть также `transfers` и `reservations`; рост этих массивов нужно измерить.
- Не считать `COUNT(*)` автоматически O(1).

### UI и API

- В `AdminControlView.tsx` и `AuditView.tsx` уже есть debounce около 180 мс. Не добавлять ещё один.
- Флаг `cancelled` предотвращает устаревшие UI updates, но не отменяет HTTP-запрос. Возможное улучшение — `AbortController` / `AbortSignal` через `src/api.ts`.
- В `CatalogView.tsx` есть повторные `.find()` при построении дерева; проверить, даст ли `Map` выигрыш.
- В `CatalogView.tsx` проверить очистку таймера копирования SKU при повторном запуске и unmount.
- В `App.tsx` несколько toast timeout могут перекрываться: старый таймер способен скрыть более новое уведомление.
- В `src/api.ts` повторяется CSV download логика; рефакторинг должен сохранить endpoint, filename, параметры и обработку ошибок.
- Преобразование строк БД в Product дублируется в `assembleProducts()` и `queryProductsPaginated()` в `server/store.ts`.

### SQLite и сервер

- Есть запросы к `reservations` по `product_id` и статусу; проверить индексы через `EXPLAIN QUERY PLAN` до добавления новых.
- В `sessions` нет отдельных индексов по `member_id` и `expires_at`, но очистка просроченных сессий запускается при создании сессии.
- `pin_hash` и `has_pin` имеют исторический контекст миграций; исторические миграции не удалять.
- Express compression middleware не обнаружен. Production reverse proxy может сжимать ответы; сначала проверить фактическое окружение.
- `server/legacyImport.ts` переносит `data/warehouse-db.json` в SQLite и не удаляет JSON — это резервная копия; не удалять.
- `server/db.ts` использует `DB_PATH`, WAL и migrations; без необходимости не менять.

### Bundle и структура

- Главные разделы в `App.tsx` подключены статическими импортами; code splitting может помочь уменьшить initial load.
- `server/store.ts` содержит около 3 183 строк и смешанную ответственность. Декомпозиция может улучшить сопровождаемость, но не гарантирует ускорение. Оставить на поздний этап.
- Не удалять исторические миграции и механизмы совместимости только ради упрощения.

## 8. Lockfile

На main lock-файла нет. Попытка создать его в изолированной среде не завершилась в отведённое время. Не создавать lockfile вручную и не переключать CI на `npm ci` без настоящего lockfile.

Контрольное окружение для воспроизведения: Node.js 22.23.5 / npm 10.9.9. После генерации lockfile обязательно проверить `npm ci`, lint, tests и build в CI.

## 9. Рекомендуемая последовательность

1. Продолжить статический аудит конфигурации и deployment/runtime без изменений кода.
2. Уточнить, нужны ли проекту AI Studio metadata и переменные `GEMINI_API_KEY` / `APP_URL`.
3. Проверить динамические ссылки и реальное использование PNG.
4. Проверить dependency graph и сценарии запуска для `@google/genai`, `motion`, `autoprefixer`.
5. Создать корректный `package-lock.json` через npm в согласованной среде.
6. Отдельным PR заменить `npm install` на `npm ci` после успешной проверки.
7. После этого делать небольшие измеряемые улучшения UI/API/SQLite, каждое отдельно.
8. Code splitting и декомпозицию крупных компонентов оставить на более поздние этапы.

## 10. Ограничения и правила безопасности

- Не менять main исходным кодом напрямую.
- Изменения кода делать отдельными ветками и PR.
- Сливать PR только после явного разрешения владельца.
- Не работать с production DB.
- Не удалять PNG, CSV, миграции, резервные копии или зависимости без проверки.
- Branch protection не включён: GitHub сообщил, что для private repository требуется GitHub Pro либо публичный репозиторий. Не делать проект публичным ради этой функции.

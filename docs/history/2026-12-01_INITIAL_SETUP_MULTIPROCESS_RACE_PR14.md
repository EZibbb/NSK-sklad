# Межпроцессная гонка первичной настройки — PR #14 (2026-12-01)

## Проблема

Предыдущая реализация выполняла `completeInitialSetup()` в SQLite-транзакции DEFERRED. При одновременном вызове из двух независимых Node.js-процессов, использующих один SQLite-файл в WAL-режиме, оба процесса могли прочитать состояние bootstrap, а затем конкурировать за upgrade read transaction в write transaction. В таком сценарии возникал риск `SQLITE_BUSY` и HTTP 500 вместо ожидаемого HTTP 409 для второго запроса.

## Исправление

PR #14 [fix: serialize initial setup across processes](https://github.com/EZibbb/NSK-sklad/pull/14) изменил завершение первичной настройки на `tx.immediate()`. SQLite получает write reservation до чтения состояния настройки; второй процесс ждёт освобождения блокировки, затем читает уже завершённое состояние и получает ожидаемый конфликт.

В тестовый набор добавлен отдельный HTTP worker `server/initial-setup-race-server.ts` и integration test с двумя независимыми Node-процессами на общей SQLite DB. Межпроцессный файловый барьер синхронизирует воспроизведение гонки без добавления production test hooks. Проверяется ровно один HTTP 200 и один HTTP 409, а также сохранение пароля руководителя.

## Проверки до merge

Владелец подтвердил в Codespaces на ветке `test/initial-setup-multiprocess-race`:

- 69 SQLite/store tests — успешно;
- HTTP auth integration tests, включая multi-process race — успешно;
- `npm run lint` / TypeScript check — успешно;
- `npm run build` — успешно.

Известное предупреждение Vite о `__dirname` в `vite.config.ts` осталось неблокирующим и не относится к PR.

GitHub Actions PR CI [run 46737260916](https://github.com/EZibbb/NSK-sklad/actions/runs/46737260916), run #136 — completed / success; typecheck, tests и build завершились успешно.

## Merge

После явного разрешения владельца PR #14 объединён методом Squash.

- Merge commit: `8cc817385e259ddbc0835ad3d3b150141606f8cf`
- PR: https://github.com/EZibbb/NSK-sklad/pull/14
- GitHub подтвердил `state=closed`, `merged=true` и указанный merge commit.

Отдельная проверка workflow runs непосредственно на merge commit вернула пустой список. Поэтому post-merge CI для merge commit в этом журнале **не отмечается как подтверждённый**. Успешный PR CI до merge подтверждён отдельно.

## Текущая точка

Исправление находится в `main`. Для Codespaces требуется безопасно перейти на актуальный `origin/main`, предварительно проверить текущую ветку, рабочее дерево и локальные commits; ранее замеченное состояние локального `main` как `ahead 5` нельзя сбрасывать или отправлять без анализа. После безопасного обновления можно повторить `npm test`, `npm run lint` и `npm run build` на merge commit.

До выбора hosting/proxy topology не менять `trust proxy`. До внешнего открытия приложения завершить initial setup контролируемо и проверить bootstrap state. Production deployment и production DB пока отсутствуют.

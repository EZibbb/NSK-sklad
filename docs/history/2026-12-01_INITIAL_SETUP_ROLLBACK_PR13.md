# Проверки rollback и persistence первичной настройки, PR #13 — 2026-12-01

PR #13 [test: cover initial setup rollback and persistence](https://github.com/EZibbb/NSK-sklad/pull/13) объединён в `main` методом Squash после явного подтверждения владельца.

- Merge commit: `727c92a941bb9ef6959d2c4ddbbdaa7460226de7`.
- Head commit перед merge: `eb4142f242286d654adc9c0ffc430bcdda7c45fe`.
- PR closed, `merged=true`; GitHub подтвердил успешное объединение.
- Изменён только `server/store.test.ts`; production-код и конфигурация не менялись.

## Что проверено

Добавлены три теста:
1. Невалидный пароль одного из сотрудников приводит к откату всей первичной настройки: пароль руководителя и пароль предыдущего сотрудника не сохраняются.
2. После rollback первичную настройку можно повторить успешно.
3. Завершённая настройка и учётные данные сохраняются после закрытия и повторного открытия SQLite.

Первоначальная версия проверки ошибочно ожидала HTTP 401 для входа руководителя при незавершённой настройке. Реальная логика корректно возвращает HTTP 409 до проверки пароля. Проверку заменили на прямое чтение безопасных DTO команды и assert `hasPassword=false` для затронутых аккаунтов.

## Проверки

Владелец подтвердил в Codespaces:
- `npm test` — 69 store/SQLite tests passed.
- HTTP auth integration tests — passed.
- `npm run lint` — passed.
- `npm run build` — passed.

GitHub Actions CI run [46731115350](https://github.com/EZibbb/NSK-sklad/actions/runs/46731115350) — completed / success.

Известное предупреждение Vite о `__dirname` осталось; оно не блокирует build.

## Следующий кандидат на проверку

HTTP test PR #12 отправляет два одновременных setup-запроса в один Node-процесс. Это не моделирует конкуренцию двух отдельных процессов, использующих общий SQLite-файл. В `completeInitialSetup` используется стандартная транзакция better-sqlite3 (DEFERRED по умолчанию). При нескольких процессах и WAL стоит проверить реальный межпроцессный сценарий: возможен конфликт при повышении read transaction до write transaction, а не аккуратный HTTP 409 для второго запроса.

Это пока гипотеза, а не подтверждённый дефект. Следующий изолированный этап — добавить воспроизводимый multi-process integration test; только по его результату решать, нужен ли `.immediate()` для транзакции. Production-код в PR #13 не менялся.


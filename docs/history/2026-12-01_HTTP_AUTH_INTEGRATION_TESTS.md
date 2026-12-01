# HTTP integration tests авторизации — 2026-12-01

## Итог

Создан изолированный HTTP integration test harness для проверки базовых маршрутов аутентификации и авторизации. Изменения прошли локальные проверки владельца и GitHub Actions CI, затем PR #6 был объединён в `main`.

- PR: https://github.com/EZibbb/NSK-sklad/pull/6
- Branch: `test/auth-http-integration`
- Squash merge commit: `dbe44fc0e37f0e3d64bb77f9d241b5859eb1d1a0`
- CI run: https://github.com/EZibbb/NSK-sklad/actions/runs/46658014234
- CI check: `Typecheck, tests and build` — success
- Локально: 64 store tests passed; 13 HTTP assertions passed; `npm run lint` — success.

## Что добавлено

1. `OPTICSTOCK_API_ONLY=1` — специальный режим запуска сервера для HTTP integration tests. В этом режиме пропускается Vite/static middleware. Обычный запуск приложения не меняется.
2. `server/auth.integration.test.ts` — тест запускает сервер отдельным процессом с отдельной временной SQLite DB в системной временной директории; после завершения процесс останавливается, временная директория удаляется.
3. `npm test` теперь запускает прежний `server/store.test.ts` и новый HTTP suite.

## Покрытые HTTP сценарии

- Неавторизованный запрос к защищённому API получает 401.
- Первичная настройка проходит один раз; повторная попытка получает 409.
- Менеджер успешно входит с синтетическими тестовыми credentials.
- Авторизованный менеджер может прочитать team DTO.
- Менеджеру запрещены privileged ledger actors и audit export (403).
- Менеджеру запрещено изменять FX settings (403).
- Cookie-auth unsafe request без `X-Requested-With` блокируется (403); с маркером запрос проходит CSRF guard и доходит до route validation (400).
- Администратор может изменить FX settings.
- Logout отзывает сессию; повторный защищённый запрос с прежним token получает 401.

Всего suite сообщает 13 assertions passed. Тестовые пароли синтетические; реальные пароли, рабочая БД, production cookies/tokens не используются.

## Что ещё не покрыто

Этот набор не следует считать полным auth security suite. Отдельно остаются:
- concurrent setup race;
- неверный пароль, одинаковые ошибки для неизвестного/неактивного аккаунта и неверного пароля;
- disabled member и немедленное применение role change к уже существующей сессии;
- cookie logout отдельно от Bearer logout;
- неправильный/mismatched Origin и Bearer CSRF behavior;
- rate limit boundary (10/11), окно сброса и защита от high-cardinality ключей;
- нагрузочные, браузерные и production tests.

Статические замечания из auth audit остаются актуальными: минимальная длина пароля 4 символа; login limiter хранит IP+login counters в глобальном Map без общего сбора истёкших ключей, а ключ на основе IP + произвольного login/memberId не обеспечивает самостоятельный IP-level limit. Это hardening risks для рассмотрения до публичного deployment, а не подтверждённая эксплуатация.

## Решение и следующий шаг

PR #6 объединён только после явного согласия владельца. Следующий этап аудита — расширить HTTP тесты на оставшиеся сценарии (в первую очередь role/session lifecycle, invalid login, CSRF Origin и rate limiter), а затем отдельно рассмотреть hardening limiter и password policy. Любые изменения поведения приложения — через отдельную ветку, PR, CI и согласие владельца.

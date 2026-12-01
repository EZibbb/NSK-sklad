# Аудит Express trust proxy и client IP

**Дата:** 2026-12-01  
**Репозиторий:** `EZibbb/NSK-sklad`  
**Проверенная ветка:** `main` после merge PR #10

## Проверенные места

- `server.ts`: `app.set('trust proxy', 1)`.
- `server.ts`: login route использует `req.ip ?? 'unknown'` для IP-level и account/IP rate-limit keys.
- По совпадениям в проверенном файле других security-sensitive потребителей `req.ip` или `X-Forwarded-For` не обнаружено.
- `server/auth.integration.test.ts`: HTTP test helper ходит к `127.0.0.1`, не отправляет `X-Forwarded-For`; rate-limit tests не проверяют подмену forwarded header.

## Вывод

Числовая настройка `trust proxy = 1` безопасна только при гарантированной топологии: Express получает запросы ровно через один доверенный proxy hop, proxy корректно очищает/перезаписывает X-Forwarded-For, а origin недоступен в обход ingress. При прямом доступе или при сохранении недоверенного клиентского X-Forwarded-For клиент может повлиять на значение `req.ip`. При переменном числе hops фиксированное число также может давать неверную идентификацию клиента.

Это конфигурационный риск, зависящий от deployment topology, а не подтверждённая эксплуатация. Приложение пока не размещено; production proxy topology отсутствует.

## Рекомендация

Не менять настройку вслепую до выбора hosting. Для direct/local режима Express default `trust proxy = false` не доверяет forwarded headers. Для production следует доверять точным proxy IP/subnets, либо использовать фиксированное число hops только после подтверждения цепочки; ingress должен overwrite/sanitize X-Forwarded-For, а доступ к origin должен быть закрыт в обход ingress.

После выбора платформы добавить integration coverage:
1. direct request с поддельным X-Forwarded-For не меняет client IP;
2. запрос через доверенный proxy извлекает исходный IP корректно;
3. недоверенный дополнительный hop не может подменить адрес;
4. origin нельзя обойти напрямую.

## Статус

Код не менялся. Finding записан как обязательная проверка перед публичным deployment. Следующий крупный шаг — выбор hosting topology; параллельно можно продолжать независимый review password policy и initial setup.

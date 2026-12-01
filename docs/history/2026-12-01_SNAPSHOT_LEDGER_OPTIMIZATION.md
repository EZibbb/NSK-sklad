# Удаление полного ledger из initial snapshot — 2026-12-01

## Предпосылки

В двух runtime-диагностических прогонах использовалась синтетическая SQLite `:memory:` база с 80 000 записей ledger. Во втором прогоне получены ориентиры:
- raw SQL-read 80 000 строк: медиана 251,044 ms;
- mapping в объекты: 25,879 ms;
- `JSON.stringify`: 154,748 ms;
- JSON-массив ledger: 27,22 MiB.

Это не production и не end-to-end HTTP измерение, но достаточно, чтобы проверить архитектурную гипотезу: начальный snapshot не должен повторно загружать журнал, для которого уже существует отдельная серверная пагинация.

## Проверка потребителей и контракта

Проверены `server/store.ts`, `server.ts`, `shared/types.ts`, `src/api.ts`, `src/App.tsx`, `src/components/AuditView.tsx`, `src/components/Sidebar.tsx` и тесты.

Найденные зависимости:
- App использовал `snapshot.ledger.length` для счётчика журнала в боковой панели.
- App передавал весь массив в AuditView.
- AuditView использовал длину и первую запись для ключа обновления запросов, длину — как fallback общего количества и в подписи «Все операции».
- `/api/state` для не-администраторов дополнительно копировал весь массив ledger ради удаления `impersonatedBy`.
- Тесты проверяли, что история не обрезается на 500 записей, и анализировали ledger из snapshot.

Критичные моменты:
- `GET /api/ledger` уже возвращает постраничный `PaginatedResult<LedgerEntry>`.
- Сервер передаёт `includeImpersonatedBy: isAdmin`; `queryLedgerPaginated()` удаляет `impersonatedBy` из строк для не-администраторов.
- История остаётся в SQLite без ограничения на хранение.
- Sidebar может получать точное количество через scalar `ledgerCount`.
- В AuditView ключ обновления может опираться на `ledgerCount`, поскольку журнал append-only и новые операции добавляют записи.

## Предложенное изменение в PR #5

Ветка: `perf/omit-ledger-from-state-snapshot`.

PR: https://github.com/EZibbb/NSK-sklad/pull/5

Изменены 6 файлов:
1. `server/store.ts`: вместо полного SELECT и mapping ledger в `getSnapshot()` выполняется только `SELECT COUNT(*)`.
2. `shared/types.ts`: в `WarehouseStateSnapshot` добавлено `ledgerCount: number`, массив `ledger` убран.
3. `server.ts`: `/api/state` больше не проходит по всем строкам ledger для редактирования ответа.
4. `src/App.tsx`: sidebar count и AuditView используют `snapshot.ledgerCount`.
5. `src/components/AuditView.tsx`: строки журнала загружаются только через `api.getLedgerPage()`; общий счётчик используется для подписи и обновления зависимых запросов.
6. `server/store.test.ts`: проверяется, что snapshot не содержит массива ledger, `ledgerCount` совпадает с полным количеством, а записи доступны через пагинацию; тест событий складов тоже переведён на paginated query.

## Проверки CI

- Первый CI run [46645808865](https://github.com/EZibbb/NSK-sklad/actions/runs/46645808865) завершился ошибкой TypeScript: оставшаяся подпись фильтра в AuditView обращалась к удалённой переменной `ledger`.
- Ошибка исправлена в том же PR: подпись использует `ledgerCount`.
- Повторный CI run [46645900534](https://github.com/EZibbb/NSK-sklad/actions/runs/46645900534) завершился успешно: TypeScript check, tests и production build — success.
- Финальный head commit PR: `16e6693c717047373007836768fa4caf33bc18a3`.

## Статус и ограничения

PR #5 слит 2026-12-01 через Squash merge по явному разрешению владельца. Merge commit в `main`: `8ac7cf13d6092b427601078080eb625ba0c1a546`. Изменения теперь находятся в `main`.

После merge нужно проверить приложение в Codespaces: вход, sidebar count, AuditView (администратор и обычная роль), фильтры/пагинацию и отсутствие утечки `impersonatedBy`. CI PR прошёл; post-merge CI run `46646384923` на момент фиксации поставлен в очередь. CI проверяет типы, store tests и build, но не является браузерным E2E тестом.

Не утверждается, что production latency улучшилась на конкретное число миллисекунд: приложение не развёрнуто, production-БД и HTTP/browser benchmark отсутствуют. Ожидаемое улучшение — удаление чтения, mapping и сериализации полного ledger из initial `/api/state` payload; точный итоговый размер всего snapshot отдельно не измерялся.

## Следующий шаг

Получить решение владельца по PR #5. Не выполнять merge автоматически. После согласования и merge — провести функциональную проверку в Codespaces и зафиксировать результат.

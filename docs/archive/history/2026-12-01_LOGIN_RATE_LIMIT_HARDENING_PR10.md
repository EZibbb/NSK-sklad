# Усиление login rate limiter — PR #10

**Дата:** 2026-12-01  
**PR:** [#10 — security: harden login rate limiting](https://github.com/EZibbb/NSK-sklad/pull/10)  
**Ветка:** `security/harden-login-rate-limit`  
**Merge commit:** `4d09dc0e0ba3fdf1f67da33a9a41d46f28615d22`

## Причина

Предыдущий limiter ограничивал неудачные попытки по ключу IP + предоставленный login/memberId. Смена идентификатора позволяла создавать отдельные buckets с одного IP. Счётчики хранились в глобальном in-memory Map, что означало сброс при перезапуске, отсутствие координации между несколькими экземплярами и риск роста числа ключей.

## Изменение

PR #10 усиливает ограничение попыток входа, добавляя независимый IP-level контроль к account/IP контролю и ограничивая/очищая in-memory состояние. Подробности реализации и точные границы следует сверять с кодом PR, а не выводить из краткого описания.

## Проверки владельца

Владелец выполнил на PR branch в Codespaces:

- 64 SQLite/store tests — passed;
- HTTP auth integration tests — passed;
- `npm run lint` / `tsc --noEmit` — passed;
- `npm run build` — passed, 1 670 modules; JS 399.80 kB (gzip 104.40 kB).

Известное предупреждение Vite о `__dirname` осталось без изменений и не остановило сборку.

## Merge и CI

После явного подтверждения владельца PR #10 объединён Squash merge. GitHub подтвердил `merged=true`, commit `4d09dc0e0ba3fdf1f67da33a9a41d46f28615d22`.

Доступный lookup post-merge workflow runs и combined status вернул пустые результаты. Поэтому post-merge CI не обозначается как подтверждённый. Локальные проверки владельца и PR CI до merge прошли.

## Остаточные ограничения и следующие шаги

- Limiter остаётся in-memory: нет координации между несколькими экземплярами и состояние сбрасывается при рестарте.
- Отдельно проверить `trust proxy` и реальную топологию reverse proxy до deployment; нельзя считать client IP корректным без этой проверки.
- Для горизонтального масштабирования выбрать shared backend для rate limit state.
- Продолжить review password policy, initial setup, persistent storage и backup/restore до публичного запуска.

# HTTP CSRF и login rate-limit tests — PR #8

**Дата:** 2026-12-01  
**Репозиторий:** `EZibbb/NSK-sklad`  
**PR:** [#8 — test: cover CSRF origin and login rate limiting](https://github.com/EZibbb/NSK-sklad/pull/8)  
**Ветка:** `test/auth-csrf-rate-limit-http`  
**Head commit:** `9ac2763173e1644d89c05c71aa434455135f4b66`  
**Squash merge commit:** `dd5c67cdeff40d2d6d411a2f51384556039576dc`

## Состав изменения

Изменён только `server/auth.integration.test.ts` (+87/-2). Production-код не менялся.

Добавлены HTTP integration checks:

- Cookie-authenticated GET не требует CSRF marker.
- Cookie-authenticated unsafe request с совпадающим Origin и marker проходит CSRF guard и доходит до route validation.
- Чужой Origin отклоняется с 403.
- Cookie logout без marker отклоняется с 403.
- Неизвестный аккаунт и неверный пароль существующего аккаунта возвращают одинаковый публичный ответ.
- Для одного IP+account key десять неудачных попыток получают 401, следующая — 429.
- Разные переданные клиентом идентификаторы создают отдельные rate-limit buckets с одного IP; тест фиксирует текущее ограничение.
- Успешный вход до достижения лимита сбрасывает счётчик ошибок.

Тесты используют отдельный процесс сервера, временную SQLite DB и синтетические credentials.

## Проверки

Владелец выполнил в Codespaces на актуальном head PR:

- `npm test`: все 64 store/SQLite tests пройдены.
- HTTP auth integration suite: 67 assertions passed.
- `npm run lint` (`tsc --noEmit`): успешно.
- GitHub Actions CI для head commit: [run 46665099681](https://github.com/EZibbb/NSK-sklad/actions/runs/46665099681) — completed / success.

## Merge

После успешных локальных проверок и CI владелец явно разрешил слияние. PR #8 объединён методом Squash.

- Merge commit: `dd5c67cdeff40d2d6d411a2f51384556039576dc`.
- GitHub подтвердил `merged: true`; PR закрыт как merged.
- Post-merge push CI на момент создания этого отчёта отдельно ещё не подтверждён.

## Ограничения и дальнейшие действия

PR фиксирует поведение существующего rate limiter, но не исправляет его ограничения. Разные caller-supplied account identifiers могут создавать отдельные buckets с одного IP; limiter остаётся in-memory и не распределённым. Это hardening concern, а не утверждение о доказанной эксплуатации.

До публичного deployment отдельно рассмотреть bounded/shared rate limiter с IP-level и account-level controls, очистку/ограничение cardinality, а также корректность `trust proxy` для выбранной инфраструктуры. Любое изменение production-кода — отдельная ветка, PR, CI и явное разрешение владельца.

## Статус

PR #8 завершён и слит. Следующий этап аудита — продуктовые решения по account metadata/bootstrap UX и отдельный план auth hardening до deployment.

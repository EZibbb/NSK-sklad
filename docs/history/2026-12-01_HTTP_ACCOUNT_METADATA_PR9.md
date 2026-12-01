# HTTP account metadata hardening — PR #9

**Дата:** 2026-12-01  
**Репозиторий:** `EZibbb/NSK-sklad`  
**PR:** [#9 — security: minimize exposed account metadata](https://github.com/EZibbb/NSK-sklad/pull/9)  
**Ветка:** `security/minimize-account-metadata`  
**Merge commit:** `649d3555a4fbb609f837dd9156ce5f2229e7d724`  
**Метод:** Squash merge, выполнен после явного подтверждения владельца.

## Цель

Сохранить удобный UX выбора профиля на экране входа и переключения профиля в приложении, но прекратить избыточную выдачу логинов, ролей, должностей и сведений о наличии пароля через публичные и доступные обычным пользователям API.

## Изменения

- `GET /api/auth/bootstrap`: публичные `accounts` теперь содержат только `id` и `name`.
- Initial setup получает отдельный `setupAccounts` с `id/name` только для активных не-admin аккаунтов; список выдаётся только если `needsInitialSetup=true`.
- `GET /api/state`: полный `teamMembers` включается только если у текущей роли есть `canManageTeam`. Остальные роли получают минимальный `accountOptions` для переключателя и пустой `teamMembers`.
- `GET /api/team`: добавлен `requirePermission('canManageTeam')`.
- Экран входа и account switcher показывают только имя; логин, роль, title и hasPassword из public hints удалены из интерфейса.
- Переключение профиля по-прежнему требует пароль целевого аккаунта; ручной ввод логина не удалён. Администратор сохраняет полный каталог для управления командой.

## Тесты и проверки

В `server/auth.integration.test.ts` добавлены проверки:
- публичные bootstrap hints имеют ровно ключи `id` и `name`;
- initial setup hints не включают администратора;
- manager получает 403 на `GET /api/team`;
- manager snapshot не содержит полный team directory и использует минимальные accountOptions;
- admin сохраняет доступ к полному `/api/team` и `teamMembers` в snapshot.

**Проверки владельца в Codespaces:**
- 64 SQLite/store tests — passed;
- HTTP auth integration suite — passed;
- `npm run lint` — passed;
- `npm run build` — passed (Vite сообщил ранее известное предупреждение о `__dirname`, сборка успешна).

**GitHub Actions PR CI:** [run 46668144073](https://github.com/EZibbb/NSK-sklad/actions/runs/46668144073) — success.

**Post-merge CI:** на момент создания отчёта GitHub workflow lookup не вернул run для merge commit; статус оставлен неподтверждённым, не предполагается успешным.

## Результат

Избыточная выдача account metadata минимизирована без удаления выбора профиля. Credentials, пароли и их хеши не выдавались до изменения; PR не меняет механизм парольной аутентификации и не затрагивает production deployment/DB.

## Оставшиеся вопросы

- Укрепить login rate limiting: текущий in-memory limiter и buckets IP+account identifier требуют bounded/shared подхода, IP-level controls и проверки доверенной proxy topology.
- Согласовать более строгую password policy до публичного deployment.
- Завершить pre-deployment контроль initial setup endpoint.
- После merge обновить Codespaces на main и повторить локальные проверки; подтвердить post-merge CI.

# Защита однократной первичной настройки — PR #12

**Дата:** 2026-12-01  
**PR:** [#12 — test: verify one-time initial setup guard](https://github.com/EZibbb/NSK-sklad/pull/12)  
**Ветка:** `test/initial-setup-bootstrap-guard`  
**Head:** `319dbeb16b379476681140a25ee659ba8733f709`  
**Merge commit:** `c1ccf3a590110c2f2518ede990c56b5a32c20e8c`

## Объём

Изменён один файл — `server/auth.integration.test.ts`. PR тестовый: production-код и конфигурация не менялись.

Добавлены проверки:
- свежий bootstrap сообщает, что первичная настройка требуется;
- два одновременных запроса первичной настройки дают ровно один успешный ответ и один HTTP 409;
- после установки пароля администратора bootstrap сообщает, что настройка завершена, и больше не раскрывает hints для initial setup.

## Проверки

Владелец выполнил в Codespaces на ветке PR:
- `npm test`: 66 store/SQLite tests и HTTP auth integration suite — успешно;
- `npm run lint` / `tsc --noEmit` — успешно;
- `npm run build` — успешно.

Сборка показала известное предупреждение Vite о `__dirname` в `vite.config.ts`; build завершился успешно.

GitHub Actions PR CI: [run 46729377988](https://github.com/EZibbb/NSK-sklad/actions/runs/46729377988) — completed / success.

## Слияние

После явного подтверждения владельца PR #12 объединён методом Squash. GitHub вернул `merged=true`, сообщение `Pull Request successfully merged`; повторная проверка PR подтвердила закрытие и merged state.

## Вывод и ограничения

Тесты фиксируют конкурентную гарантию однократного bootstrap на HTTP/SQLite уровне. Это не означает, что первичную настройку можно безопасно оставить открытой в публично доступном приложении: до deployment всё равно требуется контролируемо задать пароль администратора и проверить завершённое состояние bootstrap.

Приложение по-прежнему не развёрнуто; hosting/proxy topology не выбрана. Настройку `trust proxy` не менять без подтверждения топологии.

**Действия владельца после merge: не требуются.**

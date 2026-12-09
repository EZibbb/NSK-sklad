# Политика паролей: реализация и merge PR #11

**Дата:** 2026-12-01  
**PR:** [#11 — security: require 8 characters for new passwords](https://github.com/EZibbb/NSK-sklad/pull/11)  
**Ветка:** `security/password-minimum-8`  
**Merge commit:** `c35a2514dc65c984d24941ac68578bafe6a8545d`

## Принятое решение

По согласованию с владельцем минимальная длина нового или изменяемого пароля установлена в 8 символов. Максимум — 128 символов. Длина считается по Unicode code points через `Array.from(password).length`.

- Существующие пароли короче 8 символов не блокируются при входе.
- Пробелы по краям не удаляются и остаются частью пароля.
- Поддерживаются passphrases и Unicode.
- Обязательные категории символов и периодическая смена не добавляются.
- Пароли продолжают хешироваться через существующий scrypt-механизм.

## Изменённые области

- `server/store.ts`: серверная проверка для установки/изменения пароля.
- `src/components/AuthGate.tsx`: первичная настройка аккаунтов и клиентские подсказки/валидация.
- `src/components/AdminControlView.tsx`: создание сотрудника и сброс пароля.
- `server/store.test.ts`: границы длины, Unicode и пробелы.
- `server/auth.integration.test.ts`: HTTP проверки коротких новых паролей, успешного создания/сброса с 8 символами и совместимости входа со старым коротким паролем.

## Проверки

GitHub Actions CI run #117 завершился успешно:
- TypeScript check;
- тесты;
- production build.

Владелец дополнительно выполнил в Codespaces на feature branch:
- `npm test`: 66 SQLite/store tests и HTTP auth integration tests passed;
- `npm run lint`: passed;
- `npm run build`: passed (Vite 8.4.0; 1 670 modules).

Сборка выдала известное предупреждение Vite о `__dirname` в `vite.config.ts`; оно не остановило сборку и не относится к PR #11.

## Слияние

После явного подтверждения владельца PR #11 объединён методом Squash. GitHub вернул `merged=true`; PR закрыт. Файл `server/store.ts` повторно прочитан из `main`, проверка 8–128 символов подтверждена.

## Текущие ограничения и дальнейшие задачи

- Минимум 8 — выбранный владельцем компромисс; это не заменяет MFA и другие меры при будущем публичном доступе.
- Проверка распространённых/скомпрометированных паролей (blocklist) в рамках PR #11 не реализована.
- Следующие security-аудиты: доверенная proxy topology/client IP, решение по MFA и blocklist, а также shared rate-limit storage при нескольких экземплярах.
- Необходимо отдельно аккуратно синхронизировать Codespaces: до feature-branch switch локальный `main` показывал `ahead 5`. Не выполнять force push/reset и не пытаться отправлять эти локальные коммиты без анализа.

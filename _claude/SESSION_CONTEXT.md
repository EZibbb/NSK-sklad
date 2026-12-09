# SESSION_CONTEXT — Контекст проекта NEXORA (OpticStock / NSK-sklad)
# @file: SESSION_CONTEXT
# Grep "@last" → последняя запись

---

## СТАТУС ПРОЕКТА

| Параметр | Значение |
|---|---|
| Этап | **Реализация, Wave 1** — shared platform, identity, ACL, sync, audit (roadmap Wave 0–8, см. `_claude/concept/05_roadmap.md`) |
| Активный пакет | **W1-P2 ACL / DATA ACCESS MATRIX** — AC-CR-ACL-001–012 / AT-084–095, статус IN_PROGRESS |
| Последний закрытый пакет | W1-P1 PLATFORM / RUNTIME + MIGRATION GATE — DONE_VERIFIED, PR #35 merged (`b2a694b`), post-merge CI #1363 SUCCESS |
| Рабочее имя | **NEXORA** (OpticStock / NSK-sklad) |
| Что за продукт | Складской учёт оптических трансиверов + коммерческие предложения (Москва / СПб / Ростов) |
| Первый клиент-пилот | TBD |
| Нормативное ТЗ | `docs/spec/NEXORA_MASTER_TECHNICAL_SPECIFICATION_v1.0_DRAFT.md` (DRAFT, не утверждено владельцем) |
| Knowledge graph | ⚪ не создан (опционально `/graphify`, см. `_OPTIONAL/`) |
| Закрытые решения | D000 (шаблон), D001 (миграция документов) |
| Следующий шаг | Продолжить W1-P2 по `_claude/tasks/active.md`; AT-131 — внутренний тест W1-P3 |
| Последняя сессия | Сессия 1 — перевод проекта на структуру CLAUDE_TEMPLATE |

> Полная хронология прежних шагов (3265 строк, §5.1–§5.95): `docs/archive/PROJECT_EXECUTION_STATE_FULL.md`. Открывать только за конкретной справкой через Grep.

---

## @last
Дата: 2026-12-09
Сессия: 1 — **миграция документации проекта на структуру CLAUDE_TEMPLATE**.

Что сделано:
  - Структура шаблона развёрнута в корне: `CLAUDE.md`, `_claude/`, `backups/`, `memory/`, `_OPTIONAL/`, `skills-lock.json`. Placeholders заменены.
  - Старые документы перенесены (git mv, без удаления): `docs/history/*` → `docs/archive/history/`; `PROJECT_EXECUTION_STATE.md` → `docs/archive/PROJECT_EXECUTION_STATE_FULL.md`; `PROJECT_WORK_PROTOCOL.md` → `docs/archive/PROJECT_WORK_PROTOCOL_OLD.md`.
  - Рабочие документы собраны в `docs/spec/` (Master Spec, audit report, baseline CSV, правила остатков NSCom, MVP status + 15 спецификаций).
  - Заведены `_claude/concept/` (overview, roadmap, tech stack), `tasks/active.md` (Wave 1–8), `decisions.md` (D001).
  - Относительные ссылки в markdown исправлены скриптом.

Открытые / следующие шаги:
  - Владелец проверяет ветку `restructure/claude-template` и мерджит в `main`.
  - Продолжить W1-P2 (ACL / data access matrix).
  - `memory/MEMORY_TEMPLATE.md` — 9 правил: перенести в auto-memory Claude Code (шаг 3 bootstrap не выполнялся — вне репозитория).

---

## LOG — дневник сессии (правило D005)

> Сюда фиксирую события **по ходу** сессии, не в конце. Каждая запись — короткая строка + ссылка на файл/решение.

### Сессия 1 — 2026-12-09

- [2026-12-09 10:58] Задача владельца: переформатировать весь проект по шаблону, лишнее убрать из рабочей структуры (не удаляя).
- [2026-12-09 11:02] Решения владельца: архив вместо удаления; структура в корень; журналы сократить, полный — в архив. → D001.
- [2026-12-09 11:03] Создана ветка `restructure/claude-template`, выполнены git mv, bootstrap-замены.

---

## АРХИВ ПРЕДЫДУЩИХ @last

> При начале новой сессии — переименовать `## @last` в `## @prev_last_YYYY-MM-DD` и записать новый `## @last` сверху.

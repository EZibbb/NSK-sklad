# CLAUDE_TEMPLATE — Эталон рабочей среды Claude Code

> **Назначение:** готовая папка с настроенным Claude Code. При старте нового проекта — копируешь, открываешь, говоришь Claude «начинаем» — он сам всё настроит.

---

## Как использовать (2 шага)

### Шаг 1. Скопировать папку под новый проект

```powershell
Copy-Item -Path "C:\Users\Cax1a\Desktop\CLAUDE_TEMPLATE" `
          -Destination "C:\Users\Cax1a\Desktop\<ИМЯ_ПРОЕКТА>" -Recurse
```

### Шаг 2. Открыть в Claude Code и сказать «начинаем»

```powershell
cd "C:\Users\Cax1a\Desktop\<ИМЯ_ПРОЕКТА>"
claude
```

В чате:
> «Привет, начинаем новый проект.»

**Что произойдёт автоматически:**
- Claude увидит блок `<!-- BOOTSTRAP-CHECK -->` в `CLAUDE.md` и прочитает `_BOOTSTRAP.md`
- Задаст 3 вопроса: имя проекта / описание продукта / как тебя зовут
- Сделает Find&Replace placeholders по всем файлам (CLAUDE.md, INSTRUCTIONS, SESSION_CONTEXT, и т.д.)
- Перенесёт 9 правил из `memory/MEMORY_TEMPLATE.md` в твою auto-memory нового проекта
- Создаст junction `.claude/skills` → `~/.claude/skills/` для загрузки 46 скиллов
- Обновит `SESSION_CONTEXT.md` под сессию 1
- Удалит `_BOOTSTRAP.md`, `_TEMPLATE_README.md`, `memory/MEMORY_TEMPLATE.md`, BOOTSTRAP-блок из CLAUDE.md

После этого Claude скажет «готов, расскажи про продукт» — и ты начинаешь Этап 1 (концепция).

**Всё это занимает 1-2 минуты разговора.**

---

## Что внутри шаблона

| Папка/файл | Что |
|---|---|
| `CLAUDE.md` | Главный маршрутизатор (читается первым). С placeholders |
| `_BOOTSTRAP.md` | Инструкция для Claude в первой сессии (как настроить проект). Удалится после bootstrap |
| `_claude/` | Мозг проекта (INSTRUCTIONS, WORKFLOW, NAV_INDEX, SESSION_CONTEXT, SKILL_MAP, DOCS_MAP, tasks/, research/, concept/) |
| `.claude/` | Настройки Claude Code (hooks для graphify integration + permissions allowlist) |
| `memory/MEMORY_TEMPLATE.md` | 9 наработанных feedback-правил для переноса в auto-memory |
| `.vscode/settings.json` | Workspace настройки VSCode (utf-8, exclude folders) |
| `backups/decisions/README.md` | Инструкция «куда складывать снапшоты» |
| `_OPTIONAL/husky-setup/` | Pre-commit hooks для web-проектов (применяется когда добавишь TS/JS) |
| `_OPTIONAL/graphify-enhancements/` | iOS-minimalist styling для graph.html (применяется после первого /graphify) |
| `skills-lock.json` | Зафиксированный список 46 скиллов |
| `.gitignore` / `.graphifyignore` | Generic исключения |

---

## Обновление эталона

> Когда в активном проекте появляется новое правило, hook или паттерн — синхронизируй сюда. Эталон работает только если ты его обновляешь.

**Что синхронизировать:**
- Новое feedback-правило в memory → добавить в `MEMORY_TEMPLATE.md`
- Новый hook в `.claude/settings.json` → синхронизировать
- Новый скилл установлен → обновить `skills-lock.json` + `SKILL_MAP.md`
- Изменена методология (INSTRUCTIONS / WORKFLOW) → перенести правки

**Что НЕ синхронизировать:**
- Project-specific D-решения
- Mock-data конкретного проекта
- Concept-файлы из активного проекта

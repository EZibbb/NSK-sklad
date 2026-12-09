# _BOOTSTRAP.md — Инструкция для Claude в первой сессии

> **Кто это читает:** Claude (агент). Не пользователь.
>
> **Когда выполнять:** при старте сессии, если в `CLAUDE.md` или других файлах проекта присутствуют placeholders `[ИМЯ_ПРОЕКТА]`, `[ВЛАДЕЛЕЦ]`, `[ЧТО_ЗА_ПРОДУКТ]`, `[РАБОЧАЯ_ПАПКА]`, `[ДАТА_СТАРТА]` — значит проект развёрнут из CLAUDE_TEMPLATE и **bootstrap ещё не выполнен**.

---

## Триггер активации

В **самом начале первой сессии** проверь существует ли файл `_BOOTSTRAP.md` в корне проекта. Если да — запусти bootstrap-процедуру **ДО** любых других действий. Не отвечай на запрос пользователя про задачи, пока bootstrap не завершён.

Скажи пользователю:

> «Я вижу что проект развёрнут из CLAUDE_TEMPLATE и ещё не настроен под тебя. Сейчас задам 4 вопроса — после этого настрою все файлы автоматически за минуту. Готов?»

После «да» — переходи к Шагу 1.

---

## Шаг 1 — Собрать 4 параметра проекта

Используй **AskUserQuestion** с 4 вопросами в одном round-trip (если поддерживается, иначе по одному).

### Вопрос 1 — Имя проекта

> «Как называется проект?» (рабочее имя; можно потом поменять)
> _Свободный ввод. Примеры: `УЛЕЙ`, `Aurora`, `Helix`, `MyProject`_

Сохрани как `[ИМЯ_ПРОЕКТА]`.

### Вопрос 2 — Описание продукта

> «Опиши продукт одной фразой» (что это, для кого)
> _Свободный ввод. Пример: `SaaS-платформа AI-команд для бизнеса`, `Мобильное приложение для трекинга привычек`_

Сохрани как `[ЧТО_ЗА_ПРОДУКТ]`.

### Вопрос 3 — Имя владельца

> «Как тебя зовут?» (как обращаться)
> _Свободный ввод. Пример: `Евгений`, `Алексей`_

Сохрани как `[ВЛАДЕЛЕЦ]`.

### Вопрос 4 — Рабочая папка

Автоматически возьми текущую `cwd` через Bash (`pwd` или `cd`). Не спрашивай у пользователя.

Сохрани как `[РАБОЧАЯ_ПАПКА]` (абсолютный путь).

### Вопрос 5 (silent) — Дата старта

Автоматически возьми сегодняшнюю дату в формате `YYYY-MM-DD`. Не спрашивай.

Сохрани как `[ДАТА_СТАРТА]`.

---

## Шаг 2 — Применить Find&Replace по всем target-файлам

Создай и выполни Python-скрипт inline через Bash:

```bash
python -c "
from pathlib import Path

PROJECT_NAME = '<значение из Шага 1>'
PRODUCT_DESC = '<значение из Шага 2>'
OWNER = '<значение из Шага 3>'
WORK_DIR = r'<значение из Шага 4>'
START_DATE = '<значение из Шага 5>'

# Word-form variants для русских падежей
REPLACEMENTS = [
    ('[ИМЯ_ПРОЕКТА]', PROJECT_NAME),
    ('[ЧТО_ЗА_ПРОДУКТ]', PRODUCT_DESC),
    ('[ВЛАДЕЛЬЦА]', OWNER + 'а'),  # родительный
    ('[ВЛАДЕЛЬЦУ]', OWNER + 'у'),  # дательный
    ('[ВЛАДЕЛЬЦЕМ]', OWNER + 'ем'),  # творительный
    ('[ВЛАДЕЛЕЦ]', OWNER),  # именительный
    ('[РАБОЧАЯ_ПАПКА]', WORK_DIR),
    ('[ДАТА_СТАРТА]', START_DATE),
]

# Targets — все .md и .json в этих папках
TARGETS = [
    Path('CLAUDE.md'),
    Path('_claude/INSTRUCTIONS.md'),
    Path('_claude/WORKFLOW.md'),
    Path('_claude/NAV_INDEX.md'),
    Path('_claude/SESSION_CONTEXT.md'),
    Path('_claude/SKILL_MAP.md'),
    Path('_claude/DOCS_MAP.md'),
    Path('_claude/tasks/README.md'),
    Path('_claude/tasks/active.md'),
    Path('_claude/tasks/done.md'),
    Path('_claude/research/decisions.md'),
    Path('_claude/research/inbox.md'),
    Path('backups/decisions/README.md'),
]

changed = 0
for f in TARGETS:
    if not f.exists():
        continue
    text = f.read_text(encoding='utf-8')
    orig = text
    for pat, repl in REPLACEMENTS:
        # Замечание: владельца сначала длинные формы, потом базовое имя
        text = text.replace(pat, repl)
    if text != orig:
        f.write_text(text, encoding='utf-8')
        changed += 1
        print(f'  patched: {f}')
print(f'Bootstrap: {changed} files patched')
"
```

⚠️ **Важно:** замени `<значение из Шага N>` на реальные значения через f-string или прямую вставку. Используй raw-strings `r'...'` для путей чтобы избежать проблем с backslash.

---

## Шаг 3 — Перенести правила из MEMORY_TEMPLATE в auto-memory

Прочитай `memory/MEMORY_TEMPLATE.md`. В нём 9 правил. Для **каждого правила**:

1. Создай файл в `~/.claude/projects/<sanitized-cwd>/memory/<slug>.md` с frontmatter:

```markdown
---
name: <name из шаблона>
description: <description в одну фразу>
metadata:
  type: feedback
---

<тело правила>
```

2. Добавь строку-указатель в `~/.claude/projects/<sanitized-cwd>/memory/MEMORY.md`:

```markdown
- [<человекочитаемое название>](<slug>.md) — <краткая суть>
```

После переноса всех 9 правил — **удали** `memory/MEMORY_TEMPLATE.md` из папки проекта (он своё отслужил).

---

## Шаг 4 — Создать junction для скиллов (Windows only)

Это **технический шаг** — без него Claude Code не увидит 46 скиллов из `skills-lock.json`.

```powershell
# Проверь не существует ли уже junction
if (-not (Test-Path ".claude/skills")) {
    New-Item -ItemType Junction -Path ".claude/skills" -Target "$env:USERPROFILE\.claude\skills"
    Write-Output "junction created"
} else {
    Write-Output "junction already exists"
}
```

Если PowerShell недоступен (Linux/macOS):
```bash
ln -sf ~/.claude/skills .claude/skills
```

---

## Шаг 5 — Обновить SESSION_CONTEXT.md под сессию 1

После Find&Replace `SESSION_CONTEXT.md` уже содержит реальные значения вместо placeholders. Но даты в LOG могут быть placeholder'ами — проверь и замени дату в строке:

```
- [ДАТА_СТАРТА HH:MM] Старт сессии — среда развёрнута из CLAUDE_TEMPLATE.
```

на сегодняшнюю дату-время.

---

## Шаг 6 — Очистить следы bootstrap

### 6a. Удалить блок BOOTSTRAP-CHECK из CLAUDE.md

В `CLAUDE.md` сразу после первой строки `# <имя_проекта> — <описание>` есть HTML-комментарий-блок:
```
<!-- BOOTSTRAP-CHECK ────────────────...
     ... много строк ...
─────...────── -->
```

Удали этот блок полностью (включая открывающий `<!--` и закрывающий `-->`). После удаления — в `CLAUDE.md` должно остаться обычное продолжение «> **Рабочее имя — ...**».

Через `Edit` или `Bash` (regex):
```bash
python -c "
import re
from pathlib import Path
p = Path('CLAUDE.md')
text = p.read_text(encoding='utf-8')
# Удалить блок целиком, включая trailing newlines
text = re.sub(r'<!-- BOOTSTRAP-CHECK.*?-->\n*', '', text, flags=re.DOTALL)
p.write_text(text, encoding='utf-8')
print('CLAUDE.md cleaned')
"
```

### 6b. Удалить bootstrap-файлы

```powershell
Remove-Item -Force _BOOTSTRAP.md
Remove-Item -Force _TEMPLATE_README.md
```

Эти файлы своё отслужили.

---

## Шаг 7 — Финальное сообщение пользователю

Скажи:

> «✅ Bootstrap выполнен. Что сделано:
>  - Замены placeholders в N файлах
>  - 9 правил перенесено в auto-memory
>  - Junction для скиллов настроен (или уже существовал)
>  - SESSION_CONTEXT.md инициализирован под сессию 1
>  - Bootstrap-файлы удалены
>
> Проект готов к работе. Расскажи про продукт — что хотим построить, для кого, что главное?»

После этого пользователь начнёт описывать концепцию — переходи в режим обсуждения по правилам из `_claude/INSTRUCTIONS.md`.

---

## ⚠️ Безопасность bootstrap

- НЕ запускай bootstrap если placeholders уже заменены (значит уже выполнен — повторно не нужно)
- НЕ удаляй `_BOOTSTRAP.md` / `_TEMPLATE_README.md` если Шаг 2 (Find&Replace) упал с ошибкой
- При ошибке любого шага — сообщи пользователю что упало и спроси: продолжить с того места / откатить / разбираться вручную
- Перед удалением `memory/MEMORY_TEMPLATE.md` — убедись что все 9 правил создались в auto-memory (`ls ~/.claude/projects/<cwd>/memory/`)

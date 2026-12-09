# 07 — Технологический стек
# @file: concept_tech_stack

| Слой | Технологии |
|---|---|
| UI | React 19, Vite, Tailwind 4, lucide-react (`src/`, `src/components/`) |
| Сервер | Node 22, Express 4, `server.ts`, бизнес-логика `server/store.ts` |
| БД | SQLite (`better-sqlite3`), схема и миграции `server/db.ts` |
| Общее | `shared/types.ts` |
| Тесты | `tsx server/*.test.ts` (`npm test`), Playwright e2e (`npm run test:e2e`), smoke `npm run test:production-start` |
| CI | `.github/workflows/ci.yml` |
| Команды | `npm run dev` · `npm run lint` (tsc) · `npm test` · `npm run build` |

Модель данных и API: `docs/spec/NEXORA_DATA_MODEL_DRAFT.md`, `docs/spec/NEXORA_API_CONTRACT_DRAFT.md`.

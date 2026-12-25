# prsk_x_reader (Project Sekai Character Chat)

Local LLM chat app for Project Sekai characters (25ji, Nightcord code members: Kanade, Mahuyu, Ena, Mizuki).
NestJS backend (`api/`) + LLM providers (Strata default, optional Ollama GPU) + minimal HTML/JS mock frontend (`mock/`).

## Topology

- `api/` — NestJS 10 backend (the real codebase; README is stock Nest starter, ignore it)
- `mock/` — test UI (chat + lore pages); talks to the nest container
- `compose.yml` — runs only the `nest` service (ollama service is fully commented out); needs external network `prsk_x_reader_network`
- `documents/memo/` — WSL/Docker GPU troubleshooting notes (nvidia-container-toolkit setup)
- `.env.api` — env file mounted into nest container
- Serena project root = repo root (`prsk_x_reader`, git main); working tree should stay clean.

## Backend layering (api/src)

- `lore/` — DB-managed domain data: `character` + `context` (TypeORM entities, CRUD controllers/services, migrations). `docs/` md files are initial-seed only (CharacterService.onModuleInit seeds when table empty); lore md files are NOT committed to the repo (DB/local-managed, see AGENTS.md).
- `core/` — `llm` (HTTP client + streaming), `conversation` (SQLite-persisted: conversations/messages tables, seq order, thinking stored for assistant), `prompt` (builds XML-structured system prompt), `sqlite` (better-sqlite3 data-source, migrations, db-backup), `auth` (API-key guard)
- `feature/` — `chat` (conversation-based chat), `story` (JSON Scene generation)
- Imports use `src/...` absolute paths (baseUrl=./ in api/tsconfig.json), not relative.

## LLM providers

- `LlmProvider` interface in `api/src/core/llm/providers/` with `OllamaProvider` (default :11434 /api/chat) and `StrataProvider` (OpenAI-compatible; default base URL `http://127.0.0.1:56061`, override via `STRATA_BASE_URL`); `LlmService` selects via `LLM_PROVIDER` env (default: strata). Both expose `chat` and `chatStream` (StreamCallback + AbortSignal for client disconnect).
- Story JSON parsing is defensive: code-fence / brace-candidate extraction, `isValidScene` check ({elements, characterIds}), else BadRequestException.

## Notes

- Persistence requires SQLite migrations: `yarn db:migration:run` (run inside container, see `mem:suggested_commands`)
- Jest resolves `src/...` imports via moduleNameMapper in api/package.json (fixed; old "5 suites fail" note is obsolete).

Deeper detail: `mem:tech_stack`, `mem:suggested_commands`, `mem:conventions`.
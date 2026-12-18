# prsk_x_reader (Project Sekai Character Chat)

Local LLM chat app for Project Sekai characters (25ji, Nightcord code members: Kanade, Mahuyu, Ena, Mizuki).
NestJS backend (`api/`) + Ollama (GPU) + minimal HTML/JS mock frontend (`mock/`).

## Topology

- `api/` — NestJS 10 backend (the real codebase; README is stock Nest starter, ignore it)
- `mock/` — single-page test UI; POSTs to `http://localhost:3000/chat/message`
- `compose.yml` — ollama (GPU, qwen3:8b pulled) + nest services on external network `prsk_x_reader_network`
- `documents/memo/` — WSL/Docker GPU troubleshooting notes (nvidia-container-toolkit setup)
- `.env.api` — env file mounted into nest container
- NOTE: Serena project root is the home dir `C:\Users\rin`, not a dedicated repo root — avoid recursive scans.

## Backend layering (api/src)

- `lore/` — static domain data: `character` (md prompt files in `docs/`, loaded via sync fs.readFileSync in service ctor), `context` (worldbuilding texts hardcoded in service)
- `core/` — `llm` (HTTP client), `conversation` (in-memory Map, no persistence — TODO), `prompt` (builds XML-structured system prompt)
- `feature/` — `chat` (conversation-based chat), `story` (JSON Scene generation)
- Imports use `src/...` absolute paths (baseUrl=./ in api/tsconfig.json), not relative.

## Known pitfalls (verify before trusting code paths)

- LLM access is provider-abstracted: `LlmProvider` interface in `api/src/core/llm/providers/` with `OllamaProvider` (:11434 /api/chat) and `StrataProvider` (:18500, OpenAI-compatible /v1/chat/completions, qwen4); `LlmService` selects via `LLM_PROVIDER` env (default: strata). Both return common `ChatResponse`.
- Pre-existing test issue: Jest cannot resolve `src/...` absolute imports (no moduleNameMapper); 5 suites fail regardless of changes.
- `StoryService.generate` does bare `JSON.parse` on LLM output — no error handling.
- Conversations are in-memory only; lost on restart, no size limit.

Deeper detail: `mem:tech_stack`, `mem:suggested_commands`, `mem:conventions`.
# Tech Stack

- Backend: NestJS 10 (platform-express), TypeScript 5, Node 22 (Docker: node:22.14-alpine, locale ja_JP.UTF-8)
- Package manager: Yarn (berry — `.yarn/`, `.yarnrc.yml`; Docker uses `yarn install --immutable`)
- LLM runtime: default provider is Strata (OpenAI-compatible); Ollama optional (its compose.yml service is commented out; when used: GPU via nvidia-container-toolkit on WSL2, OLLAMA_CONTEXT_LENGTH=65536, KV cache q4_0)
- Persistence: TypeORM + better-sqlite3 (SQLite; migrations in `api/src/core/sqlite/migrations`)
- tsconfig: strict ON (strict:true, strictNullChecks, noImplicitAny); target ES2021, commonjs
- Frontend mock: plain JS/HTML, no build step
- Tests: Jest + ts-jest (unit `*.spec.ts` under src, e2e under api/test)
- Lint/format: ESLint 8 + Prettier 3
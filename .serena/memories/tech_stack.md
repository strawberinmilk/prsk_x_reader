# Tech Stack

- Backend: NestJS 10 (platform-express), TypeScript 5, Node 22 (Docker: node:22.14-alpine, locale ja_JP.UTF-8)
- Package manager: Yarn (berry — `.yarn/`, `.yarnrc.yml`; Docker uses `yarn install --immutable`)
- LLM runtime: Ollama container (GPU via nvidia-container-toolkit on WSL2), model `qwen3:8b` pulled; OLLAMA_CONTEXT_LENGTH=65536, KV cache q4_0
- tsconfig: strict flags mostly OFF (strictNullChecks:false, noImplicitAny:false); target ES2021, commonjs
- Frontend mock: plain JS/HTML, no build step
- Tests: Jest + ts-jest (unit `*.spec.ts` under src, e2e under api/test)
- Lint/format: ESLint 8 + Prettier 3
# Task Completion

yarn runs inside the nest container (AGENTS.md), from the repo root:

1. `docker compose run nest yarn lint` (ESLint with --fix)
2. `docker compose run nest yarn format` (Prettier)
3. `docker compose run nest yarn build` (tsc via nest build — catches type errors; strict mode is ON)
4. `docker compose run nest yarn test` (Jest unit tests; *.spec.ts co-located with services; `src/...` imports resolve via moduleNameMapper)
5. `docker compose run nest yarn test:e2e` only if API surface changed
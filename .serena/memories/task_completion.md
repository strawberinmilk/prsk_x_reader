# Task Completion

From `api/`:

1. `yarn lint` (ESLint with --fix)
2. `yarn format` (Prettier)
3. `yarn build` (tsc via nest build — catches type errors; note strictness is loose)
4. `yarn test` (Jest unit tests; *.spec.ts co-located with services)
5. `yarn test:e2e` only if API surface changed
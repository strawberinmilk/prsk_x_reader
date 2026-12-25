# Suggested Commands

yarn commands must run INSIDE the nest container (AGENTS.md), from the repo root:

- Verify: `docker compose run nest yarn install --frozen-lockfile`
- Lint: `docker compose run nest yarn lint` (auto-fix) | Format: `docker compose run nest yarn format`
- Build: `docker compose run nest yarn build` (outputs dist/, prod start: `node dist/main`)
- Tests: `docker compose run nest yarn test` | coverage `... test:cov` | e2e `... test:e2e`
- DB migration: `docker compose run nest yarn db:migration:run` (also `db:migration:create`, `db:baseline`)
- Dev/stack: `docker compose up -d` from repo root — nest ONLY (:3000); needs external network `prsk_x_reader_network` to pre-exist. The ollama service in compose.yml is commented out; if an ollama container exists: `docker exec -it ollama ollama pull <model>`

Docker/GPU gotchas (see `documents/memo/qiita用メモ.md`): WSL Docker needs nvidia-container-toolkit + `sudo nvidia-ctk runtime configure --runtime=docker` before `--gpus all` works.
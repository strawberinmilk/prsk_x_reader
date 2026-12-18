# Suggested Commands

Run from `api/` unless noted:

- Dev server (watch): `yarn start:dev`
- Full stack: `docker compose up -d` from repo root (needs external network `prsk_x_reader_network` to pre-exist; ollama on :11434, nest on :3000)
- Pull model: `docker exec -it ollama ollama pull <model>`
- Tests: `yarn test` / coverage `yarn test:cov` / e2e `yarn test:e2e`
- Lint: `yarn lint` (auto-fix) | Format: `yarn format`
- Build: `yarn build` (outputs dist/, prod start: `node dist/main`)

Docker/GPU gotchas (see `documents/memo/qiita用メモ.md`): WSL Docker needs nvidia-container-toolkit + `sudo nvidia-ctk runtime configure --runtime=docker` before `--gpus all` works.
# AGENTS.md

- issue、プルリクエスト（タイトル・本文・コメント）、コミットメッセージは日本語で書く。
  GitHubの自動クローズ用キーワード（Closes #N）だけ英語のまま。
- プルリクエストはドラフトにせず、直接立てる。
- yarnコマンドはホストではなくコンテナ内で実行する:
  `docker compose run nest yarn ...`
  （検証は yarn install --frozen-lockfile / yarn test / yarn build）
- キャラクター設定などのloreファイルは公開リポジトリにコミットしない（DB/ローカル管理）。
- .envやシークレット、transcript.jsonを変更・コミットしない。
- 変更はissueのスコープ内に収める。テストが落ちたら正直に報告し、アサーションを弱めて通さない。
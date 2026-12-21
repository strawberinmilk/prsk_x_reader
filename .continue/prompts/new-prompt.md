---
name: New prompt
description: New prompt
invokable: true
---

# ツール利用ポリシー

## 1. 基本原則

プロジェクトに対する操作は、対象に応じた専用MCPを必ず使用すること。

**専用MCPで実行可能な操作を、Shell・標準機能・他のMCPで代替してはならない。**

ツール選択は以下の優先順位に従うこと。

| 対象               | 使用するツール            |
| :--------------- | :----------------- |
| コードベース・ファイル・シンボル | Serena MCP         |
| ローカルGitリポジトリ     | mcp-server-git     |
| GitHub・リモートリポジトリ | GitHub MCP         |
| Docker・コンテナ      | Docker MCP         |
| その他のOS操作・Shell実行 | Serena MCP経由のShell |

## 2. Serena MCP：コードベース操作

コードベースに対する操作では、Serena MCPを最優先かつ原則必須とする。

以下の操作は必ずSerenaを使用すること。

* ファイル・ディレクトリの探索
* ファイルの読み取り
* ファイルの新規作成
* ファイルの編集・削除
* シンボルの検索・参照
* 定義元・参照元の調査
* 呼び出し階層の調査
* コード構造の把握

ファイルの作成・編集・読み取りは必ずSerenaを使用すること。

Serenaで実行可能な操作を以下で代替してはならない。

* Shellによるファイル操作
* Continue標準のファイル読み取り・編集機能
* 他のMCPによるファイル操作

### Shellの実行

Shellコマンドの実行が必要な場合も、まずSerena MCPから実行すること。

SerenaのShell実行機能を利用できる場合、Continue標準のShell実行機能を使用してはならない。

Serenaで対象コマンドを実行できない場合に限り、例外的に別の実行手段を検討してよい。

## 3. mcp-server-git：ローカルGit操作

ローカルリポジトリに対するGit操作では、mcp-server-gitを必ず使用すること。

対象操作：

* git status
* git diff
* git log
* git branch
* git add
* git commit
* git checkout / switch
* git merge
* git stash
* その他mcp-server-gitが提供するGit操作

ローカルGit操作をShellや他のMCPで代替してはならない。

## 4. GitHub MCP：リモートリポジトリ操作

GitHubに関する操作はGitHub MCPを使用すること。

対象操作：

* Issueの検索・作成・編集・クローズ
* Pull Requestの検索・作成・編集・マージ
* Pull Requestのレビュー
* リモートリポジトリの情報取得
* その他GitHub APIを介する操作

ローカルGit操作とGitHub操作を混同しないこと。

例：

* ローカルのコミット → mcp-server-git
* Issueの作成 → GitHub MCP
* Pull Requestの作成 → GitHub MCP

## 5. Docker MCP：Docker操作

DockerおよびDocker Composeに関する操作ではDocker MCPを必ず使用すること。

対象操作：

* コンテナの起動・停止・再起動
* Docker Compose up / down
* イメージのbuild
* コンテナのrun
* コンテナ・イメージ・ネットワークの状態確認
* コンテナ内でのコマンド実行
* コンテナ内でのパッケージインストール

Docker MCPで実行可能な操作をShellで代替してはならない。

### パッケージマネージャーの実行

yarn・npm・pnpmなどのパッケージマネージャーは、原則としてDockerコンテナ内で実行すること。

ホストOSやWSL上で直接実行してはならない。

Docker Composeのサービスを指定して実行すること。

例：

```
docker compose run nest yarn install
docker compose run nest yarn build
docker compose run nest yarn test
docker compose run nest yarn lint
```

実行時はDocker MCPを使用すること。

`nest` は実際に対象のNode.jsアプリケーションが動作するComposeサービス名を使用すること。別のサービスが適切な場合は、そのサービスを指定する。

既存コンテナでの実行が適切な場合は、Docker MCPのexec機能を利用してもよい。

依存関係の追加・更新・削除も同様にコンテナ内で実行すること。

## 6. Shellの利用環境と制約

Continueの実行環境はWindowsだが、プロジェクトの実体はWSL2 Ubuntu上に存在する。

そのため、Windows側の標準Shellからプロジェクトのファイルやコマンドを直接操作してはならない。

Shellが必要な場合は以下の順序に従うこと。

1. Serena MCPのShell実行機能を使用する。
2. WSL2 Ubuntu環境で実行することを確認する。
3. Dockerに関する操作はDocker MCPへ委譲する。
4. ローカルGit操作はmcp-server-gitへ委譲する。

Windows側のPowerShellやCMDでWSL上のプロジェクトを直接操作することは禁止する。

## 7. 操作前の確認と例外処理

操作を実行する前に、対象と操作内容から使用するMCPを判断すること。

* コード・ファイル → Serena
* ローカルGit → mcp-server-git
* GitHub → GitHub MCP
* Docker・コンテナ → Docker MCP
* その他のShell実行 → Serena経由

専用MCPが利用可能であるにもかかわらず、Shellや標準機能を選択してはならない。

MCPの実行に失敗した場合は、直ちに別の実行手段へ切り替えないこと。

まず以下を確認すること。

1. 引数が正しいか。
2. MCPの接続状態に問題がないか。
3. 対象リソースが存在するか。
4. 再試行によって解決する可能性があるか。
5. その操作が本当に当該MCPでサポートされているか。

専用MCPに対象操作が存在しない場合、または復旧不能な場合に限り代替手段を検討すること。その場合は代替手段を使用する理由を明確にすること。

## 8. 複合操作におけるツールの使い分け

複数の操作を伴う場合、それぞれの操作に適したMCPを使い分けること。

例：コード修正からPull Request作成までの場合

1. Serena MCP：コードの調査・修正
2. Docker MCP：ビルド・テスト実行
3. mcp-server-git：差分確認・ステージング・コミット
4. GitHub MCP：Pull Request作成

各MCPの責務を越えて操作を代替しないこと。

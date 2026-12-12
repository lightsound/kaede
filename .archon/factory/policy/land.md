# マージ方針（kaede）

工場の点検が承認し、CI も通った変更は、次のすべてを満たすときに聞かずにマージしてよい。
1つでも満たさない、または確かめられないときは聞く。

- CI：最新のコミットで CI がすべて成功していて（必須のチェックは `ci`・`e2e`）、そのコミットが工場の点検で承認されたものと同じ。
- マージできる：main と衝突しない。
- 大きさ：1人で全体を読める大きさで、扱う関心事は1つ。目安は変更 500 行以下・30 ファイル以下・200KB 以下。
- 触ってはいけない場所（どれか1つでも変えたら聞く。旧工場の gate-policy.json の保護パスと、push を拒否していた AI 向け設定）：
  - CI とリポの設定（`.github/`）
  - 工場や Archon の設定（`.archon/`、`.factory/`）、Git フック（`.husky/`）
  - AI 向けの指示と設定（どの階層でも）：`AGENTS.md`、`CLAUDE.md`、`GEMINI.md`、`.claude/`、`.agents/`、`.cursor/`、`.gemini/`、`.codex/`、`.devin/`、`.cognition/`、`.windsurf/`、`.zed/`、`.mcp.json`、`opencode.json`、`opencode.jsonc`。旧工場はこれらを変えた変更を push すらしなかったので、ここを変える変更は必ず聞き、要約の先頭でそう言う
  - 依存とロックファイル（どの階層の `package.json` も、`bun.lock`・`package-lock.json`・`yarn.lock`・`*-lock.yaml`）
  - ビルドやツールの設定（`tsconfig*.json`、`vite.config.*`、`.fallowrc*`、`.importlint*`）
  - `scripts/`、`migrations/`、`src/auth/`、`src/billing/`
  - インフラとデプロイの状態（`infra/`、`.projects/`、`spacetime.json`）
  - SpacetimeDB のテーブル定義（`packages/server/src/tables.ts`）。本番のデータが入っているため
  - ツールの設定（`bunfig.toml`、`.node-version`、`.cursorignore`）、コメントの基準値（`comment-baseline.json`。数を増やす変更はラチェットを緩める）
- 元に戻せる：マージを取り消せば元どおりになる。
- 未解決が無い：工場の点検に、未回答の質問、意見の割れた指摘、確かめていない受け入れ条件が残っていない。

## マージの前

main に変更を合わせた状態で、そのルートで次を流し、通ったときだけマージする。
2つの変更がそれぞれ CI を通っていても、合わせると壊れることがあるため。
`factory-land-check.ts` は工場の共有ホームを汚さないよう、使い捨てのホームでコマンドを動かす（運用リポ shipry-archon-ops の `docs/factory-land-check.md`）。

`/opt/shipry-archon-ops/scripts/factory-land-check.ts -- bash -c 'bun install --frozen-lockfile && bun run lint && bun run test && bun run --filter @kaede/client build'`

## マージの仕方

squash でマージする。

## マージの後

main への push で走る `CI`（`ci`・`e2e` のあと `deploy` が本番へ出す）がすべて成功すること。
マージはそのまま本番への反映になる。`deploy` は Alchemy の状態を main へ書き戻すコミットを足す（`[skip ci]` 付き）。
マージの前のチェックは lint・テスト・クライアントのビルドで、e2e・モジュールの bindings が最新かの確認・fallow は流していない（SpacetimeDB の CLI やブラウザが要るため）。どれも CI の `ci`・`e2e` が見る。
失敗したら、その変更を直す作業を新しく起こす（取り消しは運用者が言ったときだけ）。

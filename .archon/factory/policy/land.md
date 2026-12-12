# マージ方針（kaede）

工場の点検が承認し、CI も通った変更は、次のすべてを満たすときに聞かずにマージしてよい。
1つでも満たさない、または確かめられないときは聞く。

- CI：最新のコミットで CI がすべて成功していて（必須のチェックは `ci`・`e2e`）、そのコミットが工場の点検で承認されたものと同じ。
- マージできる：main と衝突しない。
- 大きさ：1人で全体を読める大きさで、扱う関心事は1つ。目安は、ロックファイルを除いて変更 500 行以下・30 ファイル以下（工場が測る行数とファイル数で判断する）。
- 触ってはいけない場所（どれか1つでも変えたら聞く。旧工場の gate-policy.json の保護パスと、push を拒否していた AI 向け設定。名前は大文字・小文字を区別しない）：
  - CI とリポの設定（`.github/`）
  - 工場や Archon の設定（`.archon/`、`.factory/`）、Git フック（`.husky/`）
  - AI 向けの指示と設定（どの階層でも）：`AGENTS.md`、`AGENT.md`、`CLAUDE.md`、`GEMINI.md`、`.claude/`、`.agents/`、`.cursor/`、`.gemini/`、`.codex/`、`.devin/`、`.cognition/`、`.windsurf/`、`.zed/`、`.mcp.json`、`opencode.json`、`opencode.jsonc`。旧工場はこれらを変えた変更を push すらしなかったので、ここを変える変更は必ず聞き、要約の先頭でそう言う
  - 依存とロックファイル（どの階層でも）：`package.json`、`bun.lock`、`bun.lockb`、`package-lock.json`、`yarn.lock`、`*-lock.yaml`
  - ビルドやツールの設定（どの階層でも）：`tsconfig*.json`、`vite.config.*`。ルートの `.fallowrc*`、`.importlint*`
  - ルートの `scripts/`、`src/auth/`、`src/billing/`。どの階層でも `migrations/`
  - インフラとデプロイの状態（`infra/`、`.projects/`、`spacetime.json`）
  - 本番の SpacetimeDB モジュール（`packages/server/src/` の下のどのファイルでも。テーブル定義・接続と会員の受け入れ・reducer を含む）。マージがそのまま本番へのデプロイになり、本番のデータは取り消しても戻らないため、中身で判断せずフォルダで決める
  - 接続と会員の受け入れの規則の本体（`packages/shared/src/auth.ts`・`membership.ts`・`guard.ts`・`sendGate.ts`）
  - e2e の設定（`packages/e2e/playwright.config.ts`。必須のチェック `e2e` を設定で弱められるため）
  - ツールの設定（`bunfig.toml`、`.node-version`、`.cursorignore`）、コメントの基準値（`comment-baseline.json`。数を増やす変更はラチェットを緩める）
- 変更の中身（どれか1つでもあれば聞く。旧工場の機械チェックが保留や push 拒否にしていたもの）：
  - バイナリファイル、シンボリックリンク、サブモジュールの追加・変更
  - テストファイルの削除や改名
  - テストを弱める書き方（`.skip`・`.only`・`.todo`）、型チェックを黙らせる書き方（`@ts-ignore`・`@ts-nocheck`）、lint を黙らせる書き方（`eslint-disable`・`oxlint-disable`）を足す
  - 秘密情報（トークン・鍵・パスワード）や工場の内部の印（`*.ts.net` のホスト名、`[factory-intake:`）が入っている。これは聞くだけでなく、要約の先頭で伝える
- 元に戻せる：マージを取り消せば元どおりになる。
- 未解決が無い：工場の点検に、未回答の質問、意見の割れた指摘、確かめていない受け入れ条件が残っていない。

## マージの前

main に変更を合わせた状態で、そのルートで次の1行を流し、通ったときだけマージする。
2つの変更がそれぞれ CI を通っていても、合わせると壊れることがあるため。

`/opt/shipry-archon-ops/scripts/factory-land-check.ts -- bash -c 'bun install --frozen-lockfile && bun run lint && bun run test && bun run --filter @kaede/client build && bunx fallow dead-code && bunx fallow dupes'`

`/opt/shipry-archon-ops/scripts/factory-land-check.ts` は工場の VM に固定で置かれた検査の起動口で、合わせた木の外にあるが、この1行は書いたとおりそのまま使う（起動口を外したり、中のコマンドだけを抜き出したりしない）。起動口は工場の共有ホームを汚さないよう、使い捨てのホームでコマンドを動かす（運用リポ lightsound/shipry-archon-ops の `docs/factory-land-check.md`）。

## ホストの決まり（追いついていること）

このリポの main のルールは、PR が main に追いついていること（GitHub の「マージ前にブランチを最新にする」、strict）を求める。
マージを決める前に PR が main から何コミット遅れているかを読み（`archon forge pr.merge-state`）、1コミットでも遅れていれば、
衝突が無く CI が緑でもマージを試みず、`behind` で終える（land の指示にある「ホストが最新であることを求めていて、遅れている」にあたる）。
遅れたまま `merge` を選ぶと、GitHub がマージを断る（HTTP 405）。

## マージの仕方

squash でマージする。

## マージの後

main への push で、成功すべきチェックは `ci`・`e2e`・`deploy` の3つ（どれも CI ワークフローの job。`deploy` が本番へ出す）。
マージはそのまま本番への反映になる。`deploy` は Alchemy の状態を main へ書き戻すコミットを足す（`[skip ci]` 付き）ので、次の変更は毎回 main に追いつき直してから入る。
マージの前のチェックは lint・テスト・クライアントのビルド・fallow の使われないコードと重複で、e2e とモジュールの bindings が最新かの確認は流していない（SpacetimeDB の CLI やブラウザが要るため）。どちらも CI の `ci`・`e2e` が見る。
main のチェックが揺らぎで赤くなっても、工場は修理の変更しかマージしなくなる。揺らぎと分かったら報告し、チェックを流し直すかは運用者が決める。
失敗が変更のせいなら、その変更を直す作業を新しく起こす（取り消しは運用者が言ったときだけ）。

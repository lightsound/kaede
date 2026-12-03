# AGENTS.md

## Language

This repository is run in Japanese: commit messages, `docs/*.md` (including ADRs), Issues, and pull request titles and bodies are written in Japanese. Code identifiers stay in English. This section is project-specific and takes precedence over the `## Language` rule of the shared `base` pack distributed from `lightsound/agent-rules`.

## Project direction (read first)

This project has pivoted from a game MVP to **kaede**, a MapleStory-style 2D side-scrolling **work collaboration tool** (a virtual office replacing oVice for a small community, with future SaaS ambitions). Before starting any task, read:

- `docs/VISION.md` — product vision, target users, and all settled technical decisions (auth, video calls, art pipeline, scope exclusions)
- `docs/ROADMAP.md` — phase ordering, per-phase goals and completion criteria, and the oVice-migration milestone

Do not add gameplay features (combat, mobs, XP); that direction was abandoned (PR #2 closed). Update `docs/ROADMAP.md` via PR when a phase completes or the plan changes.

## Cursor Cloud specific instructions

`kaede` is a single-product Bun monorepo (a MapleStory-style 2D virtual office). Full setup, run, and command docs live in `README.md`; the notes below only cover non-obvious cloud caveats. Standard scripts are in the root `package.json` (`dev`, `typecheck`, `test`, `test:coverage`, `test:e2e`, `lint`, `lint:imports`, `analyze`).

### SpacetimeDB CLI binary name and version

The pinned CLI (`v2.16.3`) is installed from the GitHub release tarball into `~/.local/bin`, which ships **`spacetimedb-cli`** and `spacetimedb-standalone` — there is **no `spacetime` command**. README examples say `spacetime ...`; read those as `spacetimedb-cli ...`. `~/.local/bin` is on `PATH` via `~/.bashrc`.

**Check `spacetimedb-cli --version` before publishing or generating**: fresh VMs
have shipped with older versions preinstalled (2.7.0 was observed), and
generating bindings with them drifts from the committed ones, which fails CI's
drift check. If the binary is missing or not 2.16.3, reinstall it:

```sh
curl -sSfL -o /tmp/spacetime.tar.gz "https://github.com/clockworklabs/SpacetimeDB/releases/download/v2.16.3/spacetime-x86_64-unknown-linux-gnu.tar.gz"
mkdir -p "$HOME/.local/bin" && tar -xzf /tmp/spacetime.tar.gz -C "$HOME/.local/bin"
```

### Running the game end-to-end

Order matters and the backend must be running before publish:

1. `spacetimedb-cli start` — long-running host on `ws://localhost:3000` (run in its own tmux session, leave it up).
2. `spacetimedb-cli publish kaede --server local --yes` — run from repo root (`spacetime.json` points at `packages/server`).
3. `spacetimedb-cli generate --lang typescript --module-path packages/server --out-dir packages/client/src/module_bindings --yes` — only needed if the server schema changed; committed bindings must not drift (CI enforces this).
4. `bun run dev` — Vite client on `http://localhost:5173`. Open two browser windows to see multiplayer sync.

The client defaults to `ws://localhost:3000` and DB `kaede` in dev, so no env vars are needed locally.

### SpacetimeDB MCP for coding agents

`spacetime mcp` serves the DB over stdio for MCP-aware agents (schema,
sql, logs, reducer calls). The repo-root `.mcp.json` wires it for Claude Code,
honoring the repo's `SPACETIME_BIN` convention (this VM needs
`SPACETIME_BIN=spacetimedb-cli` — same as e2e). It respects `spacetime.json`'s
`server` (local by default since CLI 2.10.1), and Maincloud exposes the same
tools at `/v1/mcp` since 2.10.0 (host version 2.16.3 as of 2026-11-26;
the endpoint answers only with a login token).
With shell access, plain `spacetimedb-cli sql kaede "..."` / `logs kaede`
covers the same ground — the MCP server is for MCP-only clients.

`bun run test:e2e` runs the Playwright smoke tests (`packages/e2e`) and only needs steps 1–2: Playwright boots the Vite dev server itself. Install browsers once with `bunx --cwd packages/e2e playwright install --with-deps chromium`. The guest-admission spec shells out to the CLI (`sql`), whose binary name defaults to `spacetime`; on this VM run `SPACETIME_BIN=spacetimedb-cli bun run test:e2e` (CI sets the same variable in `ci.yml`).

### Merging checklist

Before merging a PR, check the review feedback the GitHub apps left on the PR
itself — `gh api repos/<owner>/<repo>/pulls/<n>/comments` (inline findings by
`cursor[bot]`, i.e. Bugbot) and `.../pulls/<n>/reviews` — and address or
explicitly assess every finding. These are separate from any review loop run
locally and are easy to miss because they arrive asynchronously after a push.

### Fast test loop (Vitest 5.1)

Two Vitest 5.1 flags speed up the local edit–test loop (both are passed through `bun run test -- ...`):

- `bun run test -- --lastFailed` re-runs only the tests that failed in the last run.
- `bun run test -- --sinceLastRun` re-runs only the tests whose recorded dependencies changed since their last run, plus the tests that failed in their last run.

Caveats:

- Both rely on the local cache (`node_modules/.vitest-cache`): no benefit in CI or on a fresh checkout, and clearing the cache wipes the records.
- After a fully green run, `--lastFailed` has nothing to re-run and exits with code 1 (`No failed tests found`) — that is expected, not a test failure, and not a substitute for a green full run.
- `--sinceLastRun` is mtime-based and errs toward running more after branch switches or checkouts, never fewer.

The final gate before pushing is always the full `bun run test`, never these flags. If wait-style assertions (`expect.poll`, `vi.waitFor`) are ever added to the Vitest suites (today they exist only in the Playwright e2e suite), `--experimental.traceTimeline` records those steps and prints a timeline for failed tests.

### Static analysis / testing gotcha

`fallow health` (part of `bun run analyze` and CI) **requires** `coverage/coverage-final.json`; run `bun run test:coverage` first if invoking `fallow` directly (`bun run analyze` already does). The ctx helper layer of `packages/server` (world / occupancy / sendAllowance) is unit-tested through the official module test harness (`spacetimedb/server/test-utils`, wired in `packages/server/vite.config.ts`; see `packages/server/test/harness.ts`) — the real `spacetimedb/server` entry cannot be imported outside a host because it loads the host-only `spacetime:sys` module, so the harness's portable in-process datastore stands in. The reducer files' flows that need no live providers are covered end-to-end by e2e, and all testable pure logic lives in `packages/shared`.

Before pushing, also run `bunx fallow health` **standalone**: CI runs it as
its own step, and a passing `bun run analyze` does not guarantee that step passes —
PR #30 hit exactly this (a new file missing its `fallow-ignore-file
coverage-gaps` header failed only the CI `fallow health` step). Every new file
that cannot be unit-tested (reducers, live-connection wiring, DOM components,
Playwright specs) needs that header with a reason naming where the testable
logic lives.

Two more fallow quirks to know about (both bit Phase 3 work):

- The type-coupling check has an evidence cap of **40 edges**; past it the
  proof degrades to "partial" and only the `fallow health` step fails. New
  shared modules whose public signatures reference types from other files add
  edges, so prefer co-locating rules with the types they consume (増分① folded
  the portal rules into `map.ts` for this reason; the repo sat at exactly 40
  edges after 増分②, so the next added edge likely trips it).
- The semantic clone detector can flag consecutive interface/props
  declarations as Type-2 clones (comments are ignored; real code between them
  breaks the match). It also counts near-identical uncovered functions —
  `fallow health` flags uncovered functions whose cyclomatic complexity
  reaches 5 (CRAP 30), so keep reducer/DOM helpers small and split branches
  out (the `backfillAccountName` precedent).

### Markdown and YAML formatting

Oxfmt (via Vite+) also formats `*.md` and `*.yml` (`bun run lint` checks with `vp check`,
`bun run format` fixes with `vp fmt`); generated and tool-managed files are excluded via
`ignorePatterns` in the root `vite.config.ts`. Oxfmt pads every table row to the widest cell in
each column, so keep table cells short and put long explanations under headings or in lists —
`docs/VISION.md` uses a short summary table plus one section per item for this reason.
A formatter can change the nesting of a nested list when it re-indents it, so check the rendered
result after formatting one.

### Internal package boundaries

ImportLint enforces directory-level encapsulation inside each workspace; fallow continues to
enforce the workspace-level `client` / `server` / `shared` dependency graph.

- Every first-level `packages/*/src/*` directory is automatically a boundary; use the
  `*.package` suffix to make boundaries explicit and for nested packages.
- Package-private exports are the default. Expose the intended API through the package's
  `index.ts`; external consumers must import from that index, never an internal file.
- Use `/** @public */` only when an export genuinely needs unrestricted project-wide access.
- Run `bun run lint:imports` after moving files or changing imports. `bun run lint` runs both `vp check`
  (Oxlint + Oxfmt + type check) and ImportLint.
- Tests are excluded so they may import package-private implementation details directly.
- Read `.agents/skills/import-lint/SKILL.md` before fixing ImportLint diagnostics.

### Comments

- Prose comments are ratcheted: `bun run lint:comments` (part of `bun run lint`) fails when a
  file's prose-comment count differs from `comment-baseline.json` — the check enforces
  equality, so a PR that removes comments or files must regenerate the baseline (`--write`)
  in the same PR. The baseline only ever shrinks (the one exception is a documented rule
  correction or rationale restoration, called out in the PR); any other upward regeneration
  is wrong.
- Do not write new prose comments. Record decisions in an ADR (`docs/adr-<kebab-topic>.md`)
  instead. Tool directives (`fallow-ignore-file`, `oxlint-disable`, …) are not prose and are
  unaffected.
- Read `.agents/skills/delete-comment/SKILL.md` before running a comment-deletion round or
  migrating Decision Record comments into ADRs.

<!-- stripe-projects-cli managed:agents-md:start -->

## Stripe Projects CLI

This repository is initialized for the Stripe project "kaede".

## Tools used

- [Stripe CLI](https://docs.stripe.com/stripe-cli) with the `projects` plugin to manage third-party services, credentials, and deployments for this project. Use the stripe-projects-cli to manage deploying and access to third party services.

<!-- stripe-projects-cli managed:agents-md:end -->

<!-- agent-rules:begin source=base rev=46f775c63bf26702469c263eb93b7590a531558c hash=0ba521f2f137b14e657ffd3de0f4dc764d5a943199c3fd62f6e307f8d64cfbe1 -->

# Shared conventions

Portable conventions for AI coding agents. Everything here holds in any clone of any repository, including a fresh checkout on a cloud VM; nothing depends on one machine's paths or tools. Where a project-specific section of the file that carries this text says otherwise, the project-specific section takes precedence.

## Language

- English everywhere in the repository: code, comments, identifiers, commit messages, branch names, Issues, PR titles and bodies, and review comments.
- Exception: translation and i18n files and user-facing UI copy follow the product's language.

## Instruction files

- `AGENTS.md` carries the content; `CLAUDE.md` contains exactly `@AGENTS.md`. Do not put content in `CLAUDE.md` and do not write a prose pointer ("see AGENTS.md"): Claude Code only loads the `@` import form.
- Tool-scoped rules (glob-activated) go in `.cursor/rules/*.mdc` or `.claude/rules/*.md`, not in the root pair.
- When an instruction file names a command or path, it must exist in the repository at the time of writing. Remove or update the reference when the target is renamed or deleted.
- Agent-facing instructions live in `AGENTS.md`. `README.md` is for humans; never duplicate `AGENTS.md` content into it.

<!-- agent-rules:end -->

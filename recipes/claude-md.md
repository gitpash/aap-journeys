# Recipe: agent instructions (`CLAUDE.md` or `AGENTS.md`)

The one place every coding agent working in the repo already reads. Put the duty here, not in a prompt that gets forgotten. There is no per-PR CI job; the local gate plus the PR-body block is the whole workflow.

## Client repo (with manifest and runner)

```markdown
## Journeys
- Before every push run `node tools/journeys/journeys.mjs check --base origin/main --md` and paste the output as the `## Journeys` block in the PR body.
- Do not leave an unwaived `FAIL` in a PR ready for review: fix it, or pass `--waive "<id>=<test> - <why false positive>"`.
- `UNVERIFIED` (exit 2) is never a pass: keep the reason visible.
- `stale` is informational; update the journey doc/test when behaviour changes.
- Client repos never print or run neighbour legs. No CI workflow is needed.
```

## Serving repo (no manifest, no runner)

```markdown
## Journeys (serving side, no runner)
- Trigger: if `git diff --name-only origin/main` touches schema, `.proto`, REST route, or topic definitions (e.g. `schema/*.graphql`, `proto/*.proto`, `src/routes/**`), this duty applies.
- Name each changed contract as a canonical seam (`gql:Mutation.placeOrder`, `grpc:pkg.Svc/Method`, `event:orders.placed`, `rest:POST /v1/orders`).
- Run `journeys discover <seam>` and search consumers (code search or local clones). If search returns nothing, record `Discovery: search, 0 hits (default branch only)` — never "no consumers".
- For each consumer leg found, run it on a default-branch worktree or record `UNVERIFIED: <reason>`.
- Hand-write the `## Journeys` block in the PR body with `Escalation:`, `Contract change:`, consumer table, and `Discovery:` line.
```

## Block examples

Client PR:

```
## Journeys
Escalation: none
Own: place-order PASS | stale: place-order (info)
Contract change: none
```

Serving PR:

```
## Journeys
Escalation: breaking seam, 1 consumer not run
Contract change: gql:Mutation.placeOrder - input field `couponCode` removed (breaking)
| web-storefront#place-order | PASS (main@abc1234) |
| mobile-app#quick-buy | UNVERIFIED: no local checkout |
| admin-portal (no leg) | uncovered consumer |
Discovery: search, 2 hits (default branch only)
```

## Why here

A rule that exists only in a task brief is skipped as soon as the brief is lost. Putting the duty in `CLAUDE.md` / `AGENTS.md` makes it fire for every agent session in the repo, and a periodic audit over merged PRs verifies compliance without paying for per-PR CI.

# Recipe: agent instructions (`CLAUDE.md` or `AGENTS.md`)

The one place every coding agent working in the repo already reads. Put the duty here, not in a prompt that gets forgotten.

## Adopting repo

```markdown
## Journeys
- Before every push run `node tools/journeys/journeys.mjs check --base origin/main`. FAIL means not done. SKIPPED is never a pass: say why it could not run.
- `stale` needs a reason in the PR body. New behaviour in a journey zone gets a row in its journey doc in the same change.
- End the report and the PR body with the `## Journeys` block (format below).
- If the diff changes a contract this repo SERVES (GraphQL root field or its shape, gRPC method, topic), run `journeys discover <seam>` and list every neighbour leg as PASS, FAIL or `not verified: <reason>`.
```

## Serving repo with no journey file

```markdown
## Journeys
Changing a root field or its shape, a gRPC method or a topic: name it as a seam (`gql:Mutation.placeOrder`), run `journeys discover <seam>`, and give the PR a `## Journeys` block with a `Contract change:` line and one row per neighbour leg.
```

## The block

```
## Journeys
Own: place-order PASS (3 tests) | quick-buy not touched | stale: none
Seams touched: gql:Mutation.placeOrder (serving side)
Contract change: <what changed, additive or breaking>
| neighbour leg | seam | status |
| web-storefront#place-order | gql:Mutation.placeOrder | PASS (worktree main@<sha>) |
| admin-portal (no leg) | gql:Mutation.placeOrder | uncovered consumer |
Discovery: code search (default branches)
```

Client-only change: the first two lines plus `Contract change: none`.

## Why here

A rule that exists only in a task brief is skipped as soon as the brief is lost. The repo's agent file and the CI comment are the two things that reach every agent and every PR. Reviewers (human or agent) then compare the CI comment with the PR body block.

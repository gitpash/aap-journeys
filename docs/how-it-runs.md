# How it runs in practice

Theory is in [concepts.md](concepts.md), the contract in [../spec/SPEC.md](../spec/SPEC.md).

## Where duties live

Only two things fire on every change without anyone remembering: the **repo's CI comment** and the **repo's agent instructions** (`CLAUDE.md`, `AGENTS.md`). So the duty lives there. Task briefs and orchestrator prompts only *point* at them and never copy the rule: a rule that exists only in a brief is skipped as soon as the brief is lost.

| Layer | Reach | Use for |
|---|---|---|
| CI sticky comment | every PR, human or agent | the automatic report |
| Repo agent instructions | every agent whose working directory is the repo | the before-push duty and the evidence block |
| Repo skill | only when invoked | init, add, check, discover |
| Orchestrator prompts and briefs | only that setup | a pointer, never a copy |

## One task, end to end

A client-side change needs only its own journeys: a client cannot break another client. A **serving-side** change (a root field or its shape, a gRPC method, a topic) can break every consumer, so it runs `discover`, and whoever has the clones of the other repos runs each neighbour leg or reports `not verified` with a reason. Typically that is an orchestrator agent, because a subagent in one repo only has that repo's worktree.

```mermaid
sequenceDiagram
  participant Dev
  participant Orch as Orchestrator
  participant Sub as Agent in repo worktree
  participant CI as Repo CI (soft-fail)
  participant Rev as Reviewer
  Dev->>Orch: business task
  Orch->>Orch: plan, and if a contract changes run discover for each seam
  Orch->>Sub: brief with seams, plus a pointer to the repo agent file
  Sub->>Sub: code, then own journey check before push
  Sub->>Orch: report ends with the Journeys block
  Orch->>Orch: serving-side seam, run neighbour legs or mark not verified
  Sub->>CI: PR with the Journeys block in the body
  CI-->>Rev: comment with touched journeys, stale, seams, discover line
  Rev->>Rev: compare comment with body block, flag FAIL and reasonless rows
```

## Finding journeys across repos

```mermaid
flowchart TD
  A["Diff in repo A"] --> B["Local check: touched journeys, their seams, seams touched directly"]
  B --> C["Run A's touched journeys"]
  B --> D["Per seam: search for the exact string in manifest files"]
  D -->|"search unavailable or lagging"| F["Fallback: git grep the layout dir of local clones"]
  D --> E["Read only the matching entry in each neighbour"]
  F --> E
  E --> G{"Neighbour leg runnable here?"}
  G -->|yes| H["Run it: PASS or FAIL"]
  G -->|no| I["not verified row with a reason, never a pass"]
```

### The discovery walk

| Step | Action | ~tokens |
|---|---|---|
| 1 | `journeys check --no-run` in repo A: touched journeys, `stale`, seams | 300-600 |
| 2 | Run A's touched journeys | 200 |
| 3 | Per seam, search for the exact string in `manifest.json` (code search, else `git grep` over local clones). Drop A | 100 per seam |
| 4 | Per hit read only that manifest entry and its doc heading, never neighbour code | 300 per leg |
| 5 | Optional: search the bare field name to find consumers with no journey | 150 |

A typical PR with two seams and two neighbours costs roughly 2-4k tokens of agent context. `journeys discover <seam>` prints exactly these commands.

## Walk-through with the shop example

`examples/shop/` has two clients (`web-storefront`, `mobile-app`) and a serving `orders-api` with no journey file. Run `node examples/shop/demo.mjs`.

1. Someone edits `PlaceOrder.graphql` in the web storefront. The check marks `place-order` touched, through its zone and through the seam `gql:Mutation.placeOrder`, and runs its walk test.
2. The orders API team changes `placeOrder`. They run `journeys discover gql:Mutation.placeOrder`, or just `grep -rlF` over the clones, and find two manifests: `web-storefront` (`place-order`) and `mobile-app` (`quick-buy`). Neither repo is named anywhere in the orders API.
3. They run both legs, or write `not verified: no checkout`. A third client with no journey shows up only through the bare-field search, as `uncovered consumer`.

## The evidence block

A change ends with this block. A reviewer needs ten seconds.

```
## Journeys
Own: place-order PASS (3 tests) | quick-buy not touched | stale: none
Seams touched: gql:Mutation.placeOrder (serving side)
Contract change: PlaceOrderInput gains an optional field, additive, old clients unaffected
| neighbour leg | seam | status |
| web-storefront#place-order | gql:Mutation.placeOrder | PASS (worktree main@<sha>) |
| mobile-app#quick-buy | gql:Mutation.placeOrder | not verified: no checkout |
| admin-portal (no leg) | gql:Mutation.placeOrder | uncovered consumer |
Discovery: code search (default branches)
```

The reviewer checks four things: no FAIL, every `not verified` has a reason, `stale` is explained, a serving-side seam has a `Contract change` line.

## Wiring table

| Step | Place | Force |
|---|---|---|
| Plan: name changed contracts as seams, run `discover` | orchestrator or plan template, next to any blast-radius rule | advisory |
| Dispatch: pass seams and neighbour hits in the brief | brief template, as a pointer | advisory |
| Before push: run the check, end the report with `## Journeys` | repo agent file ([recipe](../recipes/claude-md.md)) | advisory, and reviewed |
| PR: touched journeys, `stale`, seams, discover line | repo CI sticky ([recipe](../recipes/github-actions/)) | **automatic**, soft-fail |
| Review: compare comment with the body block | reviewer prompt, or agents reading the repo file | advisory |
| Neighbours: run their `run` on a worktree, or `not verified` | orchestrator | advisory |

## Measures

Decide up front how you will know it works. Suggested, after about four weeks in adopting repos:

| Measure | Target |
|---|---|
| Presence: share of PRs touching a zone or seam that have both the comment and the body block | 80% |
| Honesty: share of `not verified` and `stale` rows that carry a reason | 90% |
| Value: PRs where a `seam-touched` hit or a neighbour FAIL led to a fix before merge | at least one real catch |

Zero catches with 20 or more seam hits means simplify: stop running neighbours and only list them. Tighten only on evidence: make `stale` a failing check after enough PRs show few false warnings, make the journey job required once its flake rate is low. Neighbour checks and hooks never block.

## Rollout

1. One client repo adopts: copy the core, one journey, CI comment, agent-file lines.
2. A second client adds the legs that share a seam. Now discovery has something to find.
3. One line in each serving repo's agent file: changing a contract means running `discover`.
4. A shared package only when a third repo adopts. Until then copies are fine, the spec fixes the input and output.

## Risks

- Code search covers the default branch only, lags and needs auth. Mitigation: the local-clone fallback, and the report states which method was used.
- Hand-written seams can be wrong or missing. Mitigation: `seam-gone`, `seam-touched`, and the uncovered-consumer probe, which needs no declarations.
- A field-level break hides under a root-field seam. v1 uses the root field; a journey may declare a deeper coordinate by hand.
- Neighbour legs may not run locally. Mitigation: the mandatory `not verified` row.
- Runner drift once copied across repos. Mitigation: the spec fixes the I/O contract.
- Agents write plausible `PASS` rows without running anything. Mitigation: review compares the CI comment with the block, and a leg needs a worktree ref and sha.
- Value outside one real codebase is not yet measured.

## FAQ

**A repo has not adopted journeys. Is that a problem?** No. It is reported "not covered" (or `uncovered consumer` by the bare-field probe) and nothing fails. Adoption is per repo and partial adoption is the normal state.

**Is `init` required?** No. A manifest file and a doc is all it takes. `init` in the [skill](../skills/journeys/SKILL.md) only saves typing.

**Do serving repos need a journey file?** No. Their contract change is found by the seam string in the consumers' manifests. They need one line in their agent file telling the agent to run `discover`.

**Why not one list of all journeys?** See [concepts.md](concepts.md#why-no-catalog-anti-fragility).

**Does `discover` call the network?** The core never does. It prints commands you run yourself.

**Why exit code 2?** Because "could not run" (no database, no device) must not look like a pass or like a failure of the code. It is its own status.

**What about gRPC, events and REST?** Declare the seams by hand ([recipe](../recipes/grpc-event-seams.md)). Only GraphQL call seams are derived.

**What should a journey cover?** One user-visible scenario, small enough that its test runs in seconds. Start with the one that has bitten you.

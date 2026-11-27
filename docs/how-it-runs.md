# How it runs in practice

Theory is in [concepts.md](concepts.md), the contract in [../spec/SPEC.md](../spec/SPEC.md).

## Where duties live

Only one thing reaches every coding agent without anyone remembering: the **repo's agent instructions** (`CLAUDE.md`, `AGENTS.md`). So the duty lives there, backed by a **periodic audit** over merged PRs rather than a per-PR CI bot. Task briefs and orchestrator prompts only *point* at the repo file and never copy the rule: a rule that exists only in a brief is skipped as soon as the brief is lost.

| Layer | Reach | Use for |
|---|---|---|
| Repo agent instructions (`CLAUDE.md`) | every agent working in the repo | local gate before push, PR evidence block, serving-side trigger |
| Repo skill | when invoked | init, add, check, discover |
| Orchestrator prompts and briefs | only that setup | plan-time `discover` + pointer to the repo file |
| Periodic audit (every ~4 weeks) | merged PRs in opted-in repos | measure presence, waiver rate, repeat waivers, catches |

## One task, end to end

A **client-side** change runs its own journeys locally (`--md`) and never prints or runs neighbour legs: a client cannot break another client. A **serving-side** change (triggered mechanically when the diff touches schema, `.proto`, REST route, or topic definitions) runs `discover`, and whoever has clones of the consumer repos runs each neighbour leg or records `UNVERIFIED: <reason>`.

```mermaid
sequenceDiagram
  participant Dev
  participant Orch as Orchestrator
  participant Sub as Agent in repo worktree
  participant Rev as Reviewer
  participant Aud as Periodic audit
  Dev->>Orch: business task
  Orch->>Orch: plan, and if a contract changes run discover for each seam
  Orch->>Sub: brief with seams, plus a pointer to the repo agent file
  Sub->>Sub: lint, unit tests, then local journeys check --md before push
  Sub->>Rev: PR with the ## Journeys block in the body
  Rev->>Rev: read the block, check Escalation, no unwaived FAIL, reasons on WAIVED or UNVERIFIED
  Aud-->>Dev: every ~4 weeks report presence, waiver rate, catches
```

## Finding journeys across repos (serving side)

```mermaid
flowchart TD
  A["Serving diff touches schema, proto, or topic"] --> B["Name each changed contract as a canonical seam"]
  B --> C["Per seam: search for the exact string in manifest files"]
  C -->|"search unavailable or lagging"| F["Fallback: git grep the layout dir of local clones"]
  C --> E["Read only the matching entry in each neighbour"]
  F --> E
  E --> G{"Neighbour leg runnable here?"}
  G -->|yes| H["Run it on a worktree: PASS or FAIL"]
  G -->|no| I["UNVERIFIED row with a reason, never a pass"]
```

### The discovery walk

| Step | Action | ~tokens |
|---|---|---|
| 1 | Confirm serving trigger: `git diff --name-only origin/main` touches schema/proto/topic paths | 100 |
| 2 | Name each changed contract as a seam (`gql:`, `grpc:`, `event:`, `rest:`) | 100 |
| 3 | Per seam, search for the exact string in `manifest.json` (code search, else `git grep` over local clones). Drop own repo | 100 per seam |
| 4 | Per hit read only that manifest entry and its doc heading, never neighbour code | 300 per leg |
| 5 | Optional: search the bare field name to find consumers with no journey | 150 |

A typical serving PR with two seams and two neighbours costs roughly 2–4k tokens of agent context. `journeys discover <seam>` prints these exact commands. If search returns nothing, record `Discovery: search, 0 hits (default branch only)` — never "no consumers".

## Walk-through with the shop example

`examples/shop/` has two clients (`web-storefront`, `mobile-app`) and a serving `orders-api` with no journey file. Run `node examples/shop/demo.mjs`.

1. Someone edits `PlaceOrder.graphql` in `web-storefront`. Running `journeys check --base HEAD --md` marks `place-order` touched (via both its zone and the seam `gql:Mutation.placeOrder`), runs its walk test, and prints the ready-to-paste `## Journeys` block — with no neighbour section.
2. The `orders-api` team changes `placeOrder`. Their diff touches `schema.graphql` (mechanical trigger), so they run `journeys discover gql:Mutation.placeOrder` (or `grep -rlF` over local clones) and find two manifests: `web-storefront` (`place-order`) and `mobile-app` (`quick-buy`). Neither repo is named anywhere in `orders-api`.
3. They run both legs on default-branch worktrees, or write `UNVERIFIED: no local checkout`. A third client with no journey shows up only through the bare-field search, as `uncovered consumer`.

## The evidence block

Every PR ends with this block. A reviewer reads only the block in ten seconds.

Client PR (`journeys check --base origin/main --md`):

```
## Journeys
Escalation: none
Own: place-order PASS | stale: place-order (info)
Contract change: none
```

Serving-side PR (hand-written when schema/proto/topic paths change):

```
## Journeys
Escalation: breaking seam, 1 consumer not run
Contract change: gql:Mutation.placeOrder - input field `couponCode` removed (breaking)
| web-storefront#place-order | PASS (main@abc1234) |
| mobile-app#quick-buy | UNVERIFIED: no local checkout |
| admin-portal (no leg) | uncovered consumer |
Discovery: search, 2 hits (default branch only)
```

The reviewer checks four things:
1. No unwaived `FAIL`.
2. Every `WAIVED` and `UNVERIFIED` row carries a specific reason.
3. A serving-side seam change includes a `Contract change:` line.
4. `Escalation:` is present and fires when: (a) a breaking/removed/renamed seam has a consumer leg not run, (b) an unwaived `FAIL` remains, or (c) a journey is waived twice within 4 weeks.

## Wiring table

| Step | Place | Force |
|---|---|---|
| Plan: name changed contracts as seams, run `discover` | orchestrator or plan template | advisory |
| Before push (client): run `journeys check --base origin/main --md`, paste block | repo agent file ([recipe](../recipes/claude-md.md)) | advisory, reviewed |
| Before push (serving): diff touches schema/proto/topic -> run `discover`, write block | repo agent file ([recipe](../recipes/claude-md.md)) | advisory, reviewed |
| Review: read only the `## Journeys` block (4 checks) | reviewer prompt or human reviewer | advisory |
| Audit: inspect merged PRs every ~4 weeks | manual audit script | feedback loop |

## Measures

Decide up front how you will know it works. Audit roughly every four weeks across opted-in repos:

| Measure | Target |
|---|---|
| Presence: merged PRs touching a zone or schema path that include `## Journeys` | >= 80% |
| Honesty: `WAIVED` and `UNVERIFIED` rows that carry a specific reason | >= 90% |
| Waiver rate: share of touched journeys waived | < 20% |
| Repeat waivers: same journey waived twice within 4 weeks | 0 (else fix or demote it) |
| Value: PRs where a journey or `seam-touched` hit caught a real bug before merge | >= 1 real catch |

Enforcement ladder:
1. **Now:** repo `CLAUDE.md` duty + PR-body block.
2. **Next:** periodic audit over merged PRs.
3. **Only if evidence supports it:** a tiny presence-only required check verifying the `## Journeys` block exists when a zone is touched (never gating on verdict), and optionally per-journey `gate: advisory | required` in the manifest.

## Rollout

1. One client repo adopts: copy `core/*.mjs`, add one journey, add the agent-file duty. No CI workflow needed.
2. A second client adds legs that share a seam. Now discovery has something to find.
3. Add the mechanical serving-side duty to each backend repo's agent file (no manifest, no runner).
4. Promote `core/` to a shared package only after a third repo adopts.

## Risks

- Code search covers the default branch only, lags and needs auth. Mitigation: local-clone fallback, and zero hits is always written `Discovery: search, 0 hits (default branch only)`.
- Hand-written seams can be wrong or missing. Mitigation: `seam-gone`, `seam-touched`, and the uncovered-consumer probe.
- A field-level break hides under a root-field seam. v1 uses the root field; a journey may declare a deeper coordinate by hand.
- Neighbour legs may not run locally. Mitigation: mandatory `UNVERIFIED: <reason>` row and `Escalation:` on breaking changes.
- Agents write plausible `PASS` rows without running anything. Mitigation: periodic audit checks merged PRs against zones and schema paths, and neighbour passes cite `branch@sha`.
- Value outside one real codebase is not yet measured.

## FAQ

**Why no per-PR CI job?** Soft-fail bot comments go unread, CI cannot run cross-repo checks, and CI minutes cost money. Running locally before push + pasting the block + auditing monthly gives higher signal at zero per-PR CI cost.

**A repo has not adopted journeys. Is that a problem?** No. It is reported "not covered" (or `uncovered consumer` by the bare-field probe) and nothing fails. Partial adoption is the normal state.

**Is `init` required?** No. A manifest file and a doc is all it takes. `init` in the [skill](../skills/journeys/SKILL.md) only saves typing.

**Do serving repos need a journey file or runner?** No. Their duty is triggered mechanically when the diff touches schema/proto/topic paths, and they write the `## Journeys` block by hand.

**Why exit code 2?** Because "could not run" (no database, no device) must not look like a pass or like a code failure. It maps to `UNVERIFIED`.

**When should I waive a failure?** Only when the failing test is a known false positive. Pass `--waive "<id>=<test> - <why>"`. Two waivers on the same journey within 4 weeks means fix the test or demote the journey.

**What should a journey cover?** One user-visible scenario, small enough that its test runs in seconds. Start with the one that has bitten you.

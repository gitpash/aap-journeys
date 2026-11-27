# Journeys spec (workflow v2)

A **journey** is a user-visible flow with a doc, a code zone, and tests that prove it still holds. A repo's journey check tells a change which journeys it touched, runs only those locally before push, and outputs an evidence block for the PR body. Across repos, journeys meet only at **seams** (contract ids) and are found by searching for the seam string.

**No central catalog of journeys or seams exists, and none may be created.** Each repo owns its own journeys. A central list drifts the moment a leg is added, renamed or deleted elsewhere; a search over the repos' own manifests cannot drift.

Part 1 is the contract and changes rarely. Part 2 is practice (gate model, discovery, agent duty, evidence, periodic audit) and may evolve. Theory lives in [`../docs/concepts.md`](../docs/concepts.md), a worked task in [`../docs/how-it-runs.md`](../docs/how-it-runs.md). Keywords MUST, SHOULD and MAY are used as in RFC 2119.

## Part 1: Contract

### Opt-in with AAP (no schema change)

```yaml
# <repo>/.aap/map.yaml
profiles:
  enabled: [journeys]
layout:
  journeys: docs/journeys/
```

Both are extension points an [AAP](https://github.com/gitpash/agent-artifact-protocol) map already allows: `profiles.enabled` is a string array and `layout` accepts extra path keys. Nothing is added at node level and the map is not edited when a journey appears. A tool MUST read the directory from `layout.journeys` and fall back to `docs/journeys/` only when no map exists. Outside AAP the default path is simply used.

### Manifest (`<layout.journeys>/manifest.json`)

Schema: [`manifest.schema.json`](manifest.schema.json) (draft-07).

```json
{ "version": 1, "journeys": [
  { "id": "place-order", "doc": "docs/journeys/place-order.md",
    "zone": ["src/checkout/", "src/queries/PlaceOrder"],
    "tests": ["src/checkout/walk.test.mjs"],
    "run": "node --test {files}",
    "seams": ["gql:Mutation.placeOrder"] } ] }
```

| Field | Meaning |
|---|---|
| `id` | Unique within the repo, shown in the report |
| `doc` | Repo-relative journey doc. MUST exist |
| `zone` | Repo-relative path **prefixes**, no globs. A prefix also matches siblings such as `foo.test.ts` |
| `tests` | Repo-relative test files. MUST exist. Substituted for `{files}`, each single-quoted, space-separated |
| `run` | Shell command containing `{files}` |
| `seams` | Optional. Canonical contract ids the journey calls or serves |

A repo with no manifest has not adopted journeys. That is "not covered", never an error.

### Journey doc

Free-form markdown, but the recommended core is a transition table `state | event | guard | next` plus the seams used, and a table-driven walk test that reads the table and asserts every row. See [`../examples/shop/web-storefront/docs/journeys/place-order.md`](../examples/shop/web-storefront/docs/journeys/place-order.md). The spec does not require the table, only the doc file.

### Seams

Grammar `<kind>:<canonical id>`. Only the canonical **server-side** name is allowed, never a client operation name, because clients name operations however they like.

| Kind | Id | Example |
|---|---|---|
| `gql` | `<RootType>.<field>` schema coordinate | `gql:Mutation.placeOrder` |
| `grpc` | `<package.Service>/<Method>` | `grpc:shop.orders.OrderService/Cancel` |
| `event` | message topic name | `event:orders.placed` |
| `rest` | `<METHOD> <path>` as the server routes it | `rest:POST /v1/orders` |

The v1 unit is the root field. A journey MAY add a deeper coordinate (`gql:Receipt.total`) when a field-level break matters; deeper seams are never derived.

| What | Source |
|---|---|
| Seams a client repo **calls** | Derived at check time from its operation documents: the root field of each `query`, `mutation` and `subscription`, in `*.graphql`, `*.gql` and `gql` tags. Nothing is stored. Generated files are skipped. |
| Seams a server repo **serves** | Derivable from SDL, `.proto` or a topic list. Only needed for an optional server-side lint. |
| Which journey depends on which seam | **Hand-written** `seams` on the manifest entry. The only human judgment, and it is local. |

### Mapping and lint

Input: changed files (diff against the merge-base plus the working tree and untracked files).

- A journey is **touched** if a changed file is under a zone prefix (listed tests excluded), its doc changed, or a listed test changed.
- **`seam-touched`**: a changed operation document whose root field is a declared seam touches that journey, even outside its zone. Both the before and the after version of the file are inspected, so a deleted or renamed operation still counts.
- **`stale`**: zone code changed but neither the doc nor a listed test did. Informational only; a reason is required only if the journey's behaviour changed.
- **`seam-gone`**: a declared `gql` seam is no longer in the repo's derived call set. Warning only. Other kinds cannot be derived and are never reported gone. A repo that only *serves* a `gql` seam would be misreported, so declare serving-side seams only if you accept that warning.

### Runner contract

Each touched journey's `run` is executed once with `{files}` replaced by its `tests`.

| Exit | Status | Meaning |
|---|---|---|
| 0 | `PASS` | all tests pass |
| 1 | `FAIL` | a test failed (must not remain in a ready PR: fix or waive) |
| 2 | `UNVERIFIED` | cannot run (missing env, database, device). **Never a pass** |
| other, signal | `FAIL` | a crash or missing binary must not look green |

Waivers: `--waive "<id>=<test> - <reason>"` converts a `FAIL` on `<id>` into `WAIVED: <test> - <reason>`.

CLI exit: 1 if any unwaived `FAIL`, else 2 if any `UNVERIFIED`, else 0. `--no-run` prints `not run` (never a pass) and exits 0. A configuration or usage error exits 3.

Output modes:
- Default: markdown table `### Journeys` with columns `journey | zone files changed | doc touched | test touched | stale | seams | run`, plus notes for `stale` (info), `seam-gone`, `FAIL` and `UNVERIFIED`. **Client repos never print a neighbour legs section.**
- `--md`: compact PR-body `## Journeys` block (`Escalation:`, `Own:`, `Contract change: none`).

## Part 2: Practice

### Gate model

Journeys are one verification gate in a chain:

```
lint/types (hard stop) -> unit tests (hard stop) -> journeys (graded, never blocks merge) -> review
```

Agents run journeys **locally before push** and paste the `## Journeys` block into the PR body. There is **no per-PR CI job** for journeys.

Per-journey outcomes:
- `PASS` (optionally with test count)
- `FAIL` (must never remain in a PR ready for review: fix it or record a waiver)
- `WAIVED: <test> - <why it is a false positive>`
- `UNVERIFIED: <reason>` (could not run; never looks like `PASS`)
- `not touched`

### Escalation to a human

The first line inside `## Journeys` is always `Escalation: none` or `Escalation: <reason>`. Escalate when any of three triggers fires:

1. A seam is removed, renamed, or breaking, and at least one consumer leg was not run.
2. Any `FAIL` remains without a waiver.
3. A `WAIVED` row occurs on a journey already waived within the last 4 weeks.

Otherwise the agent decides and records honestly. Journey content never blocks merge.

### Discovery walk (serving-side diff in repo A)

| Step | Action | ~tokens |
|---|---|---|
| 0 | Read A's `.aap/map.yaml` (if present) and take `layout.journeys`. | 0-1.5k |
| 1 | Name each changed contract as a canonical seam (`gql:`, `grpc:`, `event:`, `rest:`). | 100 |
| 2a | Per seam: code search for the exact string in `manifest.json`. Drop A. Each hit is a repo plus manifest path. | 100 per seam |
| 2b | Fallback when search is unavailable, lagging, or the leg is on a non-default branch: `git grep -F '<seam>'` over local clones of the default branch, limited to `layout.journeys`. | 50 per repo |
| 3 | Per hit, read only that entry (`jq '.journeys[] \| select(.seams // [] \| index("<seam>"))'`) and its doc's heading. Never read the neighbour's code. | 300 per leg |
| 4 | Optional uncovered-consumer probe: code search for the bare field name in `*.graphql`. Repos that call the seam without a leg are reported as `uncovered consumer`, not a failure. | 150 |

`journeys discover <seam>` prints steps 2a to 4 as commands. It never runs them.

**Discovery honesty:** code search covers default branches only and lags indexing. Zero hits MUST be recorded as `Discovery: search, 0 hits (default branch only)` — never "no consumers".

### Agent duty

- **Client repo:** run `journeys check --base origin/main --md` locally before push. Fix any `FAIL` or record `WAIVED`. Paste the block into the PR body. Client repos **never** print or run neighbour legs (a client change cannot break another client).
- **Serving repo (no runner, no manifest needed):** mechanical trigger — if `git diff --name-only origin/main` touches schema, `.proto`, REST route or topic definitions, the duty applies: name each seam, run `discover`, run consumer legs on a worktree of each neighbour's default branch or record `UNVERIFIED: <reason>`, and hand-write the `## Journeys` block.

### Evidence block

Client PR body:

```
## Journeys
Escalation: none
Own: place-order PASS | stale: place-order (info)
Contract change: none
```

Serving-side PR body:

```
## Journeys
Escalation: breaking seam, 1 consumer not run
Contract change: gql:Mutation.placeOrder - input field `couponCode` removed (breaking)
| web-storefront#place-order | PASS (main@abc1234) |
| mobile-app#quick-buy | UNVERIFIED: no local checkout |
| admin-portal (no leg) | uncovered consumer |
Discovery: search, 2 hits (default branch only)
```

A reviewer reads only the block and checks four things: no unwaived `FAIL`, every `WAIVED`/`UNVERIFIED` has a specific reason, a serving-side seam has a `Contract change:` line, and `Escalation:` is present when a trigger fired.

### Periodic audit (instead of per-PR CI)

About every 4 weeks, run a manual audit over merged PRs in opted-in repos: compare changed files against manifest zones and serving schema paths, then report block presence, `WAIVED`/`UNVERIFIED` share, repeat waivers, and real catches.

Enforcement ladder:
1. Repo `CLAUDE.md` duty + PR-body evidence block (start here).
2. Periodic audit.
3. Only if evidence demands it: a tiny presence-only check verifying the `## Journeys` block exists when a PR touches a zone (never gating on verdict). Optional later: per-journey `gate: advisory | required` in the manifest.

## Non-goals

Merge gating on journey verdicts, per-PR CI sticky comments, glob zones, test generation, field-level seam derivation, journey ids referenced across repos, node-id pointers between repos, any central catalog.

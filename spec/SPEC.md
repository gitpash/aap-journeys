# Journeys spec v1

A **journey** is a user-visible flow with a doc, a code zone, and tests that prove it still holds. A repo's journey check tells a change which journeys it touched, runs only those, and reports one table. Across repos, journeys meet only at **seams** (contract ids) and are found by searching for the seam string.

**No central catalog of journeys or seams exists, and none may be created.** Each repo owns its own journeys. A central list drifts the moment a leg is added, renamed or deleted somewhere else; a search over the repos' own manifests cannot drift.

Part 1 is the contract and changes rarely. Part 2 is practice (discovery, agent duty, evidence) and may evolve. Theory lives in [`../docs/concepts.md`](../docs/concepts.md), a worked task in [`../docs/how-it-runs.md`](../docs/how-it-runs.md). Keywords MUST, SHOULD and MAY are used as in RFC 2119.

## Part 1: Contract

### Opt-in with AAP (no schema change)

```yaml
# <repo>/.aap/map.yaml
profiles:
  enabled: [journeys]
layout:
  journeys: docs/journeys/
```

Both are extension points an [AAP](<AAP repo URL>) map already allows: `profiles.enabled` is a string array and `layout` accepts extra path keys. Nothing is added at node level and the map is not edited when a journey appears. A tool MUST read the directory from `layout.journeys` and fall back to `docs/journeys/` only when no map exists. Outside AAP the default path is simply used.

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
- **`stale`**: zone code changed but neither the doc nor a listed test did. Warning only.
- **`seam-gone`**: a declared `gql` seam is no longer in the repo's derived call set. Warning only. Other kinds cannot be derived and are never reported gone. A repo that only *serves* a `gql` seam would be misreported, so declare serving-side seams only if you accept that warning.

The mapper also returns the seams of touched journeys plus seams touched directly. These drive discovery.

### Runner contract

Each touched journey's `run` is executed once with `{files}` replaced by its `tests`.

| Exit | Status | Meaning |
|---|---|---|
| 0 | PASS | all tests pass |
| 1 | FAIL | a test failed |
| 2 | SKIPPED | cannot run (missing env, database, device). **Never a pass** |
| other, signal | FAIL | a crash or missing binary must not look green |

CLI exit: 1 if any FAIL, else 2 if any SKIPPED, else 0. `--no-run` prints `not run` in the run column, which is also never a pass, and exits 0 because nothing failed. A configuration error (bad manifest, bad arguments) exits 3.

Report: one markdown table `### Journeys` with columns `journey | zone files changed | doc touched | test touched | stale | seams | run`, then notes for stale, `seam-gone`, FAIL and SKIPPED rows, then a `### Neighbour legs` section listing the touched seams and the `discover` command for each. No touched journey prints `No journey zone touched.`

## Part 2: Practice

### Discovery walk (diff in repo A)

| Step | Action | ~tokens |
|---|---|---|
| 0 | Read A's `.aap/map.yaml` and take `layout.journeys`. If `profiles.enabled` lacks `journeys`, go to 3 with the seams you plan to change. | 0-1.5k |
| 1 | Run A's check with `--no-run`: touched journeys, `stale`, seams. | 300-600 |
| 2 | Run A's touched journeys (soft-fail). | 200 |
| 3a | Per seam: code search for the exact string in `manifest.json`. Drop A. Each hit is a repo plus manifest path. | 100 per seam |
| 3b | Fallback when search is unavailable, lagging, or the leg is on a non-default branch: `git grep -F '<seam>'` over local clones of the default branch, limited to `layout.journeys`. Say which method was used. | 50 per repo |
| 4 | Per hit, read only that entry (`jq '.journeys[] \| select(.seams // [] \| index("<seam>"))'`) and its doc's heading. Never read the neighbour's code. | 300 per leg |
| 5 | Optional uncovered-consumer probe: code search for the bare field name in `*.graphql`. Repos that call the seam without a leg are reported as **uncovered consumer**, not a failure. | 150 |

`journeys discover <seam>` prints steps 3a to 5 as commands. It never runs them.

### Agent duty

A **consumer-side** diff (a client change) runs its own journeys only: a client cannot break another client. A **serving-side** diff (a root field or its input or return shape, a gRPC method, a topic changes) runs `discover`, and for each neighbour leg found:

1. **Run it** if the checkout and environment are available: its `run` command on a worktree of the neighbour's default branch.
2. Otherwise report one row `not verified` with a reason. A row that was not run never counts as a pass.
3. If the diff renames, removes or breaks a seam, the change description gets a **Contract change** section listing every hit from steps 3a and 5.

Serving repos need no journey file. Their duty comes from the plan and a line in their agent instructions ([recipe](../recipes/claude-md.md)).

### Evidence block

The change description (PR body) ends with this block. The order is fixed and each row starts with a status word.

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

A client-only change has the first two lines plus `Contract change: none`. A reviewer checks four things: no FAIL, every `not verified` has a reason, `stale` is explained, a serving-side seam has a `Contract change` line.

### CI

CI is **per repo and soft-fail**: it reports the repo's own touched journeys, `stale`, `seam-gone` and `seam-touched` as a sticky comment. There is no cross-repo CI; neighbour discovery is the agent's job because code search needs an org-wide token.

## Non-goals

Merge gating, glob zones, test generation, field-level seam derivation, journey ids referenced across repos, node-id pointers between repos, any central catalog.

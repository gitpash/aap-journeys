# aap-journeys

**Journeys** are portable end-to-end scenario checks for coding agents. They sit in the verification chain right after lint/types and unit tests, and answer one question: *which user scenarios does my diff touch, and do they still hold?*

A journey is a short markdown table (state, event, guard, next), a test that walks every row, and an entry in a per-repo manifest. Agents run it **locally before push** and paste a small `## Journeys` evidence block into the PR body — **no per-PR CI job**. Scenarios that cross repos meet only at **seams** (contract ids such as `gql:Mutation.placeOrder`) and are found by plain search. **There is no central catalog.**

```mermaid
flowchart LR
  D["Diff in the orders API: placeOrder changes"] --> S["seam: gql:Mutation.placeOrder"]
  S --> W["web-storefront manifest: place-order"]
  S --> M["mobile-app manifest: quick-buy"]
  S --> U["admin-portal: no journey, reported as uncovered consumer"]
  W --> R["Run the leg locally: PASS or FAIL"]
  M --> N["Not runnable here: UNVERIFIED, with a reason"]
```

Each repo owns its journeys. The API repo never lists its consumers: they declare the seam, and a search finds them.

## Quick start

Needs Node 20+ and git. No dependencies.

```bash
node --test                      # unit tests of the core and the example
node examples/shop/demo.mjs      # end-to-end demo on the fictional shop
```

In your repo (copy `core/*.mjs`, without `test/`, to `tools/journeys/`):

1. Write one journey doc, for example `docs/journeys/place-order.md`, with a transition table, and a walk test ([recipe](recipes/ui-walk-test.md)).
2. Add `docs/journeys/manifest.json`:

   ```json
   { "version": 1, "journeys": [
     { "id": "place-order", "doc": "docs/journeys/place-order.md",
       "zone": ["src/checkout/"], "tests": ["src/checkout/walk.test.mjs"],
       "run": "node --test {files}", "seams": ["gql:Mutation.placeOrder"] } ] }
   ```

3. Run the local gate before push and paste the `--md` block into the PR body:

   ```bash
   node tools/journeys/journeys.mjs check --no-run --base origin/main
   node tools/journeys/journeys.mjs check --base origin/main --md
   node tools/journeys/journeys.mjs check --base origin/main --md --waive "place-order=walk.test.mjs - known fixture drift"
   node tools/journeys/journeys.mjs discover gql:Mutation.placeOrder   # prints search commands, never calls the network
   ```

Exit codes of `check`: 0 pass (or all failures waived), 1 unwaived failure, 2 `UNVERIFIED` (could not run, never a pass), 3 configuration or usage error.

## What is in here

| Path | What |
|---|---|
| [`spec/`](spec/SPEC.md) | the contract: manifest schema, seams, mapper, runner, local gate, PR evidence block, audit |
| [`core/`](core/) | reference implementation, ~340 lines, Node ESM, no dependencies |
| [`recipes/`](recipes/) | copy-paste cookbook: Jest, Vitest, pytest, UI walk, GraphQL, gRPC and events, agent instructions |
| [`skills/journeys/`](skills/journeys/SKILL.md) | an agent skill: init, add, check, discover |
| [`examples/shop/`](examples/shop/) | a tiny fictional shop: two clients sharing a seam, one serving API |
| [`docs/concepts.md`](docs/concepts.md) | the problem, the rules, why no catalog, why local gate + audit instead of per-PR CI |
| [`docs/how-it-runs.md`](docs/how-it-runs.md) | one task end to end, discovery walk, evidence block, periodic audit, measures, rollout, FAQ |

## How it relates to AAP

Journeys are an opt-in extension of [AAP](https://github.com/gitpash/agent-artifact-protocol), the agent-orientation map format. A repo opts in with two keys its `.aap/map.yaml` already allows:

```yaml
profiles:
  enabled: [journeys]
layout:
  journeys: docs/journeys/
```

No schema change, nothing at node level, and the map is not edited when a journey appears. The AAP map's node list is also the search universe for the discovery fallback. Journeys also work without AAP: the default directory is `docs/journeys/`.

## Status and limits

Be skeptical of this until it has been measured on your code.

- The design was exercised in one real multi-repo codebase. **Value outside that codebase is not yet measured.** The suggested measures are in [how-it-runs.md](docs/how-it-runs.md#measures).
- The core derives only GraphQL call seams. gRPC, event and REST seams are hand-written.
- Zones are path prefixes, not globs. Seams are root-field grain.
- `seam-gone` is wrong for repos that only serve a `gql` seam (they do not call it).
- Hand-written seams can be wrong or missing. The checks are warnings that make that visible, not proofs.
- Neighbour journeys are only verified when somebody runs them; otherwise the honest result is `UNVERIFIED: <reason>`.
- Per-PR CI is intentionally omitted: agents run the gate locally and record evidence in the PR body; a periodic audit checks compliance over merged PRs.
- Not goals: merge gating on journey verdicts, test generation, a central catalog.

## License

MIT. See [`LICENSE`](LICENSE).

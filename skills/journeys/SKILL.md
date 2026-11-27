---
name: journeys
description: Set up and use journeys in a repo. init (create manifest and agent instructions), add (a journey with doc, zone, test), check (local gate before push, outputs PR-body block), discover (find consumer repos that share a contract seam). Use when a change touches a user scenario, a contract (GraphQL, gRPC, topic, REST) or when asked about journeys.
---

# journeys

A journey is a user scenario with a doc, a code zone and a test. Repos meet only at **seams** (contract ids such as `gql:Mutation.placeOrder`) found by plain search. There is **no central catalog**: never create one. Spec: `spec/SPEC.md`.

Run the CLI as `node <path>/journeys.mjs`, below written `journeys`.

## check (local gate before push)

1. `journeys check --no-run --base origin/main` to preview touched journeys, `stale`, `seam-gone`, seams.
2. `journeys check --base origin/main --md` to run touched journeys and print the `## Journeys` PR-body block.
   - Exit 1 = unwaived `FAIL`: fix it before marking the PR ready, or pass `--waive "<id>=<test> - <why false positive>"`.
   - Exit 2 = `UNVERIFIED`: could not run; never looks like a pass.
3. `stale` is informational: update the journey doc and walk test if behaviour changed.
4. Paste the `## Journeys` block into the PR body (with `Escalation:` on the first line).
5. Client repos run own journeys only and never print neighbour legs. If your diff changes the **serving side** of a seam (schema, `.proto`, REST route, topic), run `discover` (below).

## discover <seam> (serving side)

1. `journeys discover <seam>` prints the search commands. It runs nothing.
2. Run command 1 (code search) if you have access, otherwise command 2 (grep local clones). If search returns 0 hits, write `Discovery: search, 0 hits (default branch only)` — never "no consumers".
3. For each hit read **only** the matching manifest entry and the doc heading, never the neighbour's code.
4. If the neighbour checkout and environment are available, run its `run` command on a worktree of its default branch. Otherwise write `UNVERIFIED: <reason>`. Never write `PASS` for a leg you did not run.
5. Command 4 (bare field search) lists consumers with no journey: report them as `uncovered consumer`.
6. Escalate (`Escalation: <reason>`) if a breaking/removed/renamed seam has any consumer leg not run.

## add

1. Pick one user-visible scenario. Write `docs/journeys/<id>.md`: a `state | event | guard | next` table and the seams used.
2. Write a table-driven walk test that reads the table (see `recipes/ui-walk-test.md`).
3. Add an entry to `docs/journeys/manifest.json`: `id`, `doc`, `zone` (path prefixes), `tests`, `run` with `{files}`, `seams`. Declare only canonical server-side seam ids.
4. `journeys check --no-run` to validate the manifest, then `journeys check --md` to run it.

## init

1. Create `docs/journeys/manifest.json` as `{ "version": 1, "journeys": [] }`.
2. Add to `.aap/map.yaml` if the repo uses AAP: `profiles.enabled: [journeys]` and `layout.journeys: docs/journeys/`. Do not edit any other map.
3. Add the `## Journeys` duty to the repo's agent instructions (`recipes/claude-md.md`). Serving repos get the serving-side trigger variant (no manifest, no runner).
4. Do **not** add a per-PR CI workflow. Init is optional: a repo without a manifest is simply reported "not covered".
5. Start with ONE journey. Do not try to cover the repo.

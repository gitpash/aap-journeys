---
name: journeys
description: Set up and use journeys in a repo. init (create manifest and agent instructions), add (a journey with doc, zone, test), check (which journeys does my diff touch and do they hold), discover (find other repos that share a contract seam). Use when a change touches a user scenario, a contract (GraphQL, gRPC, topic, REST) or when asked about journeys.
---

# journeys

A journey is a user scenario with a doc, a code zone and a test. Repos meet only at **seams** (contract ids such as `gql:Mutation.placeOrder`) found by plain search. There is **no central catalog**: never create one. Spec: `spec/SPEC.md`.

Run the CLI as `node <path>/journeys.mjs`, below written `journeys`.

## check (before every push)

1. `journeys check --no-run` to see touched journeys, `stale`, `seam-gone`, seams.
2. `journeys check --base origin/main` to run them. Exit 1 = a journey FAILED: fix it. Exit 2 = SKIPPED: say why, it is never a pass.
3. `stale`: update the journey doc and walk test, or write the reason in the PR body.
4. End your report and PR body with the `## Journeys` block (format in `recipes/claude-md.md`).
5. Own journeys only, unless your diff changes the **serving side** of a seam (a root field or its shape, a gRPC method, a topic). Then also run `discover` (below).

## discover <seam>

1. `journeys discover <seam>` prints the search commands. It runs nothing.
2. Run command 1 (code search) if you have access, otherwise command 2 (grep local clones). State which method you used.
3. For each hit read **only** the matching manifest entry and the doc heading, never the neighbour's code.
4. If the neighbour checkout and environment are available, run its `run` command on a worktree of its default branch. Otherwise write `not verified: <reason>`. Never write PASS for a leg you did not run.
5. Command 4 (bare field search) lists consumers with no journey: report them as `uncovered consumer`.
6. A client-side agent lists hits and runs none of them. A serving-side change also gets a `Contract change:` line.

## add

1. Pick one user-visible scenario. Write `docs/journeys/<id>.md`: a `state | event | guard | next` table and the seams used.
2. Write a table-driven walk test that reads the table (see `recipes/ui-walk-test.md`).
3. Add an entry to `docs/journeys/manifest.json`: `id`, `doc`, `zone` (path prefixes), `tests`, `run` with `{files}`, `seams`. Declare only canonical server-side seam ids.
4. `journeys check --no-run` to validate the manifest, then `journeys check` to run it.

## init

1. Create `docs/journeys/manifest.json` as `{ "version": 1, "journeys": [] }`.
2. Add to `.aap/map.yaml` if the repo uses AAP: `profiles.enabled: [journeys]` and `layout.journeys: docs/journeys/`. Do not edit any other map.
3. Add the `## Journeys` duty to the repo's agent instructions (`recipes/claude-md.md`). Serving repos get the short variant.
4. Optional: the CI comment (`recipes/github-actions/`). Init is optional: a repo without a manifest is simply reported "not covered".
5. Start with ONE journey. Do not try to cover the repo.

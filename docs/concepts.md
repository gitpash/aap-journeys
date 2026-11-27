# Concepts

## The problem

Unit tests prove that a function works. They do not prove that a *user scenario* still holds after someone changes code in another feature, or in another repo.

Take "place an order". A web storefront and a mobile app both call the same `placeOrder` mutation on an orders API. Each repo's tests are green. Nobody's tests say that the whole story still works when the API team reshapes `placeOrder`. The author of that change does not know the mobile app exists, and an AI coding agent working in the API repo knows even less: it only sees its own checkout.

Journeys answer one question, for people and for agents: **which scenarios does my diff touch, and do they still hold?**

## Rules

1. **No central catalog.** No file lists all journeys or all seams. A hand-kept cross-cutting list drifts the moment a leg is added, renamed or deleted elsewhere, and it only grows. Adding, renaming or forgetting a journey never breaks anything.
2. **Knowledge lives in the leg that uses it.** Each repo keeps its own manifest; an entry may list the seams it depends on.
3. **Discovery is a search, not a lookup.** Search for the seam string; the repos you find are the neighbours.
4. **The core is tiny and copyable.** A mapper, a runner and a seam extractor are ~340 lines with zero dependencies. Copy them into each adopting repo; promote to a shared package only after a third repo adopts.
5. **Honest status.** A journey that could not run is `UNVERIFIED: <reason>` (exit 2). A waived failure is `WAIVED: <test> - <reason>`. Neither ever looks like `PASS`.
6. **Local gate + audit, not per-PR CI.** Agents run journeys locally before push and paste the evidence block into the PR body; a periodic audit checks compliance over merged PRs.

## Where journeys sit in the pipeline

```
lint/types (hard stop) -> unit tests (hard stop) -> journeys (graded, never blocks merge) -> review
```

Lint, types, and unit tests remain hard stops. Journeys are a graded signal: an unwaived `FAIL` must be fixed or waived before review, `Escalation:` flags human attention when a trigger fires, and nothing in journeys blocks a merge.

## Why local gate + audit instead of per-PR CI (v1 -> v2)

The first design ran journeys as a soft-fail GitHub Actions job that posted a sticky comment on every PR. In practice, three things broke that model:

1. **Nobody reads noisy bot comments.** A soft-fail sticky comment blends into PR noise; reviewers skim past it.
2. **CI cannot run what matters most.** Cross-repo neighbour checks need local clones or org-wide code search, so CI ended up printing commands it could not run itself.
3. **CI minutes are not free.** Paying for an extra workflow on every push just to re-print a table that the coding agent already ran locally wastes budget.

Workflow v2 replaces per-PR CI with three lighter pieces:
- **Local gate before push:** the agent runs `journeys check --base origin/main --md` locally and pastes the `## Journeys` block directly into the PR body.
- **Explicit escalation:** `Escalation: none|<reason>` sits on the first line of the block so a reviewer sees in two seconds whether human judgment is needed.
- **Periodic audit:** roughly every four weeks, a manual pass over merged PRs measures block presence, waiver rate, and real catches — without paying CI cost on every commit.

## The pieces

| Piece | What it is |
|---|---|
| Journey doc | A short markdown file: a `state \| event \| guard \| next` table and the contracts used |
| Walk test | A test that reads the table and asserts every row, so doc and code cannot drift silently |
| Manifest | Per repo: `id`, `doc`, `zone` (path prefixes), `tests`, `run` command with `{files}`, optional `seams` |
| Mapper | Turns a git diff into "touched journeys", `stale` (info), `seam-touched`, `seam-gone` |
| Runner | Runs only the touched journeys locally. Exit 0 `PASS`, 1 `FAIL`, 2 `UNVERIFIED` (never a pass) |
| Seam | A canonical contract id: `gql:Mutation.placeOrder`, `grpc:pkg.Service/Method`, `event:topic`, `rest:POST /path` |
| Evidence block | The `## Journeys` section in the PR body (`Escalation:`, `Own:`, `Contract change:`), readable in ten seconds |

## Seams: why contract ids and not pointers

Web and mobile do not know about each other. They meet only at the contract. So journeys meet there too.

Why not "leg A names repo B"? Because that follows the wrong edge. A pointer dangles when a leg is deleted, and it needs N times M updates when a consumer is added. A seam string is declared by each consumer about the contract it uses, and found by search from the server side, which is exactly where the break would originate.

Seams use the canonical **server-side** name only. Clients name operations however they like (`SubmitCheckout`, `Buy`), but both resolve to `gql:Mutation.placeOrder`.

| Part | Derived or hand-written |
|---|---|
| Contracts a client repo **calls** | **Derived** from its operation documents at check time. Nothing stored. |
| `seams` on a manifest entry | **Hand-written**, local, the only human judgment |
| `seam-gone` | A declared seam is no longer in the repo's code: warning |
| `seam-touched` | A changed operation whose root field is a declared seam marks that journey touched, even outside its zone |
| `stale` | Zone code changed without doc or test changes (informational only) |

## Why no catalog (anti-fragility)

| Failure | With a central catalog | With manifests plus search |
|---|---|---|
| A leg is added | Catalog is wrong until someone edits it | Found on the next search |
| A leg is renamed or deleted | Dangling entry, silent drift | Gone from search; `seam-gone` fires in its own repo |
| A repo forgets to adopt | It looks covered, or the list blocks | Reported "not covered" or `uncovered consumer`, nothing breaks |
| The search is down or lagging | Not applicable | Fallback: grep local clones; record `0 hits (default branch only)` honestly |
| Two repos disagree about a contract | Merge conflict in a shared file | Each is right about its own side; both are found |
| Adoption is partial for years | The catalog is a half-truth | Each adopted repo is complete on its own |

## What it does not do

It does not generate tests, gate merges on journey verdicts, run per-PR CI jobs, derive field-level seams, or prove a neighbour works unless somebody actually runs the neighbour's journey. It makes the question visible and the answer recorded. See [how-it-runs.md](how-it-runs.md) for practice and [../spec/SPEC.md](../spec/SPEC.md) for the contract.

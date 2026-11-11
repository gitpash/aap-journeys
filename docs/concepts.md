# Concepts

## The problem

Unit tests prove that a function works. They do not prove that a *user scenario* still holds after someone changes code in another feature, or in another repo.

Take "place an order". A web storefront and a mobile app both call the same `placeOrder` mutation on an orders API. Each repo's tests are green. Nobody's tests say that the whole story still works when the API team reshapes `placeOrder`. The author of that change does not know the mobile app exists, and an AI coding agent working in the API repo knows even less: it only sees its own checkout.

Journeys answer one question, for people and for agents: **which scenarios does my diff touch, and do they still hold?**

## Rules

1. **No central catalog.** No file lists all journeys or all seams. A hand-kept cross-cutting list drifts the moment a leg is added, renamed or deleted elsewhere, and it only grows. Adding, renaming or forgetting a journey never breaks anything.
2. **Knowledge lives in the leg that uses it.** Each repo keeps its own manifest; an entry may list the seams it depends on.
3. **Discovery is a search, not a lookup.** Search for the seam string; the repos you find are the neighbours.
4. **The core is tiny and copyable.** A mapper, a runner and a seam extractor are about 300 lines. They live in each adopting repo, or you vendor them. Promote them to a shared package only after a third repo adopts.
5. **Honest status.** A journey that did not run is `not run`, `SKIPPED` or `not verified`. Never a pass.

## The pieces

| Piece | What it is |
|---|---|
| Journey doc | A short markdown file: a `state \| event \| guard \| next` table and the contracts used |
| Walk test | A test that reads the table and asserts every row, so doc and code cannot drift silently |
| Manifest | Per repo: `id`, `doc`, `zone` (path prefixes), `tests`, `run` command with `{files}`, optional `seams` |
| Mapper | Turns a git diff into "touched journeys", `stale`, `seam-touched`, `seam-gone` |
| Runner | Runs only the touched journeys. Exit 0 pass, 1 fail, 2 skipped (never a pass) |
| Seam | A canonical contract id: `gql:Mutation.placeOrder`, `grpc:pkg.Service/Method`, `event:topic`, `rest:POST /path` |
| Evidence block | The `## Journeys` section a change ends with, so a reviewer can verify in ten seconds |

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
| `stale` | Zone code changed but neither doc nor test did |

## Why no catalog (anti-fragility)

| Failure | With a central catalog | With manifests plus search |
|---|---|---|
| A leg is added | Catalog is wrong until someone edits it | Found on the next search |
| A leg is renamed or deleted | Dangling entry, silent drift | Gone from search; `seam-gone` fires in its own repo |
| A repo forgets to adopt | It looks covered, or the list blocks | Reported "not covered" or `uncovered consumer`, nothing breaks |
| The search is down or lagging | Not applicable | Fallback: grep local clones; say which method was used |
| Two repos disagree about a contract | Merge conflict in a shared file | Each is right about its own side; both are found |
| Adoption is partial for years | The catalog is a half-truth | Each adopted repo is complete on its own |

## What it does not do

It does not generate tests, gate merges, derive field-level seams, or prove a neighbour works unless somebody actually runs the neighbour's journey. It makes the question visible and the answer recorded. See [how-it-runs.md](how-it-runs.md) for practice and [../spec/SPEC.md](../spec/SPEC.md) for the contract.

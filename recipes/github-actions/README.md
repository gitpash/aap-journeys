# Recipe: GitHub Actions soft-fail sticky comment

Every PR gets one comment, updated in place on each push, with the journeys the PR touched, `stale`, `seam-gone`, seams and the `discover` hint. The job never blocks merge: a red journey is a visible row, not a failed check. If you later want blocking, make the job required in branch protection, but decide that from measured flake rates, not up front.

Files:

- [`journeys.yml`](journeys.yml): the workflow, copy to `.github/workflows/`.
- [`upsert-comment.mjs`](upsert-comment.mjs): posts or updates the comment, found by the hidden marker `<!-- journeys-check -->` that the report starts with. Uses the preinstalled `gh` CLI.

Copy the core (`core/*.mjs` without `test/`) and `upsert-comment.mjs` to `tools/journeys/` in the adopting repo and keep the `node tools/journeys/journeys.mjs` path, or change it.

Notes:

- `fetch-depth: 0` is required: the check needs the merge-base with the base branch.
- `continue-on-error: true` on the check step is the soft-fail. The step's exit code is still saved so the comment can say so.
- Pull requests from forks get a read-only token and the comment step fails. The workflow tolerates it; the report is still in the job summary.
- Status: the workflow YAML parses, and the upsert logic is unit tested, but this exact workflow has not been run on GitHub from this repository.

Manual migration path from a repo with a comment already: keep the marker the same so the old comment is updated, not duplicated.

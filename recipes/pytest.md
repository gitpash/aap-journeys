# Recipe: pytest integration walk

A backend journey walks several calls in order (create, pay, ship) against a test database. If the database is not reachable the journey must report `UNVERIFIED` (exit 2), never green.

```json
{ "id": "refund", "doc": "docs/journeys/refund.md",
  "zone": ["app/refunds/", "app/payments/refund"],
  "tests": ["tests/journeys/test_refund_walk.py"],
  "run": "sh scripts/journey-pytest.sh {files}",
  "seams": ["rest:POST /v1/refunds", "event:orders.refunded"] }
```

`scripts/journey-pytest.sh`:

```sh
#!/bin/sh
# Exit 2 (UNVERIFIED) when the database is not available, so the report never shows a false pass.
pg_isready -q -h "${DB_HOST:-localhost}" || { echo "database not reachable" >&2; exit 2; }
exec python -m pytest -q "$@"
```

Pytest exits 1 on failure and 5 when it collected nothing. Exit 5 is treated as `FAIL` by the runner, which is what you want: a journey with no collected tests is broken.

Local gate before push: run `node tools/journeys/journeys.mjs check --base origin/main --md`. Without the database running, the PR block records `UNVERIFIED: database not reachable` honestly.

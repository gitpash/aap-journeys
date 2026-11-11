# Recipe: Jest

Manifest entry (`docs/journeys/manifest.json`):

```json
{ "id": "place-order", "doc": "docs/journeys/place-order.md",
  "zone": ["src/checkout/"], "tests": ["src/checkout/walk.test.ts"],
  "run": "npx jest {files} --no-coverage --passWithNoTests=false" }
```

CI: run the check, never the whole suite, in the journey job.

```yaml
- run: node tools/journeys/journeys.mjs check --base origin/${{ github.base_ref }} --out journeys-report.md
```

Notes: `--passWithNoTests=false` makes a mistyped test path fail instead of passing silently. Jest exits 1 on failure, which is the FAIL contract.

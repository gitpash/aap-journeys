# Recipe: Vitest

```json
{ "id": "place-order", "doc": "docs/journeys/place-order.md",
  "zone": ["src/checkout/"], "tests": ["src/checkout/walk.test.ts"],
  "run": "npx vitest run {files}" }
```

Use `vitest run`, not bare `vitest`: the bare command starts watch mode and never exits.

Local gate before push: same as [jest.md](jest.md), only the manifest `run` differs.

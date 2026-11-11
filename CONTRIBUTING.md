# Contributing

Small and boring is the goal. The core has no dependencies and should stay around 300 lines.

- Run the tests: `node --test` (Node 20 or newer). All must pass.
- The spec is the contract. A change to behaviour starts in `spec/SPEC.md` and `spec/manifest.schema.json`, then the core and tests.
- Keep the core free of network calls. `discover` only prints commands.
- Do not add a catalog, an index or a server. Cross-repo discovery stays a search.
- Recipes must stay copy-paste short: one manifest snippet, one CI snippet.
- Commits follow Conventional Commits (`feat:`, `fix:`, `docs:`, `test:`, `chore:`).
- Examples use the fictional shop domain only.

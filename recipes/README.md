# Recipes

Copy-paste starting points. Each has a manifest snippet and a CI snippet. All assume the `journeys` CLI from [`../core`](../core) (or your own copy of it).

| Recipe | Use when |
|---|---|
| [jest.md](jest.md) | the journey test is a Jest file |
| [vitest.md](vitest.md) | the journey test is a Vitest file |
| [pytest.md](pytest.md) | a backend or integration walk in Python |
| [ui-walk-test.md](ui-walk-test.md) | a UI state machine, doc table drives the test |
| [graphql-seams.md](graphql-seams.md) | clients call a GraphQL API |
| [grpc-event-seams.md](grpc-event-seams.md) | gRPC methods or message topics are the contract |
| [github-actions/](github-actions/) | soft-fail sticky PR comment |
| [claude-md.md](claude-md.md) | the agent duty and the `## Journeys` block |
| [`../skills/journeys/SKILL.md`](../skills/journeys/SKILL.md) | an agent skill: init, add, check, discover |

The manifest `run` command must exit 0 pass, 1 fail, 2 cannot run. Most test runners already do 0 and 1. For 2, wrap the command so a missing prerequisite exits 2 (see the pytest recipe).

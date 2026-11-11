# Recipe: gRPC and event seams

The core derives only GraphQL seams. For gRPC methods and message topics you **write the seams by hand** and everything else (search, discovery, the report) works the same.

```json
{ "id": "cancel-order", "doc": "docs/journeys/cancel-order.md",
  "zone": ["src/cancel/"], "tests": ["src/cancel/walk.test.ts"],
  "run": "npx vitest run {files}",
  "seams": ["grpc:shop.orders.OrderService/Cancel", "event:orders.cancelled"] }
```

Ids: `grpc:<package.Service>/<Method>` as written in the `.proto`, `event:<topic name>` as configured on the broker. Always the server-side name.

Optional lint (shell, no dependencies) that every declared gRPC seam still exists in your `.proto` files. Run it in CI next to the check:

```sh
jq -r '.journeys[].seams // [] | .[] | select(startswith("grpc:"))' docs/journeys/manifest.json |
while read -r s; do
  svc=$(echo "${s#grpc:}" | sed 's|.*\.||; s|/.*||'); m=${s##*/}
  grep -rqE "service +$svc" --include='*.proto' . && grep -rqE "rpc +$m *\(" --include='*.proto' . \
    || echo "seam-gone: $s"
done
```

Finding neighbours: `journeys discover grpc:shop.orders.OrderService/Cancel` prints a search for the exact string. A serving repo changing the `Cancel` method runs it and checks each hit's journey.

Limit: nothing detects a change to a `.proto` method automatically (the core has no proto parser). The agent duty is to name the contract in the plan and run `discover`; see [claude-md.md](claude-md.md).

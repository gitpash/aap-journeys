# Recipe: GraphQL seams

A client calls a server field through whatever operation name it likes. The contract is the **root field**: `gql:<Query|Mutation|Subscription>.<field>`.

```graphql
# client operation: name and alias are the client's business
mutation SubmitCheckout($input: PlaceOrderInput!) {
  receipt: placeOrder(input: $input) { orderId }
}
```

derives the seam `gql:Mutation.placeOrder`. Declare it by hand on the journey that depends on it:

```json
{ "id": "place-order", "...": "...", "seams": ["gql:Mutation.placeOrder"] }
```

What the core derives for you, with no stored data: the set of seams your repo calls, from `*.graphql`, `*.gql` and `gql` or `graphql` template tags in `*.js`, `*.jsx`, `*.ts`, `*.tsx`, `*.mjs`. Generated files (`__generated__/`, `*.generated.*`, `*.d.ts`, `@generated` headers) are skipped.

What you get from it: `seam-touched` (you edited an operation that a journey declares), `seam-gone` (a declared seam is no longer called), and `journeys discover gql:Mutation.placeOrder` to find the other repos that share the seam.

Limits: root fields only. Fragments defined in other files do not add seams (they cannot add root fields). Operations built from string concatenation are invisible. Serving repos that declare a `gql` seam will get `seam-gone` because they do not call it: leave serving-side seams out of their manifests, or accept the warning.

Local gate before push: `node tools/journeys/journeys.mjs check --base origin/main --md`.

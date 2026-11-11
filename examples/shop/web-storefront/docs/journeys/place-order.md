# Journey: place an order (web storefront)

A shopper reviews the cart, enters payment, and the order is accepted or fails.

The table is the source of truth. `src/checkout/walk.test.mjs` reads it and walks every row,
so the doc and the code cannot drift apart silently.

| state | event | guard | next |
|---|---|---|---|
| cart | CHECKOUT | hasItems | payment |
| cart | CHECKOUT | !hasItems | cart |
| payment | SUBMIT | cardValid | placing |
| payment | SUBMIT | !cardValid | payment |
| placing | ORDER_OK | - | confirmed |
| placing | ORDER_FAILED | - | payment |
| confirmed | CHECKOUT | - | confirmed |

Contract used: `gql:Mutation.placeOrder` (served by the orders API).

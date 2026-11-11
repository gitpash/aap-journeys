# Journey: quick buy (mobile app)

One tap on a saved item places an order, then the screen polls the order status.

| state | event | guard | next |
|---|---|---|---|
| idle | TAP_BUY | - | placing |
| placing | ORDER_OK | - | waiting |
| waiting | STATUS_SHIPPED | - | done |

Contracts used: `gql:Mutation.placeOrder`, `gql:Query.orderStatus`.

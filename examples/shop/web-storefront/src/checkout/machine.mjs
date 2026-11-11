// Pure state machine for the checkout flow. No I/O so the walk test can drive it directly.
export function next(state, event, ctx = {}) {
  switch (`${state}/${event}`) {
    case 'cart/CHECKOUT': return ctx.hasItems ? 'payment' : 'cart';
    case 'payment/SUBMIT': return ctx.cardValid ? 'placing' : 'payment';
    case 'placing/ORDER_OK': return 'confirmed';
    case 'placing/ORDER_FAILED': return 'payment';
    default: return state; // unknown events are ignored, never thrown
  }
}

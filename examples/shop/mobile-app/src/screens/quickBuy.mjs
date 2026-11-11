const table = { 'idle/TAP_BUY': 'placing', 'placing/ORDER_OK': 'waiting', 'waiting/STATUS_SHIPPED': 'done' };
export const next = (state, event) => table[`${state}/${event}`] ?? state;

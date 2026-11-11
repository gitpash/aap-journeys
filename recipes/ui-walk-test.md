# Recipe: table-driven walk for a UI state machine

The journey doc holds the transition table. The test reads the table and asserts every row, so a row added to the doc without code, or code changed without the doc, fails the test.

Doc (`docs/journeys/place-order.md`):

```markdown
| state | event | guard | next |
|---|---|---|---|
| cart | CHECKOUT | hasItems | payment |
| cart | CHECKOUT | !hasItems | cart |
| payment | SUBMIT | cardValid | placing |
```

Test (framework-neutral, `node --test`; adapt `test()` and `assert` to Jest or Vitest):

```js
const doc = readFileSync(new URL('../../docs/journeys/place-order.md', import.meta.url), 'utf8');
const rows = doc.split('\n').filter((l) => l.startsWith('|')).slice(2)
  .map((l) => l.split('|').slice(1, -1).map((c) => c.trim()));

for (const [state, event, guard, expected] of rows) {
  test(`${state} --${event}[${guard}]--> ${expected}`, () => {
    const ctx = guard === '-' ? {} : { [guard.replace('!', '')]: !guard.startsWith('!') };
    assert.equal(next(state, event, ctx), expected);
  });
}
```

Keep the machine a pure function (`next(state, event, ctx)`) with no I/O so the walk needs no mocks. A complete working version is in [`../examples/shop/web-storefront`](../examples/shop/web-storefront).

Manifest: put the machine directory and the query files in `zone`, the doc and the walk test in `doc` and `tests`. Rule of thumb for agents: new behaviour in the zone gets a new row in the same change.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { next } from './machine.mjs';

// Table-driven walk: every row of the journey doc becomes one assertion.
const doc = readFileSync(new URL('../../docs/journeys/place-order.md', import.meta.url), 'utf8');
const rows = doc.split('\n').filter((l) => l.startsWith('|')).slice(2) // skip header and separator
  .map((l) => l.split('|').slice(1, -1).map((c) => c.trim()));

test('journey doc has rows', () => assert.ok(rows.length >= 5));

for (const [state, event, guard, expected] of rows) {
  test(`${state} --${event}[${guard}]--> ${expected}`, () => {
    // Guard `x` means ctx.x is true, `!x` means false, `-` means no guard.
    const ctx = guard === '-' ? {} : { [guard.replace('!', '')]: !guard.startsWith('!') };
    assert.equal(next(state, event, ctx), expected);
  });
}

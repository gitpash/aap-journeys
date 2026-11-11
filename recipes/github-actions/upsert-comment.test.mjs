import assert from 'node:assert/strict';
import test from 'node:test';
import { MARKER, plan } from './upsert-comment.mjs';

const body = `${MARKER}\n### Journeys\n`;

test('creates when no marked comment exists', () => {
  assert.deepEqual(plan([{ id: 1, body: 'lgtm' }], body), { method: 'POST' });
});

test('updates the existing marked comment', () => {
  assert.deepEqual(plan([{ id: 1, body: 'lgtm' }, { id: 2, body: `old ${MARKER}` }], body), { method: 'PATCH', id: 2 });
});

test('refuses a report without the marker', () => {
  assert.throws(() => plan([], 'no marker'));
});

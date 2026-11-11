import assert from 'node:assert/strict';
import test from 'node:test';
import { mapJourneys } from '../mapper.mjs';

const j = { id: 'J', doc: 'docs/j.md', zone: ['src/flow'], tests: ['src/flow.test.js'], run: 'x {files}', seams: ['gql:Mutation.m'] };
const map = (over) => mapJourneys({ journeys: [j], changed: [], calledSeams: new Set(['gql:Mutation.m']), changedOpSeams: new Set(), ...over });

test('nothing changed: nothing touched', () => assert.equal(map({}).touched.length, 0));

test('zone prefix matches siblings; zone-only change is stale', () => {
  const r = map({ changed: ['src/flowExtra.js'] }).rows[0];
  assert.ok(r.touched && r.stale);
});

test('listed test is not zone code, and a test change clears stale', () => {
  const r = map({ changed: ['src/flow.test.js', 'src/flow/a.js'] }).rows[0];
  assert.deepEqual(r.zoneFiles, ['src/flow/a.js']);
  assert.ok(r.testTouched && !r.stale);
});

test('doc-only change touches without stale', () => {
  const r = map({ changed: ['docs/j.md'] }).rows[0];
  assert.ok(r.touched && !r.stale);
});

test('seam-touched marks the journey even outside its zone', () => {
  const m = map({ changed: ['elsewhere/Op.graphql'], changedOpSeams: new Set(['gql:Mutation.m']) });
  assert.ok(m.rows[0].touched);
  assert.deepEqual(m.rows[0].seamTouched, ['gql:Mutation.m']);
  assert.ok(!m.rows[0].stale);
});

test('seam-gone when a declared gql seam is no longer called', () => {
  assert.deepEqual(map({ calledSeams: new Set() }).rows[0].seamGone, ['gql:Mutation.m']);
});

test('non-gql seams are never reported gone (cannot be derived)', () => {
  const g = { ...j, seams: ['event:order.placed'] };
  assert.deepEqual(mapJourneys({ journeys: [g], changed: [], calledSeams: new Set(), changedOpSeams: new Set() }).rows[0].seamGone, []);
});

test('discovery seams: declared seams of touched journeys plus directly changed ones', () => {
  const m = map({ changed: ['src/flow/a.js'], changedOpSeams: new Set(['gql:Query.other']) });
  assert.deepEqual(m.seams, ['gql:Mutation.m', 'gql:Query.other']);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { isGenerated, seamsOfDocument, seamsOfFile } from '../seams.mjs';

const set = (...a) => new Set(a);

test('mutation root field, operation name ignored', () => {
  assert.deepEqual(seamsOfDocument('mutation Whatever($i: In!) { placeOrder(input: $i) { id } }'), set('gql:Mutation.placeOrder'));
});

test('alias yields the real field', () => {
  assert.deepEqual(seamsOfDocument('mutation { receipt: placeOrder(input: {a: {b: 1}}) { id } }'), set('gql:Mutation.placeOrder'));
});

test('arg-less queries and anonymous shorthand', () => {
  assert.deepEqual(seamsOfDocument('query Me { viewer { id } }'), set('gql:Query.viewer'));
  assert.deepEqual(seamsOfDocument('{ viewer { id } }'), set('gql:Query.viewer'));
});

test('several root fields and several operations', () => {
  const d = 'query A { one two(x: 1) { id } } subscription S { orderUpdated { id } }';
  assert.deepEqual(seamsOfDocument(d), set('gql:Query.one', 'gql:Query.two', 'gql:Subscription.orderUpdated'));
});

test('nested fields, fragments, directives, __typename are not seams', () => {
  const d = 'fragment F on Order { id } query Q { orders @include(if: $x) { ...F items { sku } __typename } }';
  assert.deepEqual(seamsOfDocument(d), set('gql:Query.orders'));
});

test('comments and strings cannot fake or hide fields', () => {
  const d = 'query Q { # fake: nope {\n real(arg: "} { fake2") { id } }';
  assert.deepEqual(seamsOfDocument(d), set('gql:Query.real'));
});

test('SDL types are not operations', () => {
  assert.equal(seamsOfDocument('type Query { orderStatus(id: ID!): String }').size, 0);
});

test('gql tags in code, with interpolation', () => {
  const src = 'const q = gql`query Q { orderStatus(id: 1) { state } ${frag} }`; const n = 1;';
  assert.deepEqual(seamsOfFile('a.ts', src), set('gql:Query.orderStatus'));
});

test('generated files are skipped', () => {
  assert.ok(isGenerated('src/__generated__/ops.ts'));
  assert.ok(isGenerated('src/a.graphql', '# @generated\nquery Q { x }'));
  assert.equal(seamsOfFile('src/gen.generated.ts', 'gql`query Q { x }`').size, 0);
});

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { appendFileSync, cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { main } from '../cli.mjs';
import { discoverCommands } from '../discover.mjs';

const shop = fileURLToPath(new URL('../../examples/shop/', import.meta.url));
const git = (cwd, ...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...a], { cwd, stdio: 'ignore' });

function repo(name) {
  const dir = join(mkdtempSync(join(tmpdir(), 'e2e-')), name);
  cpSync(join(shop, name), dir, { recursive: true });
  git(dir, 'init', '-q'); git(dir, 'add', '.'); git(dir, 'commit', '-qm', 'init');
  return dir;
}
const check = (dir, ...a) => main(['check', '--base', 'HEAD', ...a], dir);

test('clean tree: nothing touched, exit 0', () => {
  const r = check(repo('web-storefront'));
  assert.equal(r.code, 0);
  assert.match(r.text, /No journey zone touched/);
});

test('edit in zone with a doc row: PASS and not stale', () => {
  const dir = repo('web-storefront');
  appendFileSync(join(dir, 'src/checkout/machine.mjs'), '\n// edit\n');
  appendFileSync(join(dir, 'docs/journeys/place-order.md'), '\nNote.\n');
  const r = check(dir);
  assert.equal(r.code, 0);
  assert.match(r.text, /\| place-order \| 1 \| yes \| no \| no \|.*\| PASS \|/);
});

test('zone edit without doc or test: stale (info), still exit 0', () => {
  const dir = repo('web-storefront');
  appendFileSync(join(dir, 'src/checkout/machine.mjs'), '\n// edit\n');
  const r = check(dir);
  assert.equal(r.code, 0);
  assert.match(r.text, /stale \(info\): `place-order`/);
});

test('seam-touched outside the zone, and the base version counts after deletion; client report omits neighbour legs', () => {
  const dir = repo('mobile-app');
  rmSync(join(dir, 'src/queries/Buy.graphql'));
  const r = check(dir, '--no-run');
  assert.match(r.text, /gql:Mutation\.placeOrder \(touched\)/);
  assert.match(r.text, /seam-gone: `quick-buy` declares `gql:Mutation\.placeOrder`/);
  assert.match(r.text, /not run/);
  assert.doesNotMatch(r.text, /Neighbour legs/);
});

test('a failing test exits 1, and --md flags Escalation; --waive records WAIVED and exits 0', () => {
  const dir = repo('web-storefront');
  writeFileSync(join(dir, 'src/checkout/machine.mjs'), 'export const next = () => "broken";\n');
  const r = check(dir, '--md');
  assert.equal(r.code, 1);
  assert.match(r.text, /Escalation: FAIL without waiver \(place-order\)/);
  assert.match(r.text, /Own: place-order FAIL/);

  const w = check(dir, '--md', '--waive', 'place-order=walk.test.mjs - known fixture drift');
  assert.equal(w.code, 0);
  assert.match(w.text, /Escalation: none/);
  assert.match(w.text, /Own: place-order WAIVED: walk\.test\.mjs - known fixture drift/);
});

test('malformed --waive is a usage error (exit 3)', () => {
  const r = check(repo('web-storefront'), '--waive', 'missing-equals');
  assert.equal(r.code, 3);
});

test('repo without a manifest is "not covered", exit 0', () => {
  const r = main(['check'], repo('orders-api'));
  assert.equal(r.code, 0);
  assert.match(r.text, /not covered/);
});

test('invalid manifest is a config error, never green', () => {
  const dir = repo('web-storefront');
  writeFileSync(join(dir, 'docs/journeys/manifest.json'), '{"version":1,"journeys":[{"id":"x"}]}');
  assert.equal(check(dir).code, 3);
});

test('discover prints commands and rejects non-seams', () => {
  const out = discoverCommands('gql:Mutation.placeOrder').join('\n');
  assert.match(out, /gh search code '"gql:Mutation\.placeOrder"'/);
  assert.match(out, /0 hits \(default branch only\)/);
  assert.match(out, /git -C/);
  assert.match(out, /extension graphql/);
  assert.throws(() => discoverCommands('placeOrder'));
  assert.equal(main(['discover', 'gql:Query.x'], shop).code, 0);
});

test('the shop demo runs end to end and finds the neighbour', () => {
  const out = execFileSync(process.execPath, [join(shop, 'demo.mjs')], { encoding: 'utf8' });
  assert.match(out, /Own: place-order PASS/);
  assert.match(out, /mobile-app\/docs\/journeys\/manifest\.json/);
});

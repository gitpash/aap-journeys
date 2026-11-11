import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { journeysDir, loadManifest, validate } from '../manifest.mjs';

const good = { id: 'a', doc: 'd.md', zone: ['src/'], tests: ['t.js'], run: 'x {files}', seams: ['gql:Query.a'] };

test('valid manifest passes', () => assert.deepEqual(validate({ version: 1, journeys: [good] }), []));

test('reports each problem', () => {
  const errs = validate({ version: 2, journeys: [{ ...good, run: 'x', seams: ['nope'] }, good, good] }, (p) => p !== 't.js');
  assert.ok(errs.some((e) => e.includes('version')));
  assert.ok(errs.some((e) => e.includes('{files}')));
  assert.ok(errs.some((e) => e.includes('bad seam')));
  assert.ok(errs.some((e) => e.includes('duplicate id')));
  assert.ok(errs.some((e) => e.includes('test not found')));
});

test('layout.journeys is read from the AAP map, default otherwise', () => {
  const root = mkdtempSync(join(tmpdir(), 'mf-'));
  assert.equal(journeysDir(root), 'docs/journeys/');
  mkdirSync(join(root, '.aap'));
  writeFileSync(join(root, '.aap/map.yaml'), 'profiles:\n  enabled: [journeys]\nlayout:\n  src: src/\n  journeys: qa/journeys/\n');
  assert.equal(journeysDir(root), 'qa/journeys/');
});

test('no manifest means not adopted, not an error', () => {
  assert.equal(loadManifest(mkdtempSync(join(tmpdir(), 'mf-'))), null);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { renderReport } from '../render.mjs';
import { mapJourneys } from '../mapper.mjs';
import { exitCode, runJourney } from '../runner.mjs';

const jr = (run, tests = ['a b.js']) => ({ id: 'J', tests, run });
const status = (run, tests) => runJourney(jr(run, tests), process.cwd()).status;

test('exit code contract', () => {
  assert.equal(status('exit 0'), 'PASS');
  assert.equal(status('exit 1'), 'FAIL');
  assert.equal(status('exit 2'), 'SKIPPED');
  assert.equal(status('exit 7'), 'FAIL');
  assert.equal(status('kill -9 $$'), 'FAIL');
  assert.equal(status('no-such-binary-xyz {files}'), 'FAIL');
});

test('{files} is substituted with single-quoted paths', () => {
  assert.equal(status('set -- {files} && test $# -eq 2', ['a b.js', "it's.js"]), 'PASS');
});

test('CLI exit: FAIL beats SKIPPED beats PASS', () => {
  const r = (status) => ({ status });
  assert.equal(exitCode([r('PASS'), r('SKIPPED'), r('FAIL')]), 1);
  assert.equal(exitCode([r('PASS'), r('SKIPPED')]), 2);
  assert.equal(exitCode([r('PASS')]), 0);
  assert.equal(exitCode([]), 0);
});

const mapOf = (changed) => mapJourneys({
  journeys: [{ id: 'J', doc: 'd.md', zone: ['src/'], tests: ['t.js'], run: 'x {files}', seams: ['gql:Query.q'] }],
  changed, calledSeams: new Set(), changedOpSeams: new Set(),
});

test('report: untouched repo', () => {
  assert.match(renderReport({ map: mapOf([]) }), /No journey zone touched\./);
});

test('report: --no-run says "not run", stale and seam-gone become notes', () => {
  const out = renderReport({ map: mapOf(['src/a.js']) });
  assert.match(out, /\| J \| 1 \| no \| no \| yes \| gql:Query\.q \| not run \|/);
  assert.match(out, /stale: `J`/);
  assert.match(out, /seam-gone: `J`/);
});

test('report: SKIPPED row is flagged, never shown as PASS', () => {
  const out = renderReport({ map: mapOf(['src/a.js']), results: { J: { status: 'SKIPPED', detail: 'no db' } } });
  assert.match(out, /\| SKIPPED \|/);
  assert.doesNotMatch(out, /\| PASS \|/);
});

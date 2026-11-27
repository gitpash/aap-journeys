import assert from 'node:assert/strict';
import test from 'node:test';
import { renderPrBlock, renderReport } from '../render.mjs';
import { mapJourneys } from '../mapper.mjs';
import { exitCode, runJourney } from '../runner.mjs';

const jr = (run, tests = ['a b.js']) => ({ id: 'J', tests, run });
const status = (run, tests) => runJourney(jr(run, tests), process.cwd()).status;

test('exit code contract', () => {
  assert.equal(status('exit 0'), 'PASS');
  assert.equal(status('exit 1'), 'FAIL');
  assert.equal(status('exit 2'), 'UNVERIFIED');
  assert.equal(status('exit 7'), 'FAIL');
  assert.equal(status('kill -9 $$'), 'FAIL');
  assert.equal(status('no-such-binary-xyz {files}'), 'FAIL');
});

test('{files} is substituted with single-quoted paths', () => {
  assert.equal(status('set -- {files} && test $# -eq 2', ['a b.js', "it's.js"]), 'PASS');
});

test('CLI exit: FAIL beats UNVERIFIED beats PASS/WAIVED', () => {
  const r = (status) => ({ status });
  assert.equal(exitCode([r('PASS'), r('UNVERIFIED'), r('FAIL')]), 1);
  assert.equal(exitCode([r('PASS'), r('UNVERIFIED')]), 2);
  assert.equal(exitCode([r('PASS'), r('WAIVED')]), 0);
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

test('report: --no-run says "not run", stale (info) and seam-gone become notes, no neighbour section', () => {
  const out = renderReport({ map: mapOf(['src/a.js']) });
  assert.match(out, /\| J \| 1 \| no \| no \| yes \| gql:Query\.q \| not run \|/);
  assert.match(out, /stale \(info\): `J`/);
  assert.match(out, /seam-gone: `J`/);
  assert.doesNotMatch(out, /Neighbour legs/);
});

test('report: UNVERIFIED row is flagged, never shown as PASS', () => {
  const out = renderReport({ map: mapOf(['src/a.js']), results: { J: { status: 'UNVERIFIED', detail: 'no db' } } });
  assert.match(out, /\| UNVERIFIED: no db \|/);
  assert.doesNotMatch(out, /\| PASS \|/);
});

test('PR block (--md): PASS, stale info, WAIVED, and FAIL escalation', () => {
  const passBlock = renderPrBlock({ map: mapOf(['src/a.js']), results: { J: { status: 'PASS' } } });
  assert.match(passBlock, /^## Journeys\nEscalation: none\nOwn: J PASS \| stale: J \(info\)/);
  assert.match(passBlock, /Contract change: none\n$/);

  const failBlock = renderPrBlock({ map: mapOf(['src/a.js']), results: { J: { status: 'FAIL', detail: 'boom' } } });
  assert.match(failBlock, /Escalation: FAIL without waiver \(J\)/);

  const waivedBlock = renderPrBlock({ map: mapOf(['src/a.js']), results: { J: { status: 'WAIVED', waiver: 't.js - flaky clock' } } });
  assert.match(waivedBlock, /Escalation: none/);
  assert.match(waivedBlock, /J WAIVED: t\.js - flaky clock/);
});

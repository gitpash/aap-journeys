import { spawnSync } from 'node:child_process';
import { dirname } from 'node:path';

const BY_EXIT = { 0: 'PASS', 1: 'FAIL', 2: 'UNVERIFIED' };
const quote = (s) => `'${s.replace(/'/g, `'\\''`)}'`;

// Exit 0 PASS, 1 FAIL, 2 UNVERIFIED (could not run; never a pass).
// Anything else (crash, signal, missing binary) is FAIL: a broken runner must never look green.
export function runJourney(journey, cwd) {
  const cmd = journey.run.replaceAll('{files}', journey.tests.map(quote).join(' '));
  // Prefix PATH with the running node so `node ...` in `run` is the same node as the CLI.
  const env = { ...process.env, PATH: `${dirname(process.execPath)}:${process.env.PATH ?? ''}` };
  // Inside `node --test` this variable turns a nested `node --test` into a silent no-op that exits 0.
  delete env.NODE_TEST_CONTEXT;
  const r = spawnSync(cmd, { shell: true, cwd, env, encoding: 'utf8' });
  const status = r.status === null ? 'FAIL' : (BY_EXIT[r.status] ?? 'FAIL');
  const tail = `${r.stdout ?? ''}${r.stderr ?? ''}`.trim().split('\n').slice(-5).join('\n');
  return { id: journey.id, status, detail: status === 'PASS' ? '' : tail };
}

// 1 if any unwaived FAIL, else 2 if any UNVERIFIED, else 0.
export function exitCode(results) {
  if (results.some((r) => r.status === 'FAIL')) return 1;
  return results.some((r) => r.status === 'UNVERIFIED') ? 2 : 0;
}

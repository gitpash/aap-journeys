import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { discoverCommands } from './discover.mjs';
import { journeysDir, loadManifest } from './manifest.mjs';
import { mapJourneys } from './mapper.mjs';
import { renderPrBlock, renderReport } from './render.mjs';
import { exitCode, runJourney } from './runner.mjs';
import { isOperationFile, seamsOfFile } from './seams.mjs';

const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
const lines = (s) => s.split('\n').filter(Boolean);
const tryGit = (cwd, ...a) => { try { return git(cwd, ...a); } catch { return null; } };

function defaultBase(cwd) {
  return ['origin/main', 'origin/master', 'main', 'master'].find((r) => tryGit(cwd, 'rev-parse', '--verify', '-q', r) !== null) ?? 'HEAD';
}

function changedFiles(cwd, base) {
  const mb = git(cwd, 'merge-base', base, 'HEAD').trim();
  // `git diff <mb>` covers committed and uncommitted edits to tracked files; add untracked ones.
  const files = [...lines(git(cwd, 'diff', '--name-only', mb)), ...lines(git(cwd, 'ls-files', '-o', '--exclude-standard'))];
  return { mb, changed: [...new Set(files)] };
}

const read = (cwd, f) => (existsSync(join(cwd, f)) ? readFileSync(join(cwd, f), 'utf8') : '');

function seamSets(cwd, mb, changed) {
  const called = new Set();
  for (const f of lines(git(cwd, 'ls-files', '-co', '--exclude-standard')).filter(isOperationFile)) {
    for (const s of seamsOfFile(f, read(cwd, f))) called.add(s);
  }
  // Look at the base version too, so a deleted or renamed operation still counts as touched.
  const changedOp = new Set();
  for (const f of changed.filter(isOperationFile)) {
    for (const s of seamsOfFile(f, read(cwd, f))) changedOp.add(s);
    for (const s of seamsOfFile(f, tryGit(cwd, 'show', `${mb}:${f}`) ?? '')) changedOp.add(s);
  }
  return { called, changedOp };
}

function opt(argv, name) {
  const i = argv.indexOf(name);
  return i === -1 ? undefined : argv[i + 1];
}

function parseWaivers(argv) {
  const waivers = new Map();
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] !== '--waive') continue;
    const raw = argv[i + 1];
    const eq = raw ? raw.indexOf('=') : -1;
    if (!raw || eq <= 0 || !raw.slice(eq + 1).trim()) {
      throw new Error('invalid --waive value (expected "<journey-id>=<test> - <reason>")');
    }
    waivers.set(raw.slice(0, eq).trim(), raw.slice(eq + 1).trim());
    i++;
  }
  return waivers;
}

// Returns {code, text} so tests need no subprocess. Exit 3 = usage or config error.
export function main(argv, cwd) {
  const [cmd, ...rest] = argv;
  try {
    if (cmd === 'discover') {
      if (!rest[0]) return { code: 3, text: 'usage: journeys discover <seam>\n' };
      return { code: 0, text: discoverCommands(rest[0], journeysDir(cwd)).join('\n') + '\n' };
    }
    if (cmd !== 'check') {
      return { code: 3, text: 'usage: journeys check [--base <ref>] [--no-run] [--md] [--waive "<id>=<test> - <reason>"] [--out file] [--manifest path] | journeys discover <seam>\n' };
    }

    const waivers = parseWaivers(rest);
    const manifest = loadManifest(cwd, opt(rest, '--manifest'));
    if (!manifest) return { code: 0, text: 'No journeys manifest in this repo: not covered, nothing to check.\n' };
    const { mb, changed } = changedFiles(cwd, opt(rest, '--base') ?? defaultBase(cwd));
    const { called, changedOp } = seamSets(cwd, mb, changed);
    const map = mapJourneys({ journeys: manifest.journeys, changed, calledSeams: called, changedOpSeams: changedOp });

    let results;
    if (!rest.includes('--no-run')) {
      results = Object.fromEntries(map.touched.map((r) => {
        const res = runJourney(r.journey, cwd);
        if (res.status === 'FAIL' && waivers.has(r.journey.id)) {
          return [r.journey.id, { ...res, status: 'WAIVED', waiver: waivers.get(r.journey.id) }];
        }
        return [r.journey.id, res];
      }));
    }
    const text = rest.includes('--md') ? renderPrBlock({ map, results }) : renderReport({ map, results });
    if (opt(rest, '--out')) writeFileSync(join(cwd, opt(rest, '--out')), text);
    return { code: results ? exitCode(Object.values(results)) : 0, text };
  } catch (e) {
    return { code: 3, text: `journeys: ${e.message}\n` };
  }
}

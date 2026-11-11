import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const SEAM = /^(gql|grpc|event|rest):\S.*$/;
const DEFAULT_DIR = 'docs/journeys/';

// Reads `layout.journeys` from .aap/map.yaml with a regex so the core needs no YAML parser.
export function journeysDir(root) {
  const map = join(root, '.aap/map.yaml');
  if (!existsSync(map)) return DEFAULT_DIR;
  const m = readFileSync(map, 'utf8').match(/^layout:[ \t]*\n(?:[ \t]+.*\n)*?[ \t]+journeys:[ \t]*(\S+)/m);
  return m ? m[1].replace(/^["']|["']$/g, '') : DEFAULT_DIR;
}

export function manifestPath(root, override) {
  return override ?? join(journeysDir(root), 'manifest.json').replace(/\/+/g, '/');
}

// Returns the journeys, or null when the repo has no manifest (not adopted: not an error).
export function loadManifest(root, override) {
  const rel = manifestPath(root, override);
  const file = join(root, rel);
  if (!existsSync(file)) return null;
  const data = JSON.parse(readFileSync(file, 'utf8'));
  const errors = validate(data, (p) => existsSync(join(root, p)));
  if (errors.length) throw new Error(`invalid manifest ${rel}:\n  - ${errors.join('\n  - ')}`);
  return { path: rel, journeys: data.journeys };
}

export function validate(data, exists = () => true) {
  const errs = [];
  if (data?.version !== 1) errs.push('version must be 1');
  if (!Array.isArray(data?.journeys)) return [...errs, '`journeys` must be an array'];
  const ids = new Set();
  data.journeys.forEach((j, i) => {
    const at = `journeys[${i}]${j?.id ? ` (${j.id})` : ''}`;
    if (!j?.id || typeof j.id !== 'string') errs.push(`${at}: id required`);
    else if (ids.has(j.id)) errs.push(`${at}: duplicate id`);
    else ids.add(j.id);
    if (!j?.doc || !exists(j.doc)) errs.push(`${at}: doc missing or not found`);
    for (const k of ['zone', 'tests']) {
      if (!Array.isArray(j?.[k]) || !j[k].length) errs.push(`${at}: ${k} must be a non-empty array`);
    }
    for (const t of j?.tests ?? []) if (!exists(t)) errs.push(`${at}: test not found: ${t}`);
    if (typeof j?.run !== 'string' || !j.run.includes('{files}')) errs.push(`${at}: run must contain {files}`);
    for (const s of j?.seams ?? []) if (!SEAM.test(s)) errs.push(`${at}: bad seam: ${s}`);
  });
  return errs;
}

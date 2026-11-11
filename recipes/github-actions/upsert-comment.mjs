#!/usr/bin/env node
// Posts the report as a PR comment, or updates the existing one found by its marker.
// Needs: gh CLI, GH_TOKEN, GITHUB_REPOSITORY, PR_NUMBER.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

export const MARKER = '<!-- journeys-check -->';

// Pure decision, so it can be tested without GitHub: update the first marked comment, else create.
export function plan(comments, body) {
  const existing = comments.find((c) => c.body?.includes(MARKER));
  if (!body.includes(MARKER)) throw new Error('report has no marker; refusing to post an untrackable comment');
  return existing ? { method: 'PATCH', id: existing.id } : { method: 'POST' };
}

function main(file) {
  const { GITHUB_REPOSITORY: repo, PR_NUMBER: pr } = process.env;
  if (!repo || !pr) throw new Error('GITHUB_REPOSITORY and PR_NUMBER are required');
  const body = readFileSync(file, 'utf8');
  const gh = (...a) => execFileSync('gh', ['api', ...a], { encoding: 'utf8' });
  const comments = JSON.parse(gh('--paginate', '--slurp', `repos/${repo}/issues/${pr}/comments`)).flat();
  const { method, id } = plan(comments, body);
  const url = method === 'PATCH' ? `repos/${repo}/issues/comments/${id}` : `repos/${repo}/issues/${pr}/comments`;
  gh('-X', method, url, '-f', `body=${body}`);
  console.log(`${method === 'PATCH' ? 'updated' : 'created'} journeys comment`);
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv[2] ?? 'journeys-report.md');

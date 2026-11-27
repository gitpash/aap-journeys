// End-to-end demo. Copies the fake repos to a temp dir, makes them git repos, changes the
// shared contract operation in one client, runs `journeys check --md` (PR-body block), then
// finds the neighbour by plain search (no catalog). Run: node examples/shop/demo.mjs
import { execFileSync } from 'node:child_process';
import { appendFileSync, cpSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { main } from '../../core/cli.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));
const tmp = mkdtempSync(join(tmpdir(), 'shop-'));
const sh = (cwd, ...a) => execFileSync('git', ['-c', 'user.name=demo', '-c', 'user.email=demo@example.com', ...a], { cwd, stdio: 'ignore' });

for (const repo of ['web-storefront', 'mobile-app']) {
  cpSync(join(here, repo), join(tmp, repo), { recursive: true });
  sh(join(tmp, repo), 'init', '-q');
  sh(join(tmp, repo), 'add', '.');
  sh(join(tmp, repo), 'commit', '-qm', 'init');
}

const web = join(tmp, 'web-storefront');
// Touch the shared operation: the journey is touched through its zone AND through its seam.
appendFileSync(join(web, 'src/queries/PlaceOrder.graphql'), '\n# adds a field next sprint\n');
const { code, text } = main(['check', '--base', 'HEAD', '--md'], web);
console.log(text);
console.log(`check exit code: ${code}\n`);

console.log('Serving-side neighbour search (plain grep over sibling repos, the offline stand-in for code search):');
console.log(execFileSync('grep', ['-rlF', 'gql:Mutation.placeOrder', '--include=manifest.json', tmp], { encoding: 'utf8' }).replaceAll(`${tmp}/`, ''));

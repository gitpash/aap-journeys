import { SEAM } from './manifest.mjs';

// Prints commands only. Running them is the caller's choice: the core never touches the network.
export function discoverCommands(seam, dir = 'docs/journeys/') {
  if (!SEAM.test(seam) || seam.includes("'")) throw new Error(`not a seam id (expected kind:id, kinds gql|grpc|event|rest): ${seam}`);
  const bare = seam.startsWith('gql:') ? seam.split('.').pop() : seam.startsWith('grpc:') ? seam.split('/').pop() : null;
  return [
    '# 1. Code search across your org (default branches only, lags indexing, needs a token). Drop your own repo from the hits.',
    '#    If this returns 0 hits, record "Discovery: search, 0 hits (default branch only)" -- never "no consumers".',
    `gh search code '"${seam}"' --owner <ORG> --filename manifest.json --json repository,path`,
    '',
    '# 2. Fallback when search is unavailable or lagging: grep local clones of the default branch',
    `for d in <CLONES>/*/; do git -C "$d" grep -nF '${seam}' origin/HEAD -- ${dir} 2>/dev/null | sed "s|^|$d |"; done`,
    '',
    '# 3. For each hit read only that entry, never the neighbour code',
    `jq '.journeys[] | select(.seams // [] | index("${seam}"))' <hit-manifest.json>`,
    '',
    bare
      ? `# 4. Optional: consumers that call the contract without a journey ("uncovered consumer")\ngh search code '${bare}' --owner <ORG> --extension graphql --json repository,path`
      : '# 4. No bare-name probe for this kind; search your code for the contract name instead',
  ];
}

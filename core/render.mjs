export const MARKER = '<!-- journeys-check -->';

const yn = (b) => (b ? 'yes' : 'no');

// `results` maps journey id to a status string, or is undefined with --no-run.
export function renderReport({ map, results, discoverLines = [] }) {
  const status = (id) => results?.[id]?.status ?? 'not run';
  const out = [MARKER, '### Journeys', ''];
  if (!map.touched.length) out.push('No journey zone touched.');
  else {
    out.push('| journey | zone files changed | doc touched | test touched | stale | seams | run |', '|---|---|---|---|---|---|---|');
    for (const r of map.touched) {
      const seams = (r.journey.seams ?? []).map((s) => (r.seamTouched.includes(s) ? `${s} (touched)` : s));
      out.push(`| ${r.journey.id} | ${r.zoneFiles.length} | ${yn(r.docTouched)} | ${yn(r.testTouched)} | ${yn(r.stale)} | ${seams.join('<br>') || '-'} | ${status(r.journey.id)} |`);
    }
    const notes = [];
    for (const r of map.touched) {
      if (r.stale) notes.push(`- stale: \`${r.journey.id}\` zone code changed but neither the doc nor a listed test did. Update the journey or explain why not.`);
      for (const s of r.seamGone) notes.push(`- seam-gone: \`${r.journey.id}\` declares \`${s}\` but the repo no longer calls it. Fix the manifest or the code.`);
      const res = results?.[r.journey.id];
      if (res && res.status !== 'PASS') notes.push(`- ${res.status}: \`${r.journey.id}\`${res.detail ? `\n\n\`\`\`\n${res.detail}\n\`\`\`` : ''}`);
    }
    if (notes.length) out.push('', ...notes);
  }
  if (map.seams.length) {
    out.push('', '### Neighbour legs', '', 'Seams touched by this diff (other repos that share them are found by search, not listed here):', '');
    for (const s of map.seams) out.push(`- \`${s}\``);
    out.push('', ...discoverLines);
  }
  return out.join('\n') + '\n';
}

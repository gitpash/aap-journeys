const yn = (b) => (b ? 'yes' : 'no');

function formatStatus(res) {
  if (!res) return 'not run';
  if (res.status === 'WAIVED') return `WAIVED: ${res.waiver}`;
  if (res.status === 'UNVERIFIED') return res.detail ? `UNVERIFIED: ${res.detail.split('\n')[0]}` : 'UNVERIFIED';
  return res.status;
}

// Local human-readable table report. Client repos never print neighbour legs.
export function renderReport({ map, results }) {
  const out = ['### Journeys', ''];
  if (!map.touched.length) out.push('No journey zone touched.');
  else {
    out.push('| journey | zone files changed | doc touched | test touched | stale | seams | run |', '|---|---|---|---|---|---|---|');
    for (const r of map.touched) {
      const seams = (r.journey.seams ?? []).map((s) => (r.seamTouched.includes(s) ? `${s} (touched)` : s));
      out.push(`| ${r.journey.id} | ${r.zoneFiles.length} | ${yn(r.docTouched)} | ${yn(r.testTouched)} | ${yn(r.stale)} | ${seams.join('<br>') || '-'} | ${formatStatus(results?.[r.journey.id])} |`);
    }
    const notes = [];
    for (const r of map.touched) {
      if (r.stale) notes.push(`- stale (info): \`${r.journey.id}\` zone code changed without doc or test changes. Update the journey if behaviour changed.`);
      for (const s of r.seamGone) notes.push(`- seam-gone: \`${r.journey.id}\` declares \`${s}\` but the repo no longer calls it. Fix the manifest or the code.`);
      const res = results?.[r.journey.id];
      if (res && res.status !== 'PASS' && res.status !== 'WAIVED') {
        notes.push(`- ${res.status}: \`${r.journey.id}\`${res.detail ? `\n\n\`\`\`\n${res.detail}\n\`\`\`` : ''}`);
      }
    }
    if (notes.length) out.push('', ...notes);
  }
  return out.join('\n') + '\n';
}

// PR-body evidence block (`--md`). Client repos print own journeys only, never neighbour legs.
export function renderPrBlock({ map, results }) {
  const failed = map.touched.filter((r) => results?.[r.journey.id]?.status === 'FAIL').map((r) => r.journey.id);
  const escalation = failed.length ? `FAIL without waiver (${failed.join(', ')})` : 'none';
  const ownParts = map.touched.length
    ? map.touched.map((r) => `${r.journey.id} ${formatStatus(results?.[r.journey.id])}`)
    : ['none touched'];
  const stale = map.touched.filter((r) => r.stale).map((r) => r.journey.id);
  if (stale.length) ownParts.push(`stale: ${stale.join(', ')} (info)`);
  const gone = map.touched.flatMap((r) => r.seamGone.map((s) => `${r.journey.id} (${s})`));
  if (gone.length) ownParts.push(`seam-gone: ${gone.join(', ')}`);

  return [
    '## Journeys',
    `Escalation: ${escalation}`,
    `Own: ${ownParts.join(' | ')}`,
    'Contract change: none',
  ].join('\n') + '\n';
}

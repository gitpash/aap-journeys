// Maps a change set onto journeys. Pure: all inputs are passed in, so it is trivially testable.
//   changed         repo-relative paths changed since the merge-base (plus working tree)
//   calledSeams     Set of seams the repo calls today (derived from operation documents)
//   changedOpSeams  Set of seams found in changed operation documents (before AND after)
export function mapJourneys({ journeys, changed, calledSeams, changedOpSeams }) {
  const rows = journeys.map((j) => {
    const seams = j.seams ?? [];
    // Listed tests are excluded from the zone so a test-only edit is not reported as zone code.
    const zoneFiles = changed.filter((f) => j.zone.some((p) => f.startsWith(p)) && !j.tests.includes(f));
    const docTouched = changed.includes(j.doc);
    const testTouched = j.tests.some((t) => changed.includes(t));
    const seamTouched = seams.filter((s) => changedOpSeams.has(s));
    return {
      journey: j,
      zoneFiles,
      docTouched,
      testTouched,
      seamTouched,
      touched: zoneFiles.length > 0 || docTouched || testTouched || seamTouched.length > 0,
      stale: zoneFiles.length > 0 && !docTouched && !testTouched,
      // Only gql seams are derivable, so only those can be reported gone.
      seamGone: seams.filter((s) => s.startsWith('gql:') && !calledSeams.has(s)),
    };
  });
  const touched = rows.filter((r) => r.touched);
  // Discovery input: seams of touched journeys plus seams changed directly, declared or not.
  const seams = [...new Set([...touched.flatMap((r) => r.journey.seams ?? []), ...changedOpSeams])].sort();
  return { rows, touched, seams };
}

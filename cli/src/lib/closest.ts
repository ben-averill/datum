// Spelling distance, for suggesting the name someone probably meant.

/** Levenshtein distance: the fewest single-character edits that turn a into b. */
export function distance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) row[j] = Math.min(prev[j]! + 1, row[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = row;
  }
  return prev[b.length]!;
}

/** Up to n candidates nearest to name in spelling, nearest first. */
export function closest(name: string, candidates: Iterable<string>, n = 3): string[] {
  return [...candidates].map((c) => [c, distance(name, c)] as const).sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0])).slice(0, n).map(([c]) => c);
}

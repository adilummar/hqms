// The one ranking rule used everywhere ranks are shown: equal scores share a rank and the next
// score takes the very next number (1, 1, 2, 3), so no rank is ever skipped. Pure module.

// Scores are compared to 6 decimals, so 71.5 reached by adding fractions still ties with 71.5.
const key = (score: number) => Math.round(score * 1e6);

/** Rank of `score` among `scores` (highest = 1). `scores` may or may not include it. */
export function rankOf(score: number, scores: Iterable<number>): number {
  const mine = key(score);
  const better = new Set<number>();
  for (const s of scores) if (key(s) > mine) better.add(key(s));
  return better.size + 1;
}

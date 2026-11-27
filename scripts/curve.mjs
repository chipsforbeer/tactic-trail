// The difficulty curve. Keep WORLDS/PER_WORLD and levelKind in sync with src/game/levels.ts.

export const WORLDS = 20;
export const PER_WORLD = 25;

// Target puzzle rating where each world starts (last entry: where the final world ends).
// Steep through the trivial ratings, gentle through 1300–2500 where most players live.
const ANCHORS = [
  400, 700, 950, 1150, 1300, 1420, 1530, 1630, 1730, 1820, 1910, 2000, 2090, 2180, 2270, 2360,
  2450, 2540, 2640, 2750, 2900,
];

// Every 5th level spikes ("hard"), the last level of a world is a "boss",
// and the level right after a spike is a small breather.
export function levelKind(n) {
  const p = ((n - 1) % PER_WORLD) + 1;
  return p === PER_WORLD ? 'boss' : p % 5 === 0 ? 'hard' : 'normal';
}

export function targetRating(n) {
  const w = Math.floor((n - 1) / PER_WORLD);
  const p = (n - 1) % PER_WORLD;
  const lo = ANCHORS[w];
  const span = ANCHORS[w + 1] - lo;
  let r = lo + (span * p) / (PER_WORLD - 1);
  const kind = levelKind(n);
  if (kind === 'boss') r += Math.max(70, 0.4 * span);
  else if (kind === 'hard') r += Math.max(40, 0.25 * span);
  else if (p % 5 === 0 && p > 0) r -= Math.max(15, 0.08 * span);
  return Math.round(r);
}

// Longest solution (in player moves) allowed at a level, so early levels stay snappy.
export function maxPlayerMoves(n) {
  if (n <= 5) return 1;
  if (n <= PER_WORLD) return 2;
  if (n <= 4 * PER_WORLD) return 3;
  return 4;
}

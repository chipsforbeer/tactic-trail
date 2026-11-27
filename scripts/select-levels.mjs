// Picks the game's levels from the Lichess puzzle database (CC0).
//
//   curl -O https://database.lichess.org/lichess_db_puzzle.csv.zst
//   node scripts/select-levels.mjs path/to/lichess_db_puzzle.csv.zst
//
// Needs the `zstd` CLI. Writes src/data/levels.json. Selection is seeded, so
// re-running against the same database dump yields the same levels.

import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { writeFileSync } from 'node:fs';
import { Chess } from 'chess.js';
import { WORLDS, PER_WORLD, targetRating, maxPlayerMoves, levelKind } from './curve.mjs';

const src = process.argv[2] ?? 'data/lichess_db_puzzle.csv.zst';
const OUT = new URL('../src/data/levels.json', import.meta.url);
const TOTAL = WORLDS * PER_WORLD;

// Theme that best describes a puzzle, used to keep neighbouring levels varied.
const MOTIFS = [
  'mateIn1', 'mateIn2', 'mateIn3', 'mateIn4', 'mateIn5', 'smotheredMate', 'backRankMate',
  'fork', 'pin', 'skewer', 'discoveredAttack', 'doubleCheck', 'xRayAttack', 'deflection',
  'attraction', 'clearance', 'interference', 'intermezzo', 'quietMove', 'zugzwang',
  'trappedPiece', 'capturingDefender', 'hangingPiece', 'sacrifice', 'promotion',
  'advancedPawn', 'exposedKing', 'defensiveMove', 'equality', 'crushing', 'advantage',
];
const motif = (themes) => MOTIFS.find((m) => themes.includes(m)) ?? 'other';

function mulberry32(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------- read the dump

const BUCKET = 10; // rating points per candidate bucket
const KEEP = 300; // best candidates kept per bucket
const buckets = new Map();
const quality = (c) => c.pop + 8 * Math.log10(c.plays) - 0.15 * c.rd;

function keep(c) {
  const k = Math.floor(c.rating / BUCKET);
  let b = buckets.get(k);
  if (!b) buckets.set(k, (b = []));
  b.push(c);
  if (b.length > KEEP * 2) {
    b.sort((x, y) => quality(y) - quality(x));
    b.length = KEEP;
  }
}

const zstd = spawn('zstd', ['-dc', src], { stdio: ['ignore', 'pipe', 'inherit'] });
const lines = createInterface({ input: zstd.stdout, crlfDelay: Infinity });
let header = null;
let seen = 0;
for await (const line of lines) {
  if (!header) {
    header = Object.fromEntries(line.split(',').map((h, i) => [h, i]));
    continue;
  }
  seen++;
  const f = line.split(',');
  const rating = +f[header.Rating];
  const rd = +f[header.RatingDeviation];
  const pop = +f[header.Popularity];
  const plays = +f[header.NbPlays];
  if (rating < 350 || rating > 3100 || pop < 88) continue;
  const extreme = rating < 700 || rating > 2600;
  if (plays < (extreme ? 300 : 1000) || rd > (extreme ? 110 : 90)) continue;
  keep({
    id: f[header.PuzzleId],
    fen: f[header.FEN],
    moves: f[header.Moves],
    themes: f[header.Themes],
    rating,
    rd,
    pop,
    plays,
  });
}
console.log(`scanned ${seen.toLocaleString()} puzzles`);

// ---------------------------------------------------------------- choose levels

const playerMoves = (c) => c.moves.split(' ').length / 2;
const playerColor = (c) => (c.fen.split(' ')[1] === 'w' ? 'b' : 'w');
const boardOf = (fen) => fen.split(' ')[0];

// Every move must be legal, and "mate" puzzles must actually end in mate.
function valid(c) {
  const ms = c.moves.split(' ');
  if (ms.length % 2 !== 0) return false;
  try {
    const chess = new Chess(c.fen);
    for (const m of ms) chess.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
    return !c.themes.includes('mate') || chess.isCheckmate();
  } catch {
    return false;
  }
}

function inRange(lo, hi) {
  const out = [];
  for (let k = Math.floor(lo / BUCKET); k <= Math.floor(hi / BUCKET); k++) {
    for (const c of buckets.get(k) ?? []) if (c.rating >= lo && c.rating <= hi) out.push(c);
  }
  return out;
}

// Mates are the most popular puzzles by far; cap their share so levels stay varied.
const family = (m) => (m.startsWith('mate') || m.endsWith('Mate') ? 'mate' : m);
const SHARE = { mate: 0.3 };
const familyCount = {};

const rng = mulberry32(20260928);
const usedIds = new Set();
const usedBoards = new Set();
const levels = [];

for (let n = 1; n <= TOTAL; n++) {
  const T = targetRating(n);
  const maxMoves = maxPlayerMoves(n);
  const ok = (c) =>
    !usedIds.has(c.id) &&
    !usedBoards.has(boardOf(c.fen)) &&
    playerMoves(c) <= maxMoves &&
    (n > 3 || c.themes.includes('mateIn1'));

  let pool = [];
  for (let width = 15; pool.length < 16 && width <= 300; width += 15) {
    pool = inRange(T - width, T + width).filter(ok);
  }

  const recent = levels.slice(-2);
  const score = (c) => {
    let s = quality(c) - 0.35 * Math.abs(c.rating - T);
    if (recent[1] && motif(c.themes) === recent[1].motif) s -= 30;
    if (recent[0] && motif(c.themes) === recent[0].motif) s -= 12;
    if (recent.length === 2 && recent.every((l) => l.color === playerColor(c))) s -= 12;
    const fam = family(motif(c.themes));
    const share = (familyCount[fam] ?? 0) / Math.max(1, n - 1);
    s -= 80 * Math.max(0, share - (SHARE[fam] ?? 0.12));
    s -= 1.5 * (playerMoves(c) - 1);
    return s + rng() * 10;
  };
  pool.sort((a, b) => score(b) - score(a));

  const pick = pool.find(valid);
  if (!pick) throw new Error(`no puzzle found for level ${n} (target ${T})`);
  usedIds.add(pick.id);
  usedBoards.add(boardOf(pick.fen));
  const fam = family(motif(pick.themes));
  familyCount[fam] = (familyCount[fam] ?? 0) + 1;
  levels.push({ ...pick, motif: motif(pick.themes), color: playerColor(pick), target: T });
}

writeFileSync(
  OUT,
  JSON.stringify(
    levels.map((l) => ({ id: l.id, fen: l.fen, moves: l.moves, rating: l.rating, themes: l.themes })),
  ) + '\n',
);

// ---------------------------------------------------------------- report

for (let w = 0; w < WORLDS; w++) {
  const ws = levels.slice(w * PER_WORLD, (w + 1) * PER_WORLD);
  const rs = ws.map((l) => l.rating);
  const off = Math.max(...ws.map((l) => Math.abs(l.rating - l.target)));
  const hard = ws.filter((_, i) => levelKind(w * PER_WORLD + i + 1) !== 'normal').map((l) => l.rating);
  console.log(
    `world ${String(w + 1).padStart(2)}: ${Math.min(...rs)}–${Math.max(...rs)}  ` +
      `hard/boss ${hard.join(' ')}  max drift ${off}  white ${ws.filter((l) => l.color === 'w').length}/${ws.length}`,
  );
}
const motifs = {};
for (const l of levels) motifs[l.motif] = (motifs[l.motif] ?? 0) + 1;
console.log(Object.entries(motifs).sort((a, b) => b[1] - a[1]).map(([m, c]) => `${m} ${c}`).join(', '));
const lengths = {};
for (const l of levels) lengths[playerMoves(l)] = (lengths[playerMoves(l)] ?? 0) + 1;
console.log('solution length (player moves):', lengths);
console.log(`wrote ${levels.length} levels`);

// Sanity-checks the generated data before it ships:
//   - every level replays legally and has engine data for each player turn
//   - coach notes have the right shape, only mention moves that exist in the
//     level's analysis (`backticked` SAN), don't give away the answer in hints,
//     and only place pieces on squares where they actually stand
//
//   node scripts/verify-data.mjs [--levels 1-25] [--strict]
// Exits non-zero on errors; warnings are printed but don't fail unless --strict.

import { existsSync, readFileSync } from 'node:fs';
import { Chess } from 'chess.js';
import { PER_WORLD } from './curve.mjs';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith('--') ? [...acc, [a.slice(2), all[i + 1] ?? true]] : acc), []),
);
const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const levels = read('../src/data/levels.json');
const vocab = existsSync(new URL('../data/vocab.json', import.meta.url)) ? read('../data/vocab.json') : {};
const [from, to] = (args.levels ?? `1-${levels.length}`).split('-').map(Number);
const uciMove = (u) => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
const NAMES = { king: 'k', queen: 'q', rook: 'r', bishop: 'b', knight: 'n', pawn: 'p' };

const errors = [];
const warnings = [];
const err = (n, msg) => errors.push(`level ${n}: ${msg}`);
const warn = (n, msg) => warnings.push(`level ${n}: ${msg}`);

const worldFile = (dir, w) => new URL(`../src/data/${dir}/w${String(w).padStart(2, '0')}.json`, import.meta.url);
const cache = {};
function worldJson(dir, w) {
  const key = `${dir}${w}`;
  if (!(key in cache)) cache[key] = existsSync(worldFile(dir, w)) ? JSON.parse(readFileSync(worldFile(dir, w))) : null;
  return cache[key];
}

const tokens = (text) => [...String(text).matchAll(/`([^`]+)`/g)].map((m) => m[1].replace(/^(…|\.\.\.)/, '').replace(/[!?]+$/, ''));

let noted = 0;
for (let n = from; n <= to; n++) {
  const level = levels[n - 1];
  const moves = level.moves.split(' ');
  const w = Math.ceil(n / PER_WORLD);

  // Replay the solution, remembering every position and piece placement on it.
  const chess = new Chess(level.fen);
  const fens = [chess.fen()];
  const sans = [];
  try {
    for (const u of moves) {
      sans.push(chess.move(uciMove(u)).san);
      fens.push(chess.fen());
    }
  } catch (e) {
    err(n, `solution does not replay: ${e.message}`);
    continue;
  }

  const engine = worldJson('engine', w)?.[n];
  if (!engine) err(n, 'no engine data');
  else {
    for (let ply = 1; ply < moves.length; ply += 2) {
      const steps = engine[ply];
      if (!steps?.length) err(n, `no engine data for ply ${ply}`);
      else if (!steps.some(([m]) => m === moves[ply])) err(n, `engine data for ply ${ply} misses the solution move`);
    }
  }

  const notes = worldJson('notes', w)?.[n];
  if (!notes) continue;
  noted++;
  const known = new Set([...(vocab[n] ?? []), ...sans]);
  const playerMoves = moves.length / 2;

  if (typeof notes.idea !== 'string' || notes.idea.length < 20) err(n, 'missing or too-short idea');
  if (!Array.isArray(notes.steps) || notes.steps.length !== moves.length - 1) err(n, `steps should have ${moves.length - 1} entries`);
  if (!Array.isArray(notes.hints) || notes.hints.length !== playerMoves) err(n, `hints should have ${playerMoves} entries`);
  if (playerMoves > 1 && !notes.order) warn(n, 'multi-move puzzle without an "order" note');

  const texts = [
    ['idea', notes.idea],
    ['setup', notes.setup],
    ['order', notes.order],
    ...(notes.steps ?? []).map((t, i) => [`steps[${i}]`, t]),
    ...(notes.hints ?? []).map((t, i) => [`hints[${i}]`, t]),
    ...Object.entries(notes.alts ?? {}).map(([k, t]) => [`alts[${k}]`, t]),
  ].filter(([, t]) => t != null);

  for (const [field, text] of texts) {
    if (typeof text !== 'string') {
      err(n, `${field} is not a string`);
      continue;
    }
    if (text.length > 420) warn(n, `${field} is long (${text.length} chars)`);
    if (/\b[1-8][pnbrqkPNBRQK]{1,2}[1-8]\//.test(text)) err(n, `${field} leaks a FEN`);
    for (const t of tokens(text)) if (!known.has(t)) err(n, `${field} mentions \`${t}\`, which is not in this level's analysis`);
    // "the knight on f6": such a piece must stand there at some point of the solution.
    for (const m of text.matchAll(/\b(king|queen|rook|bishop|knight|pawn)s? (?:on|from) ([a-h][1-8])\b/gi)) {
      const type = NAMES[m[1].toLowerCase()];
      const sq = m[2];
      const seen = fens.some((f) => new Chess(f).get(sq)?.type === type);
      if (!seen) warn(n, `${field} places a ${m[1].toLowerCase()} on ${sq}, but none stands there during the solution`);
    }
  }

  // Hints must point at the idea without naming the move.
  (notes.hints ?? []).forEach((h, i) => {
    const san = sans[1 + 2 * i].replace(/[+#]$/, '');
    if (typeof h === 'string' && (tokens(h).some((t) => t.replace(/[+#]$/, '') === san) || h.includes(san))) err(n, `hints[${i}] gives away ${san}`);
  });

  for (const key of Object.keys(notes.alts ?? {})) {
    const [plyStr, uci] = key.split(':');
    const ply = +plyStr;
    if (!(ply % 2 === 1 && ply < moves.length)) {
      err(n, `alts key ${key} is not a player turn`);
      continue;
    }
    if (uci === moves[ply]) err(n, `alts key ${key} is the solution move`);
    try {
      new Chess(fens[ply]).move(uciMove(uci));
    } catch {
      err(n, `alts key ${key} is not a legal move`);
    }
  }
}

for (const w of warnings) console.log(`warn  ${w}`);
for (const e of errors) console.log(`ERROR ${e}`);
console.log(`checked levels ${from}–${to}: ${noted} with notes, ${errors.length} errors, ${warnings.length} warnings`);
process.exit(errors.length || (args.strict && warnings.length) ? 1 : 0);

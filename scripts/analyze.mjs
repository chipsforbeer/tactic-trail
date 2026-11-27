// Runs Stockfish over every level so the coach can explain moves without an
// engine in the browser.
//
//   brew install stockfish
//   node scripts/analyze.mjs [--levels 1-50] [--depth 18] [--workers 12]
//
// For every position in a solution:
//   - player turns: a quick MultiPV scan scores *every* legal move, then the moves
//     worth explaining (solution, strongest alternatives, all checks and captures)
//     are re-searched deeply so their refutations are trustworthy
//   - opponent turns: the best few replies, to show why the solution reply is the
//     toughest defence and what the others run into
//   - each quiet solution move: what it threatens (a "null move" search)
//
// Writes data/analysis.json (full, used to write coach notes) and
// src/data/engine/wNN.json (trimmed, lazy-loaded by the app per world).

import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { Chess } from 'chess.js';
import { PER_WORLD } from './curve.mjs';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith('--') ? [...acc, [a.slice(2), all[i + 1]]] : acc), []),
);
const DEPTH = +(args.depth ?? 18); // deep single-line searches
const SCAN_DEPTH = 11; // MultiPV scan over every legal move
const REFINE = 12; // max moves re-searched deeply per player turn
const WORKERS = +(args.workers ?? Math.max(1, availableParallelism() - 2));
const levels = JSON.parse(readFileSync(new URL('../src/data/levels.json', import.meta.url)));
const [from, to] = (args.levels ?? `1-${levels.length}`).split('-').map(Number);
const FULL = new URL('../data/analysis.json', import.meta.url);

// ---------------------------------------------------------------- engine pool

class Engine {
  constructor() {
    this.proc = spawn('stockfish', [], { stdio: ['pipe', 'pipe', 'inherit'] });
    this.lines = createInterface({ input: this.proc.stdout });
    this.waiter = null;
    this.lines.on('line', (l) => this.waiter?.(l));
  }
  send(cmd) {
    this.proc.stdin.write(cmd + '\n');
  }
  until(prefix, onLine) {
    return new Promise((resolve) => {
      this.waiter = (l) => {
        if (l.startsWith(prefix)) {
          this.waiter = null;
          resolve(l);
        } else onLine?.(l);
      };
    });
  }
  async init() {
    this.send('uci');
    await this.until('uciok');
    this.send('setoption name Threads value 1');
    this.send('setoption name Hash value 64');
    this.send('isready');
    await this.until('readyok');
    return this;
  }
  // Scores the best `multipv` moves (all of them if multipv >= legal move count).
  async analyse(fen, { multipv, depth, searchmoves }) {
    this.send('ucinewgame');
    this.send(`setoption name MultiPV value ${multipv}`);
    this.send(`position fen ${fen}`);
    const lines = new Map();
    const done = this.until('bestmove', (l) => {
      if (!l.startsWith('info') || !l.includes(' pv ') || l.includes('bound')) return;
      const k = +/ multipv (\d+)/.exec(l)?.[1];
      const d = +/ depth (\d+)/.exec(l)[1];
      const [, kind, val] = / score (cp|mate) (-?\d+)/.exec(l);
      const pv = l.slice(l.indexOf(' pv ') + 4).trim().split(' ');
      lines.set(k || 1, { d, score: kind === 'mate' ? `#${val}` : +val, pv });
    });
    this.send(`go depth ${depth}${searchmoves ? ` searchmoves ${searchmoves.join(' ')}` : ''}`);
    await done;
    return [...lines.values()];
  }
  quit() {
    this.send('quit');
  }
}

// ---------------------------------------------------------------- jobs

// Scores are normalised to the solver's point of view: positive = good for the player.
const flip = (s) => (typeof s === 'number' ? -s : s.startsWith('#-') ? `#${s.slice(2)}` : `#-${s.slice(1)}`);

function positions(level) {
  const chess = new Chess(level.fen);
  const moves = level.moves.split(' ');
  const out = [];
  moves.forEach((uci, i) => {
    if (i > 0) out.push({ ply: i, fen: chess.fen(), legal: chess.moves().length, player: i % 2 === 1, uci });
    chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  });
  return out;
}

// The position after `uci` with the same side to move again: what would the move
// threaten if the opponent passed? Only meaningful when the move isn't a check.
function nullMoveFen(fen, uci) {
  const chess = new Chess(fen);
  chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  if (chess.inCheck() || chess.isGameOver()) return null;
  const parts = chess.fen().split(' ');
  parts[1] = parts[1] === 'w' ? 'b' : 'w';
  parts[3] = '-';
  try {
    const flipped = new Chess(parts.join(' '));
    return flipped.moves().length ? flipped.fen() : null;
  } catch {
    return null;
  }
}

// Moves a player is likely to try, or that need a trustworthy refutation.
function notable(fen, scan, solution) {
  const chess = new Chess(fen);
  const forcing = new Set(chess.moves({ verbose: true }).filter((m) => m.captured || m.san.includes('+')).map((m) => m.lan));
  const picked = [solution];
  const add = (m) => picked.length < REFINE && !picked.includes(m) && picked.push(m);
  scan.slice(0, 6).forEach((l) => add(l.m));
  scan.filter((l) => forcing.has(l.m)).forEach((l) => add(l.m));
  return picked;
}

const jobs = [];
for (let n = from; n <= to; n++) {
  const level = levels[n - 1];
  for (const p of positions(level)) {
    const base = { n, ply: p.ply, fen: p.fen, cost: p.legal };
    if (p.player) {
      jobs.push({ ...base, kind: 'player', multipv: p.legal, depth: SCAN_DEPTH, solution: p.uci });
      const nf = nullMoveFen(p.fen, p.uci);
      if (nf) jobs.push({ ...base, kind: 'threat', fen: nf, multipv: 1, depth: DEPTH - 2, cost: 5 });
    } else {
      jobs.push({ ...base, kind: 'opponent', multipv: Math.min(p.legal, 6), depth: DEPTH - 4, cost: 6 });
    }
  }
}
// Longest jobs first so no worker is left grinding alone at the end.
jobs.sort((a, b) => b.cost - a.cost);

// ---------------------------------------------------------------- run

const full = existsSync(FULL) ? JSON.parse(readFileSync(FULL)) : {};
const t0 = Date.now();
let done = 0;
const pool = await Promise.all(Array.from({ length: Math.min(WORKERS, jobs.length) }, () => new Engine().init()));
const queue = [...jobs];

const rank = (s) => (typeof s === 'number' ? s : s.startsWith('#-') ? -100000 + +s.slice(2) : 100000 - +s.slice(1));
const total = () => jobs.length;

await Promise.all(
  pool.map(async (engine) => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const lines = await engine.analyse(job.fen, job);
      const pov = job.kind === 'opponent' ? flip : (s) => s;
      let scored = lines.map((l) => ({ m: l.pv[0], s: pov(l.score), pv: l.pv.slice(0, 12).join(' '), d: l.d }));
      const entry = (full[job.n] ??= { id: levels[job.n - 1].id, steps: {}, threats: {} });
      if (job.kind === 'threat') entry.threats[job.ply] = scored[0] ?? null;
      else if (job.kind === 'player') {
        // Deep pass over the moves that matter; the scan keeps the rest.
        for (const m of notable(job.fen, scored, job.solution)) {
          const [deep] = await engine.analyse(job.fen, { multipv: 1, depth: DEPTH, searchmoves: [m] });
          if (!deep) continue;
          const i = scored.findIndex((l) => l.m === m);
          const line = { m, s: deep.score, pv: deep.pv.slice(0, 12).join(' '), d: deep.d };
          if (i >= 0) scored[i] = line;
          else scored.push(line);
        }
        scored.sort((a, b) => rank(b.s) - rank(a.s));
        entry.steps[job.ply] = scored;
      } else entry.steps[job.ply] = scored;
      if (++done % 50 === 0 || done === total()) {
        const rate = done / ((Date.now() - t0) / 1000);
        process.stdout.write(`\r${done}/${jobs.length} positions  ${rate.toFixed(1)}/s  eta ${Math.round((jobs.length - done) / rate)}s   `);
      }
    }
  }),
);
pool.forEach((e) => e.quit());
console.log();

// Keep level order stable in the output.
const sorted = Object.fromEntries(Object.entries(full).sort((a, b) => +a[0] - +b[0]));
mkdirSync(new URL('../data/', import.meta.url), { recursive: true });
writeFileSync(FULL, JSON.stringify(sorted));

// Runtime copy: player turns only, shorter lines, one file per world.
mkdirSync(new URL('../src/data/engine/', import.meta.url), { recursive: true });
const worlds = new Map();
for (const [n, entry] of Object.entries(sorted)) {
  const w = Math.ceil(+n / PER_WORLD);
  if (!worlds.has(w)) worlds.set(w, {});
  const steps = {};
  for (const [ply, moves] of Object.entries(entry.steps)) {
    if (+ply % 2 === 1) steps[ply] = moves.map(({ m, s, pv }) => [m, s, pv.split(' ').slice(1, 7).join(' ')]);
  }
  worlds.get(w)[n] = steps;
}
for (const [w, data] of worlds) {
  writeFileSync(new URL(`../src/data/engine/w${String(w).padStart(2, '0')}.json`, import.meta.url), JSON.stringify(data));
}
console.log(`analysed ${to - from + 1} levels in ${((Date.now() - t0) / 1000).toFixed(0)}s`);

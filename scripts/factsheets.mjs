// Turns data/analysis.json into plain-text fact sheets, one per level, for
// writing the coach notes. Every move is given in SAN and every claim comes
// from chess.js or Stockfish, so the notes can be written (and checked)
// against facts instead of a model's reading of a FEN.
//
//   node scripts/factsheets.mjs [--levels 1-25] [--out data/factsheets]
//
// Writes one text file per world plus data/vocab.json (legal SAN per level,
// used by verify-data.mjs to reject notes that mention moves not in the data).

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { Chess } from 'chess.js';
import { PER_WORLD } from './curve.mjs';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith('--') ? [...acc, [a.slice(2), all[i + 1]]] : acc), []),
);
const levels = JSON.parse(readFileSync(new URL('../src/data/levels.json', import.meta.url)));
const analysis = JSON.parse(readFileSync(new URL('../data/analysis.json', import.meta.url)));
const [from, to] = (args.levels ?? `1-${levels.length}`).split('-').map(Number);
const outDir = new URL(`../${args.out ?? 'data/factsheets'}/`, import.meta.url);

const NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const COLOR = { w: 'White', b: 'Black' };
const other = (c) => (c === 'w' ? 'b' : 'w');
const uciMove = (u) => ({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });

function fmtScore(s) {
  if (typeof s === 'string') return s.startsWith('#-') ? `solver gets mated in ${s.slice(2)}` : `solver mates in ${s.slice(1)}`;
  return `${s > 0 ? '+' : ''}${(s / 100).toFixed(2)}`;
}
const rank = (s) => (typeof s === 'number' ? s : s.startsWith('#-') ? -100000 + +s.slice(2) : 100000 - +s.slice(1));

/** SAN line with move numbers, e.g. "24. Nf6+ gxf6 25. Qg4+". */
function sanLine(fen, ucis, vocab) {
  const chess = new Chess(fen);
  const parts = [];
  for (const [i, u] of ucis.entries()) {
    let m;
    try {
      m = chess.move(uciMove(u));
    } catch {
      break;
    }
    vocab?.add(m.san);
    const num = m.before.split(' ')[5];
    if (m.color === 'w') parts.push(`${num}. ${m.san}`);
    else parts.push(i === 0 ? `${num}... ${m.san}` : m.san);
  }
  return parts.join(' ');
}

function pieceList(chess, color) {
  const out = [];
  for (const row of chess.board()) {
    for (const sq of row) if (sq && sq.color === color) out.push(`${sq.type === 'p' ? '' : sq.type.toUpperCase()}${sq.square}`);
  }
  const order = 'KQRBN';
  return out.sort((a, b) => (order.indexOf(a[0]) + 10 * (a.length === 2)) - (order.indexOf(b[0]) + 10 * (b.length === 2))).join(' ');
}

function material(chess, color) {
  let m = 0;
  for (const row of chess.board()) for (const sq of row) if (sq && sq.color === color) m += VALUE[sq.type];
  return m;
}

/** What the piece on `sq` attacks and whether it can be taken, in the given position. */
function pieceFacts(chess, sq) {
  const piece = chess.get(sq);
  if (!piece) return '';
  const them = other(piece.color);
  const targets = [];
  for (const row of chess.board()) {
    for (const t of row) {
      if (!t || t.color !== them) continue;
      if (chess.attackers(t.square, piece.color).includes(sq)) {
        const defended = chess.attackers(t.square, them).length > 0;
        targets.push(`${NAME[t.type]} ${t.square}${t.type === 'k' ? '' : defended ? ' (defended)' : ' (undefended)'}`);
      }
    }
  }
  const attackers = chess.attackers(sq, them);
  const defenders = chess.attackers(sq, piece.color);
  const facts = [];
  if (targets.length) facts.push(`now attacks: ${targets.join(', ')}`);
  if (attackers.length)
    facts.push(
      `can be captured by ${attackers.map((a) => `${NAME[chess.get(a).type]} ${a}`).join(', ')}; defended by ${defenders.length ? defenders.map((d) => `${NAME[chess.get(d).type]} ${d}`).join(', ') : 'nothing'}`,
    );
  return facts.join('; ');
}

/** Same position with the other side to move: what the last move threatens. */
function nullMoveFen(chess) {
  const parts = chess.fen().split(' ');
  parts[1] = parts[1] === 'w' ? 'b' : 'w';
  parts[3] = '-';
  return parts.join(' ');
}

/** The best `limit` moves, plus tempting checks and captures further down the list. */
function candidates(fen, scored, limit) {
  const verbose = new Map(new Chess(fen).moves({ verbose: true }).map((m) => [m.lan, m]));
  const top = scored.slice(0, limit);
  const forcing = scored.filter((l) => !top.includes(l) && (verbose.get(l.m)?.captured || verbose.get(l.m)?.san.includes('+')));
  return [...top, ...forcing.slice(0, 6)];
}

/** Why a checkmate is a checkmate: what covers or blocks every square around the king. */
function mateFacts(chess) {
  const color = chess.turn();
  const kingSq = chess.findPiece({ type: 'k', color })[0];
  const checkers = chess.attackers(kingSq, other(color)).map((s) => `${NAME[chess.get(s).type]} ${s}`);
  // Lift the king off the board so squares "behind" it along a checking line count as covered.
  const probe = new Chess(chess.fen());
  probe.remove(kingSq);
  const [f, r] = [kingSq.charCodeAt(0), +kingSq[1]];
  const around = [];
  for (let df = -1; df <= 1; df++) {
    for (let dr = -1; dr <= 1; dr++) {
      const sq = `${String.fromCharCode(f + df)}${r + dr}`;
      if ((!df && !dr) || !/^[a-h][1-8]$/.test(sq)) continue;
      const occ = probe.get(sq);
      if (occ?.color === color) around.push(`${sq} blocked by own ${NAME[occ.type]}`);
      else {
        const by = probe.attackers(sq, other(color)).map((a) => `${NAME[probe.get(a).type]} ${a}`);
        around.push(`${sq} covered by ${by.join(' + ') || '?'}`);
      }
    }
  }
  return `  Why it's mate: king ${kingSq} is checked by ${checkers.join(' and ')}; escape squares: ${around.join('; ')}.`;
}

function lines(fen, scored, vocab, { solution } = {}) {
  const chess = new Chess(fen);
  const verbose = new Map(chess.moves({ verbose: true }).map((m) => [m.lan, m]));
  return scored.map((l) => {
    const m = verbose.get(l.m);
    const tags = [];
    if (l.m === solution) tags.push('SOLUTION');
    if (m?.captured) tags.push(`captures ${NAME[m.captured]}`);
    if (m?.san.includes('+')) tags.push('check');
    if (m?.promotion) tags.push(`promotes to ${NAME[m.promotion]}`);
    if (l.s === '#1' && l.m !== solution) tags.push('ALSO MATES — the app accepts any mate, never call it wrong');
    vocab.add(m?.san);
    const cont = sanLine(fen, l.pv.split(' '), vocab);
    return `    ${m?.san ?? l.m} [${l.m}] → ${fmtScore(l.s)}${tags.length ? ` (${tags.join(', ')})` : ''}\n        line: ${cont}`;
  });
}

function sheet(n) {
  const level = levels[n - 1];
  const a = analysis[n];
  if (!a) throw new Error(`no analysis for level ${n}; run scripts/analyze.mjs first`);
  const moves = level.moves.split(' ');
  const player = level.fen.split(' ')[1] === 'w' ? 'b' : 'w';
  const Player = COLOR[player];
  const Opp = COLOR[other(player)];
  const vocab = new Set();
  const chess = new Chess(level.fen);
  const out = [];

  out.push(`=== LEVEL ${n} ===`);
  out.push(`Lichess puzzle ${level.id}, rating ${level.rating}, themes: ${level.themes}`);
  out.push(`The solver plays ${Player}. ${Opp} makes the first (setup) move, then the solver must find every ${Player} move.`);
  out.push('');
  out.push(`Position before the setup move (${Opp} to move): ${chess.fen()}`);
  const setup = chess.move(uciMove(moves[0]));
  vocab.add(setup.san);
  out.push(`Setup move: ${sanLine(level.fen, [moves[0]])}  [${moves[0]}]${setup.captured ? ` (captures ${NAME[setup.captured]})` : ''}`);
  out.push('');
  out.push(`PUZZLE START (${Player} to move): ${chess.fen()}`);
  out.push(`  ${COLOR.w}: ${pieceList(chess, 'w')}`);
  out.push(`  ${COLOR.b}: ${pieceList(chess, 'b')}`);
  out.push(`  Material: White ${material(chess, 'w')}, Black ${material(chess, 'b')} (p=1 n=b=3 r=5 q=9)`);
  if (chess.inCheck()) out.push(`  ${Player} is in check.`);
  out.push('');
  out.push(`FULL SOLUTION: ${sanLine(chess.fen(), moves.slice(1), vocab)}`);
  out.push('');

  moves.slice(1).forEach((uci, k) => {
    const ply = k + 1;
    const fen = chess.fen();
    const isPlayer = ply % 2 === 1;
    const m = chess.move(uciMove(uci));
    vocab.add(m.san);
    const scored = a.steps[ply] ?? [];
    const legal = new Chess(fen).moves().length;
    out.push(`--- ply ${ply}: ${isPlayer ? `SOLVER (${Player})` : `OPPONENT (${Opp})`} plays ${m.san} [${uci}] ---`);
    const tags = [];
    if (m.captured) tags.push(`captures ${NAME[m.captured]} on ${m.to}`);
    if (chess.isCheckmate()) tags.push('CHECKMATE');
    else if (chess.inCheck()) tags.push('gives check');
    if (m.promotion) tags.push(`promotes to ${NAME[m.promotion]}`);
    if (tags.length) out.push(`  ${tags.join('; ')}`);
    const facts = pieceFacts(chess, m.to);
    if (facts) out.push(`  After it, the ${NAME[m.promotion ?? m.piece]} on ${m.to} ${facts}`);
    out.push(`  Material after: White ${material(chess, 'w')}, Black ${material(chess, 'b')}`);
    if (chess.isCheckmate()) out.push(mateFacts(chess));
    const replies = chess.moves();
    if (isPlayer && replies.length && replies.length <= 4) out.push(`  ${Opp}'s legal replies: ${replies.join(', ')}`);
    replies.forEach((r) => vocab.add(r));

    if (isPlayer) {
      const threat = chess.isCheckmate() ? null : a.threats[ply];
      if (threat && rank(threat.s) > 150) {
        out.push(`  Threat (what ${Player} would play if ${Opp} passed): ${sanLine(nullMoveFen(chess), threat.pv.split(' '), vocab)} → ${fmtScore(threat.s)}`);
      }
      const shown = candidates(fen, scored, 6);
      out.push(`  Engine scores for ${Player}'s options here (${legal} legal; solver's point of view, best first, then other checks/captures):`);
      out.push(...lines(fen, shown, vocab, { solution: uci }));
      // The most natural "wrong order" question: a later solution move played now.
      const later = moves.slice(ply + 2).filter((_, i) => i % 2 === 0);
      for (const u of later) {
        const l = scored.find((s) => s.m === u);
        if (l && !shown.includes(l)) out.push(`  Playing a later solution move now instead:`, ...lines(fen, [l], vocab));
      }
    } else {
      out.push(`  ${Opp}'s defences (solver's point of view, best defence first; the reply played in the puzzle is marked SOLUTION and is not always the engine's top choice):`);
      out.push(...lines(fen, scored.slice(0, 5), vocab, { solution: uci }));
    }
    out.push('');
  });
  return { text: out.join('\n'), vocab: [...vocab].filter(Boolean) };
}

mkdirSync(outDir, { recursive: true });
const vocabFile = new URL('../data/vocab.json', import.meta.url);
let vocab = {};
try {
  vocab = JSON.parse(readFileSync(vocabFile));
} catch {}
const worlds = new Map();
for (let n = from; n <= to; n++) {
  const w = Math.ceil(n / PER_WORLD);
  const s = sheet(n);
  vocab[n] = s.vocab;
  if (!worlds.has(w)) worlds.set(w, []);
  worlds.get(w).push(s.text);
}
for (const [w, texts] of worlds) writeFileSync(new URL(`w${String(w).padStart(2, '0')}.txt`, outDir), texts.join('\n\n'));
writeFileSync(vocabFile, JSON.stringify(vocab));
console.log(`wrote fact sheets for levels ${from}–${to}`);

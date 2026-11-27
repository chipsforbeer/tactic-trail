import { Chess, type Color, type Move, type PieceSymbol } from 'chess.js';
import { parseUci } from '../game/puzzle';
import type { EngineMove, Score } from './data';

export type Verdict = 'good' | 'miss' | 'blunder';

export interface Judgement {
  verdict: Verdict;
  /** Opponent's refutation (and forcing follow-ups) to play out on the board, in UCI. */
  line: string[];
  /** Plain-English explanation, written from the solver's point of view. */
  text: string;
}

const VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const NAME: Record<PieceSymbol, string> = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
export const colorName = (c: Color) => (c === 'w' ? 'White' : 'Black');

/** A score as one comparable number (mates beat any centipawn value). */
export function scoreValue(s: Score): number {
  if (typeof s === 'number') return s;
  const n = parseInt(s.slice(1), 10);
  return n > 0 ? 100000 - n : -100000 - n;
}

export function formatScore(s: Score): string {
  if (typeof s === 'string') return s.startsWith('#-') ? `mated in ${s.slice(2)}` : `mate in ${s.slice(1)}`;
  const pawns = s / 100;
  return `${pawns > 0 ? '+' : ''}${pawns.toFixed(1)}`;
}

/** Plays UCI moves from a position and returns them as moves (stops at the first illegal one). */
export function playLine(fen: string, ucis: string[]): Move[] {
  const chess = new Chess(fen);
  const out: Move[] = [];
  for (const uci of ucis) {
    try {
      out.push(chess.move(parseUci(uci)));
    } catch {
      break;
    }
  }
  return out;
}

/** "Qxd1+" for White, "…Qxd1+" for Black. */
export const sanFor = (m: Move) => (m.color === 'b' ? `…${m.san}` : m.san);

/** A move marked up for the coach text (backticks render as a move chip). */
export const mv = (m: Move) => `\`${sanFor(m)}\``;

function pieces(fen: string, color: Color): PieceSymbol[] {
  const out: PieceSymbol[] = [];
  const chess = new Chess(fen);
  for (const row of chess.board()) for (const sq of row) if (sq && sq.color === color) out.push(sq.type);
  return out;
}

const material = (ps: PieceSymbol[]) => ps.reduce((a, p) => a + VALUE[p], 0);

function lostPieces(before: PieceSymbol[], after: PieceSymbol[]): PieceSymbol[] {
  const left = [...after];
  const lost: PieceSymbol[] = [];
  for (const p of before) {
    const i = left.indexOf(p);
    if (i >= 0) left.splice(i, 1);
    else lost.push(p);
  }
  return lost.sort((a, b) => VALUE[b] - VALUE[a]);
}

/** Opponent reply plus the captures and checks that immediately follow it (so exchanges finish). */
function punchline(after: string, line: string[], mated: boolean): string[] {
  if (mated) return line.slice(0, 7);
  const moves = playLine(after, line.slice(0, 6));
  let n = 1;
  while (n < moves.length && (moves[n].captured || moves[n].san.includes('+'))) n++;
  return line.slice(0, Math.min(n, moves.length));
}

/**
 * Explains why `move` (not the solution) is wrong, using the engine's view of
 * it (`entry`) and of the best move (`best`). Falls back to a generic message
 * when there is no engine data.
 */
export function judge(fenBefore: string, move: Move, entry?: EngineMove, best?: EngineMove): Judgement {
  const me = move.color;
  const them: Color = me === 'w' ? 'b' : 'w';
  const Them = colorName(them);

  const probe = new Chess(fenBefore);
  probe.move(move);
  if (probe.isStalemate()) {
    return { verdict: 'blunder', line: [], text: `Careful — that's stalemate! ${Them} has no legal moves, so the game is a draw and your win is gone.` };
  }
  if (!entry || !best) {
    return { verdict: 'miss', line: [], text: `Not the move here. Look for something more forcing — checks, captures and threats first.` };
  }

  const a = scoreValue(entry[1]);
  const b = scoreValue(best[1]);
  const line = entry[2] ? entry[2].split(' ') : [];
  const mateForMe = typeof entry[1] === 'string' && !entry[1].startsWith('#-');
  const mateForThem = typeof entry[1] === 'string' && entry[1].startsWith('#-');

  if (mateForMe || (a >= 300 && b - a <= 200) || (b < 300 && a >= b - 50)) {
    const why = mateForMe
      ? `That one also mates — in ${String(entry[1]).slice(1)} — but there's a quicker way.`
      : `Good thinking, but there's an even stronger move here.`;
    return { verdict: 'good', line: [], text: `${why} Look again!` };
  }

  const shown = punchline(move.after, line, mateForThem);
  const moves = playLine(move.after, shown);
  const reply = moves[0];
  const rest = moves.slice(1).map(mv).join(' ');

  if (mateForThem) {
    const n = String(entry[1]).slice(2);
    if (n === '1' && reply) return { verdict: 'blunder', line: shown, text: `This walks into mate: ${mv(reply)} is checkmate.` };
    return {
      verdict: 'blunder',
      line: shown,
      text: `This lets ${Them} turn the tables with a forced mate in ${n}: ${moves.map(mv).join(' ')}.`,
    };
  }

  if (!reply) return { verdict: a <= -150 ? 'blunder' : 'miss', line: [], text: `The engine rates this ${formatScore(entry[1])} — the win slips away.` };

  const end = moves.length ? moves[moves.length - 1].after : move.after;
  const lostMine = lostPieces(pieces(fenBefore, me), pieces(end, me));
  const lostTheirs = lostPieces(pieces(fenBefore, them), pieces(end, them));
  const net = material(lostTheirs) - material(lostMine);
  // "White answers X — now …" or, when the line goes on, "White answers X. After Y Z, …".
  const answer = `${Them} answers ${mv(reply)}`;
  const then = (clause: string) => (rest ? `${answer}. After ${rest}, ${clause}` : `${answer} — now ${clause}`);

  // Most valuable kind of piece you are down on balance (trading queens doesn't count as losing one).
  const down = (t: PieceSymbol) => lostMine.filter((p) => p === t).length - lostTheirs.filter((p) => p === t).length;
  const top = (['q', 'r', 'b', 'n', 'p'] as PieceSymbol[]).find((t) => down(t) > 0);
  if (net <= -2 && top) {
    const what =
      top === 'q' ? 'your queen' : top === 'r' && down('n') + down('b') < 0 ? 'the exchange' : top === 'p' ? `${-net} pawns` : `a ${NAME[top]}`;
    return { verdict: 'blunder', line: shown, text: rest ? then(`${Them} has won ${what}.`) : `${answer} and wins ${what}.` };
  }

  if (a <= -150) return { verdict: 'blunder', line: shown, text: then(`${Them} is ${a <= -500 ? 'winning' : 'better'}.`) };
  if (a < 100) return { verdict: 'miss', line: shown, text: then('the position is roughly equal. There was a much stronger move.') };
  return { verdict: 'miss', line: shown, text: then("you're only a little better. There was a much stronger move.") };
}

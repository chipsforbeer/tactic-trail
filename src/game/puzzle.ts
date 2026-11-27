import { Chess, type Color, type Move, type Square } from 'chess.js';
import type { Level } from './levels';

export interface UciMove {
  from: Square;
  to: Square;
  promotion?: string;
}

export const parseUci = (uci: string): UciMove => ({
  from: uci.slice(0, 2) as Square,
  to: uci.slice(2, 4) as Square,
  promotion: uci[4],
});

export type Attempt = { ok: true; move: Move; solved: boolean } | { ok: false; move: Move };

/** Legal destinations per origin square for the side to move. */
export function destsOf(chess: Chess): Map<Square, Square[]> {
  const dests = new Map<Square, Square[]>();
  for (const m of chess.moves({ verbose: true })) {
    const list = dests.get(m.from);
    if (list) {
      if (!list.includes(m.to)) list.push(m.to);
    } else dests.set(m.from, [m.to]);
  }
  return dests;
}

/** Plays a move on a copy of `fen` without touching anything else; null if illegal. */
export function probe(fen: string, m: UciMove): { move: Move; chess: Chess } | null {
  const chess = new Chess(fen);
  try {
    return { move: chess.move(m), chess };
  } catch {
    return null;
  }
}

/** Every position along a level's solution: fens[i] is the position before moves[i]. */
export function solutionLine(level: Level): { fens: string[]; moves: Move[] } {
  const chess = new Chess(level.fen);
  const fens = [chess.fen()];
  const moves = level.moves.map((uci) => {
    const move = chess.move(parseUci(uci));
    fens.push(chess.fen());
    return move;
  });
  return { fens, moves };
}

/**
 * A puzzle in progress. `ply` indexes level.moves: 0 is the opponent's setup
 * move, odd plies are the player's, even plies (>0) are the opponent's replies.
 */
export class Puzzle {
  readonly chess: Chess;
  ply = 0;

  constructor(readonly level: Level) {
    this.chess = new Chess(level.fen);
  }

  get fen() {
    return this.chess.fen();
  }
  get solved() {
    return this.ply >= this.level.moves.length;
  }
  get player(): Color {
    return this.level.player;
  }
  get playerToMove() {
    return !this.solved && this.ply % 2 === 1;
  }
  /** Solution move expected next (player's or opponent's). */
  get expected(): UciMove | undefined {
    const uci = this.level.moves[this.ply];
    return uci ? parseUci(uci) : undefined;
  }

  /** Plays the next solution move for the opponent (the setup move or a reply). */
  advance(): Move {
    const move = this.chess.move(this.expected!);
    this.ply++;
    return move;
  }

  /**
   * Tries a player move. Correct moves are applied; wrong ones are returned for
   * display but not applied. Any checkmate counts as correct, as on Lichess.
   * Returns null for illegal moves.
   */
  attempt(m: UciMove): Attempt | null {
    if (!this.playerToMove) return null;
    const tried = probe(this.fen, m);
    if (!tried) return null;
    const mate = tried.chess.isCheckmate();
    if (tried.move.lan !== this.level.moves[this.ply] && !mate) return { ok: false, move: tried.move };
    this.chess.move(m);
    this.ply = mate ? this.level.moves.length : this.ply + 1;
    return { ok: true, move: tried.move, solved: this.solved };
  }

  dests(): Map<Square, Square[]> {
    return this.playerToMove ? destsOf(this.chess) : new Map();
  }
}

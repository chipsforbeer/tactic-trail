import { Chess, type Move, type Square } from 'chess.js';
import type { Arrow, MarkKind } from '../../board/Board';
import { sfx } from '../../audio/sfx';

/** Everything the board needs to draw one moment of a puzzle. */
export interface View {
  fen: string;
  lastMove: [Square, Square] | null;
  check: Square | null;
  marks: Partial<Record<Square, MarkKind>>;
  arrows: Arrow[];
  mated: Square | null;
}

export function viewOf(fen: string, move?: Move | null, extra?: Partial<View>): View {
  const chess = new Chess(fen);
  const king = chess.inCheck() ? (chess.findPiece({ type: 'k', color: chess.turn() })[0] ?? null) : null;
  return {
    fen,
    lastMove: move ? [move.from, move.to] : null,
    check: king,
    marks: {},
    arrows: [],
    mated: chess.isCheckmate() ? king : null,
    ...extra,
  };
}

export function moveSound(m: Move) {
  if (m.captured) sfx.capture();
  else sfx.move();
  if (m.san.endsWith('+')) sfx.check();
}

/** setTimeout that can all be cancelled at once (on reset or unmount). */
export class Timers {
  private ids: number[] = [];
  later(ms: number, fn: () => void) {
    this.ids.push(window.setTimeout(fn, ms));
  }
  clear() {
    this.ids.forEach(clearTimeout);
    this.ids = [];
  }
}

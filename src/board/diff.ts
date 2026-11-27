import type { Color, PieceSymbol, Square } from 'chess.js';

export type PieceCode = `${Color}${Uppercase<PieceSymbol>}`;

/** A piece with a stable identity, so moves animate instead of teleporting. */
export interface BoardPiece {
  id: number;
  code: PieceCode;
  sq: Square;
  /** How many times this piece has moved; drives the landing bounce. */
  moves: number;
}

const FILES = 'abcdefgh';

export function readFen(fen: string): Map<Square, PieceCode> {
  const map = new Map<Square, PieceCode>();
  fen
    .split(' ')[0]
    .split('/')
    .forEach((row, r) => {
      let f = 0;
      for (const ch of row) {
        if (ch >= '1' && ch <= '8') {
          f += +ch;
          continue;
        }
        const color = ch === ch.toUpperCase() ? 'w' : 'b';
        map.set(`${FILES[f]}${8 - r}` as Square, `${color}${ch.toUpperCase()}` as PieceCode);
        f++;
      }
    });
  return map;
}

/** 0-based [file, rank] of a square. */
export const coords = (sq: Square): [number, number] => [sq.charCodeAt(0) - 97, +sq[1] - 1];

const dist = (a: Square, b: Square) => {
  const [ax, ay] = coords(a);
  const [bx, by] = coords(b);
  return (ax - bx) ** 2 + (ay - by) ** 2;
};

/**
 * Matches the pieces of the previous position to the next one. Pieces that
 * stay put keep their identity, moved pieces are matched to the nearest
 * vanished piece of the same kind (a pawn may turn into a piece and back, for
 * promotions and take-backs), and anything left over appears or is captured.
 */
export function diffPieces(
  prev: BoardPiece[],
  next: Map<Square, PieceCode>,
  nextId: () => number,
): { pieces: BoardPiece[]; captured: BoardPiece[] } {
  const pieces: BoardPiece[] = [];
  const gone = new Set<BoardPiece>();
  const arrived = new Map(next);

  for (const p of prev) {
    if (next.get(p.sq) === p.code) {
      pieces.push(p);
      arrived.delete(p.sq);
    } else gone.add(p);
  }

  const match = (accept: (from: PieceCode, to: PieceCode) => boolean) => {
    const pairs: [number, BoardPiece, Square][] = [];
    for (const p of gone) {
      for (const [sq, code] of arrived) if (accept(p.code, code)) pairs.push([dist(p.sq, sq), p, sq]);
    }
    pairs.sort((a, b) => a[0] - b[0]);
    for (const [, p, sq] of pairs) {
      if (!gone.has(p) || !arrived.has(sq)) continue;
      pieces.push({ ...p, sq, code: arrived.get(sq)!, moves: p.moves + 1 });
      gone.delete(p);
      arrived.delete(sq);
    }
  };
  match((a, b) => a === b);
  match((a, b) => a[0] === b[0] && (a[1] === 'P') !== (b[1] === 'P'));

  for (const [sq, code] of arrived) pieces.push({ id: nextId(), code, sq, moves: 0 });
  return { pieces, captured: [...gone] };
}

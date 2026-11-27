import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { diffPieces, readFen, type BoardPiece } from './diff';

function start(fen: string) {
  let id = 0;
  const nextId = () => ++id;
  const pieces: BoardPiece[] = [...readFen(fen)].map(([sq, code]) => ({ id: nextId(), code, sq, moves: 0 }));
  return { pieces, nextId };
}

const after = (fen: string, move: string) => {
  const c = new Chess(fen);
  c.move(move);
  return c.fen();
};

describe('diffPieces', () => {
  it('keeps identity for a moved piece and counts the move', () => {
    const fen = new Chess().fen();
    const { pieces, nextId } = start(fen);
    const knight = pieces.find((p) => p.sq === 'g1')!;
    const d = diffPieces(pieces, readFen(after(fen, 'Nf3')), nextId);
    expect(d.pieces.find((p) => p.sq === 'f3')).toMatchObject({ id: knight.id, moves: 1 });
    expect(d.captured).toEqual([]);
  });

  it('reports captured pieces', () => {
    const fen = 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2';
    const { pieces, nextId } = start(fen);
    const d = diffPieces(pieces, readFen(after(fen, 'exd5')), nextId);
    expect(d.captured.map((p) => p.code)).toEqual(['bP']);
    expect(d.pieces).toHaveLength(31);
  });

  it('moves both king and rook when castling', () => {
    const fen = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1';
    const { pieces, nextId } = start(fen);
    const rook = pieces.find((p) => p.sq === 'h1')!;
    const d = diffPieces(pieces, readFen(after(fen, 'O-O')), nextId);
    expect(d.pieces.find((p) => p.sq === 'f1')!.id).toBe(rook.id);
    expect(d.pieces.find((p) => p.sq === 'a1')!.moves).toBe(0);
  });

  it('turns a promoting pawn into the new piece', () => {
    const fen = '8/4P3/8/8/8/k7/8/K7 w - - 0 1';
    const { pieces, nextId } = start(fen);
    const pawn = pieces.find((p) => p.sq === 'e7')!;
    const d = diffPieces(pieces, readFen(after(fen, 'e8=Q')), nextId);
    expect(d.pieces.find((p) => p.sq === 'e8')).toMatchObject({ id: pawn.id, code: 'wQ' });
  });

  it('brings a captured piece back as a new piece on take-back', () => {
    const fen = 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2';
    const { pieces, nextId } = start(fen);
    const taken = diffPieces(pieces, readFen(after(fen, 'exd5')), nextId);
    const back = diffPieces(taken.pieces, readFen(fen), nextId);
    expect(back.captured).toEqual([]);
    expect(back.pieces).toHaveLength(32);
    expect(back.pieces.find((p) => p.sq === 'e4')!.moves).toBe(2);
  });
});

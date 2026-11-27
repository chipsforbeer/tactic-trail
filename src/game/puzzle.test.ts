import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { LEVELS, levelKind, type Level } from './levels';
import { Puzzle, parseUci, solutionLine } from './puzzle';

const make = (fen: string, moves: string, themes = ''): Level => ({
  n: 1,
  id: 'test',
  fen,
  moves: moves.split(' '),
  rating: 1000,
  themes: themes.split(' '),
  kind: 'normal',
  world: LEVELS[0].world,
  player: fen.split(' ')[1] === 'w' ? 'b' : 'w',
});

// Level 1: White blocks with Rf1, Black mates with Qxf1#.
const mateInOne = make('3Q4/6pk/4p2p/5R2/P7/6b1/6P1/2q4K w - - 1 35', 'f5f1 c1f1', 'mate mateIn1');

describe('Puzzle', () => {
  it('plays the setup move, then waits for the player', () => {
    const p = new Puzzle(mateInOne);
    expect(p.playerToMove).toBe(false);
    expect(p.advance().lan).toBe('f5f1');
    expect(p.playerToMove).toBe(true);
    expect(p.player).toBe('b');
  });

  it('rejects wrong moves without applying them', () => {
    const p = new Puzzle(mateInOne);
    p.advance();
    const before = p.fen;
    const res = p.attempt({ from: 'c1', to: 'c8' });
    expect(res).toMatchObject({ ok: false });
    expect(res!.move.san).toBe('Qc8');
    expect(p.fen).toBe(before);
    expect(p.ply).toBe(1);
  });

  it('returns null for illegal moves', () => {
    const p = new Puzzle(mateInOne);
    p.advance();
    expect(p.attempt({ from: 'c1', to: 'h6' })).toBeNull();
  });

  it('accepts the solution and reports it solved', () => {
    const p = new Puzzle(mateInOne);
    p.advance();
    expect(p.attempt({ from: 'c1', to: 'f1' })).toMatchObject({ ok: true, solved: true });
    expect(p.solved).toBe(true);
    expect(new Chess(p.fen).isCheckmate()).toBe(true);
  });

  it('accepts any checkmate, even if the solution has a different one', () => {
    // Back-rank weakness: the solution is Rd8#, but Qe8# mates just as well.
    const level = make('6k1/p4ppp/8/8/8/8/4QPPP/3R2K1 b - - 0 1', 'a7a6 d1d8', 'mate mateIn1 backRankMate');
    const p = new Puzzle(level);
    p.advance();
    expect(p.attempt({ from: 'e2', to: 'e8' })).toMatchObject({ ok: true, solved: true });
  });

  it('walks a multi-move solution with opponent replies', () => {
    const level = LEVELS.find((l) => l.moves.length >= 6)!;
    const p = new Puzzle(level);
    p.advance();
    while (!p.solved) {
      expect(p.attempt(parseUci(level.moves[p.ply]))).toMatchObject({ ok: true });
      if (!p.solved) p.advance();
    }
  });
});

describe('levels', () => {
  it('has 500 levels that all replay legally', () => {
    expect(LEVELS).toHaveLength(500);
    for (const level of LEVELS) {
      const { fens, moves } = solutionLine(level);
      expect(moves).toHaveLength(level.moves.length);
      expect(fens).toHaveLength(level.moves.length + 1);
      expect(new Chess(fens[1]).turn()).toBe(level.player);
    }
  });

  it('gets harder: each world is rated above the last', () => {
    const avg = (w: number) => LEVELS.slice(w * 25, w * 25 + 25).reduce((a, l) => a + l.rating, 0) / 25;
    for (let w = 1; w < 20; w++) expect(avg(w)).toBeGreaterThan(avg(w - 1));
  });

  it('marks every 5th level hard and every 25th a boss', () => {
    expect(levelKind(5)).toBe('hard');
    expect(levelKind(25)).toBe('boss');
    expect(levelKind(26)).toBe('normal');
    expect(LEVELS.filter((l) => l.kind === 'boss')).toHaveLength(20);
  });
});

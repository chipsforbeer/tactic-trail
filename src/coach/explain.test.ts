import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { judge, scoreValue } from './explain';
import type { EngineMove } from './data';

const LEVEL1 = '3Q4/6pk/4p2p/8/P7/6b1/6P1/2q2R1K b - - 2 35';
const move = (fen: string, san: string) => new Chess(fen).move(san);

describe('scoreValue', () => {
  it('ranks mates above any material edge, faster mates first', () => {
    expect(scoreValue('#1')).toBeGreaterThan(scoreValue('#3'));
    expect(scoreValue('#3')).toBeGreaterThan(5000);
    expect(scoreValue('#-2')).toBeLessThan(-5000);
    expect(scoreValue('#-1')).toBeLessThan(scoreValue('#-4'));
  });
});

describe('judge', () => {
  const best: EngineMove = ['c1f1', '#1', ''];

  it('explains a queen blunder from the refutation line', () => {
    const j = judge(LEVEL1, move(LEVEL1, 'Qc8'), ['c1c8', -900, 'd8c8'], best);
    expect(j.verdict).toBe('blunder');
    expect(j.line).toEqual(['d8c8']);
    expect(j.text).toBe('White answers `Qxc8` and wins your queen.');
  });

  it('plays out a forced mate against the solver', () => {
    const fen = '6k1/p4ppp/8/8/8/8/5PPP/3R2K1 b - - 0 1';
    const j = judge(fen, move(fen, 'a6'), ['a7a6', '#-1', 'd1d8'], ['g8f8', 0, '']);
    expect(j.verdict).toBe('blunder');
    expect(j.text).toContain('`Rd8#` is checkmate');
  });

  it('does not punish a slower mate', () => {
    const j = judge(LEVEL1, move(LEVEL1, 'Qd2'), ['c1d2', '#3', 'd8d2'], best);
    expect(j.verdict).toBe('good');
    expect(j.line).toEqual([]);
  });

  it('calls out stalemate', () => {
    const fen = 'k7/8/1Q6/8/8/8/8/7K w - - 0 1';
    const j = judge(fen, move(fen, 'Qc7'));
    expect(j.text).toMatch(/stalemate/);
  });

  it('falls back gracefully without engine data', () => {
    const j = judge(LEVEL1, move(LEVEL1, 'Qc8'));
    expect(j.verdict).toBe('miss');
    expect(j.line).toEqual([]);
  });
});

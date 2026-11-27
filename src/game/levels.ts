import type { Color } from 'chess.js';
import raw from '../data/levels.json';
import { WORLDS, type World } from './worlds';

// Keep in sync with scripts/curve.mjs, which picked the puzzles.
export const PER_WORLD = 25;

export type LevelKind = 'normal' | 'hard' | 'boss';

export interface Level {
  n: number;
  /** Lichess puzzle id. */
  id: string;
  /** Position before the opponent's setup move. */
  fen: string;
  /** UCI moves: [0] is the opponent's setup move, then player and opponent alternate. */
  moves: string[];
  rating: number;
  themes: string[];
  kind: LevelKind;
  world: World;
  player: Color;
}

interface RawLevel {
  id: string;
  fen: string;
  moves: string;
  rating: number;
  themes: string;
}

export function levelKind(n: number): LevelKind {
  const p = ((n - 1) % PER_WORLD) + 1;
  return p === PER_WORLD ? 'boss' : p % 5 === 0 ? 'hard' : 'normal';
}

export const worldOf = (n: number): World => WORLDS[Math.floor((n - 1) / PER_WORLD)];

export const LEVELS: Level[] = (raw as RawLevel[]).map((r, i) => ({
  n: i + 1,
  id: r.id,
  fen: r.fen,
  moves: r.moves.split(' '),
  rating: r.rating,
  themes: r.themes.split(' '),
  kind: levelKind(i + 1),
  world: worldOf(i + 1),
  player: r.fen.split(' ')[1] === 'w' ? 'b' : 'w',
}));

export const TOTAL = LEVELS.length;

export const getLevel = (n: number): Level | undefined => LEVELS[n - 1];

/** Number of moves the player has to find. */
export const playerMoveCount = (level: Level) => level.moves.length / 2;

/** Short goal shown above the board, e.g. "Mate in 2". */
export function goalOf(level: Level): string {
  const mate = level.themes.find((t) => /^mateIn\d$/.test(t));
  if (mate) return `Mate in ${mate.slice(6)}`;
  if (level.themes.includes('mate')) return 'Find the mate';
  if (level.themes.includes('equality')) return 'Save the game';
  return playerMoveCount(level) === 1 ? 'Find the best move' : 'Find the winning line';
}

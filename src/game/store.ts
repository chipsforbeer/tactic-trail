import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { TOTAL } from './levels';

export const MAX_HINTS = 9;
const START_HINTS = 3;

interface Progress {
  /** Best stars per level number (1–3). A level is complete once it has any. */
  stars: Record<number, number>;
  hints: number;
  sound: boolean;
  /** Highest level the map avatar has already walked to. */
  seen: number;
  /** Perfect solves (no mistakes, no hints) in a row. */
  streak: number;
  bestStreak: number;
  /** Seen the first-run welcome card. */
  welcomed: boolean;

  /** Records a solve. Returns whether a hint was earned (first 3-star clear). */
  complete(n: number, stars: number): { hintEarned: boolean };
  spendHint(): boolean;
  toggleSound(): void;
  markSeen(n: number): void;
  setStreak(perfect: boolean): void;
  setWelcomed(): void;
  reset(): void;
}

const fresh = { stars: {}, hints: START_HINTS, sound: true, seen: 1, streak: 0, bestStreak: 0, welcomed: false };

export const useProgress = create<Progress>()(
  persist(
    (set, get) => ({
      ...fresh,
      complete(n, stars) {
        const prev = get().stars[n] ?? 0;
        const hintEarned = stars === 3 && prev < 3 && get().hints < MAX_HINTS;
        set((s) => ({
          stars: stars > prev ? { ...s.stars, [n]: stars } : s.stars,
          hints: hintEarned ? s.hints + 1 : s.hints,
        }));
        return { hintEarned };
      },
      spendHint() {
        if (get().hints <= 0) return false;
        set((s) => ({ hints: s.hints - 1 }));
        return true;
      },
      toggleSound: () => set((s) => ({ sound: !s.sound })),
      markSeen: (n) => set((s) => ({ seen: Math.max(s.seen, n) })),
      setStreak: (perfect) =>
        set((s) => {
          const streak = perfect ? s.streak + 1 : 0;
          return { streak, bestStreak: Math.max(s.bestStreak, streak) };
        }),
      setWelcomed: () => set({ welcomed: true }),
      reset: () => set({ ...fresh, welcomed: true }),
    }),
    { name: 'tactic-trail', version: 1 },
  ),
);

/** First level without stars: the one to play next. */
export function frontierOf(stars: Record<number, number>): number {
  let n = 1;
  while (stars[n] && n < TOTAL) n++;
  return n;
}

export const isUnlocked = (stars: Record<number, number>, n: number) => n === 1 || !!stars[n - 1];

export const totalStars = (stars: Record<number, number>) => Object.values(stars).reduce((a, b) => a + b, 0);

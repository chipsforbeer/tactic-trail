import { beforeEach, describe, expect, it } from 'vitest';
import { frontierOf, isUnlocked, MAX_HINTS, totalStars, useProgress } from './store';

describe('progress', () => {
  beforeEach(() => useProgress.getState().reset());

  it('unlocks levels one at a time', () => {
    const { stars } = useProgress.getState();
    expect(isUnlocked(stars, 1)).toBe(true);
    expect(isUnlocked(stars, 2)).toBe(false);
    useProgress.getState().complete(1, 2);
    expect(isUnlocked(useProgress.getState().stars, 2)).toBe(true);
    expect(frontierOf(useProgress.getState().stars)).toBe(2);
  });

  it('keeps the best result and rewards a first perfect solve with a hint', () => {
    const p = useProgress.getState();
    const hints = p.hints;
    expect(p.complete(1, 2).hintEarned).toBe(false);
    expect(useProgress.getState().complete(1, 3).hintEarned).toBe(true);
    expect(useProgress.getState().complete(1, 3).hintEarned).toBe(false);
    expect(useProgress.getState().complete(1, 1).hintEarned).toBe(false);
    expect(useProgress.getState().stars[1]).toBe(3);
    expect(useProgress.getState().hints).toBe(hints + 1);
    expect(totalStars(useProgress.getState().stars)).toBe(3);
  });

  it('caps hints and refuses to spend what it does not have', () => {
    for (let n = 1; n <= 20; n++) useProgress.getState().complete(n, 3);
    expect(useProgress.getState().hints).toBe(MAX_HINTS);
    while (useProgress.getState().hints) useProgress.getState().spendHint();
    expect(useProgress.getState().spendHint()).toBe(false);
  });

  it('tracks perfect streaks', () => {
    const p = useProgress.getState();
    p.setStreak(true);
    p.setStreak(true);
    p.setStreak(false);
    p.setStreak(true);
    expect(useProgress.getState()).toMatchObject({ streak: 1, bestStreak: 2 });
  });
});

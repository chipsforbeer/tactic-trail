import { useEffect, useRef, useState, type RefObject } from 'react';
import type { Move, Square } from 'chess.js';
import { Puzzle } from '../../game/puzzle';
import type { Level } from '../../game/levels';
import { useProgress } from '../../game/store';
import { sfx } from '../../audio/sfx';
import { burst, confetti, PALETTE } from '../../fx/particles';
import type { BoardHandle } from '../../board/Board';
import { judge, mv, playLine } from '../../coach/explain';
import { loadWorld, worldData } from '../../coach/data';
import type { CoachMsg } from '../../coach/Coach';
import { moveSound, Timers, viewOf, type View } from './view';

export type Phase = 'intro' | 'play' | 'reply' | 'wrong' | 'solved' | 'failed';

export interface Result {
  stars: number;
  hintEarned: boolean;
  praise: string;
}

export const HEARTS = 3;

const PRAISE: Record<number, string[]> = {
  3: ['Brilliant!', 'Superb!', 'Crushing!', 'Sharp!', 'Flawless!'],
  2: ['Nice!', 'Well played!', 'Good job!'],
  1: ['Solved!', 'Phew!', 'Got there!'],
};
const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];

/** Hint ladder per move: 0 = nothing shown, 1 = coach nudge, 2 = piece shown, 3 = move shown. */
export type HintStage = 0 | 1 | 2 | 3;

export function usePlay(level: Level, board: RefObject<BoardHandle | null>) {
  const puzzle = useRef<Puzzle>(null!);
  if (!puzzle.current) puzzle.current = new Puzzle(level);
  const timers = useRef(new Timers()).current;
  const stats = useRef({ hearts: HEARTS, mistakes: 0, hintsUsed: 0, combo: 0 });

  const [view, setView] = useState<View>(() => viewOf(level.fen));
  const [phase, setPhase] = useState<Phase>('intro');
  const [hearts, setHearts] = useState(HEARTS);
  const [coach, setCoach] = useState<CoachMsg | null>(null);
  const [hintStage, setHintStage] = useState<HintStage>(0);
  const [result, setResult] = useState<Result | null>(null);
  const [pop, setPop] = useState<string | null>(null);

  useEffect(() => {
    void loadWorld(level.world.n);
    timers.later(720, () => {
      const p = puzzle.current;
      const m = p.advance();
      setView(viewOf(p.fen, m));
      moveSound(m);
      timers.later(180, () => setPhase('play'));
    });
    return () => timers.clear();
  }, [level, timers]);

  const lastPlayed = (): Move | null => puzzle.current.chess.history({ verbose: true }).at(-1) ?? null;
  const at = (sq: Square) => board.current?.center(sq);

  function solved(move: Move) {
    const s = stats.current;
    const stars = Math.max(1, Math.min(s.hearts, s.hintsUsed ? 2 : 3));
    const mate = !!viewOf(puzzle.current.fen).mated;
    setPhase('solved');
    const progress = useProgress.getState();
    const { hintEarned } = progress.complete(level.n, stars);
    progress.setStreak(s.mistakes === 0 && s.hintsUsed === 0);
    const praise = mate ? 'Checkmate!' : pick(PRAISE[stars]);
    timers.later(mate ? 380 : 200, () => {
      sfx.solved();
      confetti();
      setPop(praise);
      const c = at(move.to);
      if (c) burst(c.x, c.y, { colors: PALETTE.gold, count: 26, speed: 9, shape: 'star', size: 7 });
    });
    timers.later(1150, () => setResult({ stars, hintEarned, praise }));
  }

  function wrong(move: Move) {
    const p = puzzle.current;
    const data = worldData(level.world.n);
    const steps = data?.engine[level.n]?.[p.ply];
    const j = judge(p.fen, move, steps?.find(([m]) => m === move.lan), steps?.[0]);
    const notes = data?.notes[level.n];
    const note = notes?.alts?.[`${p.ply}:${move.lan}`];
    // Without a note for this exact move, follow the engine's reason with the coach's nudge.
    const nudge = note ? undefined : notes?.hints?.[(p.ply - 1) / 2];
    const s = stats.current;
    s.combo = 0;
    const costs = j.verdict !== 'good';
    if (costs) {
      s.mistakes++;
      s.hearts--;
      setHearts(s.hearts);
      useProgress.getState().setStreak(false);
    }
    setPhase('wrong');
    setView(viewOf(move.after, move, { marks: { [move.to]: costs ? 'bad' : 'good' } }));
    moveSound(move);
    if (costs) {
      board.current?.shake();
      sfx.wrong();
      navigator.vibrate?.(40);
    } else sfx.coach();
    setCoach({
      tone: costs ? 'bad' : 'good',
      title: costs ? `${mv(move)} doesn't work` : `${mv(move)} — close!`,
      text: note ?? (nudge ? `${j.text}\n\n${nudge}` : j.text),
    });
    if (nudge) setHintStage((h) => (h === 0 ? 1 : h));
    // Play the refutation out so the reason is visible, not just described.
    playLine(move.after, j.line).forEach((r, i) =>
      timers.later(650 + i * 800, () => {
        setView(viewOf(r.after, r, { marks: { [r.to]: 'bad' } }));
        moveSound(r);
      }),
    );
  }

  /** Back to the position before the wrong move (or out of the level if no hearts are left). */
  function retry() {
    if (phase !== 'wrong') return;
    timers.clear();
    setCoach(null);
    setView(viewOf(puzzle.current.fen, lastPlayed()));
    if (stats.current.hearts <= 0) {
      setPhase('failed');
      sfx.fail();
    } else setPhase('play');
  }

  function onMove(from: Square, to: Square, promotion?: string) {
    if (phase !== 'play') return;
    const p = puzzle.current;
    const res = p.attempt({ from, to, promotion });
    if (!res) return;
    if (!res.ok) return wrong(res.move);

    const s = stats.current;
    s.combo++;
    setHintStage(0);
    setCoach(null);
    setView(viewOf(p.fen, res.move, { marks: { [res.move.to]: 'good' } }));
    moveSound(res.move);
    sfx.correct(useProgress.getState().streak + s.combo - 1);
    const c = at(res.move.to);
    if (c) burst(c.x, c.y, { colors: PALETTE.good, count: 14, speed: 5, shape: 'star', size: 5 });
    if (res.solved) return solved(res.move);

    setPhase('reply');
    timers.later(460, () => {
      const r = p.advance();
      setView(viewOf(p.fen, r));
      moveSound(r);
      setPhase('play');
    });
  }

  function hint() {
    if (phase !== 'play') return;
    const p = puzzle.current;
    const exp = p.expected!;
    const nudge = worldData(level.world.n)?.notes[level.n]?.hints?.[(p.ply - 1) / 2];
    if (hintStage === 0 && nudge) {
      setHintStage(1);
      setCoach({ tone: 'hint', title: 'Coach says…', text: nudge });
      sfx.coach();
      return;
    }
    if (hintStage >= 3) return;
    if (!useProgress.getState().spendHint()) {
      setCoach({ tone: 'hint', title: 'Out of hints', text: 'Finish a level with three stars to earn another one.' });
      return;
    }
    stats.current.hintsUsed++;
    sfx.hint();
    const showMove = hintStage === 2;
    setHintStage(showMove ? 3 : 2);
    setView((v) => ({
      ...v,
      marks: { [exp.from]: 'hint' },
      arrows: showMove ? [{ from: exp.from, to: exp.to, kind: 'hint' }] : [],
    }));
    if (!nudge) setCoach({ tone: 'hint', title: 'Hint', text: showMove ? 'Play the arrow!' : 'The glowing piece has the winning move.' });
  }

  return {
    puzzle: puzzle.current,
    view,
    phase,
    hearts,
    coach,
    hintStage,
    result,
    pop,
    clearPop: () => setPop(null),
    onMove,
    retry,
    hint,
    /** Player moves found so far. */
    found: Math.floor(puzzle.current.ply / 2),
  };
}

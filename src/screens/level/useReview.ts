import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import { destsOf, probe, solutionLine } from '../../game/puzzle';
import { goalOf, type Level } from '../../game/levels';
import { sfx } from '../../audio/sfx';
import { colorName, judge, mv, playLine } from '../../coach/explain';
import { loadWorld, worldData, type Notes } from '../../coach/data';
import type { CoachMsg } from '../../coach/Coach';
import { moveSound, Timers, viewOf, type View } from './view';

/**
 * Step-by-step walkthrough of the solution. Step 0 is the puzzle start (after
 * the setup move); step k is the position after solution move k. Whenever it's
 * the solver's turn you can also try any other move and see why it fails.
 */
export function useReview(level: Level, active: boolean) {
  const line = useMemo(() => solutionLine(level), [level]);
  const last = level.moves.length - 1;
  const timers = useRef(new Timers()).current;
  const [step, setStep] = useState(0);
  const [explore, setExplore] = useState<{ view: View; msg: CoachMsg } | null>(null);
  const [notes, setNotes] = useState<Notes | undefined>(() => worldData(level.world.n)?.notes[level.n]);

  useEffect(() => {
    if (active) void loadWorld(level.world.n).then((d) => setNotes(d.notes[level.n]));
    return () => timers.clear();
  }, [active, level, timers]);

  const fen = line.fens[step + 1];
  const move = line.moves[step];
  const solverNext = step < last && step % 2 === 0;
  const next = solverNext ? line.moves[step + 1] : null;
  const Opp = colorName(level.player === 'w' ? 'b' : 'w');

  const view = explore?.view ?? viewOf(fen, move);

  function msgFor(s: number): CoachMsg {
    if (s === 0) {
      const text = [notes?.setup, notes?.idea].filter(Boolean).join('\n\n');
      return {
        tone: 'info',
        title: `${Opp} just played ${mv(line.moves[0])}`,
        text: text || `${goalOf(level)}. Step through the solution with the arrows.`,
      };
    }
    const m = line.moves[s];
    const mine = s % 2 === 1;
    const body = notes?.steps?.[s - 1] ?? (mine ? 'The key move.' : 'The best defence.');
    const order = s === last && notes?.order ? `\n\nWhy this order? ${notes.order}` : '';
    return { tone: mine ? 'good' : 'info', title: mine ? `You play ${mv(m)}` : `${Opp} replies ${mv(m)}`, text: body + order };
  }

  const msg = explore?.msg ?? msgFor(step);

  function go(s: number) {
    const target = Math.max(0, Math.min(last, s));
    timers.clear();
    setExplore(null);
    if (target === step) return;
    setStep(target);
    if (target > step) moveSound(line.moves[target]);
    else sfx.whoosh();
  }

  function onMove(from: Square, to: Square, promotion?: string) {
    if (!solverNext || explore) return;
    const tried = probe(fen, { from, to, promotion });
    if (!tried) return;
    if (tried.move.lan === next!.lan || tried.chess.isCheckmate()) {
      sfx.correct(Math.floor(step / 2));
      return go(step + 1);
    }
    const data = worldData(level.world.n);
    const steps = data?.engine[level.n]?.[step + 1];
    const j = judge(fen, tried.move, steps?.find(([m]) => m === tried.move.lan), steps?.[0]);
    const note = data?.notes[level.n]?.alts?.[`${step + 1}:${tried.move.lan}`];
    const bad = j.verdict !== 'good';
    setExplore({
      view: viewOf(tried.move.after, tried.move, { marks: { [tried.move.to]: bad ? 'bad' : 'good' } }),
      msg: { tone: bad ? 'bad' : 'good', title: `What if ${mv(tried.move)}?`, text: note ?? j.text },
    });
    moveSound(tried.move);
    if (bad) sfx.wrong();
    playLine(tried.move.after, j.line).forEach((r, i) =>
      timers.later(650 + i * 800, () => {
        setExplore((e) => e && { ...e, view: viewOf(r.after, r, { marks: { [r.to]: 'bad' } }) });
        moveSound(r);
      }),
    );
  }

  const movable = solverNext && !explore ? level.player : null;
  const dests = useMemo(() => (movable ? destsOf(new Chess(fen)) : new Map<Square, Square[]>()), [movable, fen]);

  return {
    step,
    last,
    view,
    msg,
    explore: !!explore,
    solverNext,
    movable,
    dests,
    go,
    back: () => go(step),
    onMove,
    /** Arrow for the next solution move, when the user asks for it. */
    nextArrow: next ? { from: next.from, to: next.to } : null,
  };
}

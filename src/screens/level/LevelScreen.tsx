import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { Square } from 'chess.js';
import { Board, type Arrow, type BoardHandle } from '../../board/Board';
import { getLevel, goalOf, playerMoveCount, TOTAL } from '../../game/levels';
import { WORLDS } from '../../game/worlds';
import { MAX_HINTS, useProgress } from '../../game/store';
import { sfx } from '../../audio/sfx';
import { worldData } from '../../coach/data';
import { Coach } from '../../coach/Coach';
import { colorName } from '../../coach/explain';
import { Back, Bulb, Flame, Heart, Next, Replay, Sound } from '../../ui/icons';
import { goLevel, goMap } from '../../nav';
import { HEARTS, usePlay } from './usePlay';
import { useReview } from './useReview';
import { FailModal, WinModal } from './Modals';
import './level.css';

const NO_DESTS = new Map<Square, Square[]>();

export function LevelScreen({ n, onRetry }: { n: number; onRetry(): void }) {
  const level = getLevel(n)!;
  const board = useRef<BoardHandle>(null);
  const [mode, setMode] = useState<'play' | 'review'>('play');
  const [modalHidden, setModalHidden] = useState(false);
  const [showNext, setShowNext] = useState(false);
  const play = usePlay(level, board);
  const review = useReview(level, mode === 'review');
  const sound = useProgress((s) => s.sound);
  const hints = useProgress((s) => s.hints);
  const streak = useProgress((s) => s.streak);
  const completed = useProgress((s) => !!s.stars[n]);
  const toggleSound = useProgress((s) => s.toggleSound);

  const inReview = mode === 'review';
  const opp = colorName(level.player === 'w' ? 'b' : 'w');
  const moves = playerMoveCount(level);
  const hasNext = n < TOTAL;

  const next = () => {
    sfx.click();
    if (hasNext) goLevel(n + 1, { replace: true });
    else goMap();
  };
  const explain = () => {
    sfx.click();
    setMode('review');
    setModalHidden(true);
  };
  const toMap = () => {
    sfx.click();
    goMap();
  };
  const retry = () => {
    sfx.click();
    onRetry();
  };

  const playDests = useMemo(
    () => (play.phase === 'play' ? play.puzzle.dests() : NO_DESTS),
    // The puzzle object mutates; phase and position identify its state.
    [play.phase, play.view.fen],
  );

  const view = inReview ? review.view : play.view;
  const arrows: Arrow[] = inReview && showNext && review.nextArrow && !review.explore ? [{ ...review.nextArrow, kind: 'good' }] : view.arrows;

  // Keyboard: Esc → map, H → hint, arrows → step through the review, Enter/Space → continue.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'Escape') goMap();
      else if (e.key === 'h' && !inReview) play.hint();
      else if (inReview && e.key === 'ArrowRight') review.go(review.step + 1);
      else if (inReview && e.key === 'ArrowLeft') review.go(review.step - 1);
      else if ((e.key === 'Enter' || e.key === ' ') && play.phase === 'wrong') {
        e.preventDefault();
        play.retry();
      }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  useEffect(() => setShowNext(false), [review.step, review.explore]);

  const status = (() => {
    switch (play.phase) {
      case 'intro':
        return `Watch ${opp}'s move…`;
      case 'reply':
        return `${opp} is thinking…`;
      case 'solved':
        return 'Solved!';
      default:
        return n === 1 ? 'Drag or tap a piece to move it.' : `Your move — ${goalOf(level).toLowerCase()}.`;
    }
  })();

  const nudge = worldData(level.world.n)?.notes[n]?.hints?.[Math.floor(play.puzzle.ply / 2)];
  const hintLabel = play.hintStage === 0 && nudge ? 'Hint' : play.hintStage >= 2 ? 'Show move' : 'Show piece';
  const freeHint = hintLabel === 'Hint';

  return (
    <div className={`screen level-screen${inReview ? ' reviewing' : ''}`} style={{ '--sky': level.world.sky, '--accent': level.world.accent } as CSSProperties}>
      <header className="hud">
        <button className="round-btn" onClick={toMap} aria-label="Back to map">
          <Back />
        </button>
        <div className="hud-title">
          <div className="hud-level">
            Level {n}
            {level.kind !== 'normal' && <span className={`kind-badge ${level.kind}`}>{level.kind === 'boss' ? 'Boss' : 'Hard'}</span>}
          </div>
          <div className="hud-world">{level.world.name}</div>
        </div>
        <div className="hearts" aria-label={`${play.hearts} hearts left`}>
          {Array.from({ length: HEARTS }, (_, i) => (
            <Heart key={`${i}-${i < play.hearts}`} off={i >= play.hearts} className={i >= play.hearts ? 'lost' : ''} />
          ))}
        </div>
        <button className="round-btn" onClick={toggleSound} aria-label={sound ? 'Mute sounds' : 'Unmute sounds'}>
          <Sound on={sound} />
        </button>
      </header>

      <div className="goal-bar">
        <span className="goal-chip">
          <span className={`side-dot ${level.player}`} />
          {inReview ? 'Coach walkthrough' : goalOf(level)}
        </span>
        {!inReview && moves > 1 && (
          <span className="move-dots" aria-label={`${play.found} of ${moves} moves found`}>
            {Array.from({ length: moves }, (_, i) => (
              <span key={i} className={i < play.found ? 'on' : ''} />
            ))}
          </span>
        )}
        {!inReview && streak >= 2 && (
          <span className="streak" title="Perfect solves in a row">
            <Flame /> {streak}
          </span>
        )}
      </div>

      <main className="stage">
        <div className="board-frame">
          <Board
            ref={board}
            fen={view.fen}
            orientation={level.player}
            movable={inReview ? review.movable : play.phase === 'play' ? level.player : null}
            dests={inReview ? review.dests : playDests}
            lastMove={view.lastMove}
            check={view.check}
            marks={view.marks}
            arrows={arrows}
            mated={view.mated}
            colors={level.world.board}
            onMove={inReview ? review.onMove : play.onMove}
            onTap={play.phase === 'wrong' && !inReview ? play.retry : undefined}
          />
          {play.pop && (
            <div className="pop" onAnimationEnd={play.clearPop}>
              {play.pop}
            </div>
          )}
        </div>

        <aside className="panel">
          {inReview ? (
            <>
              <Coach key={`${review.step}-${review.explore}`} msg={review.msg}>
                {review.explore && (
                  <button className="btn small blue" onClick={review.back}>
                    <Back /> Back to the lesson
                  </button>
                )}
              </Coach>
              {review.solverNext && !review.explore && (
                <p className="panel-tip">
                  Your turn: play the right move — or try any other move to see why it fails.{' '}
                  <button className="link-btn" onClick={() => setShowNext(true)}>
                    Show me
                  </button>
                </p>
              )}
              <div className="review-nav">
                <button className="round-btn" onClick={() => review.go(review.step - 1)} disabled={review.step === 0} aria-label="Previous move">
                  <Back />
                </button>
                <div className="step-dots">
                  {Array.from({ length: review.last + 1 }, (_, i) => (
                    <button key={i} className={i === review.step ? 'on' : i < review.step ? 'done' : ''} onClick={() => review.go(i)} aria-label={`Step ${i}`} />
                  ))}
                </div>
                <button className="round-btn" onClick={() => review.go(review.step + 1)} disabled={review.step === review.last} aria-label="Next move">
                  <Next />
                </button>
              </div>
              <div className="panel-actions">
                <button className="btn ghost" onClick={retry}>
                  <Replay /> Replay
                </button>
                {completed && hasNext && (
                  <button className="btn gold" onClick={next}>
                    Next level <Next />
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              {play.coach ? (
                <Coach key={play.coach.title} msg={play.coach}>
                  {play.phase === 'wrong' && (
                    <button className="btn small gold" onClick={play.retry}>
                      {play.hearts > 0 ? 'Try again' : 'Continue'}
                    </button>
                  )}
                </Coach>
              ) : (
                <p className={`status ${play.phase}`}>{status}</p>
              )}
              <div className="panel-actions">
                <button className="btn purple hint-btn" onClick={play.hint} disabled={play.phase !== 'play' || play.hintStage >= 3}>
                  <Bulb /> {hintLabel}
                  {!freeHint && <span className="count">{hints}</span>}
                </button>
              </div>
              {!freeHint && hints === 0 && <p className="panel-tip">Earn hints (max {MAX_HINTS}) with perfect 3-star solves.</p>}
            </>
          )}
        </aside>
      </main>

      {play.result && !modalHidden && (
        <WinModal
          level={level}
          stars={play.result.stars}
          praise={play.result.praise}
          hintEarned={play.result.hintEarned}
          idea={worldData(level.world.n)?.notes[n]?.idea}
          nextWorld={level.kind === 'boss' ? WORLDS[level.world.n]?.name : undefined}
          hasNext={hasNext}
          onNext={next}
          onExplain={explain}
          onReplay={retry}
          onMap={toMap}
        />
      )}
      {play.phase === 'failed' && !modalHidden && <FailModal onExplain={explain} onRetry={retry} onMap={toMap} />}
    </div>
  );
}


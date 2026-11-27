import { useEffect, useState, type ReactNode } from 'react';
import type { Level } from '../../game/levels';
import { themeInfo } from '../../game/themes';
import { sfx } from '../../audio/sfx';
import { Coach } from '../../coach/Coach';
import { Bulb, Cap, Heart, Next, Replay, Star } from '../../ui/icons';
import './modals.css';

function Modal({ tone, title, children }: { tone: 'win' | 'fail'; title: string; children: ReactNode }) {
  return (
    <div className="modal-backdrop">
      <div className={`modal-wrap ${tone}`} role="dialog" aria-label={title}>
        <div className="modal-ribbon">{title}</div>
        <div className="modal">{children}</div>
      </div>
    </div>
  );
}

function Stars({ count }: { count: number }) {
  useEffect(() => {
    const ids = Array.from({ length: count }, (_, i) => setTimeout(() => sfx.star(i), 180 + i * 260));
    return () => ids.forEach(clearTimeout);
  }, [count]);
  return (
    <div className="stars-row">
      {[0, 1, 2].map((i) => (
        <span key={i} className={`big-star s${i}`}>
          <Star off className="star-slot" />
          {i < count && <Star className="star-fill" style={{ animationDelay: `${180 + i * 260}ms` }} />}
        </span>
      ))}
    </div>
  );
}

export function ThemeChips({ level }: { level: Level }) {
  const themes = themeInfo(level.themes);
  const [open, setOpen] = useState<string | null>(null);
  if (!themes.length) return null;
  const lesson = themes.find((t) => t.key === open)?.lesson;
  return (
    <div className="themes">
      <div className="theme-chips">
        {themes.map((t) => (
          <button key={t.key} className={`theme-chip${open === t.key ? ' on' : ''}`} onClick={() => setOpen(open === t.key ? null : t.key)}>
            {t.label}
          </button>
        ))}
      </div>
      {lesson && <p className="theme-lesson">{lesson}</p>}
    </div>
  );
}

interface WinProps {
  level: Level;
  stars: number;
  praise: string;
  hintEarned: boolean;
  idea?: string;
  /** Name of the world a boss win opens up. */
  nextWorld?: string;
  hasNext: boolean;
  onNext(): void;
  onExplain(): void;
  onReplay(): void;
  onMap(): void;
}

export function WinModal({ level, stars, praise, hintEarned, idea, nextWorld, hasNext, onNext, onExplain, onReplay, onMap }: WinProps) {
  return (
    <Modal tone="win" title={`Level ${level.n}`}>
      <Stars count={stars} />
      <div className="praise">{praise}</div>
      {nextWorld && (
        <div className="world-done">
          🎉 {level.world.name} complete! Next stop: <b>{nextWorld}</b>
        </div>
      )}
      {idea && <Coach compact msg={{ tone: 'info', title: 'The idea', text: idea }} />}
      <ThemeChips level={level} />
      {hintEarned && (
        <div className="reward">
          +1 <Bulb /> hint for a perfect solve
        </div>
      )}
      <div className="modal-actions">
        <button className="btn blue" onClick={onExplain}>
          <Cap /> Explain
        </button>
        <button className="btn gold wide" onClick={hasNext ? onNext : onMap} autoFocus>
          {hasNext ? 'Next' : 'Map'} <Next />
        </button>
      </div>
      <div className="modal-links">
        <button onClick={onMap}>Map</button>
        {stars < 3 && <button onClick={onReplay}>Replay for 3 stars</button>}
        <a href={`https://lichess.org/training/${level.id}`} target="_blank" rel="noreferrer">
          Puzzle on Lichess ↗
        </a>
      </div>
    </Modal>
  );
}

export function FailModal({ onExplain, onRetry, onMap }: { onExplain(): void; onRetry(): void; onMap(): void }) {
  return (
    <Modal tone="fail" title="Out of hearts">
      <div className="broken-hearts">
        <Heart off />
        <Heart off />
        <Heart off />
      </div>
      <p className="fail-text">Don't guess — understand. Let the coach walk you through it, then give it another go.</p>
      <div className="modal-actions">
        <button className="btn blue" onClick={onExplain}>
          <Cap /> Explain
        </button>
        <button className="btn gold wide" onClick={onRetry} autoFocus>
          <Replay /> Try again
        </button>
      </div>
      <div className="modal-links">
        <button onClick={onMap}>Map</button>
      </div>
    </Modal>
  );
}

import type { ReactNode } from 'react';
import './coach.css';

export type Tone = 'info' | 'good' | 'bad' | 'hint';

export interface CoachMsg {
  tone: Tone;
  title?: string;
  text: string;
}

/** Renders coach text; `backticked` spans are moves and show as chips, blank lines split paragraphs. */
export function CoachText({ text }: { text: string }) {
  return text.split('\n\n').map((para, p) => (
    <p key={p} className="coach-text">
      {para.split('`').map((part, i) => (i % 2 ? <b key={i} className="san">{part}</b> : part))}
    </p>
  ));
}

/** A title that may contain `moves`. */
const Title = ({ text }: { text: string }) => (
  <div className="coach-title">{text.split('`').map((part, i) => (i % 2 ? <b key={i} className="san">{part}</b> : part))}</div>
);

export function Coach({ msg, children, compact }: { msg: CoachMsg; children?: ReactNode; compact?: boolean }) {
  return (
    <div className={`coach ${msg.tone}${compact ? ' compact' : ''}`} role="status">
      <div className="coach-avatar" aria-hidden>
        <div className="coach-face" />
      </div>
      <div className="coach-bubble">
        {msg.title && <Title text={msg.title} />}
        <CoachText text={msg.text} />
        {children && <div className="coach-actions">{children}</div>}
      </div>
    </div>
  );
}

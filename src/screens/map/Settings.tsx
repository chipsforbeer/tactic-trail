import { useState } from 'react';
import { useProgress } from '../../game/store';
import { sfx } from '../../audio/sfx';
import { Close } from '../../ui/icons';

export function Settings({ onClose }: { onClose(): void }) {
  const sound = useProgress((s) => s.sound);
  const toggleSound = useProgress((s) => s.toggleSound);
  const reset = useProgress((s) => s.reset);
  const bestStreak = useProgress((s) => s.bestStreak);
  const [confirming, setConfirming] = useState(false);

  return (
    <div className="modal-backdrop" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-label="Settings">
        <button className="round-btn small sheet-close" onClick={onClose} aria-label="Close">
          <Close />
        </button>
        <h2>Settings</h2>
        <label className="toggle-row">
          <span>Sound effects</span>
          <input
            type="checkbox"
            checked={sound}
            onChange={() => {
              toggleSound();
              if (!sound) setTimeout(() => sfx.click(), 30);
            }}
          />
          <span className="switch" aria-hidden />
        </label>
        <p className="sheet-stat">Best perfect streak: {bestStreak}</p>
        <button
          className={`btn ${confirming ? 'red' : 'ghost'} small`}
          onClick={() => {
            if (!confirming) return setConfirming(true);
            reset();
            onClose();
          }}
        >
          {confirming ? 'Tap again to erase all progress' : 'Reset progress'}
        </button>
        <p className="credits">
          Puzzles from the <a href="https://database.lichess.org/#puzzles" target="_blank" rel="noreferrer">Lichess puzzle database</a> (CC0),
          analysed with Stockfish. Pieces: Chessnut by Alexis Luengas (Apache 2.0).
        </p>
      </div>
    </div>
  );
}

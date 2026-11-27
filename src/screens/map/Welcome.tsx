import { sfx } from '../../audio/sfx';

export function Welcome({ onClose }: { onClose(): void }) {
  return (
    <div className="modal-backdrop">
      <div className="sheet welcome" role="dialog" aria-label="Welcome">
        <div className="welcome-mark" aria-hidden />
        <h2>Welcome to Tactic Trail</h2>
        <ul>
          <li>
            <span aria-hidden>🗺️</span> 500 puzzle levels, from your first checkmate to grandmaster tricks.
          </li>
          <li>
            <span aria-hidden>❤️</span> Three hearts per level. Solve it cleanly for three stars.
          </li>
          <li>
            <span aria-hidden>🎓</span> No more guessing: every wrong move is explained on the board, and after each level the coach shows why the solution works — and why the order matters.
          </li>
        </ul>
        <button
          className="btn gold wide"
          onClick={() => {
            sfx.start();
            onClose();
          }}
          autoFocus
        >
          Let's play!
        </button>
      </div>
    </div>
  );
}

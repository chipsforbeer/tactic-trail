# Tactic Trail

Chess puzzles as a Candy Crush–style adventure: 500 levels across 20 themed worlds, each harder than the last, with a coach that explains **why** the right moves work — and why the tempting ones don't.

```sh
npm install
npm run dev      # http://localhost:5173
npm test         # unit tests
npm run build    # static site in dist/ (works from any sub-path)
```

## How it plays

- **Levels** follow a difficulty curve from puzzle rating ~400 to ~3000. Every 5th level is a *hard* spike and each world ends with a *boss*; the level after a spike is a small breather.
- **Hearts & stars.** Each level starts with 3 hearts; a wrong move costs one. Stars = hearts left (a paid hint caps it at 2). Lose all three and you can get the explanation, then retry.
- **The coach.** A wrong move isn't just "wrong": the opponent's refutation is played out on the board and the coach says what it wins. After a level, **Explain** walks through the solution move by move — including why the move order matters — and at every one of your turns you can try *any* other move to see how it fails.
- **Hints** are a ladder: a free nudge from the coach, then (costing a 💡) the piece to move, then the move itself. Perfect 3-star solves earn hints back.
- Sounds are synthesised in the browser (no audio files) and can be muted from the map or any level.
- Keyboard: `Enter` plays the next level from the map, `H` asks for a hint, `Esc` goes back to the map, `←`/`→` step through an explanation.

Progress is saved in the browser (`localStorage`).

## How the explanations are made

Nothing is guessed at runtime — everything the coach says is computed ahead of time and checked:

1. `npm run levels -- lichess_db_puzzle.csv.zst` picks 500 well-rated, popular puzzles from the [Lichess puzzle database](https://database.lichess.org/#puzzles) along the curve in `scripts/curve.mjs`, keeping neighbouring levels varied (`src/data/levels.json`).
2. `npm run analyze` runs [Stockfish](https://stockfishchess.org/) (`brew install stockfish`) over every position of every solution: it scores **every legal move** at each of your turns (quick MultiPV scan, then deep searches for the solution, the strongest alternatives and every check and capture), the opponent's defences, and what each quiet move threatens. The per-world results the app needs are in `src/data/engine/`; the full analysis is in `data/analysis.json`.
3. `npm run factsheets` turns that into plain-language fact sheets (`data/factsheets/`): moves in SAN, what each piece attacks, why a mate is mate, and the engine's line against each alternative.
4. The coach notes in `src/data/notes/` were written from those fact sheets (key idea, a hint per move, an explanation per move, why the order matters, and why the tempting alternatives fail).
5. `npm run verify` rejects any note that mentions a move not in that level's analysis, places a piece on a square it never stands on, or gives the answer away in a hint.

When a wrong move has no written note, the coach falls back to an explanation generated from the engine line (`src/coach/explain.ts`).

## Layout

```
scripts/            data pipeline (level selection, Stockfish analysis, fact sheets, verification)
src/board/          the board: piece tracking/animation, drag & tap to move, arrows, promotion
src/game/           levels, worlds, puzzle rules, saved progress
src/coach/          engine/notes loading, wrong-move explanations, the coach bubble
src/screens/map/    the world map
src/screens/level/  a level: play, walkthrough, win/fail dialogs
src/audio/sfx.ts    synthesised sound effects
src/fx/             particles and confetti
```

## Credits

- Puzzles: [Lichess puzzle database](https://database.lichess.org/#puzzles), CC0.
- Analysis: Stockfish (GPLv3), used offline to generate data; it is not shipped with the app.
- Pieces: [Chessnut](https://github.com/LexLuengas/chessnut-pieces) by Alexis Luengas, Apache 2.0 (`src/assets/pieces/LICENSE.txt`).
- Font: Fredoka, SIL Open Font License.

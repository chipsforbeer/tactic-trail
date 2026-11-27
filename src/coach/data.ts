// Coach data is lazy-loaded one world at a time, so the first screen stays tiny.

/** Centipawns from the solver's point of view, or "#3" (solver mates in 3) / "#-2" (solver gets mated in 2). */
export type Score = number | string;

/** An engine-scored candidate move: [uci, score after it, best continuation (UCI, space-separated)]. */
export type EngineMove = [uci: string, score: Score, line: string];

/** Player turns of one level, by ply: every legal move, best first. */
export type EngineSteps = Record<string, EngineMove[]>;

export interface Notes {
  /** The key idea of the puzzle in a sentence or two. */
  idea: string;
  /** What the opponent's setup move got wrong. */
  setup?: string;
  /** One nudge per player move that points at the idea without naming the move. */
  hints: string[];
  /** One explanation per move after the setup move (player and opponent). */
  steps: string[];
  /** Why the move order matters, for multi-move solutions. */
  order?: string;
  /** Why tempting alternatives fail, keyed "ply:uci". */
  alts?: Record<string, string>;
}

export interface WorldData {
  engine: Record<string, EngineSteps>;
  notes: Record<string, Notes>;
}

type Loader<T> = () => Promise<{ default: T }>;
const engineFiles = import.meta.glob<{ default: Record<string, EngineSteps> }>('../data/engine/w*.json');
const noteFiles = import.meta.glob<{ default: Record<string, Notes> }>('../data/notes/w*.json');

const cache = new Map<number, Promise<WorldData>>();
const ready = new Map<number, WorldData>();

async function load<T extends object>(loader: Loader<T> | undefined): Promise<T> {
  return loader ? (await loader()).default : ({} as T);
}

export function loadWorld(w: number): Promise<WorldData> {
  let p = cache.get(w);
  if (!p) {
    const key = String(w).padStart(2, '0');
    p = Promise.all([load(engineFiles[`../data/engine/w${key}.json`]), load(noteFiles[`../data/notes/w${key}.json`])]).then(
      ([engine, notes]) => {
        const data = { engine, notes };
        ready.set(w, data);
        return data;
      },
    );
    cache.set(w, p);
  }
  return p;
}

/** Synchronous access once loaded (undefined until then). */
export const worldData = (w: number) => ready.get(w);

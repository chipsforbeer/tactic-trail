import { useEffect, useImperativeHandle, useRef, useState, type PointerEvent, type Ref } from 'react';
import type { Color, Square } from 'chess.js';
import { coords, diffPieces, readFen, type BoardPiece } from './diff';
import { burst } from '../fx/particles';


const FILES = 'abcdefgh';
const PROMOTIONS = ['q', 'n', 'r', 'b'];

export type MarkKind = 'good' | 'bad' | 'hint';
export type ArrowKind = 'hint' | 'good' | 'bad' | 'line';
export interface Arrow {
  from: Square;
  to: Square;
  kind: ArrowKind;
}

export interface BoardHandle {
  /** Screen coordinates of a square's centre (for particles). */
  center(sq: Square): { x: number; y: number };
  shake(): void;
}

export interface BoardProps {
  fen: string;
  orientation: Color;
  /** Side the user may move, or null when the board is read-only. */
  movable: Color | null;
  dests: Map<Square, Square[]>;
  lastMove?: [Square, Square] | null;
  check?: Square | null;
  marks?: Partial<Record<Square, MarkKind>>;
  arrows?: Arrow[];
  /** King to topple after checkmate. */
  mated?: Square | null;
  colors: [string, string];
  onMove(from: Square, to: Square, promotion?: string): void;
  /** Any tap on the board while it is read-only. */
  onTap?(): void;
  ref?: Ref<BoardHandle>;
}

interface Drag {
  id: number;
  from: Square;
  x0: number;
  y0: number;
  active: boolean;
  wasSelected: boolean;
  el: HTMLElement | null;
}

const place = (x: number, y: number) => `${x * 100}% ${y * 100}%`;

export function Board(props: BoardProps) {
  const { fen, orientation, movable, dests, lastMove, check, marks, arrows, mated, colors, onMove, onTap, ref } = props;
  const boardRef = useRef<HTMLDivElement>(null);
  const hoverRef = useRef<HTMLDivElement>(null);
  const idRef = useRef(0);
  const nextId = () => ++idRef.current;

  // Pieces keep their identity across positions so CSS can animate the moves.
  // Re-derived while rendering whenever the FEN changes.
  const [st, setSt] = useState(() => ({
    fen,
    pieces: [...readFen(fen)].map(([sq, code]): BoardPiece => ({ id: nextId(), code, sq, moves: 0 })),
    captured: [] as BoardPiece[],
    gen: 0,
  }));
  const [selected, setSelected] = useState<Square | null>(null);
  const [promo, setPromo] = useState<{ from: Square; to: Square } | null>(null);
  const [snapId, setSnapId] = useState(0);
  const [intro, setIntro] = useState(true);
  if (st.fen !== fen) {
    const d = diffPieces(st.pieces, readFen(fen), nextId);
    setSt({ fen, pieces: d.pieces, captured: d.captured, gen: st.gen + 1 });
    setSelected(null);
    setPromo(null);
  }
  const sel = movable ? selected : null;
  const drag = useRef<Drag | null>(null);

  const xy = (sq: Square): [number, number] => {
    const [f, r] = coords(sq);
    return orientation === 'w' ? [f, 7 - r] : [7 - f, r];
  };
  const squareAt = (cx: number, cy: number): Square | null => {
    const r = boardRef.current!.getBoundingClientRect();
    const x = Math.floor(((cx - r.left) / r.width) * 8);
    const y = Math.floor(((cy - r.top) / r.height) * 8);
    if (x < 0 || x > 7 || y < 0 || y > 7) return null;
    return (orientation === 'w' ? `${FILES[x]}${8 - y}` : `${FILES[7 - x]}${y + 1}`) as Square;
  };
  const pieceOn = (sq: Square) => st.pieces.find((p) => p.sq === sq);

  useEffect(() => {
    const t = setTimeout(() => setIntro(false), 650);
    return () => clearTimeout(t);
  }, []);

  useImperativeHandle(ref, () => ({
    center(sq) {
      const r = boardRef.current!.getBoundingClientRect();
      const [x, y] = xy(sq);
      return { x: r.left + ((x + 0.5) * r.width) / 8, y: r.top + ((y + 0.5) * r.height) / 8 };
    },
    shake() {
      const el = boardRef.current!;
      el.classList.remove('shake');
      void el.offsetWidth;
      el.classList.add('shake');
    },
  }));

  // Captured pieces burst into sparkles in their own colour.
  useEffect(() => {
    if (!st.captured.length || !boardRef.current) return;
    const r = boardRef.current.getBoundingClientRect();
    for (const p of st.captured) {
      const [x, y] = xy(p.sq);
      burst(r.left + ((x + 0.5) * r.width) / 8, r.top + ((y + 0.5) * r.height) / 8, {
        colors: p.code[0] === 'w' ? ['#ffffff', '#fff3c4', '#ffd23c'] : ['#2b2b3a', '#6b6b80', '#ffd23c'],
        count: 18,
        speed: 6,
      });
    }
  }, [st.gen]);

  // A dropped piece only needs the quick snap for the drop itself.
  useEffect(() => {
    if (!snapId) return;
    const t = setTimeout(() => setSnapId(0), 150);
    return () => clearTimeout(t);
  }, [snapId]);

  function requestMove(from: Square, to: Square, dropped?: number) {
    const piece = pieceOn(from);
    setSelected(null);
    if (piece?.code[1] === 'P' && (to[1] === '8' || to[1] === '1')) {
      setPromo({ from, to });
      return false;
    }
    if (dropped) setSnapId(dropped);
    onMove(from, to);
    return true;
  }

  function resetDragged(d: Drag) {
    if (!d.el) return;
    d.el.classList.remove('dragging');
    const [x, y] = xy(d.from);
    d.el.style.translate = place(x, y);
  }

  function onPointerDown(e: PointerEvent) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (!movable) return onTap?.();
    const sq = squareAt(e.clientX, e.clientY);
    if (!sq) return;
    if (sel && sel !== sq && dests.get(sel)?.includes(sq)) {
      requestMove(sel, sq);
      return;
    }
    const piece = pieceOn(sq);
    if (!piece || piece.code[0] !== movable || !dests.has(sq)) {
      setSelected(null);
      return;
    }
    e.preventDefault();
    boardRef.current!.setPointerCapture(e.pointerId);
    drag.current = {
      id: piece.id,
      from: sq,
      x0: e.clientX,
      y0: e.clientY,
      active: false,
      wasSelected: sel === sq,
      el: boardRef.current!.querySelector(`[data-id="${piece.id}"]`),
    };
    setSelected(sq);
  }

  function onPointerMove(e: PointerEvent) {
    const d = drag.current;
    if (!d?.el) return;
    if (!d.active) {
      if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 5) return;
      d.active = true;
      d.el.classList.add('dragging');
    }
    const r = boardRef.current!.getBoundingClientRect();
    const size = r.width / 8;
    d.el.style.translate = place((e.clientX - r.left) / size - 0.5, (e.clientY - r.top) / size - 0.5);
    const over = squareAt(e.clientX, e.clientY);
    const hover = hoverRef.current!;
    if (over && dests.get(d.from)?.includes(over)) {
      const [x, y] = xy(over);
      hover.style.translate = place(x, y);
      hover.style.display = 'block';
    } else hover.style.display = 'none';
  }

  function onPointerUp(e: PointerEvent) {
    const d = drag.current;
    drag.current = null;
    hoverRef.current!.style.display = 'none';
    if (!d) return;
    if (!d.active) {
      if (d.wasSelected) setSelected(null);
      return;
    }
    const to = squareAt(e.clientX, e.clientY);
    if (to && to !== d.from && dests.get(d.from)?.includes(to)) {
      d.el?.classList.remove('dragging');
      if (!requestMove(d.from, to, d.id)) resetDragged(d);
      // If the parent ignored the move the piece must not stay stranded mid-air.
      requestAnimationFrame(() => {
        if (boardRef.current && pieceOnRef.current(d.from)?.id === d.id) resetDragged(d);
      });
    } else {
      resetDragged(d);
      if (to !== d.from) setSelected(null);
    }
  }

  function onPointerCancel() {
    const d = drag.current;
    drag.current = null;
    if (d) resetDragged(d);
    hoverRef.current!.style.display = 'none';
  }

  const pieceOnRef = useRef(pieceOn);
  pieceOnRef.current = pieceOn;

  const occupied = (sq: Square) => st.pieces.some((p) => p.sq === sq);
  const promoColor = promo ? pieceOn(promo.from)?.code[0] : null;

  return (
    <div
      className={`board${movable ? ' movable' : ''}`}
      ref={boardRef}
      style={{ ['--light' as string]: colors[0], ['--dark' as string]: colors[1] }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className="squares">
        {FILES.split('').map((_, i) => (
          <span key={`f${i}`} className={`coord file ${(i + 7) % 2 ? 'on-dark' : 'on-light'}`} style={{ left: `${i * 12.5}%` }}>
            {orientation === 'w' ? FILES[i] : FILES[7 - i]}
          </span>
        ))}
        {FILES.split('').map((_, i) => (
          <span key={`r${i}`} className={`coord rank ${i % 2 ? 'on-dark' : 'on-light'}`} style={{ top: `${i * 12.5}%` }}>
            {orientation === 'w' ? 8 - i : i + 1}
          </span>
        ))}
      </div>

      <div className="layer">
        {lastMove?.map((sq) => <div key={`lm-${sq}`} className="hl last" style={{ translate: place(...xy(sq)) }} />)}
        {check && <div className="hl check" style={{ translate: place(...xy(check)) }} />}
        {sel && <div className="hl sel" style={{ translate: place(...xy(sel)) }} />}
        {marks &&
          Object.entries(marks).map(([sq, kind]) => (
            <div key={`mk-${sq}-${kind}`} className={`hl mark ${kind}`} style={{ translate: place(...xy(sq as Square)) }} />
          ))}
        {sel &&
          dests.get(sel)?.map((sq) => (
            <div key={`d-${sq}`} className={`hl dest${occupied(sq) ? ' cap' : ''}`} style={{ translate: place(...xy(sq)) }} />
          ))}
        <div ref={hoverRef} className="hl hover" style={{ display: 'none' }} />
      </div>

      <div className="layer pieces">
        {st.captured.map((p) => (
          <div key={`x${p.id}`} className={`pc dying ${p.code}`} style={{ translate: place(...xy(p.sq)) }} />
        ))}
        {st.pieces.map((p) => {
          const [x, y] = xy(p.sq);
          const cls = [
            'pc',
            p.code,
            p.moves ? (p.moves % 2 ? 'land-a' : 'land-b') : '',
            intro && !p.moves ? 'intro' : '',
            sel === p.sq ? 'lift' : '',
            mated === p.sq ? 'mated' : '',
            snapId === p.id ? 'snap' : '',
          ].join(' ');
          return (
            <div
              key={p.id}
              data-id={p.id}
              className={cls}
              style={{ translate: place(x, y), animationDelay: intro && !p.moves ? `${y * 28 + x * 5}ms` : undefined }}
            />
          );
        })}
      </div>

      {arrows && arrows.length > 0 && (
        <svg className="arrows" viewBox="0 0 8 8">
          {arrows.map((a, i) => {
            const [x1, y1] = xy(a.from);
            const [x2, y2] = xy(a.to);
            const [ax, ay, bx, by] = [x1 + 0.5, y1 + 0.5, x2 + 0.5, y2 + 0.5];
            const len = Math.hypot(bx - ax, by - ay);
            const [ux, uy] = [(bx - ax) / len, (by - ay) / len];
            const [tx, ty] = [bx - ux * 0.1, by - uy * 0.1];
            const [cx, cy] = [tx - ux * 0.42, ty - uy * 0.42];
            const [px, py] = [-uy * 0.26, ux * 0.26];
            return (
              <g key={`${a.from}${a.to}${i}`} className={`arrow ${a.kind}`}>
                <line x1={ax + ux * 0.12} y1={ay + uy * 0.12} x2={cx + ux * 0.02} y2={cy + uy * 0.02} />
                <polygon points={`${tx},${ty} ${cx + px},${cy + py} ${cx - px},${cy - py}`} />
              </g>
            );
          })}
        </svg>
      )}

      {promo && promoColor && (
        <div
          className="promo-mask"
          onPointerDown={(e) => {
            e.stopPropagation();
            setPromo(null);
          }}
        >
          {PROMOTIONS.map((p, i) => {
            const [x, y0] = xy(promo.to);
            const y = y0 === 0 ? i : 7 - i;
            return (
              <button
                key={p}
                aria-label={`Promote to ${{ q: 'queen', n: 'knight', r: 'rook', b: 'bishop' }[p]}`}
                className={`promo-opt ${promoColor}${p.toUpperCase()}`}
                style={{ translate: place(x, y) }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setPromo(null);
                  onMove(promo.from, promo.to, p);
                }}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

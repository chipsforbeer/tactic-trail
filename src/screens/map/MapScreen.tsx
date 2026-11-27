import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { LEVELS, PER_WORLD, TOTAL } from '../../game/levels';
import { WORLDS, type World } from '../../game/worlds';
import { frontierOf, isUnlocked, totalStars, useProgress } from '../../game/store';
import { sfx } from '../../audio/sfx';
import { burst, PALETTE } from '../../fx/particles';
import { loadWorld } from '../../coach/data';
import { goLevel, lastOpened } from '../../nav';
import { Bulb, Crown, Gear, Lock, Play, Sound, Star } from '../../ui/icons';
import { Settings } from './Settings';
import { Welcome } from './Welcome';
import './map.css';

const GAP = 92; // vertical distance between level nodes
const BANNER = 150; // world banner at the bottom of each world
const WORLD_H = BANNER + PER_WORLD * GAP + 40;
const SUMMIT = 220;
const FOOT = 110; // room under world 1 so the play button never covers its banner

/** Horizontal position of a level node, in % of the map width. */
const nodeX = (n: number) => 50 + 30 * Math.sin((n - 1) * 0.62);
/** Top of a world's section, measured from the top of the map (world 1 is at the bottom). */
const worldTop = (w: number) => SUMMIT + (WORLDS.length - w) * WORLD_H;
/** Vertical centre of a level node, measured from the top of the map. */
const nodeY = (n: number) => {
  const w = Math.ceil(n / PER_WORLD);
  return worldTop(w) + WORLD_H - BANNER - GAP / 2 - ((n - 1) % PER_WORLD) * GAP;
};

/** Smooth curve through points (Catmull-Rom as cubic Béziers). */
function smooth(pts: [number, number][]) {
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const [p0, p1, p2, p3] = [pts[i - 1] ?? pts[i], pts[i], pts[i + 1], pts[i + 2] ?? pts[i + 1]];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(2)},${c1[1].toFixed(1)} ${c2[0].toFixed(2)},${c2[1].toFixed(1)} ${p2[0].toFixed(2)},${p2[1].toFixed(1)}`;
  }
  return d;
}

function seeded(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

interface WorldProps {
  world: World;
  stars: Record<number, number>;
  frontier: number;
  pulse: number;
}

const WorldSection = memo(function WorldSection({ world, stars, frontier, pulse }: WorldProps) {
  const top = worldTop(world.n);
  const first = (world.n - 1) * PER_WORLD + 1;
  const last = first + PER_WORLD - 1;
  const next = WORLDS[world.n] ?? world;
  const locked = !isUnlocked(stars, first);
  const earned = LEVELS.slice(first - 1, last).reduce((a, l) => a + (stars[l.n] ?? 0), 0);

  // Two extra nodes on each side so the road meets the neighbouring sections seamlessly.
  const road = useMemo(() => {
    const pts: [number, number][] = [];
    for (let n = Math.max(1, first - 2); n <= Math.min(TOTAL, last + 2); n++) pts.push([nodeX(n), nodeY(n) - top]);
    return smooth(pts);
  }, [first, last, top]);

  const deco = useMemo(() => {
    const rnd = seeded(world.n * 7919);
    return Array.from({ length: 9 }, (_, i) => {
      const y = 60 + (i + rnd() * 0.6) * ((WORLD_H - BANNER - 80) / 9);
      const near = Math.round(first + (WORLD_H - BANNER - GAP / 2 - y) / GAP);
      const left = nodeX(Math.max(first, Math.min(last, near))) > 50;
      return {
        emoji: world.deco[i % world.deco.length],
        x: left ? 5 + rnd() * 18 : 77 + rnd() * 18,
        y,
        size: 30 + rnd() * 18,
        rot: -15 + rnd() * 30,
      };
    });
  }, [world, first, last]);

  return (
    <section
      className={`world${locked ? ' locked' : ''}`}
      style={{ height: WORLD_H, '--sky': world.sky, '--sky-next': next.sky, '--accent': world.accent } as CSSProperties}
    >
      <div className="lane">
      <svg className="road" viewBox={`0 0 100 ${WORLD_H}`} preserveAspectRatio="none" aria-hidden>
        <path d={road} className="road-edge" vectorEffect="non-scaling-stroke" />
        <path d={road} className="road-top" vectorEffect="non-scaling-stroke" />
        <path d={road} className="road-dash" vectorEffect="non-scaling-stroke" />
      </svg>
      {deco.map((d, i) => (
        <span key={i} className="deco" style={{ left: `${d.x}%`, top: d.y, fontSize: d.size, rotate: `${d.rot}deg` }} aria-hidden>
          {d.emoji}
        </span>
      ))}
      {LEVELS.slice(first - 1, last).map((l) => {
        const s = stars[l.n] ?? 0;
        const open = isUnlocked(stars, l.n);
        const state = !open ? 'locked' : s ? 'done' : 'open';
        return (
          <button
            key={l.n}
            data-level={l.n}
            className={`node ${state} ${l.kind}${l.n === frontier ? ' current' : ''}${l.n === pulse ? ' unlocked-now' : ''}`}
            style={{ left: `${nodeX(l.n)}%`, top: nodeY(l.n) - top }}
            onClick={(e) => {
              if (!open) {
                const el = e.currentTarget;
                el.classList.remove('nope');
                void el.offsetWidth;
                el.classList.add('nope');
                return;
              }
              sfx.click();
              goLevel(l.n);
            }}
            aria-label={`Level ${l.n}${open ? (s ? `, ${s} stars` : '') : ', locked'}`}
          >
            {l.kind === 'boss' && <Crown className="node-crown" />}
            <span className="node-num">{open ? l.n : <Lock />}</span>
            {s > 0 && (
              <span className="node-stars">
                {[0, 1, 2].map((i) => (
                  <Star key={i} off={i >= s} />
                ))}
              </span>
            )}
            {l.kind === 'hard' && open && !s && <span className="node-tag">Hard</span>}
          </button>
        );
      })}
      <div className="world-banner">
        <div className="wb-num">World {world.n}</div>
        <div className="wb-name">{world.name}</div>
        <div className="wb-meta">
          {locked ? (
            <>
              <Lock /> Finish {WORLDS[world.n - 2]?.name}
            </>
          ) : (
            <>
              <Star /> {earned} / {PER_WORLD * 3}
            </>
          )}
        </div>
      </div>
      </div>
    </section>
  );
});

export function MapScreen() {
  const stars = useProgress((s) => s.stars);
  const hints = useProgress((s) => s.hints);
  const sound = useProgress((s) => s.sound);
  const seen = useProgress((s) => s.seen);
  const toggleSound = useProgress((s) => s.toggleSound);
  const markSeen = useProgress((s) => s.markSeen);
  const welcomed = useProgress((s) => s.welcomed);
  const setWelcomed = useProgress((s) => s.setWelcomed);
  const frontier = frontierOf(stars);
  const allDone = !!stars[TOTAL];
  const scroller = useRef<HTMLDivElement>(null);
  const [avatar, setAvatar] = useState(() => Math.max(Math.min(seen, frontier), frontier - 1));
  const [hopping, setHopping] = useState(false);
  const [pulse, setPulse] = useState(0);
  const [menu, setMenu] = useState(false);
  // Never ahead of the frontier (e.g. right after progress is reset).
  const shown = Math.min(avatar, frontier);

  // Start at the level just played (or the next one to play).
  useLayoutEffect(() => {
    const el = scroller.current!;
    const target = lastOpened() || frontier;
    el.scrollTop = nodeY(target) - el.clientHeight * 0.55;
  }, []);

  useEffect(() => {
    void loadWorld(Math.ceil(frontier / PER_WORLD));
    if (avatar >= frontier) {
      markSeen(frontier);
      return;
    }
    // A new level was unlocked since the map was last shown: hop to it.
    const t1 = setTimeout(() => {
      setHopping(true);
      setAvatar(frontier);
      sfx.whoosh();
    }, 420);
    const t2 = setTimeout(() => {
      setHopping(false);
      setPulse(frontier);
      sfx.unlock();
      const node = scroller.current?.querySelector(`[data-level="${frontier}"]`);
      if (node) {
        const r = node.getBoundingClientRect();
        burst(r.left + r.width / 2, r.top + r.height / 2, { colors: PALETTE.gold, count: 24, speed: 7, shape: 'star', size: 6 });
      }
      markSeen(frontier);
    }, 420 + 700);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !menu && welcomed) goLevel(frontier);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [frontier, menu, welcomed]);

  return (
    <div className="screen map-screen">
      <header className="map-header">
        <div className="brand">
          <span className="brand-mark" aria-hidden />
          Tactic Trail
        </div>
        <div className="pills">
          <span className="pill" title="Stars">
            <Star /> {totalStars(stars)}
          </span>
          <span className="pill" title="Hints">
            <Bulb /> {hints}
          </span>
          <button className="round-btn small" onClick={toggleSound} aria-label={sound ? 'Mute sounds' : 'Unmute sounds'}>
            <Sound on={sound} />
          </button>
          <button className="round-btn small" onClick={() => setMenu(true)} aria-label="Settings">
            <Gear />
          </button>
        </div>
      </header>

      <div className="map-scroll" ref={scroller}>
        <div className="map" style={{ height: SUMMIT + WORLDS.length * WORLD_H + FOOT }}>
          <div className="summit" style={{ height: SUMMIT }}>
            <div className="summit-trophy">🏆</div>
            <div className="summit-text">{allDone ? 'You conquered all 500 levels!' : `The summit · ${TOTAL} levels`}</div>
          </div>
          {WORLDS.map((w) => (
            <WorldSection key={w.n} world={w} stars={stars} frontier={frontier} pulse={pulse} />
          )).reverse()}
          <div className="map-foot" style={{ height: FOOT, background: WORLDS[0].sky }} />
          <div className="lane avatar-lane">
            <div className={`avatar${hopping ? ' hopping' : ''}`} style={{ left: `${nodeX(shown)}%`, top: nodeY(shown) }} aria-hidden>
              <div className="avatar-body" />
            </div>
          </div>
        </div>
      </div>

      {!allDone && (
        <button className="btn gold play-fab" onClick={() => goLevel(frontier)}>
          <Play /> Level {frontier}
        </button>
      )}

      {menu && <Settings onClose={() => setMenu(false)} />}
      {!welcomed && <Welcome onClose={setWelcomed} />}
    </div>
  );
}

// A tiny full-screen particle layer for sparkles and confetti. The animation
// loop only runs while particles are alive.

type Shape = 'dot' | 'star' | 'ribbon';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  drag: number;
  life: number;
  max: number;
  size: number;
  color: string;
  shape: Shape;
  rot: number;
  spin: number;
}

let canvas: HTMLCanvasElement | null = null;
let g: CanvasRenderingContext2D | null = null;
let parts: Particle[] = [];
let raf = 0;
let last = 0;

export const reducedMotion =
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function ensure() {
  if (canvas) return;
  canvas = document.createElement('canvas');
  canvas.className = 'fx-layer';
  document.body.appendChild(canvas);
  g = canvas.getContext('2d');
  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas!.width = innerWidth * dpr;
    canvas!.height = innerHeight * dpr;
    g!.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  addEventListener('resize', resize);
}

function star(c: CanvasRenderingContext2D, r: number) {
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const rr = i % 2 ? r * 0.45 : r;
    c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  c.closePath();
  c.fill();
}

function frame(now: number) {
  const dt = Math.min(2.5, (now - last) / 16.67); // in 60fps frames
  last = now;
  const c = g!;
  c.clearRect(0, 0, innerWidth, innerHeight);
  parts = parts.filter((p) => (p.life += dt) < p.max);
  for (const p of parts) {
    p.vx *= p.drag ** dt;
    p.vy = p.vy * p.drag ** dt + p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.spin * dt;
    const t = p.life / p.max;
    c.globalAlpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
    c.fillStyle = p.color;
    c.save();
    c.translate(p.x, p.y);
    c.rotate(p.rot);
    if (p.shape === 'dot') {
      c.beginPath();
      c.arc(0, 0, p.size * (1 - t * 0.5), 0, Math.PI * 2);
      c.fill();
    } else if (p.shape === 'star') {
      star(c, p.size * (1 - t * 0.3));
    } else {
      // Ribbons flutter by squashing along one axis.
      c.scale(1, Math.cos(p.life * 0.25));
      c.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    }
    c.restore();
  }
  c.globalAlpha = 1;
  raf = parts.length ? requestAnimationFrame(frame) : 0;
}

function spawn(list: Particle[]) {
  if (reducedMotion) return;
  ensure();
  parts.push(...list);
  if (!raf) {
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];

export const PALETTE = {
  good: ['#ffe066', '#7dffb0', '#ffffff', '#5ee0a0'],
  bad: ['#ff6b6b', '#ffb3b3', '#ffffff'],
  candy: ['#ff5fa2', '#ffc83d', '#4f8cff', '#3fcf6f', '#a970ff', '#ff8a3d'],
  gold: ['#ffe066', '#ffc83d', '#fff4c2', '#ffffff'],
};

/** Radial pop of sparkles, e.g. where a piece was captured. */
export function burst(x: number, y: number, { count = 14, colors = PALETTE.good, speed = 5, size = 4, shape = 'dot' as Shape } = {}) {
  spawn(
    Array.from({ length: count }, () => {
      const a = rand(0, Math.PI * 2);
      const v = rand(0.35, 1) * speed;
      return {
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 1,
        gravity: 0.12,
        drag: 0.93,
        life: 0,
        max: rand(28, 46),
        size: rand(0.6, 1.2) * size,
        color: pick(colors),
        shape,
        rot: rand(0, 6),
        spin: rand(-0.2, 0.2),
      };
    }),
  );
}

/** Two cannons of confetti from the bottom corners. */
export function confetti(count = 110) {
  const h = innerHeight;
  const w = innerWidth;
  spawn(
    Array.from({ length: count }, (_, i) => {
      const left = i % 2 === 0;
      const a = left ? rand(-1.35, -0.95) : rand(-2.2, -1.8);
      const v = rand(14, 24) * Math.min(1.2, h / 800);
      return {
        x: left ? -10 : w + 10,
        y: h * 0.85,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        gravity: 0.32,
        drag: 0.975,
        life: 0,
        max: rand(90, 140),
        size: rand(8, 14),
        color: pick(PALETTE.candy),
        shape: Math.random() < 0.8 ? 'ribbon' : 'star',
        rot: rand(0, 6),
        spin: rand(-0.3, 0.3),
      };
    }),
  );
}

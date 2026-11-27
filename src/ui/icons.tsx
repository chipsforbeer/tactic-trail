import type { SVGProps } from 'react';

type P = SVGProps<SVGSVGElement>;
const base = { viewBox: '0 0 24 24', width: '1em', height: '1em', 'aria-hidden': true } as const;

export const Heart = ({ off, ...p }: P & { off?: boolean }) => (
  <svg {...base} {...p} className={`ic-heart${off ? ' off' : ''} ${p.className ?? ''}`}>
    <path
      d="M12 21s-7.5-4.6-9.6-9.3C.9 8.4 2.9 4.5 6.6 4.1c2.2-.2 3.9.9 5.4 2.9 1.5-2 3.2-3.1 5.4-2.9 3.7.4 5.7 4.3 4.2 7.6C19.5 16.4 12 21 12 21z"
      fill={off ? '#c9c2d8' : '#ff3d6e'}
      stroke={off ? '#a79fbb' : '#c21a48'}
      strokeWidth="1.4"
    />
    {!off && <ellipse cx="7.6" cy="8.4" rx="2.1" ry="1.3" fill="#fff" opacity=".7" transform="rotate(-35 7.6 8.4)" />}
  </svg>
);

export const Star = ({ off, ...p }: P & { off?: boolean }) => (
  <svg {...base} {...p}>
    <path
      d="M12 1.8l3.1 6.4 7 1-5.1 4.9 1.2 7L12 17.8l-6.2 3.3 1.2-7L1.9 9.2l7-1z"
      fill={off ? 'rgba(0,0,0,.18)' : '#ffc83d'}
      stroke={off ? 'rgba(0,0,0,.12)' : '#e08e00'}
      strokeWidth="1.3"
      strokeLinejoin="round"
    />
    {!off && <path d="M9.3 8.9l2.7-5.3 1.1 2.3" fill="none" stroke="#fff6c9" strokeWidth="1.3" strokeLinecap="round" />}
  </svg>
);

export const Bulb = (p: P) => (
  <svg {...base} {...p}>
    <path d="M12 2.5a6.8 6.8 0 0 0-4 12.3c.8.6 1.2 1.4 1.2 2.3v.9h5.6v-.9c0-.9.4-1.7 1.2-2.3a6.8 6.8 0 0 0-4-12.3z" fill="#ffd84d" stroke="#d99a00" strokeWidth="1.3" />
    <path d="M9.4 20.2h5.2M10.2 22.3h3.6" stroke="#6b5a86" strokeWidth="1.8" strokeLinecap="round" />
    <path d="M9.3 8.4a3.2 3.2 0 0 1 2.4-2.3" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" fill="none" />
  </svg>
);

export const Sound = ({ on, ...p }: P & { on: boolean }) => (
  <svg {...base} {...p}>
    <path d="M3.5 9.2h3.7L12 5v14l-4.8-4.2H3.5z" fill="currentColor" />
    {on ? (
      <path d="M15.3 8.6a4.6 4.6 0 0 1 0 6.8M17.8 6a8.2 8.2 0 0 1 0 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" fill="none" />
    ) : (
      <path d="M15.5 9.5l5 5m0-5l-5 5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    )}
  </svg>
);

export const Back = (p: P) => (
  <svg {...base} {...p}>
    <path d="M14.5 5.5L8 12l6.5 6.5" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
  </svg>
);

export const Next = (p: P) => (
  <svg {...base} {...p}>
    <path d="M9.5 5.5L16 12l-6.5 6.5" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
  </svg>
);

export const Lock = (p: P) => (
  <svg {...base} {...p}>
    <rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="currentColor" />
    <path d="M8.2 10.5V8a3.8 3.8 0 0 1 7.6 0v2.5" stroke="currentColor" strokeWidth="2.4" fill="none" />
  </svg>
);

export const Crown = (p: P) => (
  <svg {...base} {...p}>
    <path d="M3 8.5l4.5 3.7L12 5l4.5 7.2L21 8.5l-1.8 10H4.8z" fill="#ffd23c" stroke="#b57800" strokeWidth="1.3" strokeLinejoin="round" />
    <circle cx="12" cy="4.6" r="1.4" fill="#ff5a8a" />
  </svg>
);

export const Replay = (p: P) => (
  <svg {...base} {...p}>
    <path d="M5.5 12a6.5 6.5 0 1 0 2-4.7" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" fill="none" />
    <path d="M4.5 3.8v4.6h4.6" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
  </svg>
);

export const Play = (p: P) => (
  <svg {...base} {...p}>
    <path d="M8 5.2v13.6a1 1 0 0 0 1.5.9l10.8-6.8a1 1 0 0 0 0-1.8L9.5 4.3A1 1 0 0 0 8 5.2z" fill="currentColor" />
  </svg>
);

export const Flame = (p: P) => (
  <svg {...base} {...p}>
    <path d="M12 22c-4.1 0-7-2.8-7-6.6 0-3.3 2.3-5.4 3.7-7.5.4 1.6 1.3 2.6 2.4 3 .2-3.5 1.6-6.5 4.2-8.9-.3 3.7 1.5 5.4 2.9 7.4 1.1 1.5 1.8 3.4 1.8 5.4C20 19.1 16.3 22 12 22z" fill="#ff7a1a" />
    <path d="M12 21c-2 0-3.4-1.3-3.4-3.2 0-1.8 1.4-3 2.4-4.3.3 1 .9 1.6 1.6 1.8.3-1.5 1-2.6 2-3.4 0 1.7.9 2.7 1.3 3.6.3.7.5 1.3.5 2.2 0 2-2 3.3-4.4 3.3z" fill="#ffd23c" />
  </svg>
);

export const Cap = (p: P) => (
  <svg {...base} {...p}>
    <path d="M12 4L1.8 9 12 14l10.2-5z" fill="currentColor" />
    <path d="M6 11.5v4.3c0 1.6 2.7 3.2 6 3.2s6-1.6 6-3.2v-4.3L12 14.5z" fill="currentColor" opacity=".85" />
    <path d="M21 9.5v5.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

export const Close = (p: P) => (
  <svg {...base} {...p}>
    <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
  </svg>
);

export const Gear = (p: P) => (
  <svg {...base} {...p}>
    <path
      d="M10.3 2.5h3.4l.5 2.6 1.6.9 2.5-.9 1.7 2.9-2 1.8v1.9l2 1.8-1.7 2.9-2.5-.9-1.6.9-.5 2.6h-3.4l-.5-2.6-1.6-.9-2.5.9L4 16.5l2-1.8v-1.9l-2-1.8 1.7-2.9 2.5.9 1.6-.9z"
      fill="currentColor"
    />
    <circle cx="12" cy="12" r="3" fill="#fff" />
  </svg>
);

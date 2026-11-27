export interface World {
  n: number;
  name: string;
  /** Map background for this stretch of the trail. */
  sky: string;
  /** Level-node colour on the map. */
  accent: string;
  /** Board square colours: [light, dark]. */
  board: [string, string];
  /** Emoji scattered along the map. */
  deco: string[];
}

export const WORLDS: World[] = [
  { n: 1, name: 'Pawn Meadows', sky: '#86d46b', accent: '#ff6fa5', board: ['#eef5d6', '#7fb55a'], deco: ['🌼', '🌷', '🍄', '🐞', '🌻', '🦋'] },
  { n: 2, name: "Knight's Forest", sky: '#45b07e', accent: '#ffb52e', board: ['#e4f0dc', '#5c9c6d'], deco: ['🌲', '🌳', '🦉', '🍂', '🦊', '🍄'] },
  { n: 3, name: "Bishop's Bay", sky: '#4bb8ea', accent: '#ff8a4c', board: ['#e6f4fb', '#5ea6d1'], deco: ['🐚', '🐠', '🌊', '🐬', '⛵', '🦀'] },
  { n: 4, name: 'Rook Canyon', sky: '#f2a45c', accent: '#7b5cff', board: ['#fbe9d2', '#cf8a4f'], deco: ['🌵', '🦂', '🪨', '🦅', '☀️', '🌵'] },
  { n: 5, name: 'Castle Clouds', sky: '#a3b8ff', accent: '#ff5f9e', board: ['#eef1ff', '#8c9ddf'], deco: ['☁️', '🎈', '🌈', '🕊️', '⭐', '☁️'] },
  { n: 6, name: 'Fork Falls', sky: '#37c4be', accent: '#ffc93a', board: ['#e0f7f5', '#46a8a3'], deco: ['💧', '🐟', '🌿', '🪷', '🐸', '💦'] },
  { n: 7, name: 'Pin Palace', sky: '#ff90c3', accent: '#7c4dff', board: ['#ffecf5', '#dc79a6'], deco: ['🏰', '💗', '🎀', '👑', '🦄', '💎'] },
  { n: 8, name: 'Skewer Springs', sky: '#a5d34f', accent: '#ff5a6a', board: ['#f3f8dd', '#92ba4d'], deco: ['♨️', '🌸', '🐒', '🍵', '🎋', '🐸'] },
  { n: 9, name: 'Discovery Dunes', sky: '#f3c94d', accent: '#ff6a3d', board: ['#fff5d8', '#d4a441'], deco: ['🐪', '🌴', '🏺', '🌞', '🦎', '🐫'] },
  { n: 10, name: 'Sacrifice Summit', sky: '#ff7362', accent: '#ffd23c', board: ['#ffe9e4', '#d9695c'], deco: ['🌋', '🔥', '🪨', '🐉', '⛰️', '💥'] },
  { n: 11, name: 'Gambit Glacier', sky: '#8fd6ff', accent: '#5569ff', board: ['#effaff', '#76b5d9'], deco: ['❄️', '🐧', '⛄', '🧊', '🐻‍❄️', '🌨️'] },
  { n: 12, name: 'Zugzwang Jungle', sky: '#34a35f', accent: '#ff9e1b', board: ['#e5f3e1', '#4e9160'], deco: ['🌴', '🐒', '🦜', '🍌', '🐍', '🌺'] },
  { n: 13, name: 'En Passant Peaks', sky: '#8e9fbd', accent: '#ff7657', board: ['#eef2f8', '#8494b2'], deco: ['🏔️', '🐐', '🌲', '🦅', '⛷️', '🪨'] },
  { n: 14, name: 'Fianchetto Fjord', sky: '#3f80d8', accent: '#ffd35e', board: ['#e3eefc', '#5a8fd5'], deco: ['⛵', '🐋', '🌊', '🦭', '⚓', '🏝️'] },
  { n: 15, name: "Queen's Gardens", sky: '#e46c9f', accent: '#ffe15c', board: ['#fdeaf2', '#c86a92'], deco: ['🌹', '🌷', '🦚', '🌸', '🐝', '🌺'] },
  { n: 16, name: 'Checkmate Caverns', sky: '#7150bd', accent: '#3fe3c0', board: ['#efe8fb', '#8a6bc6'], deco: ['💎', '🦇', '🕯️', '🔮', '🪨', '✨'] },
  { n: 17, name: 'Tempo Temple', sky: '#dc8d2c', accent: '#ff4d7a', board: ['#fbf0dc', '#c4893b'], deco: ['⛩️', '🏮', '🎐', '🐉', '🍵', '🌸'] },
  { n: 18, name: 'Endgame Isles', sky: '#22b8a8', accent: '#ff7cb5', board: ['#e1f7f3', '#3ea396'], deco: ['🏝️', '🐢', '🥥', '🌺', '🐠', '☀️'] },
  { n: 19, name: 'Grandmaster Galaxy', sky: '#2c2f73', accent: '#ffcc47', board: ['#e8e9f8', '#6a6fb3'], deco: ['🪐', '⭐', '🌙', '☄️', '🚀', '🌌'] },
  { n: 20, name: "King's Crown", sky: '#c79a2b', accent: '#d7263d', board: ['#fff6d9', '#c69e39'], deco: ['👑', '🏆', '💰', '🦁', '✨', '🏰'] },
];

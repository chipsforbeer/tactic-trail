// Hash routes: "#/" is the map, "#/level/23" a level. Going map → level pushes a
// history entry so the browser back button returns to the map; moving between
// levels replaces it so history doesn't pile up.

let fromMap = false;
let lastLevel = 0;

addEventListener('hashchange', () => {
  if (!location.hash.startsWith('#/level/')) fromMap = false;
});

export function goLevel(n: number, { replace = false } = {}) {
  lastLevel = n;
  if (replace) location.replace(`#/level/${n}`);
  else {
    fromMap = true;
    location.hash = `#/level/${n}`;
  }
}

export function goMap() {
  if (fromMap) history.back();
  else location.replace('#/');
}

/** Level most recently opened, so the map can scroll back to it. */
export const lastOpened = () => lastLevel;

export function parseRoute(hash: string): { level: number } | null {
  const m = /^#\/level\/(\d+)$/.exec(hash);
  return m ? { level: +m[1] } : null;
}

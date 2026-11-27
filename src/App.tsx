import { useEffect, useState } from 'react';
import { MapScreen } from './screens/map/MapScreen';
import { LevelScreen } from './screens/level/LevelScreen';
import { isUnlocked, useProgress } from './game/store';
import { TOTAL } from './game/levels';
import { parseRoute } from './nav';
import { unlockAudio } from './audio/sfx';

function useHash() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const onChange = () => setHash(location.hash);
    addEventListener('hashchange', onChange);
    return () => removeEventListener('hashchange', onChange);
  }, []);
  return hash;
}

export function App() {
  const hash = useHash();
  const stars = useProgress((s) => s.stars);
  const [attempt, setAttempt] = useState(0);

  // Browsers keep audio suspended until the first user gesture.
  useEffect(() => {
    addEventListener('pointerdown', unlockAudio);
    addEventListener('keydown', unlockAudio);
    return () => {
      removeEventListener('pointerdown', unlockAudio);
      removeEventListener('keydown', unlockAudio);
    };
  }, []);

  const n = parseRoute(hash)?.level ?? 0;
  const playable = n >= 1 && n <= TOTAL && isUnlocked(stars, n);
  useEffect(() => {
    if (n && !playable) location.replace('#/');
  }, [n, playable]);

  if (playable) return <LevelScreen key={`${n}:${attempt}`} n={n} onRetry={() => setAttempt((a) => a + 1)} />;
  return <MapScreen />;
}

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/fredoka';
import './styles/base.css';
import './board/board.css';
import { App } from './App';
import { useProgress } from './game/store';
import { setSoundEnabled } from './audio/sfx';

setSoundEnabled(useProgress.getState().sound);
useProgress.subscribe((s) => setSoundEnabled(s.sound));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

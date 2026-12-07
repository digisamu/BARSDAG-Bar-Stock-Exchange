import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../charts/charts.css';
import './board.css';
import { Board } from './Board';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Board />
  </StrictMode>,
);

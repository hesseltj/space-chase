import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { startOffline } from './offline';
import './styles/app.css';
import './styles/screens.css';
import './styles/game.css';

startOffline();
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);

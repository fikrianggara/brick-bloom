import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './ui/styles.css';

// E2E hook (TRD §5): a literal MODE check so production builds drop it entirely.
if (import.meta.env.MODE === 'test') void import('./test-hooks').then((m) => m.installTestHooks());

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { applyDocumentTheme, readStoredTheme, ThemeProvider } from './context/ThemeContext';
import './index.css';

// Apply stored theme (defaults to 'light') synchronously before React mounts to prevent flash.
applyDocumentTheme(readStoredTheme());

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <App />
    </ThemeProvider>
  </StrictMode>,
);

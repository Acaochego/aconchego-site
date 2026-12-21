import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';

// Cada teste começa sem nada guardado no navegador e sem etapa no histórico.
afterEach(() => {
  cleanup();
  sessionStorage.clear();
  localStorage.clear();
  window.history.replaceState(null, '', '/');
});

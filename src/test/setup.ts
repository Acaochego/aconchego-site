import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';

// Cada teste começa sem rascunho guardado e sem etapa no histórico.
afterEach(() => {
  cleanup();
  sessionStorage.clear();
  window.history.replaceState(null, '', '/');
});

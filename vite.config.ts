/// <reference types="vitest/config" />
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// O site só conhece a chave PUBLICÁVEL do Supabase. O build falha se aparecer uma
// secret key ou uma chave JWT antiga (o mesmo cuidado do app iOS, APP01).
function checkPublicKey(mode: string) {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '';
  if (key.startsWith('sb_secret_') || key.startsWith('eyJ')) {
    throw new Error('VITE_SUPABASE_PUBLISHABLE_KEY precisa ser a publishable key (sb_publishable_…). Nunca use a secret key no site.');
  }
  // Produção na Vercel: sem as variáveis o site cairia no modo demonstração, e o tutor
  // "enviaria" o cadastro para lugar nenhum. Melhor o deploy falhar.
  if (process.env.VERCEL_ENV === 'production' && (!env.VITE_SUPABASE_URL || !key)) {
    throw new Error('Produção sem VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY: configure as variáveis na Vercel.');
  }
  if (Boolean(env.VITE_SUPABASE_URL) !== Boolean(key)) {
    throw new Error('Preencha VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY juntas, ou deixe as duas vazias (modo demonstração).');
  }
}

export default defineConfig(({ mode }) => {
  checkPublicKey(mode);
  return {
    plugins: [react()],
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: ['./src/test/setup.ts'],
    },
  };
});

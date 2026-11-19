import type { RegistrationApi } from './adapters/api';
import { mockApi } from './adapters/mock';
import { supabaseApi } from './adapters/supabase/client';

/** Com URL e chave públicas → Supabase; sem as duas → modo demonstração. */
export function makeApi(env: ImportMetaEnv = import.meta.env): { api: RegistrationApi; mode: 'live' | 'demo' } {
  const url = env.VITE_SUPABASE_URL?.trim();
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (key && (key.startsWith('sb_secret_') || key.startsWith('eyJ'))) {
    throw new Error('Configuração inválida: o site só aceita a publishable key.');
  }
  if (url && key) return { api: supabaseApi(url.replace(/\/$/, ''), key), mode: 'live' };
  return { api: mockApi(), mode: 'demo' };
}

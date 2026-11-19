import { render, screen } from '@testing-library/react';
import invites from '../fixtures/registration/invites.json';
import { App } from './App';
import { mockApi } from './adapters/mock';
import { supabaseApi } from './adapters/supabase/client';
import { makeApi } from './config';
import { inviteCodeFrom } from './features/invite/inviteCode';

const api = mockApi({ latencyMs: 0 });

describe('link de convite (D72)', () => {
  it('lê o código de /cadastro?c=', () => {
    expect(inviteCodeFrom('?c=abc123')).toBe('abc123');
    expect(inviteCodeFrom('?c=')).toBeNull();
    expect(inviteCodeFrom('')).toBeNull();
  });

  it('sem código na URL, o formulário não aparece', async () => {
    render(<App api={api} search="" />);
    expect(await screen.findByRole('heading', { name: 'Link inválido' })).toBeInTheDocument();
    expect(screen.queryByText(/Que bom ter vocês aqui/)).not.toBeInTheDocument();
  });

  it.each([
    ['demo-usado', 'Este link já foi usado'],
    ['demo-expirado', 'Este link expirou'],
    ['demo-cancelado', 'Link inválido'],
    ['qualquer-outro', 'Link inválido'],
  ])('link %s mostra "%s" e não o formulário', async (code, title) => {
    render(<App api={api} search={`?c=${code}`} />);
    expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument();
    expect(screen.queryByText(/Que bom ter vocês aqui/)).not.toBeInTheDocument();
  });

  it('link aberto mostra o formulário', async () => {
    render(<App api={api} search="?c=demo-aberto" />);
    expect(await screen.findByText(/Que bom ter vocês aqui/)).toBeInTheDocument();
  });

  it('o mock segue o estado dos links das fixtures', async () => {
    for (const invite of invites.invites) {
      const check = await api.checkInvite(invite.code);
      expect(check.state).toBe(({ open: 'open', used: 'used', expired: 'expired', revoked: 'invalid' } as Record<string, string>)[invite.state]);
    }
  });
});

describe('configuração', () => {
  it('sem URL e chave, modo demonstração', () => {
    expect(makeApi({} as ImportMetaEnv).mode).toBe('demo');
  });
  it('recusa secret key e JWT antiga', () => {
    expect(() => makeApi({ VITE_SUPABASE_URL: 'https://x.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_abc' } as ImportMetaEnv)).toThrow();
    expect(() => makeApi({ VITE_SUPABASE_URL: 'https://x.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'eyJhbGci' } as ImportMetaEnv)).toThrow();
  });
  it('com URL e publishable key, fala com as funções só com a chave pública', async () => {
    const calls: Array<{ url: string; init: RequestInit }> = [];
    const fake = (async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return new Response(JSON.stringify({ code: 'P0001', message: 'invite_used', hint: 'invite_code', details: null }), { status: 400 });
    }) as unknown as typeof fetch;
    const live = supabaseApi('https://x.supabase.co', 'sb_publishable_abc', fake);
    expect(await live.checkInvite('codigo')).toEqual({ state: 'used' });
    expect(calls[0]!.url).toBe('https://x.supabase.co/functions/v1/registration-invite');
    expect((calls[0]!.init.headers as Record<string, string>).apikey).toBe('sb_publishable_abc');
  });
});

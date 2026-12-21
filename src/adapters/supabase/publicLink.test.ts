import { ContractFailure } from '../errors';
import { supabaseApi } from './client';

const CODE = 'link-publico-00000000000';

function live(status: number, body: unknown) {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const fake = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return new Response(JSON.stringify(body), { status });
  }) as unknown as typeof fetch;
  return { api: supabaseApi('https://x.supabase.co', 'sb_publishable_abc', fake), calls };
}
const error = (message: string) => ({ code: 'P0001', message, hint: 'public_code', details: null });

describe('função public-link', () => {
  it('check e start mandam a ação e o código, só com a chave pública', async () => {
    const check = live(200, { status: 'open' });
    expect(await check.api.checkPublicLink(CODE)).toBe('open');
    expect(check.calls[0]!.url).toBe('https://x.supabase.co/functions/v1/public-link');
    expect(JSON.parse(check.calls[0]!.init.body as string)).toEqual({ action: 'check', public_code: CODE });
    expect((check.calls[0]!.init.headers as Record<string, string>).apikey).toBe('sb_publishable_abc');

    const start = live(200, { invite_code: 'convite', expires_at: '2026-12-23T14:00:00+00:00' });
    expect(await start.api.startPublic(CODE)).toEqual({ state: 'open', inviteCode: 'convite' });
    expect(JSON.parse(start.calls[0]!.init.body as string)).toEqual({ action: 'start', public_code: CODE });
  });

  it.each([['public_link_invalid', 'invalid'], ['public_link_paused', 'paused'], ['public_link_limit', 'limit']])('%s vira o estado %s', async (message, state) => {
    expect(await live(400, error(message)).api.checkPublicLink(CODE)).toBe(state);
    expect(await live(400, error(message)).api.startPublic(CODE)).toEqual({ state });
  });

  it('qualquer outro erro é falha, não estado do link', async () => {
    await expect(live(500, { code: 'internal', message: 'internal_error', hint: null }).api.checkPublicLink(CODE)).rejects.toBeInstanceOf(ContractFailure);
    await expect(live(500, {}).api.startPublic(CODE)).rejects.toBeInstanceOf(ContractFailure);
  });
});

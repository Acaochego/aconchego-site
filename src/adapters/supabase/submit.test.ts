import oneDogRequest from '../../../fixtures/registration/submit/one-dog.request.json';
import oneDogResponse from '../../../fixtures/registration/submit/one-dog.response.json';
import { ContractFailure } from '../errors';
import { supabaseApi } from './client';

const URL = 'https://exemplo.supabase.co';
const KEY = 'sb_publishable_teste';
const payload = (oneDogRequest as { args?: { payload: unknown } }).args?.payload ?? oneDogRequest;

const respond = (status: number, body: unknown) => vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));

async function failureOf(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (error) {
    expect(error).toBeInstanceOf(ContractFailure);
    return (error as ContractFailure).error;
  }
  throw new Error('devia ter falhado');
}

describe('envio real pela função submit-registration (WEB05)', () => {
  it('manda o payload com a chave publicável e devolve o request_id', async () => {
    const fetchImpl = respond(200, oneDogResponse);
    const result = await supabaseApi(URL, KEY, fetchImpl).submit(payload as never);

    expect(result.requestId).toBe(oneDogResponse.request_id);
    expect(result.dogs[0]).toEqual({ position: 1, requestDogId: oneDogResponse.dogs[0]!.request_dog_id });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`${URL}/functions/v1/submit-registration`);
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>).apikey).toBe(KEY);
    expect(JSON.parse(init.body as string)).toEqual(payload);
  });

  it('erro do contrato chega como { message, hint }, sem o texto cru do servidor', async () => {
    const fetchImpl = respond(400, { code: 'P0001', message: 'invalid_phone', hint: 'tutor_phone', details: null });
    expect(await failureOf(supabaseApi(URL, KEY, fetchImpl).submit(payload as never))).toEqual({ code: 'P0001', message: 'invalid_phone', hint: 'tutor_phone' });
  });

  it('HTTP 500 vira internal_error, mesmo sem corpo JSON', async () => {
    const fetchImpl = vi.fn(async () => new Response('<html>erro</html>', { status: 502 }));
    expect((await failureOf(supabaseApi(URL, KEY, fetchImpl).submit(payload as never))).message).toBe('internal_error');
  });

  it('rede que cai é resultado incerto, e o adapter não tenta de novo', async () => {
    const fetchImpl = vi.fn(async () => { throw new TypeError('Failed to fetch'); });
    expect((await failureOf(supabaseApi(URL, KEY, fetchImpl).submit(payload as never))).message).toBe('network_uncertain');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('resposta que demora demais também é incerta', async () => {
    const fetchImpl = vi.fn((_url: string, init?: RequestInit) => new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
    }));
    const api = supabaseApi(URL, KEY, fetchImpl as unknown as typeof fetch, { submitTimeoutMs: 20 });
    expect((await failureOf(api.submit(payload as never))).message).toBe('network_uncertain');
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });
});

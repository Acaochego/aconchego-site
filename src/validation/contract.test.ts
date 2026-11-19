import { issuesOf, payloadSchema } from './payload';

type Fixture = { rpc?: string; function?: string; _comment?: string; args?: { payload: Record<string, unknown> }; expected_error?: { message: string; hint: string } };
const all = import.meta.glob('../../fixtures/registration/{submit,errors}/*.json', { eager: true, import: 'default' }) as Record<string, Fixture & Record<string, unknown>>;
const name = (path: string) => path.split('/').pop()!;

const requests = Object.entries(all).filter(([path]) => path.endsWith('.request.json'));
/** Os erros que só o servidor sabe: estado do link (registration-invite/RPC). */
const SERVER_ONLY = new Set(['invite_invalid', 'invite_used', 'invite_expired']);
const submitErrors = Object.entries(all).filter(
  ([path, fx]) => path.includes('/errors/') && fx.rpc === 'submit_registration' && !SERVER_ONLY.has(fx.expected_error!.message),
);

describe('schema do payload contra as fixtures do contrato (DB01)', () => {
  it('todas as solicitações válidas passam', () => expect(requests.length).toBeGreaterThanOrEqual(5));

  it.each(requests.map(([path, fx]) => [name(path), fx] as const))('%s passa no schema', (_name, fx) => {
    const result = payloadSchema.safeParse(fx);
    expect(result.success ? [] : issuesOf(result.error)).toEqual([]);
  });

  it('cobre os erros de envio que não dependem do servidor', () => expect(submitErrors.length).toBeGreaterThanOrEqual(18));

  it.each(submitErrors.map(([path, fx]) => [name(path), fx] as const))('%s falha no mesmo campo e código do banco', (_name, fx) => {
    const result = payloadSchema.safeParse(fx.args!.payload);
    expect(result.success).toBe(false);
    expect(issuesOf(result.error!)).toContainEqual({ message: fx.expected_error!.message, hint: fx.expected_error!.hint });
  });

  it('não aceita position nem campo desconhecido (strict)', () => {
    const base = all[Object.keys(all).find((p) => p.endsWith('one-dog.request.json'))!] as Record<string, unknown>;
    const dogs = base.dogs as Array<Record<string, unknown>>;
    expect(payloadSchema.safeParse({ ...base, dogs: [{ ...dogs[0], position: 1 }] }).success).toBe(false);
    expect(payloadSchema.safeParse({ ...base, tutor_nome: 'x' }).success).toBe(false);
  });
});

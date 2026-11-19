import { ContractFailure } from '../../adapters/errors';
import { submitFailureOf } from './outcome';

type ErrorFixture = { function?: string; rpc?: string; expected_error: { message: string; hint: string | null } };

// Todos os exemplos de erro do contrato que o envio do site pode receber.
const fixtures = import.meta.glob<ErrorFixture>('../../../fixtures/registration/errors/*.json', { eager: true, import: 'default' });
const ofSubmit = Object.entries(fixtures).filter(([, f]) => f.function === 'submit-registration' || f.rpc === 'submit_registration');

const failure = (message: string, hint: string | null) => submitFailureOf(new ContractFailure({ code: 'P0001', message, hint }));

describe('cada erro do envio vai para o lugar certo (WEB05)', () => {
  it('há fixtures de envio para conferir', () => {
    expect(ofSubmit.length).toBeGreaterThan(15);
  });

  it.each(ofSubmit)('%s', (_name, fixture) => {
    const { message, hint } = fixture.expected_error;
    const result = failure(message, hint);
    if (message.startsWith('invite_')) return expect(result.kind).toBe('link');
    if (message === 'consent_required') return expect(result.kind).toBe('consent');
    if (hint && /^dogs\[\d+\]\.files\[\d+\]\./.test(hint)) return expect(result).toMatchObject({ kind: 'photo' });
    if (hint && /^dogs\[\d+\]\./.test(hint)) return expect(result).toMatchObject({ kind: 'dog', field: hint.replace(/^dogs\[\d+\]\./, '') });
    if (hint === 'dogs') return expect(result.kind).toBe('dogs');
    return expect(result).toMatchObject({ kind: 'tutor', field: hint });
  });

  it('aponta o cão e a foto pelo índice', () => {
    expect(failure('file_not_uploaded', 'dogs[1].files[2].storage_key')).toEqual({
      kind: 'photo', dogIndex: 1, fileIndex: 2, code: 'file_not_uploaded', message: 'Uma foto não terminou de enviar. Tente de novo.',
    });
    expect(failure('required_field', 'dogs[1].dog_name')).toEqual({ kind: 'dog', dogIndex: 1, field: 'dog_name', message: 'Campo obrigatório.' });
  });

  it('erro inesperado nunca mostra o texto do servidor', () => {
    for (const result of [failure('internal_error', null), failure('relation "x" does not exist', null), failure('algo', 'coluna_x'), submitFailureOf(new Error('boom'))]) {
      expect(result).toMatchObject({ kind: 'notice', title: 'Não conseguimos enviar agora.' });
      expect(JSON.stringify(result)).not.toMatch(/relation|internal_error|boom|coluna_x/);
    }
  });

  it('resultado incerto pede para conferir antes de enviar de novo', () => {
    expect(failure('network_uncertain', null)).toMatchObject({ kind: 'notice', title: 'Não sabemos se o cadastro chegou.' });
  });
});

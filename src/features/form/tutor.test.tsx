import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../../App';
import { mockApi } from '../../adapters/mock';
import { issuesOf, payloadSchema } from '../../validation/payload';
import { validateTutor } from './TutorStep';

const fixtures = import.meta.glob('../../../fixtures/registration/{submit,errors}/*.json', { eager: true, import: 'default' }) as Record<
  string,
  { rpc?: string; args?: { payload: Record<string, unknown> }; expected_error?: { message: string; hint: string } } & Record<string, unknown>
>;

/** Erros da RPC submit_registration que são do tutor (os dos cães entram na WEB03). */
const TUTOR_HINTS = /^(tutor_|emergency_contact_|consent_accepted)/;
const tutorErrors = Object.entries(fixtures).filter(
  ([name, fx]) => name.includes('/errors/') && fx.rpc === 'submit_registration' && TUTOR_HINTS.test(fx.expected_error?.hint ?? ''),
);

describe('schema do tutor contra as fixtures do contrato', () => {
  it('há fixtures de erro do tutor para testar', () => expect(tutorErrors.length).toBeGreaterThanOrEqual(5));

  it.each(tutorErrors.map(([name, fx]) => [name.split('/').pop()!, fx] as const))('%s falha no mesmo campo e código', (_name, fx) => {
    const result = payloadSchema.safeParse(fx.args!.payload);
    expect(result.success).toBe(false);
    expect(issuesOf(result.error!)).toContainEqual({ message: fx.expected_error!.message, hint: fx.expected_error!.hint });
  });
});

describe('regras do tutor', () => {
  const ok = { name: 'Ana Souza', phone: '(61) 99876-5432', cpf: '', address: '', emergencyName: '', emergencyPhone: '' };

  it('CPF e endereço vazios não bloqueiam', () => expect(validateTutor(ok)).toEqual({}));
  it('nome e telefone ausentes são apontados', () => {
    expect(validateTutor({ ...ok, name: '  ', phone: '' })).toEqual({
      tutor_name: 'Informe seu nome completo.',
      tutor_phone: 'Informe seu telefone (WhatsApp).',
    });
  });
  it('CPF informado e inválido é recusado; válido passa', () => {
    expect(validateTutor({ ...ok, cpf: '529.982.247-24' })).toEqual({ tutor_cpf: 'CPF inválido. Confira os números.' });
    expect(validateTutor({ ...ok, cpf: '529.982.247-25' })).toEqual({});
  });
  it('contato de emergência é tudo ou nada', () => {
    expect(validateTutor({ ...ok, emergencyName: 'Pedro' })).toEqual({ emergency_contact_phone: 'Se preencher um, preencha os dois.' });
    expect(validateTutor({ ...ok, emergencyPhone: '(61) 98765-4321' })).toEqual({ emergency_contact_name: 'Se preencher um, preencha os dois.' });
  });
});

describe('etapa do tutor (W02)', () => {
  it('aponta o erro, leva o foco ao campo e mantém os valores ao voltar', async () => {
    const user = userEvent.setup();
    render(<App api={mockApi({ latencyMs: 0 })} search="?c=demo-aberto" />);
    await user.type(await screen.findByLabelText('Nome completo *'), 'Mariana Souza');
    await user.type(screen.getByLabelText('Telefone (WhatsApp) *'), '(61) 9xxx');
    await user.click(screen.getByRole('button', { name: 'Continuar · cães' }));

    const phone = screen.getByLabelText('Telefone (WhatsApp) *');
    expect(screen.getByText('Telefone inválido. Use DDD + número.')).toBeInTheDocument();
    expect(phone).toHaveFocus();
    expect(phone).toHaveAttribute('aria-invalid', 'true');

    await user.clear(phone);
    await user.type(phone, '(61) 99876-5432');
    expect(screen.queryByText('Telefone inválido. Use DDD + número.')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Continuar · cães' }));
    await user.click(screen.getByRole('button', { name: 'Voltar' }));
    expect(screen.getByLabelText('Nome completo *')).toHaveValue('Mariana Souza');
    expect(screen.getByLabelText('Telefone (WhatsApp) *')).toHaveValue('(61) 99876-5432');
  });
});

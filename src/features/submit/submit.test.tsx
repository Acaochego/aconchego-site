import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../../App';
import type { RegistrationApi } from '../../adapters/api';
import { ContractFailure } from '../../adapters/errors';
import { mockApi } from '../../adapters/mock';
import { LinkStatusScreen } from '../invite/LinkStatusScreen';
import { PRIVACY_SECTIONS } from '../privacy/privacyText';
import { completeDog } from '../../test/completeDog';
import { joinNames } from './SuccessScreen';

type User = ReturnType<typeof userEvent.setup>;

/** Preenche o tutor e os cães e chega na revisão (W05). */
async function toReview(user: User, api: RegistrationApi, dogs = ['Thor']) {
  render(<App api={api} search="?c=demo-aberto" />);
  await user.type(await screen.findByLabelText('Nome completo *'), 'Mariana Souza');
  await user.type(screen.getByLabelText('Telefone (WhatsApp) *'), '61998765432');
  await user.click(screen.getByRole('button', { name: 'Continuar · cães' }));
  for (const name of dogs) {
    await user.click(screen.getByRole('button', { name: /Adicionar (outro )?cão/ }));
    await user.type(screen.getByLabelText('Nome do cão *'), name);
    completeDog();
    await user.click(screen.getByRole('button', { name: 'Salvar cão' }));
  }
  await user.click(screen.getByRole('button', { name: 'Continuar · revisar e enviar' }));
  await screen.findByRole('heading', { name: 'Confira antes de enviar' });
}

const consent = () => screen.getByRole('checkbox', { name: /Li e aceito a Política de Privacidade/ });
const sendButton = () => screen.getByRole('button', { name: 'Enviar cadastro' });

describe('revisar, aceitar e enviar (WEB04)', () => {
  it('o aceite começa desmarcado e, sem ele, o envio nem é chamado', async () => {
    const user = userEvent.setup();
    const api = mockApi({ latencyMs: 0 });
    const submit = vi.spyOn(api, 'submit');
    await toReview(user, api);

    expect(consent()).not.toBeChecked();
    await user.click(sendButton());
    expect(submit).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent('É preciso aceitar a Política de Privacidade para enviar.');
    expect(consent()).toHaveFocus();
  });

  it('o resumo mostra o tutor e os cães, e "Ler a política" abre em outra aba', async () => {
    const user = userEvent.setup();
    await toReview(user, mockApi({ latencyMs: 0 }), ['Thor', 'Mel']);
    expect(within(screen.getByRole('region', { name: 'Seus dados' })).getByText('Mariana Souza')).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Seus cães' })).getByText('Mel')).toBeInTheDocument();
    const link = screen.getByRole('link', { name: /Ler a política/ });
    expect(link).toHaveAttribute('href', '/privacidade');
    expect(link).toHaveAttribute('target', '_blank');
  });

  it('com o aceite, envia e mostra a confirmação sem prometer prazo; o rascunho é apagado', async () => {
    const user = userEvent.setup();
    await toReview(user, mockApi({ latencyMs: 0 }), ['Thor', 'Mel']);
    await user.click(consent());
    await user.click(sendButton());

    expect(await screen.findByRole('heading', { name: 'Cadastro enviado!' })).toBeInTheDocument();
    expect(screen.getByText(/Obrigado, Mariana\. A equipe do Aconchego vai conferir os dados dos cães Thor e Mel/)).toBeInTheDocument();
    expect(screen.getByText(/só fica pronto depois dessa conferência/)).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/\d+ (horas|dias|minutos)/);
    expect(sessionStorage.length).toBe(0);
  });

  it('um toque a mais enquanto envia não envia de novo', async () => {
    const user = userEvent.setup();
    const api = mockApi({ latencyMs: 50 });
    const submit = vi.spyOn(api, 'submit');
    await toReview(user, api);
    await user.click(consent());
    await user.click(sendButton());
    expect(screen.getByRole('button', { name: 'Enviando…' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Enviando…' }));
    await screen.findByRole('heading', { name: 'Cadastro enviado!' });
    expect(submit).toHaveBeenCalledTimes(1);
  });

  it('depois de um erro, os dados continuam e dá para enviar de novo', async () => {
    const user = userEvent.setup();
    const api = mockApi({ latencyMs: 0, failNext: 'internal_error' });
    await toReview(user, api);
    await user.click(consent());
    await user.click(sendButton());

    expect(await screen.findByText('Não conseguimos enviar agora.')).toBeInTheDocument();
    expect(screen.getByText('Mariana Souza')).toBeInTheDocument();
    expect(consent()).toBeChecked();
    await user.click(sendButton());
    expect(await screen.findByRole('heading', { name: 'Cadastro enviado!' })).toBeInTheDocument();
  });

  it.each([
    ['invite_used', 'Este link já foi usado', 'Se você acabou de enviar, seu cadastro foi recebido.'],
    ['invite_expired', 'Este link expirou', 'Peça um novo link ao hotel.'],
    ['invite_invalid', 'Link inválido', 'Este link não é válido.'],
  ])('%s no envio mostra a tela do link, e nunca o formulário', async (code, title, body) => {
    const user = userEvent.setup();
    const api = mockApi({ latencyMs: 0 });
    vi.spyOn(api, 'submit').mockRejectedValueOnce(new ContractFailure({ code: 'P0001', message: code, hint: 'invite_code' }));
    await toReview(user, api);
    await user.click(consent());
    await user.click(sendButton());

    expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument();
    expect(screen.getByText(new RegExp(body.replace('.', '\\.')))).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Enviar cadastro' })).not.toBeInTheDocument();
  });

  it('"Editar" volta para a etapa e mantém o que foi preenchido', async () => {
    const user = userEvent.setup();
    await toReview(user, mockApi({ latencyMs: 0 }));
    await user.click(within(screen.getByRole('region', { name: 'Seus dados' })).getByRole('button', { name: 'Editar' }));
    expect(screen.getByLabelText('Nome completo *')).toHaveValue('Mariana Souza');
  });
});

describe('telas do link e privacidade (WEB04)', () => {
  it('com o WhatsApp do hotel configurado, a tela do link tem o botão', () => {
    render(<LinkStatusScreen state="expired" whatsAppUrl="https://wa.me/5561999998888" />);
    expect(screen.getByRole('link', { name: 'Falar com o hotel pelo WhatsApp' })).toHaveAttribute('href', 'https://wa.me/5561999998888');
  });

  it('/privacidade fala das fotos fora do Brasil, dos prazos, de como pedir a exclusão e do app da equipe', async () => {
    render(<App api={mockApi({ latencyMs: 0 })} path="/privacidade" search="" />);
    expect(screen.getByRole('heading', { name: 'Política de privacidade' })).toBeInTheDocument();
    const text = document.body.textContent ?? '';
    expect(text).toMatch(/fora do Brasil/);
    expect(text).toMatch(/link expira ou é cancelado/);
    expect(text).toMatch(/recusado, os dados e as fotos são apagados no momento da recusa/);
    expect(text).toMatch(/Peça ao Aconchego Pet Hotel pelo WhatsApp/);
    expect(text).toMatch(/30 dias/);
    // App da equipe na loja (APP15): a mesma página é a política do app.
    expect(text).toMatch(/O app Acãochego, na App Store, é usado só pela equipe do hotel/);
    expect(text).toMatch(/não rastreia quem o usa/);
    expect(PRIVACY_SECTIONS.length).toBe(6);
    // A política nunca abre o formulário.
    expect(screen.queryByLabelText('Nome completo *')).not.toBeInTheDocument();
  });

  it('junta os nomes dos cães', () => {
    expect(joinNames(['Thor'])).toBe('Thor');
    expect(joinNames(['Thor', 'Mel'])).toBe('Thor e Mel');
    expect(joinNames(['Thor', 'Mel', 'Bidu'])).toBe('Thor, Mel e Bidu');
  });
});

describe('erros do envio real (WEB05)', () => {
  it('erro num campo do tutor volta para a etapa 1 com o erro no campo; corrigir e reenviar funciona', async () => {
    const user = userEvent.setup();
    const api = mockApi({ latencyMs: 0, failNext: { message: 'invalid_phone', hint: 'tutor_phone' } });
    await toReview(user, api);
    await user.click(consent());
    await user.click(sendButton());

    const phone = await screen.findByLabelText('Telefone (WhatsApp) *');
    expect(phone).toHaveAccessibleDescription('Telefone inválido. Use DDD + número.');
    expect(phone).toHaveFocus();
    await user.clear(phone);
    await user.type(phone, '61998765433');
    expect(phone).not.toHaveAccessibleDescription(/inválido/);

    await user.click(screen.getByRole('button', { name: 'Continuar · cães' }));
    await user.click(screen.getByRole('button', { name: 'Continuar · revisar e enviar' }));
    expect(consent()).toBeChecked();
    await user.click(sendButton());
    expect(await screen.findByRole('heading', { name: 'Cadastro enviado!' })).toBeInTheDocument();
  });

  it('erro num campo do 2º cão abre o editor dele, com o erro no campo', async () => {
    const user = userEvent.setup();
    const api = mockApi({ latencyMs: 0, failNext: { message: 'field_too_long', hint: 'dogs[1].dog_breed' } });
    await toReview(user, api, ['Thor', 'Mel']);
    await user.click(consent());
    await user.click(sendButton());

    expect(await screen.findByRole('heading', { name: 'Mel' })).toBeInTheDocument();
    expect(screen.getByText('Cão 2 de 2')).toBeInTheDocument();
    expect(screen.getByLabelText('Raça *')).toHaveAccessibleDescription('Texto muito longo.');
    expect(screen.getByLabelText('Raça *')).toHaveFocus();
  });

  it('texto longo no comportamento aparece no campo, na validação e na resposta do servidor', async () => {
    const user = userEvent.setup();
    const api = mockApi({ latencyMs: 0, failNext: { message: 'field_too_long', hint: 'dogs[0].dog_sleeping_spot' } });
    render(<App api={api} search="?c=demo-aberto" />);
    await user.type(await screen.findByLabelText('Nome completo *'), 'Mariana Souza');
    await user.type(screen.getByLabelText('Telefone (WhatsApp) *'), '61998765432');
    await user.click(screen.getByRole('button', { name: 'Continuar · cães' }));
    await user.click(screen.getByRole('button', { name: /Adicionar cão/ }));
    await user.type(screen.getByLabelText('Nome do cão *'), 'Thor');
    const sociability = screen.getByLabelText('É sociável com outros cães? *');
    await user.click(sociability);
    // O campo para no limite (08/12): colar mais não passa de 1000 nem dá erro na tela.
    await user.paste('a'.repeat(1001));
    expect(sociability).toHaveValue('a'.repeat(1000));
    expect(sociability).not.toHaveAccessibleDescription(/Texto muito longo/);

    await user.clear(sociability);
    completeDog();
    await user.click(screen.getByRole('button', { name: 'Salvar cão' }));
    await user.click(screen.getByRole('button', { name: 'Continuar · revisar e enviar' }));
    await user.click(consent());
    await user.click(sendButton());
    expect(await screen.findByLabelText('Onde costuma dormir? *')).toHaveAccessibleDescription(/Texto muito longo/);
  });

  it('resposta perdida: avisa, não reenvia sozinho, e o reenvio mostra que o link já foi usado', async () => {
    const user = userEvent.setup();
    const api = mockApi({ latencyMs: 0 });
    const submit = vi.spyOn(api, 'submit')
      .mockRejectedValueOnce(new ContractFailure({ code: 'network', message: 'network_uncertain', hint: null }))
      .mockRejectedValueOnce(new ContractFailure({ code: 'P0001', message: 'invite_used', hint: 'invite_code' }));
    await toReview(user, api);
    await user.click(consent());
    await user.click(sendButton());

    expect(await screen.findByText('Não sabemos se o cadastro chegou.')).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(submit).toHaveBeenCalledTimes(1);

    await user.click(sendButton());
    expect(await screen.findByText(/Se você acabou de enviar, seu cadastro foi recebido/)).toBeInTheDocument();
    expect(submit).toHaveBeenCalledTimes(2);
  });
});

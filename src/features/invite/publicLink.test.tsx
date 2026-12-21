import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../../App';
import type { RegistrationApi } from '../../adapters/api';
import { ContractFailure } from '../../adapters/errors';
import { mockApi } from '../../adapters/mock';
import { completeDog } from '../../test/completeDog';
import { inviteCodeFrom, publicCodeFrom } from './inviteCode';
import { loadInvite, loadSent, saveSent } from './publicSession';

type User = ReturnType<typeof userEvent.setup>;
const DAY = 24 * 60 * 60 * 1000;
const PUBLIC = 'demo-publico';
const failure = (message: string, hint: string | null = null) => new ContractFailure({ code: 'P0001', message, hint });
const prepare = async (file: File) => ({ blob: new Blob([file.name], { type: 'image/jpeg' }), mimeType: 'image/jpeg' as const });

const open = (api: RegistrationApi, search = `?p=${PUBLIC}`) => render(<App api={api} search={search} prepare={prepare} />);
const nextToDogs = () => screen.getByRole('button', { name: 'Continuar · cães' });

async function fillTutor(user: User) {
  await user.type(await screen.findByLabelText('Nome completo *'), 'Mariana Souza');
  await user.type(screen.getByLabelText('Telefone (WhatsApp) *'), '61998765432');
}
async function addDog(user: User, name = 'Thor', photo?: string) {
  await user.click(await screen.findByRole('button', { name: /Adicionar (outro )?cão/ }));
  await user.type(screen.getByLabelText('Nome do cão *'), name);
  completeDog();
  if (photo) {
    await user.upload(screen.getByLabelText(/foto do cão/i), new File(['x'], photo, { type: 'image/jpeg' }));
    await screen.findByText(/enviada/i);
  }
  await user.click(screen.getByRole('button', { name: 'Salvar cão' }));
}
async function toReview(user: User, photo?: string) {
  await fillTutor(user);
  await user.click(nextToDogs());
  await addDog(user, 'Thor', photo);
  await user.click(screen.getByRole('button', { name: 'Continuar · revisar e enviar' }));
  await user.click(await screen.findByRole('checkbox', { name: /Li e aceito/ }));
}
const send = (user: User) => user.click(screen.getByRole('button', { name: 'Enviar cadastro' }));

describe('abrir o link público', () => {
  it('?p= é o público e ?c= é o de convite', async () => {
    expect([publicCodeFrom('?p=abc'), publicCodeFrom('?c=abc'), publicCodeFrom('?p=')]).toEqual(['abc', null, null]);
    expect(inviteCodeFrom('?p=abc')).toBeNull();
    // Um código não serve no lugar do outro.
    const first = open(mockApi({ latencyMs: 0 }), `?c=${PUBLIC}`);
    expect(await screen.findByRole('heading', { name: 'Link inválido' })).toBeInTheDocument();
    first.unmount();
    open(mockApi({ latencyMs: 0 }), '?p=demo-aberto');
    expect(await screen.findByRole('heading', { name: 'Link inválido' })).toBeInTheDocument();
  });

  it.each([
    ['demo-pausado', 'Cadastros pausados', /não está recebendo cadastros por este link/],
    ['demo-limite', 'Limite de hoje atingido', /Tente de novo amanhã/],
    ['trocado', 'Link inválido', /Peça o link atual ao hotel/],
  ])('%s mostra "%s" e não o formulário', async (code, title, body) => {
    open(mockApi({ latencyMs: 0 }), `?p=${code}`);
    expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument();
    expect(screen.getByText(body)).toBeInTheDocument();
    expect(screen.queryByLabelText('Nome completo *')).not.toBeInTheDocument();
  });

  it('abrir e digitar não começa nenhum cadastro no servidor', async () => {
    const user = userEvent.setup();
    const api = mockApi({ latencyMs: 0 });
    const start = vi.spyOn(api, 'startPublic');
    open(api);
    await fillTutor(user);
    expect(start).not.toHaveBeenCalled();
    expect(loadInvite(PUBLIC)).toBeNull();
  });

  it('sem internet ao abrir, dá para tentar de novo', async () => {
    const user = userEvent.setup();
    const api = mockApi({ latencyMs: 0 });
    vi.spyOn(api, 'checkPublicLink').mockRejectedValueOnce(failure('network'));
    open(api);
    await user.click(await screen.findByRole('button', { name: 'Tentar de novo' }));
    expect(await screen.findByLabelText('Nome completo *')).toBeInTheDocument();
  });
});

describe('começar o cadastro', () => {
  it('começa ao continuar para os cães, uma vez só, e usa o convite no envio', async () => {
    const user = userEvent.setup();
    const api = mockApi({ latencyMs: 20 });
    const start = vi.spyOn(api, 'startPublic');
    const submit = vi.spyOn(api, 'submit');
    open(api);
    await fillTutor(user);
    await user.dblClick(nextToDogs());
    expect(await screen.findByRole('heading', { name: 'Seus cães' })).toBeInTheDocument();
    expect(start).toHaveBeenCalledTimes(1);

    // Voltar e avançar não começa outro.
    await user.click(screen.getByRole('button', { name: /^Voltar/ }));
    await user.click(await screen.findByRole('button', { name: 'Continuar · cães' }));
    await addDog(user);
    await user.click(screen.getByRole('button', { name: 'Continuar · revisar e enviar' }));
    await user.click(await screen.findByRole('checkbox', { name: /Li e aceito/ }));
    const invite = loadInvite(PUBLIC);
    await send(user);
    await screen.findByRole('heading', { name: 'Cadastro enviado!' });
    expect(start).toHaveBeenCalledTimes(1);
    expect(invite).toBeTruthy();
    expect(submit.mock.calls[0]![0].invite_code).toBe(invite);
  });

  it('sem nome e telefone válidos, não começa', async () => {
    const user = userEvent.setup();
    const api = mockApi({ latencyMs: 0 });
    const start = vi.spyOn(api, 'startPublic');
    open(api);
    await screen.findByLabelText('Nome completo *');
    await user.click(nextToDogs());
    expect(start).not.toHaveBeenCalled();
    expect(screen.getByText('Informe seu nome completo.')).toBeInTheDocument();
  });

  it('sem internet, avisa, mantém o que foi digitado e deixa tentar de novo', async () => {
    const user = userEvent.setup();
    const api = mockApi({ latencyMs: 0 });
    vi.spyOn(api, 'startPublic').mockRejectedValueOnce(failure('network'));
    open(api);
    await fillTutor(user);
    await user.click(nextToDogs());
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível continuar agora.');
    expect(screen.getByLabelText('Nome completo *')).toHaveValue('Mariana Souza');
    await user.click(nextToDogs());
    expect(await screen.findByRole('heading', { name: 'Seus cães' })).toBeInTheDocument();
  });

  it('pausado enquanto digitava: mostra a tela e guarda o que foi digitado para quando voltar', async () => {
    const user = userEvent.setup();
    const api = mockApi({ latencyMs: 0 });
    vi.spyOn(api, 'startPublic').mockResolvedValueOnce({ state: 'paused' });
    const first = open(api);
    await fillTutor(user);
    await user.click(nextToDogs());
    expect(await screen.findByRole('heading', { name: 'Cadastros pausados' })).toBeInTheDocument();
    first.unmount();
    open(api);
    expect(await screen.findByLabelText('Nome completo *')).toHaveValue('Mariana Souza');
  });
});

describe('recarregar a página', () => {
  it('quem começou volta à mesma etapa, mesmo com o link pausado', async () => {
    const user = userEvent.setup();
    const api = mockApi({ latencyMs: 0 });
    const first = open(api);
    await fillTutor(user);
    await user.click(nextToDogs());
    await addDog(user);
    first.unmount();

    const check = vi.spyOn(api, 'checkPublicLink').mockResolvedValue('paused');
    open(api);
    expect(await screen.findByRole('heading', { name: 'Seus cães' })).toBeInTheDocument();
    expect(screen.getByText('Thor')).toBeInTheDocument();
    expect(check).not.toHaveBeenCalled();
  });

  it('com o convite vencido, volta à 1ª etapa com o texto e começa outro ao continuar', async () => {
    const user = userEvent.setup();
    const api = mockApi({ latencyMs: 0 });
    const first = open(api);
    await fillTutor(user);
    await user.click(nextToDogs());
    await addDog(user);
    const old = loadInvite(PUBLIC);
    first.unmount();

    vi.spyOn(api, 'checkInvite').mockResolvedValueOnce({ state: 'expired' });
    open(api);
    expect(await screen.findByLabelText('Nome completo *')).toHaveValue('Mariana Souza');
    await user.click(nextToDogs());
    expect(await screen.findByText('Thor')).toBeInTheDocument();
    expect(loadInvite(PUBLIC)).not.toBe(old);
  });

  it('com o endereço trocado, mostra link inválido', async () => {
    const user = userEvent.setup();
    const api = mockApi({ latencyMs: 0 });
    const first = open(api);
    await fillTutor(user);
    await user.click(nextToDogs());
    await screen.findByRole('heading', { name: 'Seus cães' });
    first.unmount();

    vi.spyOn(api, 'checkInvite').mockResolvedValueOnce({ state: 'invalid' });
    vi.spyOn(api, 'checkPublicLink').mockResolvedValueOnce('invalid');
    open(api);
    expect(await screen.findByRole('heading', { name: 'Link inválido' })).toBeInTheDocument();
  });
});

describe('enviar pelo link público', () => {
  it.each([
    ['public_link_limit', 'invite_code', 'Limite de hoje atingido'],
    ['rate_limited', null, 'Muitos cadastros enviados.'],
  ])('%s: avisa com os dados mantidos e deixa enviar depois', async (code, hint, title) => {
    const user = userEvent.setup();
    const api = mockApi({ latencyMs: 0, failNext: { message: code, hint } });
    open(api);
    await toReview(user);
    await send(user);
    expect(await screen.findByRole('alert')).toHaveTextContent(title);
    expect(screen.getByText('Mariana Souza')).toBeInTheDocument();
    await send(user);
    expect(await screen.findByRole('heading', { name: 'Cadastro enviado!' })).toBeInTheDocument();
  });

  it('endereço trocado no meio: link inválido, sem botão para continuar', async () => {
    const user = userEvent.setup();
    open(mockApi({ latencyMs: 0, failNext: { message: 'invite_invalid', hint: 'invite_code' } }));
    await toReview(user);
    await send(user);
    expect(await screen.findByRole('heading', { name: 'Link inválido' })).toBeInTheDocument();
    expect(screen.getByText(/Peça o link atual ao hotel/)).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('já tinha chegado: diz que foi enviado, sem pedir link novo, e deixa cadastrar outro cão', async () => {
    const user = userEvent.setup();
    open(mockApi({ latencyMs: 0, failNext: { message: 'invite_used', hint: 'invite_code' } }));
    await toReview(user);
    await send(user);
    expect(await screen.findByRole('heading', { name: 'Este cadastro já foi enviado' })).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/novo link/);
    await user.click(screen.getByRole('button', { name: 'Cadastrar outro cão' }));
    expect(await screen.findByLabelText('Nome completo *')).toHaveValue('');
  });

  it('passaram as 24 h: começa outro convite, mantém o texto e só envia quando a pessoa tocar', async () => {
    const user = userEvent.setup();
    const api = mockApi({ latencyMs: 0, failNext: { message: 'invite_expired', hint: 'invite_code' } });
    const submit = vi.spyOn(api, 'submit');
    open(api);
    await toReview(user);
    await send(user);
    expect(await screen.findByRole('alert')).toHaveTextContent('O cadastro ficou aberto por mais de 24 horas.');
    expect(submit).toHaveBeenCalledTimes(1);
    await send(user);
    await screen.findByRole('heading', { name: 'Cadastro enviado!' });
    const [before, after] = submit.mock.calls.map(([payload]) => payload.invite_code);
    expect(after).not.toBe(before);
  });

  it('passaram as 24 h com foto: a foto do convite vencido nunca vai, e subir de novo resolve', async () => {
    const user = userEvent.setup();
    const api = mockApi({ latencyMs: 0, failNext: { message: 'invite_expired', hint: 'invite_code' } });
    const submit = vi.spyOn(api, 'submit');
    const upload = vi.spyOn(api, 'uploadPhoto');
    open(api);
    await toReview(user, 'thor.jpg');
    await send(user);
    expect(await screen.findByRole('alert')).toHaveTextContent('as fotos precisam ser enviadas de novo');
    await send(user); // leva ao cão da foto
    expect(submit).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('Esta foto precisa ser enviada de novo.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Tentar de novo/ }));
    await screen.findByText(/enviada/i);
    await user.click(screen.getByRole('button', { name: 'Salvar cão' }));
    await user.click(await screen.findByRole('button', { name: 'Continuar · revisar e enviar' }));
    await send(user);
    await screen.findByRole('heading', { name: 'Cadastro enviado!' });
    const last = submit.mock.calls.at(-1)![0];
    expect(upload).toHaveBeenCalledTimes(2);
    expect(upload.mock.calls[1]![0]).toBe(last.invite_code);
    expect(last.dogs[0]!.files).toHaveLength(1);
  });

  it('o convite vence ao subir uma foto: começa outro e a foto pode subir de novo', async () => {
    const user = userEvent.setup();
    const api = mockApi({ latencyMs: 0 });
    const start = vi.spyOn(api, 'startPublic');
    open(api);
    await fillTutor(user);
    await user.click(nextToDogs());
    await user.click(await screen.findByRole('button', { name: /Adicionar cão/ }));
    vi.spyOn(api, 'uploadPhoto').mockRejectedValueOnce(failure('invite_expired', 'invite_code'));
    await user.upload(screen.getByLabelText(/foto do cão/i), new File(['x'], 'thor.jpg', { type: 'image/jpeg' }));
    expect(await screen.findByText('Esta foto precisa ser enviada de novo.')).toBeInTheDocument();
    await waitFor(() => expect(start).toHaveBeenCalledTimes(2));
    await user.click(screen.getByRole('button', { name: /Tentar de novo/ }));
    expect(await screen.findByText(/enviada/i)).toBeInTheDocument();
  });
});

describe('"já enviou" neste aparelho', () => {
  it('depois do envio, abrir de novo avisa com os cães e a data; só isso fica no aparelho', async () => {
    const user = userEvent.setup();
    const first = open(mockApi({ latencyMs: 0 }));
    await toReview(user);
    await send(user);
    await screen.findByRole('heading', { name: 'Cadastro enviado!' });
    expect(sessionStorage.length).toBe(0);
    expect(localStorage.length).toBe(1);
    expect(Object.keys(JSON.parse(localStorage.getItem('aconchego:enviado')!)).sort()).toEqual(['dogNames', 'sentAt']);
    first.unmount();

    open(mockApi({ latencyMs: 0 }));
    expect(await screen.findByRole('heading', { name: 'Cadastro já enviado' })).toBeInTheDocument();
    const today = new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
    expect(screen.getByText(`Você já enviou um cadastro com Thor em ${today}. Quer cadastrar outro cão?`)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cadastrar outro cão' }));
    expect(await screen.findByLabelText('Nome completo *')).toHaveValue('');
  });

  it('"Cadastrar outro cão" na confirmação começa do zero, com convite novo', async () => {
    const user = userEvent.setup();
    const api = mockApi({ latencyMs: 0 });
    const submit = vi.spyOn(api, 'submit');
    open(api);
    await toReview(user);
    await send(user);
    await user.click(await screen.findByRole('button', { name: 'Cadastrar outro cão' }));
    expect(await screen.findByLabelText('Nome completo *')).toHaveValue('');
    expect(within(screen.getByRole('navigation')).getByText('Tutor')).toHaveAttribute('aria-current', 'step');
    await toReview(user);
    await send(user);
    await screen.findByRole('heading', { name: 'Cadastro enviado!' });
    expect(submit).toHaveBeenCalledTimes(2);
    expect(submit.mock.calls[1]![0].invite_code).not.toBe(submit.mock.calls[0]![0].invite_code);
  });

  it('some depois de 30 dias, e lixo no armazenamento não quebra', () => {
    saveSent(['Rex', 'Mel'], 1000);
    expect(loadSent(1000 + 30 * DAY - 1)).toEqual({ dogNames: ['Rex', 'Mel'], sentAt: 1000 });
    expect(loadSent(1000 + 30 * DAY)).toBeNull();
    expect(localStorage.length).toBe(0);
    for (const junk of ['{', 'null', '{"sentAt":"x"}', '[]']) {
      localStorage.setItem('aconchego:enviado', junk);
      expect(loadSent()).toBeNull();
    }
  });

  it('com o link pausado, vale a tela de pausado', async () => {
    saveSent(['Rex']);
    open(mockApi({ latencyMs: 0 }), '?p=demo-pausado');
    expect(await screen.findByRole('heading', { name: 'Cadastros pausados' })).toBeInTheDocument();
  });

  it('o link de convite não mostra nem grava o aviso, e pede link novo como antes', async () => {
    const user = userEvent.setup();
    saveSent(['Rex'], Date.now() - DAY);
    const before = localStorage.getItem('aconchego:enviado');
    open(mockApi({ latencyMs: 0 }), '?c=demo-aberto');
    await toReview(user);
    await send(user);
    await screen.findByRole('heading', { name: 'Cadastro enviado!' });
    expect(screen.getByText('Este link já foi usado')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cadastrar outro cão' })).not.toBeInTheDocument();
    expect(localStorage.getItem('aconchego:enviado')).toBe(before);
  });

  it('sem armazenamento (aba anônima), o cadastro funciona até o fim', async () => {
    const user = userEvent.setup();
    const blocked = () => { throw new Error('bloqueado'); };
    const spies = [vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked), vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked), vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(blocked)];
    try {
      open(mockApi({ latencyMs: 0 }));
      await toReview(user);
      await send(user);
      expect(await screen.findByRole('heading', { name: 'Cadastro enviado!' })).toBeInTheDocument();
    } finally {
      await act(async () => undefined);
      spies.forEach((spy) => spy.mockRestore());
    }
  });
});

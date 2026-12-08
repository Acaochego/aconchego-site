import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../../App';
import type { RegistrationApi } from '../../adapters/api';
import { ContractFailure } from '../../adapters/errors';
import { mockApi } from '../../adapters/mock';
import type { RegistrationPayload } from '../../validation/payload';
import { payloadSchema } from '../../validation/payload';
import { completeDog } from '../../test/completeDog';
import { PhotoProblem, type PreparedPhoto } from './prepare';

type User = ReturnType<typeof userEvent.setup>;

const jpg = (name: string) => new File([new Uint8Array(2000)], name, { type: 'image/jpeg' });
/** Sem canvas no jsdom: a "preparação" devolve o próprio arquivo como JPEG. */
const passThrough = async (file: File): Promise<PreparedPhoto> => ({ blob: file, mimeType: 'image/jpeg' });

async function openNewDog(user: User, api: RegistrationApi, prepare = passThrough) {
  render(<App api={api} search="?c=demo-aberto" prepare={prepare} />);
  await user.type(await screen.findByLabelText('Nome completo *'), 'Mariana Souza');
  await user.type(screen.getByLabelText('Telefone (WhatsApp) *'), '61998765432');
  await user.click(screen.getByRole('button', { name: 'Continuar · cães' }));
  await user.click(screen.getByRole('button', { name: /Adicionar cão/ }));
  await user.type(screen.getByLabelText('Nome do cão *'), 'Thor');
}

const profileInput = () => screen.getByLabelText(/Escolher foto do cão/);
const cardsInput = () => screen.getByLabelText(/foto do cartão/);

async function sendFromDog(user: User) {
  completeDog();
  await user.click(screen.getByRole('button', { name: 'Salvar cão' }));
  await user.click(screen.getByRole('button', { name: 'Continuar · revisar e enviar' }));
  const consent = screen.getByRole('checkbox', { name: /Li e aceito/ });
  if (!(consent as HTMLInputElement).checked) await user.click(consent);
  await user.click(screen.getByRole('button', { name: 'Enviar cadastro' }));
}

const sentPayload = (submit: ReturnType<typeof vi.spyOn>) => submit.mock.calls[0]![0] as RegistrationPayload;

describe('fotos opcionais de cada cão (WEB06)', () => {
  it('cadastro sem nenhuma foto é enviado normalmente, sem files', async () => {
    const user = userEvent.setup();
    const api = mockApi({ latencyMs: 0 });
    const submit = vi.spyOn(api, 'submit');
    await openNewDog(user, api);
    await sendFromDog(user);
    expect(await screen.findByRole('heading', { name: 'Cadastro enviado!' })).toBeInTheDocument();
    expect(sentPayload(submit).dogs[0]).not.toHaveProperty('files');
  });

  it('foto do cão e do cartão sobem antes; o envio leva as chaves, com a do cão primeiro', async () => {
    const user = userEvent.setup();
    const api = mockApi({ latencyMs: 0 });
    const upload = vi.spyOn(api, 'uploadPhoto');
    const submit = vi.spyOn(api, 'submit');
    await openNewDog(user, api);
    await user.upload(cardsInput(), [jpg('cartao-1.jpg'), jpg('cartao-2.jpg')]);
    await user.upload(profileInput(), jpg('IMG_2041.HEIC'));
    expect(await screen.findAllByText('Enviada')).toHaveLength(3);
    expect(upload).toHaveBeenCalledTimes(3);

    completeDog();

    await user.click(screen.getByRole('button', { name: 'Salvar cão' }));
    await user.click(screen.getByRole('button', { name: 'Continuar · revisar e enviar' }));
    expect(within(screen.getByRole('region', { name: 'Seus cães' })).getByText(/3 fotos$/)).toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: /Li e aceito/ }));
    await user.click(screen.getByRole('button', { name: 'Enviar cadastro' }));
    await screen.findByRole('heading', { name: 'Cadastro enviado!' });

    const payload = sentPayload(submit);
    const files = payload.dogs[0]!.files!;
    expect(files.map((f) => [f.file_type, f.original_name])).toEqual([
      ['DOG_PHOTO', 'IMG_2041.HEIC'], ['VACCINATION_CARD', 'cartao-1.jpg'], ['VACCINATION_CARD', 'cartao-2.jpg'],
    ]);
    expect(payloadSchema.safeParse(payload).success).toBe(true);
  });

  it('não dá para escolher uma 2ª foto do cão nem uma 6ª do cartão', async () => {
    const user = userEvent.setup();
    await openNewDog(user, mockApi({ latencyMs: 0 }));
    await user.upload(profileInput(), jpg('perfil.jpg'));
    await screen.findByText('Enviada');
    expect(screen.queryByLabelText(/Escolher foto do cão/)).not.toBeInTheDocument();
    expect(screen.getByText('Trocar')).toBeInTheDocument();

    await user.upload(cardsInput(), Array.from({ length: 7 }, (_, i) => jpg(`cartao-${i + 1}.jpg`)));
    expect(screen.getByText('Só cabem mais 5 fotos do cartão. As outras ficaram de fora.')).toBeInTheDocument();
    expect(await screen.findAllByText('Enviada')).toHaveLength(6);
    expect(screen.queryByLabelText(/foto do cartão/)).not.toBeInTheDocument();
    expect(screen.getByText('Limite de 5 fotos do cartão atingido.')).toBeInTheDocument();
  });

  it('a foto que falha mostra o motivo, tenta de novo sozinha e não deixa enviar antes', async () => {
    const user = userEvent.setup();
    const api = mockApi({ latencyMs: 0, failNextUpload: 'upload_failed' });
    const submit = vi.spyOn(api, 'submit');
    await openNewDog(user, api);
    await user.upload(profileInput(), jpg('perfil.jpg'));
    expect(await screen.findByText('Falha ao enviar a foto. Confira a internet e tente de novo.')).toBeInTheDocument();

    // Tentar enviar com a foto falhada volta para o cão, sem chamar o envio.
    await sendFromDog(user);
    expect(submit).not.toHaveBeenCalled();
    expect(await screen.findByRole('heading', { name: 'Thor' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(await screen.findByText('Enviada')).toBeInTheDocument();
    expect(screen.getByLabelText('Nome do cão *')).toHaveValue('Thor');
  });

  it('limite de fotos do link (rate_limited) avisa o tutor', async () => {
    const user = userEvent.setup();
    await openNewDog(user, mockApi({ latencyMs: 0, failNextUpload: { message: 'rate_limited', hint: 'invite_code' } }));
    await user.upload(profileInput(), jpg('perfil.jpg'));
    expect(await screen.findByText(/Limite de fotos deste cadastro atingido/)).toBeInTheDocument();
  });

  it('foto grande demais depois de preparada recebe orientação, sem "tentar de novo"', async () => {
    const user = userEvent.setup();
    const tooLarge = async (): Promise<PreparedPhoto> => { throw new PhotoProblem('file_too_large', 'A foto passa de 5 MB. Escolha outra ou tire uma nova.'); };
    await openNewDog(user, mockApi({ latencyMs: 0 }), tooLarge);
    await user.upload(profileInput(), jpg('enorme.jpg'));
    expect(await screen.findByText('A foto passa de 5 MB. Escolha outra ou tire uma nova.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).not.toBeInTheDocument();
  });

  it('link que fecha durante a foto leva à tela do link', async () => {
    const user = userEvent.setup();
    await openNewDog(user, mockApi({ latencyMs: 0, failNextUpload: { message: 'invite_expired', hint: 'invite_code' } }));
    await user.upload(profileInput(), jpg('perfil.jpg'));
    expect(await screen.findByRole('heading', { name: 'Este link expirou' })).toBeInTheDocument();
  });

  it('enquanto uma foto ainda sobe, o envio espera', async () => {
    const user = userEvent.setup();
    const api = mockApi({ latencyMs: 0 });
    const submit = vi.spyOn(api, 'submit');
    const never = () => new Promise<PreparedPhoto>(() => {});
    await openNewDog(user, api, never);
    await user.upload(profileInput(), jpg('perfil.jpg'));
    expect(screen.getByText('Preparando…')).toBeInTheDocument();
    await sendFromDog(user);
    expect(await screen.findByText('Espere as fotos terminarem de enviar.')).toBeInTheDocument();
    expect(submit).not.toHaveBeenCalled();
  });

  it('foto recusada pelo servidor (file_not_uploaded) volta para a foto; sobe de novo e envia', async () => {
    const user = userEvent.setup();
    const api = mockApi({ latencyMs: 0 });
    const submit = vi.spyOn(api, 'submit').mockRejectedValueOnce(
      new ContractFailure({ code: 'P0001', message: 'file_not_uploaded', hint: 'dogs[0].files[1].storage_key' }),
    );
    await openNewDog(user, api);
    await user.upload(profileInput(), jpg('perfil.jpg'));
    await user.upload(cardsInput(), jpg('cartao.jpg'));
    expect(await screen.findAllByText('Enviada')).toHaveLength(2);
    await sendFromDog(user);

    const card = await screen.findByRole('listitem', { name: 'cartão de vacina 1' });
    expect(within(card).getByText('Uma foto não terminou de enviar. Tente de novo.')).toBeInTheDocument();
    expect(within(screen.getByRole('listitem', { name: 'foto do cão' })).getByText('Enviada')).toBeInTheDocument();
    const firstKey = sentPayload(submit).dogs[0]!.files![1]!.storage_key;

    await user.click(within(card).getByRole('button', { name: 'Tentar de novo' }));
    expect(await within(card).findByText('Enviada')).toBeInTheDocument();
    await sendFromDog(user);
    await screen.findByRole('heading', { name: 'Cadastro enviado!' });
    const second = submit.mock.calls[1]![0] as RegistrationPayload;
    expect(second.dogs[0]!.files![1]!.storage_key).not.toBe(firstKey);
  });

  it('o rascunho guarda só a chave das fotos que subiram, nunca o arquivo', async () => {
    const user = userEvent.setup();
    await openNewDog(user, mockApi({ latencyMs: 0 }));
    await user.upload(profileInput(), jpg('perfil.jpg'));
    await screen.findByText('Enviada');
    completeDog();
    await user.click(screen.getByRole('button', { name: 'Salvar cão' }));
    await act(async () => {});
    const saved = JSON.parse(sessionStorage.getItem('aconchego:rascunho:demo-aberto')!);
    expect(saved.dogs[0].photos).toEqual([
      expect.objectContaining({ fileType: 'DOG_PHOTO', originalName: 'perfil.jpg', mimeType: 'image/jpeg', storageKey: expect.stringMatching(/^pending\//) }),
    ]);
  });
});

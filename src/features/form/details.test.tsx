import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../../App';
import { mockApi } from '../../adapters/mock';
import { applyMask, CPF_MASK, formatCpf, formatPhone, PHONE_MASK } from '../../validation/masks';
import { LIMITS } from '../../validation/payload';
import type { PreparedPhoto } from '../photos/prepare';
import { emptyDraft } from './draft';
import { completeDog } from '../../test/completeDog';
import { tutorPayload } from './serialize';

type User = ReturnType<typeof userEvent.setup>;

describe('máscara de telefone e CPF (08/12)', () => {
  it('formata enquanto digita: fixo, celular e CPF', () => {
    expect(['6', '61', '613', '61332211', '6133221100', '61998765432'].map(formatPhone))
      .toEqual(['(6', '(61', '(61) 3', '(61) 3322-11', '(61) 3322-1100', '(61) 99876-5432']);
    expect(['529', '5299', '529982247', '52998224725'].map(formatCpf)).toEqual(['529', '529.9', '529.982.247', '529.982.247-25']);
  });

  it('apagar o separador apaga o número antes dele (o cursor não trava)', () => {
    // "(61) 3322-|1100": o Backspace tira o "-" → sai o 2 antes dele.
    expect(applyMask(PHONE_MASK, '(61) 3322-1100', '(61) 33221100', 9)).toEqual({ value: '(61) 3321-100', caret: 8 });
    // Apagar ")" logo depois do DDD tira o 1.
    expect(applyMask(PHONE_MASK, '(61) 3', '(61 3', 3).value).toBe('(63');
  });

  it('colar com +55, espaços ou traços fica só com o número; CPF para em 11 dígitos', () => {
    expect(applyMask(PHONE_MASK, '', '+55 (61) 99876-5432', 19).value).toBe('(61) 99876-5432');
    expect(applyMask(CPF_MASK, '', '529.982.247-25999', 17).value).toBe('529.982.247-25');
  });

  it('só aceita números', async () => {
    const user = userEvent.setup();
    render(<App api={mockApi({ latencyMs: 0 })} search="?c=demo-aberto" />);
    const phone = await screen.findByLabelText('Telefone (WhatsApp) *');
    await user.type(phone, '61a9b98765432');
    expect(phone).toHaveValue('(61) 99876-5432');
    const cpf = screen.getByLabelText('CPF (opcional)');
    await user.type(cpf, '529.982.247-2599');
    expect(cpf).toHaveValue('529.982.247-25');
  });

  it('o envio leva só os dígitos', () => {
    const tutor = { ...emptyDraft().tutor, name: 'Ana', phone: '(61) 99876-5432', cpf: '529.982.247-25', emergencyName: 'Bia', emergencyPhone: '(61) 3322-1100' };
    expect(tutorPayload(tutor)).toMatchObject({ tutor_phone: '61998765432', tutor_cpf: '52998224725', emergency_contact_phone: '6133221100' });
  });

  it('número colado sem máscara aparece formatado', async () => {
    sessionStorage.clear();
    const user = userEvent.setup();
    render(<App api={mockApi({ latencyMs: 0 })} search="?c=demo-aberto" />);
    const phone = await screen.findByLabelText('Telefone (WhatsApp) *');
    await user.click(phone);
    await user.paste('61998765432');
    expect(phone).toHaveValue('(61) 99876-5432');
  });
});

describe('limite de caracteres nos campos (08/12)', () => {
  it('cada campo para no limite do banco', async () => {
    const user = userEvent.setup();
    render(<App api={mockApi({ latencyMs: 0 })} search="?c=demo-aberto" />);
    const name = await screen.findByLabelText('Nome completo *');
    expect(name).toHaveAttribute('maxLength', String(LIMITS.tutor_name));
    await user.click(name);
    await user.paste('a'.repeat(200));
    expect(name).toHaveValue('a'.repeat(150));
    expect(screen.getByLabelText('Endereço (opcional)')).toHaveAttribute('maxLength', '300');

    await user.type(screen.getByLabelText('Telefone (WhatsApp) *'), '61998765432');
    await user.click(screen.getByRole('button', { name: 'Continuar · cães' }));
    await user.click(screen.getByRole('button', { name: /Adicionar cão/ }));
    expect(screen.getByLabelText('Nome do cão *')).toHaveAttribute('maxLength', '120');
    expect(screen.getByLabelText('Restrição alimentar ou alergia? *')).toHaveAttribute('maxLength', '1000');
    expect(screen.getByLabelText('Quantidade *')).toHaveAttribute('maxLength', '80');
  });
});

describe('foto do cão na lista (08/12)', () => {
  const passThrough = async (file: File): Promise<PreparedPhoto> => ({ blob: file, mimeType: 'image/jpeg' });

  async function dogWithPhoto(user: User, photo: boolean) {
    render(<App api={mockApi({ latencyMs: 0 })} search="?c=demo-aberto" prepare={passThrough} />);
    await user.type(await screen.findByLabelText('Nome completo *'), 'Mariana Souza');
    await user.type(screen.getByLabelText('Telefone (WhatsApp) *'), '61998765432');
    await user.click(screen.getByRole('button', { name: 'Continuar · cães' }));
    await user.click(screen.getByRole('button', { name: /Adicionar cão/ }));
    await user.type(screen.getByLabelText('Nome do cão *'), 'Thor Bravo');
    if (photo) await user.upload(screen.getByLabelText(/Escolher foto do cão/), new File([new Uint8Array(10)], 'thor.jpg', { type: 'image/jpeg' }));
    completeDog();
    await user.click(screen.getByRole('button', { name: 'Salvar cão' }));
  }

  it('com foto, o círculo mostra a foto', async () => {
    const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:thor');
    const user = userEvent.setup();
    await dogWithPhoto(user, true);
    expect(document.querySelector('.card img')).toHaveAttribute('src', 'blob:thor');
    expect(screen.queryByText('TB')).not.toBeInTheDocument();
    create.mockRestore();
  });

  it('sem foto, ficam as iniciais', async () => {
    const user = userEvent.setup();
    await dogWithPhoto(user, false);
    expect(screen.getByText('TB')).toBeInTheDocument();
    expect(document.querySelector('.card img')).toBeNull();
  });
});

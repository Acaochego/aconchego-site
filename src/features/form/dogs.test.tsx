import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../../App';
import { mockApi } from '../../adapters/mock';
import { payloadSchema } from '../../validation/payload';
import { validateDog } from './DogEditor';
import { emptyDog, emptyDraft } from './draft';
import { dogPayload, toPayload } from './serialize';

type User = ReturnType<typeof userEvent.setup>;

async function toDogsStep(user: User) {
  render(<App api={mockApi({ latencyMs: 0 })} search="?c=demo-aberto" />);
  await user.type(await screen.findByLabelText('Nome completo *'), 'Mariana Souza');
  await user.type(screen.getByLabelText('Telefone (WhatsApp) *'), '61998765432');
  await user.click(screen.getByRole('button', { name: 'Continuar · cães' }));
}

async function addDog(user: User, name: string, extra?: (user: User) => Promise<void>) {
  await user.click(screen.getByRole('button', { name: /Adicionar (outro )?cão/ }));
  await user.type(screen.getByLabelText('Nome do cão *'), name);
  await extra?.(user);
  await user.click(screen.getByRole('button', { name: 'Salvar cão' }));
}

describe('serializador e regras do cão', () => {
  it('cadastro mínimo (só o nome) é válido e não leva position nem o id local', () => {
    const dog = { ...emptyDog(), name: ' Rex ' };
    expect(validateDog(dog)).toEqual({});
    expect(dogPayload(dog)).toEqual({ dog_name: 'Rex' });
  });

  it('experiência em hotel só vai quando a resposta é "Sim"', () => {
    const dog = { ...emptyDog(), name: 'Rex', boardingExperience: 'Se adaptou bem' };
    expect(dogPayload({ ...dog, previouslyBoarded: true }).dog_boarding_experience).toBe('Se adaptou bem');
    expect(dogPayload({ ...dog, previouslyBoarded: false })).not.toHaveProperty('dog_boarding_experience');
    expect(dogPayload({ ...dog, previouslyBoarded: null })).not.toHaveProperty('dog_boarding_experience');
  });

  it('sim/não sem resposta fica fora; "não" é resposta', () => {
    expect(dogPayload({ ...emptyDog(), name: 'Rex', isNeutered: false })).toEqual({ dog_name: 'Rex', dog_is_neutered: false });
  });

  it('refeições por dia: número válido, texto inválido e fora de 1–10 dão invalid_number', () => {
    expect(dogPayload({ ...emptyDog(), name: 'Rex', dietMealsPerDay: '2' }).diet_meals_per_day).toBe(2);
    expect(validateDog({ ...emptyDog(), name: 'Rex', dietMealsPerDay: 'duas' })).toEqual({ diet_meals_per_day: 'Número inválido.' });
    expect(validateDog({ ...emptyDog(), name: 'Rex', dietMealsPerDay: '11' })).toEqual({ diet_meals_per_day: 'Número inválido.' });
  });

  it('telefone do veterinário sem o nome pede o nome', () => {
    expect(validateDog({ ...emptyDog(), name: 'Rex', veterinarianPhone: '(61) 3322-1100' })).toEqual({ veterinarian_name: 'Campo obrigatório.' });
  });

  it('o payload do formulário passa no schema do contrato, com os cães na ordem', () => {
    const draft = {
      ...emptyDraft(),
      consentAccepted: true,
      tutor: { ...emptyDraft().tutor, name: 'Ana', phone: '61998765432' },
      dogs: [{ ...emptyDog(), name: 'Thor', size: 'LARGE' as const }, { ...emptyDog(), name: 'Mel', birthDate: '2023-05-10' }],
    };
    const payload = toPayload(draft, 'codigo');
    expect(payloadSchema.safeParse(payload).success).toBe(true);
    expect((payload.dogs as Array<{ dog_name: string }>).map((d) => d.dog_name)).toEqual(['Thor', 'Mel']);
  });
});

describe('etapa dos cães (W03, W04)', () => {
  it('pede pelo menos um cão', async () => {
    const user = userEvent.setup();
    await toDogsStep(user);
    await user.click(screen.getByRole('button', { name: 'Continuar · revisar e enviar' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Cadastre pelo menos um cão.');
  });

  it('o décimo primeiro cão é impedido', async () => {
    const user = userEvent.setup();
    await toDogsStep(user);
    for (let i = 1; i <= 10; i++) await addDog(user, `Cão ${i}`);
    expect(screen.getByText('10 de 10 cães · limite atingido')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Adicionar outro cão/ })).toBeDisabled();
  });

  it('remover o segundo de três preserva as respostas dos demais', async () => {
    const user = userEvent.setup();
    await toDogsStep(user);
    await addDog(user, 'Thor', async (u) => u.type(screen.getByLabelText('Raça'), 'Labrador'));
    await addDog(user, 'Mel');
    await addDog(user, 'Bolt', async (u) => u.type(screen.getByLabelText('Raça'), 'SRD'));

    await user.click(screen.getByRole('button', { name: 'Editar Mel' }));
    await user.click(screen.getByRole('button', { name: 'Remover este cão' }));
    await user.click(screen.getByRole('button', { name: 'Remover' }));

    expect(screen.queryByText('Mel')).not.toBeInTheDocument();
    expect(screen.getByText('2 de 10 cães')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Editar Bolt' }));
    expect(screen.getByLabelText('Raça')).toHaveValue('SRD');
    expect(screen.getByText('Cão 2 de 2')).toBeInTheDocument();
  });

  it('o erro identifica o cão e o campo', async () => {
    const user = userEvent.setup();
    await toDogsStep(user);
    await user.click(screen.getByRole('button', { name: /Adicionar cão/ }));
    await user.click(screen.getByRole('button', { name: 'Salvar cão' }));
    expect(screen.getByText('Cão 1 de 1')).toBeInTheDocument();
    const name = screen.getByLabelText('Nome do cão *');
    expect(name).toHaveFocus();
    expect(name).toHaveAttribute('aria-invalid', 'true');
  });

  it('atalho repete o veterinário do cão anterior', async () => {
    const user = userEvent.setup();
    await toDogsStep(user);
    await addDog(user, 'Thor', async (u) => {
      await u.type(screen.getByLabelText('Veterinário'), 'Dra. Paula');
      await u.type(screen.getByLabelText('Telefone'), '(61) 3322-1100');
    });
    await user.click(screen.getByRole('button', { name: /Adicionar outro cão/ }));
    await user.click(screen.getByRole('button', { name: /Usar o mesmo veterinário do cão anterior/ }));
    expect(screen.getByLabelText('Veterinário')).toHaveValue('Dra. Paula');
    expect(screen.getByLabelText('Telefone')).toHaveValue('(61) 3322-1100');
  });

  it('sim/não: tocar de novo desmarca (sem resposta ≠ não)', async () => {
    const user = userEvent.setup();
    await toDogsStep(user);
    await user.click(screen.getByRole('button', { name: /Adicionar cão/ }));
    const group = screen.getByRole('group', { name: 'É castrado(a)?' });
    const no = within(group).getByRole('button', { name: 'Não' });
    await user.click(no);
    expect(no).toHaveAttribute('aria-pressed', 'true');
    await user.click(no);
    expect(no).toHaveAttribute('aria-pressed', 'false');
  });

  it('a idade aparece como ajuda do campo, com o rótulo fixo', async () => {
    const user = userEvent.setup();
    await toDogsStep(user);
    await user.click(screen.getByRole('button', { name: /Adicionar cão/ }));
    const birth = screen.getByLabelText('Nascimento');
    await user.type(birth, '2023-07-15');
    expect(screen.getByLabelText('Nascimento')).toHaveAccessibleDescription(/Idade: \d+ anos?/);
  });

  it('o voltar do navegador fecha o editor do cão, sem sair da etapa', async () => {
    const user = userEvent.setup();
    await toDogsStep(user);
    await user.click(screen.getByRole('button', { name: /Adicionar cão/ }));
    await user.type(screen.getByLabelText('Nome do cão *'), 'Rex');
    await act(async () => {
      window.history.back();
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(await screen.findByRole('heading', { name: 'Seus cães' })).toBeInTheDocument();
    expect(screen.getByText('0 de 10 cães')).toBeInTheDocument(); // não salvou
  });
});

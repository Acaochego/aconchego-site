import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../../App';
import { mockApi } from '../../adapters/mock';
import { payloadSchema } from '../../validation/payload';
import { validateDog } from './DogEditor';
import { emptyDog, emptyDraft } from './draft';
import { completeDog, fullDog } from '../../test/completeDog';
import { saveDraft } from './persistence';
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
  completeDog();
  await user.click(screen.getByRole('button', { name: 'Salvar cão' }));
}

describe('serializador e regras do cão', () => {
  it('cão completo é válido e não leva position nem o id local', () => {
    const dog = fullDog({ name: ' Rex ' });
    expect(validateDog(dog)).toEqual({});
    expect(dogPayload(dog).dog_name).toBe('Rex');
    expect(dogPayload(dog)).not.toHaveProperty('position');
    expect(dogPayload(dog)).not.toHaveProperty('localId');
  });

  it('cão completo (08/12): cada campo vazio dá erro nele, menos as fotos', () => {
    const errors = validateDog({ ...emptyDog(), name: 'Rex' });
    expect(Object.keys(errors).sort()).toEqual([
      'diet_allows_treats', 'diet_brand', 'diet_meals_per_day', 'diet_portion_per_meal', 'diet_restrictions', 'diet_type',
      'dog_birth_date', 'dog_breed', 'dog_continuous_medication', 'dog_energy_level', 'dog_flea_tick_last_dose', 'dog_flea_tick_product',
      'dog_health_conditions', 'dog_incident_history', 'dog_is_neutered', 'dog_last_deworming', 'dog_previously_boarded', 'dog_separation_anxiety',
      'dog_sex', 'dog_size', 'dog_sleeping_spot', 'dog_sociability_dogs', 'dog_sociability_people', 'dog_uses_repellent_collar',
      'veterinarian_name', 'veterinarian_phone',
    ]);
    expect(errors.dog_sex).toBe('Escolha uma opção.');
    expect(errors.dog_birth_date).toBe('Informe a data.');
    expect(errors.dog_breed).toBe('Campo obrigatório.');
    expect(validateDog(fullDog({ healthConditions: '   ' }))).toEqual({ dog_health_conditions: 'Campo obrigatório.' });
    expect(validateDog(fullDog({ photos: [] }))).toEqual({});
  });

  it('"Como foi a experiência" só é obrigatória quando o cão já se hospedou', () => {
    expect(validateDog(fullDog({ previouslyBoarded: true }))).toEqual({ dog_boarding_experience: 'Campo obrigatório.' });
    expect(validateDog(fullDog({ previouslyBoarded: true, boardingExperience: 'Foi bem' }))).toEqual({});
    expect(validateDog(fullDog({ previouslyBoarded: false }))).toEqual({});
    // Aparece junto com os outros erros, não só depois deles.
    expect(validateDog({ ...emptyDog(), name: 'Rex', previouslyBoarded: true })).toHaveProperty('dog_boarding_experience');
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
    expect(validateDog(fullDog({ dietMealsPerDay: 'duas' }))).toEqual({ diet_meals_per_day: 'Número inválido.' });
    expect(validateDog(fullDog({ dietMealsPerDay: '11' }))).toEqual({ diet_meals_per_day: 'Número inválido.' });
  });

  it('veterinário: nome e telefone obrigatórios', () => {
    expect(validateDog(fullDog({ veterinarianName: '' }))).toEqual({ veterinarian_name: 'Campo obrigatório.' });
    expect(validateDog(fullDog({ veterinarianPhone: '' }))).toEqual({ veterinarian_phone: 'Informe o telefone do veterinário.' });
  });

  it('o payload do formulário passa no schema do contrato, com os cães na ordem', () => {
    const draft = {
      ...emptyDraft(),
      consentAccepted: true,
      tutor: { ...emptyDraft().tutor, name: 'Ana', phone: '61998765432' },
      dogs: [fullDog({ name: 'Thor', size: 'LARGE' }), fullDog({ name: 'Mel', birthDate: '2023-05-10' })],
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
    await addDog(user, 'Thor', async (u) => u.type(screen.getByLabelText('Raça *'), 'Labrador'));
    await addDog(user, 'Mel');
    await addDog(user, 'Bolt', async (u) => u.type(screen.getByLabelText('Raça *'), 'SRD'));

    await user.click(screen.getByRole('button', { name: 'Editar Mel' }));
    await user.click(screen.getByRole('button', { name: 'Remover este cão' }));
    await user.click(screen.getByRole('button', { name: 'Remover' }));

    expect(screen.queryByText('Mel')).not.toBeInTheDocument();
    expect(screen.getByText('2 de 10 cães')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Editar Bolt' }));
    expect(screen.getByLabelText('Raça *')).toHaveValue('SRD');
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
      await u.type(screen.getByLabelText('Veterinário *'), 'Dra. Paula');
      await u.type(screen.getByLabelText('Telefone *'), '(61) 3322-1100');
    });
    await user.click(screen.getByRole('button', { name: /Adicionar outro cão/ }));
    await user.click(screen.getByRole('button', { name: /Usar o mesmo veterinário do cão anterior/ }));
    expect(screen.getByLabelText('Veterinário *')).toHaveValue('Dra. Paula');
    expect(screen.getByLabelText('Telefone *')).toHaveValue('(61) 3322-1100');
  });

  it('sim/não: tocar de novo desmarca (sem resposta ≠ não)', async () => {
    const user = userEvent.setup();
    await toDogsStep(user);
    await user.click(screen.getByRole('button', { name: /Adicionar cão/ }));
    const group = screen.getByRole('group', { name: 'É castrado(a)? *' });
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
    const birth = screen.getByLabelText('Nascimento *');
    await user.type(birth, '2023-07-15');
    expect(screen.getByLabelText('Nascimento *')).toHaveAccessibleDescription(/Idade: \d+ anos?/);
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

describe('cão completo na tela (08/12)', () => {
  it('escolha sem resposta mostra o erro nela e recebe o foco; os campos têm * e a dica de "Nenhuma"', async () => {
    const user = userEvent.setup();
    await toDogsStep(user);
    await user.click(screen.getByRole('button', { name: /Adicionar cão/ }));
    await user.type(screen.getByLabelText('Nome do cão *'), 'Thor');
    completeDog();
    await user.click(within(screen.getByRole('group', { name: 'Sexo *' })).getByRole('button', { name: 'Fêmea' })); // desmarca
    await user.click(screen.getByRole('button', { name: 'Salvar cão' }));

    const sex = screen.getByRole('group', { name: 'Sexo *' });
    expect(sex).toHaveFocus();
    expect(sex).toHaveAccessibleDescription('Escolha uma opção.');
    expect(screen.getByLabelText('Comorbidade ou condição especial? *')).toHaveAccessibleDescription('Se não tiver, escreva "Nenhuma".');
    expect(screen.getByLabelText('Restrição alimentar ou alergia? *')).toHaveAccessibleDescription('Se não tiver, escreva "Nenhuma".');

    await user.click(within(sex).getByRole('button', { name: 'Macho' }));
    await user.click(screen.getByRole('button', { name: 'Salvar cão' }));
    expect(screen.getByRole('heading', { name: 'Seus cães' })).toBeInTheDocument();
  });

  it('"Como foi a experiência" só aparece e só é exigida com "Sim"', async () => {
    const user = userEvent.setup();
    await toDogsStep(user);
    await user.click(screen.getByRole('button', { name: /Adicionar cão/ }));
    await user.type(screen.getByLabelText('Nome do cão *'), 'Thor');
    completeDog();
    await user.click(within(screen.getByRole('group', { name: 'Já ficou em hotel, creche ou com cuidador? *' })).getByRole('button', { name: 'Sim' }));
    await user.click(screen.getByRole('button', { name: 'Salvar cão' }));
    const experience = screen.getByLabelText('Como foi a experiência? *');
    expect(experience).toHaveFocus();
    expect(experience).toHaveAccessibleDescription('Campo obrigatório.');
  });

  it('rascunho antigo com cão incompleto: o cão aparece para corrigir e não deixa enviar', async () => {
    const user = userEvent.setup();
    const draft = { ...emptyDraft(), tutor: { ...emptyDraft().tutor, name: 'Ana', phone: '(61) 99876-5432' }, dogs: [{ ...emptyDog(), name: 'Bolt', breed: 'SRD' }] };
    saveDraft('demo-aberto', draft);
    render(<App api={mockApi({ latencyMs: 0 })} search="?c=demo-aberto" />);
    await user.click(await screen.findByRole('button', { name: 'Continuar · cães' }));
    await user.click(screen.getByRole('button', { name: 'Continuar · revisar e enviar' }));
    // Abre o cão incompleto, com o foco no 1º campo que falta (a raça já estava).
    const birth = screen.getByLabelText('Nascimento *');
    expect(birth).toHaveFocus();
    expect(birth).toHaveAccessibleDescription(/Informe a data./);
    await user.click(screen.getByRole('button', { name: 'Voltar sem salvar' }));
    expect(screen.getByText('Tem campo para corrigir')).toBeInTheDocument();
  });
});

describe('datas de saúde com "Não sei / não usa" (08/12)', () => {
  it('sem a data e sem o "Não sei", pede um dos dois; com o "Não sei", a data não vai', () => {
    const dog = fullDog({ fleaTickLastDose: '', lastDeworming: '' });
    expect(validateDog(dog)).toEqual({
      dog_flea_tick_last_dose: 'Informe a data ou marque "Não sei / não usa".',
      dog_last_deworming: 'Informe a data ou marque "Não sei / não usa".',
    });
    const unknown = { ...dog, fleaTickNoDate: true, dewormingNoDate: true, fleaTickLastDose: '2026-01-01' };
    expect(validateDog(unknown)).toEqual({});
    expect(dogPayload(unknown)).not.toHaveProperty('dog_flea_tick_last_dose');
    expect(dogPayload(unknown)).not.toHaveProperty('dog_last_deworming');
  });

  it('na tela: marcar desabilita a data; o nascimento sugere a data aproximada', async () => {
    const user = userEvent.setup();
    await toDogsStep(user);
    await user.click(screen.getByRole('button', { name: /Adicionar cão/ }));
    expect(screen.getByLabelText('Nascimento *')).toHaveAccessibleDescription('Se não souber, use uma data aproximada.');
    await user.type(screen.getByLabelText('Nome do cão *'), 'Thor');
    await user.click(screen.getByLabelText('Não sei a data / não usa antipulgas'));
    await user.click(screen.getByLabelText('Não sei a data / nunca tomou'));
    expect(screen.getByLabelText('Última dose *')).toBeDisabled();
    expect(screen.getByLabelText('Última vermifugação *')).toBeDisabled();
    completeDog();
    await user.click(screen.getByRole('button', { name: 'Salvar cão' }));
    expect(screen.getByRole('heading', { name: 'Seus cães' })).toBeInTheDocument();
  });
});

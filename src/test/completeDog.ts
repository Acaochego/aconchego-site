import { fireEvent, screen, within } from '@testing-library/react';
import type { DogDraft } from '../domain/types';
import { emptyDog } from '../features/form/draft';

const VALUES: Record<string, string> = {
  dog_birth_date: '2022-05-10', dog_flea_tick_last_dose: '2026-10-01', dog_last_deworming: '2026-09-01',
  veterinarian_phone: '6133221100', veterinarian_name: 'Dra. Paula Lima', diet_meals_per_day: '2', dog_breed: 'SRD',
};

/**
 * Cão completo (08/12): preenche, no editor aberto, todo campo obrigatório que ficou vazio,
 * para os testes que não são sobre isso conseguirem salvar. Escolhas sem resposta ficam
 * com a última opção ("Não" nos sim/não, então a experiência em hotel não aparece).
 */
export function completeDog() {
  const form = screen.getByRole('button', { name: 'Salvar cão' }).closest('form')!;
  for (const group of within(form).queryAllByRole('group')) {
    const buttons = within(group).queryAllByRole('button');
    if (buttons.length > 0 && !buttons.some((b) => b.getAttribute('aria-pressed') === 'true')) fireEvent.click(buttons.at(-1)!);
  }
  for (const field of form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input.field__input, textarea.field__input')) {
    const label = form.querySelector(`label[for="${field.id}"]`)?.textContent ?? '';
    if (!label.endsWith('*') || field.value.trim() || field.id === 'dog_name') continue;
    fireEvent.change(field, { target: { value: VALUES[field.id] ?? 'Nenhuma' } });
  }
}

/** Um cão do rascunho com todos os campos obrigatórios respondidos (testes de regra). */
export function fullDog(patch: Partial<DogDraft> = {}): DogDraft {
  return {
    ...emptyDog(), name: 'Rex', breed: 'SRD', birthDate: '2022-05-10', sex: 'MALE', isNeutered: true, size: 'MEDIUM',
    energyLevel: 'MEDIUM', sociabilityDogs: 'Sim', sociabilityPeople: 'Sim', incidentHistory: 'Nenhuma', previouslyBoarded: false,
    sleepingSpot: 'Caminha', separationAnxiety: false, usesRepellentCollar: false, fleaTickProduct: 'Simparic',
    fleaTickLastDose: '2026-10-01', lastDeworming: '2026-09-01', healthConditions: 'Nenhuma', continuousMedication: 'Nenhum',
    veterinarianName: 'Dra. Paula Lima', veterinarianPhone: '(61) 3322-1100', dietType: 'DRY', dietBrand: 'Premier',
    dietMealsPerDay: '2', dietPortionPerMeal: '100 g', dietRestrictions: 'Nenhuma', dietAllowsTreats: true,
    ...patch,
  };
}

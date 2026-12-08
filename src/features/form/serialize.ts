import type { DogDraft, PhotoDraft, RegistrationDraft, TutorDraft } from '../../domain/types';
import { onlyDigits } from '../../validation/masks';
import type { RegistrationPayload } from '../../validation/payload';

/** '' ou só espaços → omitido (o contrato trata como ausente). */
export const text = (value: string): string | undefined => (value.trim() ? value.trim() : undefined);

/** Telefone e CPF vão só com os dígitos (a tela mostra com a máscara). */
const digits = (value: string): string | undefined => text(onlyDigits(value));

export function tutorPayload(tutor: TutorDraft) {
  return {
    tutor_name: tutor.name.trim(),
    tutor_phone: onlyDigits(tutor.phone),
    tutor_cpf: digits(tutor.cpf),
    tutor_address: text(tutor.address),
    emergency_contact_name: text(tutor.emergencyName),
    emergency_contact_phone: digits(tutor.emergencyPhone),
  };
}

/** Rascunho do formulário → payload do contrato. A ordem dos cães é a do array. */
export function toPayload(draft: RegistrationDraft, inviteCode: string): RegistrationPayload {
  return {
    invite_code: inviteCode,
    consent_accepted: draft.consentAccepted as true,
    ...tutorPayload(draft.tutor),
    dogs: draft.dogs.map(dogPayload) as RegistrationPayload['dogs'],
  };
}

/** Sim/não sem resposta (null) fica fora do payload: não é "não". */
const yesNo = (value: boolean | null): boolean | undefined => (value === null ? undefined : value);

/** "2" → 2; vazio → ausente; texto que não é número segue como texto (o schema dá invalid_number). */
const integer = (value: string): number | string | undefined => {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return /^\d+$/.test(trimmed) ? Number(trimmed) : trimmed;
};

/**
 * As fotos que vão no envio, na ordem de `files[]`: a do cão primeiro, depois as do
 * cartão. Só as que já subiram (com chave). O índice aqui é o `j` de dogs[i].files[j].
 */
export function sentPhotos(dog: DogDraft): PhotoDraft[] {
  const uploaded = dog.photos.filter((photo) => photo.storageKey && photo.mimeType);
  return [...uploaded.filter((p) => p.fileType === 'DOG_PHOTO'), ...uploaded.filter((p) => p.fileType === 'VACCINATION_CARD')];
}

/** Um cão do rascunho → item de `dogs[]`. Sem `position` e sem o id local. */
export function dogPayload(dog: DogDraft) {
  const out: Record<string, unknown> = {
    dog_name: dog.name.trim(),
    dog_breed: text(dog.breed),
    dog_birth_date: text(dog.birthDate),
    dog_sex: dog.sex ?? undefined,
    dog_is_neutered: yesNo(dog.isNeutered),
    dog_size: dog.size ?? undefined,
    dog_energy_level: dog.energyLevel ?? undefined,
    dog_sociability_dogs: text(dog.sociabilityDogs),
    dog_sociability_people: text(dog.sociabilityPeople),
    dog_incident_history: text(dog.incidentHistory),
    dog_previously_boarded: yesNo(dog.previouslyBoarded),
    // Só vai com "Sim": se o tutor trocar para "Não", o texto escondido não é enviado.
    dog_boarding_experience: dog.previouslyBoarded === true ? text(dog.boardingExperience) : undefined,
    dog_sleeping_spot: text(dog.sleepingSpot),
    dog_separation_anxiety: yesNo(dog.separationAnxiety),
    dog_uses_repellent_collar: yesNo(dog.usesRepellentCollar),
    dog_flea_tick_product: text(dog.fleaTickProduct),
    // "Não sei / não usa" marcado: a data não vai, mesmo que tenha ficado alguma.
    dog_flea_tick_last_dose: dog.fleaTickNoDate ? undefined : text(dog.fleaTickLastDose),
    dog_last_deworming: dog.dewormingNoDate ? undefined : text(dog.lastDeworming),
    dog_health_conditions: text(dog.healthConditions),
    dog_continuous_medication: text(dog.continuousMedication),
    veterinarian_name: text(dog.veterinarianName),
    veterinarian_phone: digits(dog.veterinarianPhone),
    diet_type: dog.dietType ?? undefined,
    diet_brand: text(dog.dietBrand),
    diet_meals_per_day: integer(dog.dietMealsPerDay),
    diet_portion_per_meal: text(dog.dietPortionPerMeal),
    diet_restrictions: text(dog.dietRestrictions),
    diet_allows_treats: yesNo(dog.dietAllowsTreats),
    // Cão sem fotos vai sem `files` (D73).
    files: sentPhotos(dog).length > 0
      ? sentPhotos(dog).map((photo) => ({
        storage_key: photo.storageKey,
        original_name: photo.originalName.slice(0, 255) || 'foto',
        mime_type: photo.mimeType,
        file_type: photo.fileType,
      }))
      : undefined,
  };
  return Object.fromEntries(Object.entries(out).filter(([, value]) => value !== undefined));
}

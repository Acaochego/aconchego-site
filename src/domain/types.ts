// Modelo de domínio do formulário (camelCase). O DTO (snake_case, igual ao JSON da
// função) só aparece em src/adapters e no serializador.

/** Estado do link de convite (D72). `revoked` chega como `invalid`. */
export type InviteState = 'open' | 'used' | 'expired' | 'invalid';

export type InviteCheck =
  | { state: 'open'; expiresAt: string | null }
  | { state: Exclude<InviteState, 'open'> };

/** Erro no formato do contrato ({ code, message, hint }), já traduzido pelo adapter. */
export type ContractError = {
  code: string;
  /** Código do contrato: invite_used, invalid_phone, required_field… */
  message: string;
  /** Campo no formato do payload: tutor_phone, dogs[1].dog_name… */
  hint: string | null;
};

export type DogSex = 'MALE' | 'FEMALE';
export type DogSize = 'SMALL' | 'MEDIUM' | 'LARGE';
export type EnergyLevel = 'LOW' | 'MEDIUM' | 'HIGH';
export type DietType = 'DRY' | 'WET' | 'NATURAL' | 'MIXED';

/** Resposta sim/não que pode não ter sido respondida (null ≠ false). */
export type YesNo = boolean | null;

export type TutorDraft = {
  name: string;
  phone: string;
  cpf: string;
  address: string;
  emergencyName: string;
  emergencyPhone: string;
};

export type DogDraft = {
  /** Identificador local estável (não vai no payload; o banco gera os ids). */
  localId: string;
  name: string;
  breed: string;
  birthDate: string; // AAAA-MM-DD ou ''
  sex: DogSex | null;
  isNeutered: YesNo;
  size: DogSize | null;
  energyLevel: EnergyLevel | null;
  sociabilityDogs: string;
  sociabilityPeople: string;
  incidentHistory: string;
  previouslyBoarded: YesNo;
  boardingExperience: string;
  sleepingSpot: string;
  separationAnxiety: YesNo;
  usesRepellentCollar: YesNo;
  fleaTickProduct: string;
  fleaTickLastDose: string;
  lastDeworming: string;
  healthConditions: string;
  continuousMedication: string;
  veterinarianName: string;
  veterinarianPhone: string;
  dietType: DietType | null;
  dietBrand: string;
  dietMealsPerDay: string;
  dietPortionPerMeal: string;
  dietRestrictions: string;
  dietAllowsTreats: YesNo;
};

export type RegistrationDraft = {
  tutor: TutorDraft;
  dogs: DogDraft[];
  consentAccepted: boolean;
};

export type SubmitResult = { requestId: string; dogs: Array<{ position: number; requestDogId: string }> };

export const MAX_DOGS = 10;

// Modelo de domínio do formulário (camelCase). O DTO (snake_case, igual ao JSON da
// função) só aparece em src/adapters e no serializador.

/** Estado do link de convite (D72). `revoked` chega como `invalid`. */
export type InviteState = 'open' | 'used' | 'expired' | 'invalid';

export type InviteCheck =
  | { state: 'open'; expiresAt: string | null }
  | { state: Exclude<InviteState, 'open'> };

/** Estado do link público. `invalid`: não existe, foi trocado ou excluído. `limit`: 100 cadastros no dia. */
export type PublicLinkState = 'open' | 'paused' | 'limit' | 'invalid';

/** Começar um cadastro pelo link público: o convite automático (24 h), ou por que não deu. */
export type PublicStart = { state: 'open'; inviteCode: string } | { state: Exclude<PublicLinkState, 'open'> };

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
  /** Fotos opcionais (D73): até 1 de perfil e até 5 do cartão de vacina. */
  photos: PhotoDraft[];
};

export type RegistrationDraft = {
  tutor: TutorDraft;
  dogs: DogDraft[];
  consentAccepted: boolean;
};

export type SubmitResult = { requestId: string; dogs: Array<{ position: number; requestDogId: string }> };

export const MAX_DOGS = 10;

/** Foto de perfil (vira a principal na aprovação) ou do cartão de vacina (nunca é a principal). */
export type PhotoType = 'DOG_PHOTO' | 'VACCINATION_CARD';

/**
 * Uma foto do cão no rascunho. A chave no R2 só existe depois do envio da foto; o
 * estado do envio (enviando, falhou…) fica fora do rascunho, no controle das fotos.
 */
export type PhotoDraft = {
  localId: string;
  fileType: PhotoType;
  /** Nome do arquivo escolhido (vai como original_name, até 255). */
  originalName: string;
  /** Preenchidos quando a foto subiu: a chave pending/{link}/{uuid}.{ext} e o tipo enviado. */
  storageKey: string | null;
  mimeType: string | null;
};

export const MAX_DOG_PHOTOS = 1;
export const MAX_CARD_PHOTOS = 5;
/** Limite do contrato depois da preparação (file_too_large). */
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

/** O que a função r2-upload-url devolve, já sem o formato do DTO. */
export type UploadedPhoto = { storageKey: string; mimeType: string };

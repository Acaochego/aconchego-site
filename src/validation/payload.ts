import { z } from 'zod';
import { normalizeCpf } from './cpf';
import { isNotFuture, isValidIsoDate } from './dates';
import { normalizePhone } from './phone';

// O payload de submit_registration (DTO, snake_case), espelho de docs/contracts/fields.md.
// Cada erro sai com o código do contrato (message) e o caminho no formato do hint do
// banco (tutor_phone, dogs[1].dog_name), para o site e o banco apontarem o mesmo campo.

/**
 * Limite de caracteres de cada campo de texto, pelo nome no payload (fields.md). Uma fonte
 * só: o schema usa estes números e os campos da tela param de aceitar texto neles.
 */
export const LIMITS = {
  tutor_name: 150, tutor_address: 300, emergency_contact_name: 150,
  dog_name: 120, dog_breed: 120, dog_sociability_dogs: 1000, dog_sociability_people: 1000,
  dog_incident_history: 1000, dog_boarding_experience: 1000, dog_sleeping_spot: 1000,
  dog_flea_tick_product: 150, dog_health_conditions: 1000, dog_continuous_medication: 500,
  veterinarian_name: 150, diet_brand: 150, diet_portion_per_meal: 80, diet_restrictions: 1000,
  /** Refeições por dia: 1 a 10. */
  diet_meals_per_day: 2,
} as const;

const required = (max: number) =>
  z.string({ error: 'required_field' }).trim().min(1, { error: 'required_field' }).max(max, { error: 'field_too_long' });

/** Texto opcional: omitido, null ou vazio = ausente. */
export const optionalText = (max: number) =>
  z.string({ error: 'invalid_option' }).trim().max(max, { error: 'field_too_long' }).nullish();

const phone = z
  .string({ error: 'required_field' })
  .refine((value) => value.trim().length > 0, { error: 'required_field' })
  .refine((value) => value.trim().length === 0 || normalizePhone(value) !== null, { error: 'invalid_phone' });

const optionalPhone = z
  .string({ error: 'invalid_phone' })
  .refine((value) => value.trim().length === 0 || normalizePhone(value) !== null, { error: 'invalid_phone' })
  .nullish();

const blank = (value: string | null | undefined) => !value || value.trim().length === 0;

/** Os campos do tutor e da solicitação (WEB02). */
export const tutorShape = {
  invite_code: z.string({ error: 'invite_invalid' }).min(1, { error: 'invite_invalid' }),
  consent_accepted: z.literal(true, { error: 'consent_required' }),
  tutor_name: required(LIMITS.tutor_name),
  tutor_phone: phone,
  tutor_cpf: z
    .string({ error: 'invalid_cpf' })
    .refine((value) => normalizeCpf(value) !== undefined, { error: 'invalid_cpf' })
    .nullish(),
  tutor_address: optionalText(LIMITS.tutor_address),
  emergency_contact_name: optionalText(LIMITS.emergency_contact_name),
  emergency_contact_phone: optionalPhone,
  form_version: z.number({ error: 'invalid_number' }).int({ error: 'invalid_number' }).min(1, { error: 'invalid_number' }).optional(),
};

/** Contato de emergência: tudo ou nada (fields.md ¹). Falta um → required_field no que falta. */
export function emergencyAllOrNothing(data: { emergency_contact_name?: string | null; emergency_contact_phone?: string | null }, ctx: z.RefinementCtx) {
  const hasName = !blank(data.emergency_contact_name);
  const hasPhone = !blank(data.emergency_contact_phone);
  if (hasName && !hasPhone) ctx.addIssue({ code: 'custom', message: 'required_field', path: ['emergency_contact_phone'] });
  if (hasPhone && !hasName) ctx.addIssue({ code: 'custom', message: 'required_field', path: ['emergency_contact_name'] });
}

/** Só a parte do tutor (a etapa 1 valida antes de seguir para os cães). */
export const tutorSchema = z.strictObject({ ...tutorShape, consent_accepted: z.boolean().optional() }).superRefine(emergencyAllOrNothing);

// ---------------------------------------------------------------------------
// Cão (WEB03): fields.md › Cão. Sem `position`: o banco usa a ordem do array.
// ---------------------------------------------------------------------------
// Campos obrigatórios do cão (08/12): identificação, coleira, saúde (menos antipulgas,
// vermífugo e veterinário), restrições, petiscos e comportamento (menos a ansiedade).
// Sem resposta (ausente ou null) → required_field; resposta de tipo errado → o código do tipo.
const missingOr = (code: string) => (issue: { input?: unknown }) =>
  issue.input === undefined || issue.input === null ? 'required_field' : code;
const yesNo = z.boolean({ error: missingOr('invalid_boolean') });
const optionalYesNo = z.boolean({ error: 'invalid_boolean' }).nullish();
const option = <T extends readonly [string, ...string[]]>(values: T) => z.enum(values, { error: missingOr('invalid_option') });
const optionalOption = <T extends readonly [string, ...string[]]>(values: T) => z.enum(values, { error: 'invalid_option' }).nullish();
const pastDate = z
  .string({ error: missingOr('invalid_date') })
  .refine(isValidIsoDate, { error: 'invalid_date' })
  .refine((value) => !isValidIsoDate(value) || isNotFuture(value), { error: 'invalid_date' });
/** Datas de saúde: opcionais (o tutor pode não saber). */
const optionalPastDate = pastDate.nullish();

const MIME_EXTENSIONS: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic' };
const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const PENDING_KEY = new RegExp(`^pending/${UUID}/${UUID}\\.(jpg|png|webp|heic)$`);

/** Uma foto que já subiu para o R2 (WEB06): chave do link, nome, tipo e qual foto é. */
const fileSchema = z
  .strictObject({
    storage_key: z.string({ error: 'required_field' }).regex(PENDING_KEY, { error: 'invalid_storage_key' }),
    original_name: required(255),
    mime_type: z.string({ error: 'invalid_mime_type' }),
    file_type: z.enum(['DOG_PHOTO', 'VACCINATION_CARD'], { error: 'invalid_option' }),
  })
  .superRefine((file, ctx) => {
    const extension = MIME_EXTENSIONS[file.mime_type];
    if (!extension || !file.storage_key.endsWith(`.${extension}`)) {
      ctx.addIssue({ code: 'custom', message: 'invalid_mime_type', path: ['mime_type'] });
    }
  });

export const dogSchema = z
  .strictObject({
    dog_name: required(LIMITS.dog_name),
    dog_breed: required(LIMITS.dog_breed),
    dog_birth_date: pastDate,
    dog_sex: option(['MALE', 'FEMALE'] as const),
    dog_is_neutered: yesNo,
    dog_size: option(['SMALL', 'MEDIUM', 'LARGE'] as const),
    dog_energy_level: option(['LOW', 'MEDIUM', 'HIGH'] as const),
    dog_sociability_dogs: required(LIMITS.dog_sociability_dogs),
    dog_sociability_people: required(LIMITS.dog_sociability_people),
    dog_incident_history: required(LIMITS.dog_incident_history),
    dog_previously_boarded: yesNo,
    dog_boarding_experience: optionalText(LIMITS.dog_boarding_experience),
    dog_sleeping_spot: required(LIMITS.dog_sleeping_spot),
    dog_separation_anxiety: optionalYesNo,
    dog_uses_repellent_collar: yesNo,
    dog_flea_tick_product: optionalText(LIMITS.dog_flea_tick_product),
    dog_flea_tick_last_dose: optionalPastDate,
    dog_last_deworming: optionalPastDate,
    dog_health_conditions: required(LIMITS.dog_health_conditions),
    dog_continuous_medication: required(LIMITS.dog_continuous_medication),
    veterinarian_name: optionalText(LIMITS.veterinarian_name),
    veterinarian_phone: optionalPhone,
    diet_type: optionalOption(['DRY', 'WET', 'NATURAL', 'MIXED'] as const),
    diet_brand: optionalText(LIMITS.diet_brand),
    diet_meals_per_day: z
      .number({ error: 'invalid_number' }).int({ error: 'invalid_number' }).min(1, { error: 'invalid_number' }).max(10, { error: 'invalid_number' })
      .nullish(),
    diet_portion_per_meal: optionalText(LIMITS.diet_portion_per_meal),
    diet_restrictions: required(LIMITS.diet_restrictions),
    diet_allows_treats: yesNo,
    files: z.array(fileSchema).nullish(),
  })
  .superRefine((dog, ctx) => {
    // "Como foi a experiência" só é obrigatória quando o cão já se hospedou.
    if (dog.dog_previously_boarded === true && blank(dog.dog_boarding_experience)) {
      ctx.addIssue({ code: 'custom', message: 'required_field', path: ['dog_boarding_experience'] });
    }
    // Telefone do veterinário sem nome → required_field no nome (fields.md ²).
    if (!blank(dog.veterinarian_phone) && blank(dog.veterinarian_name)) {
      ctx.addIssue({ code: 'custom', message: 'required_field', path: ['veterinarian_name'] });
    }
    // Até 1 foto do cão e até 5 do cartão de vacina (D73): o erro aponta a que passou.
    const seen = { DOG_PHOTO: 0, VACCINATION_CARD: 0 };
    (dog.files ?? []).forEach((file, index) => {
      seen[file.file_type] += 1;
      const limit = file.file_type === 'DOG_PHOTO' ? 1 : 5;
      if (seen[file.file_type] === limit + 1) {
        ctx.addIssue({ code: 'custom', message: 'too_many_files', path: ['files', index, 'file_type'] });
      }
    });
  });

export const dogsSchema = z
  .array(dogSchema, { error: 'dogs_required' })
  .min(1, { error: 'dogs_required' })
  .max(10, { error: 'field_too_long' });

/** A mesma foto duas vezes no envio (P-13): o erro aponta a repetida. */
function filesOnce(data: { dogs?: Array<{ files?: Array<{ storage_key: string }> | null }> }, ctx: z.RefinementCtx) {
  const keys = new Set<string>();
  (data.dogs ?? []).forEach((dog, i) =>
    (dog.files ?? []).forEach((file, j) => {
      if (keys.has(file.storage_key)) {
        ctx.addIssue({ code: 'custom', message: 'file_already_registered', path: ['dogs', i, 'files', j, 'storage_key'] });
      }
      keys.add(file.storage_key);
    }),
  );
}

export const payloadSchema = z
  .strictObject({ ...tutorShape, dogs: dogsSchema })
  .superRefine(emergencyAllOrNothing)
  .superRefine(filesOnce);

export type RegistrationPayload = z.input<typeof payloadSchema>;

export type PayloadIssue = { message: string; hint: string };

/** ['dogs', 1, 'dog_name'] → 'dogs[1].dog_name' (o formato do hint do banco). */
export function hintOf(path: ReadonlyArray<PropertyKey>): string {
  return path.reduce<string>((out, part) => (typeof part === 'number' ? `${out}[${part}]` : out ? `${out}.${String(part)}` : String(part)), '');
}

/** Erros por campo (hint → mensagem para o tutor), com o limite quando o texto passa. */
export function fieldErrorsOf(error: z.ZodError, messageFor: (code: string, hint: string, max?: number) => string): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    const hint = hintOf(issue.path);
    const max = 'maximum' in issue ? Number(issue.maximum) : undefined;
    errors[hint] ??= messageFor(issue.message, hint, max);
  }
  return errors;
}

export function issuesOf(error: z.ZodError): PayloadIssue[] {
  return error.issues.map((issue) => ({ message: issue.message, hint: hintOf(issue.path) }));
}

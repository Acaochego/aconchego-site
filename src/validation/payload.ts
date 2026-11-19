import { z } from 'zod';
import { normalizeCpf } from './cpf';
import { normalizePhone } from './phone';

// O payload de submit_registration (DTO, snake_case), espelho de docs/contracts/fields.md.
// Cada erro sai com o código do contrato (message) e o caminho no formato do hint do
// banco (tutor_phone, dogs[1].dog_name), para o site e o banco apontarem o mesmo campo.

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
  tutor_name: required(150),
  tutor_phone: phone,
  tutor_cpf: z
    .string({ error: 'invalid_cpf' })
    .refine((value) => normalizeCpf(value) !== undefined, { error: 'invalid_cpf' })
    .nullish(),
  tutor_address: optionalText(300),
  emergency_contact_name: optionalText(150),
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

/** Cães: o schema de cada cão entra na WEB03. */
export const dogsSchema = z
  .array(z.record(z.string(), z.unknown()), { error: 'dogs_required' })
  .min(1, { error: 'dogs_required' })
  .max(10, { error: 'field_too_long' });

export const payloadSchema = z.strictObject({ ...tutorShape, dogs: dogsSchema }).superRefine(emergencyAllOrNothing);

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

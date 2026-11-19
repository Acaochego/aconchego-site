import type { RegistrationDraft, TutorDraft } from '../../domain/types';
import type { RegistrationPayload } from '../../validation/payload';

/** '' ou só espaços → omitido (o contrato trata como ausente). */
export const text = (value: string): string | undefined => (value.trim() ? value.trim() : undefined);

export function tutorPayload(tutor: TutorDraft) {
  return {
    tutor_name: tutor.name.trim(),
    tutor_phone: tutor.phone.trim(),
    tutor_cpf: text(tutor.cpf),
    tutor_address: text(tutor.address),
    emergency_contact_name: text(tutor.emergencyName),
    emergency_contact_phone: text(tutor.emergencyPhone),
  };
}

/** Rascunho do formulário → payload do contrato. Os cães entram na WEB03. */
export function toPayload(draft: RegistrationDraft, inviteCode: string): RegistrationPayload {
  return {
    invite_code: inviteCode,
    consent_accepted: draft.consentAccepted as true,
    ...tutorPayload(draft.tutor),
    dogs: [],
  };
}

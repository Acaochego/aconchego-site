// O payload de submit_registration (DTO, snake_case), espelho de fields.md.
// O schema Zod completo entra na WEB02 (tutor) e na WEB03 (cães).
export type RegistrationPayload = Record<string, unknown> & { invite_code: string };

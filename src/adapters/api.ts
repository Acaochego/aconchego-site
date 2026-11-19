import type { InviteCheck, SubmitResult } from '../domain/types';
import type { RegistrationPayload } from '../validation/payload';

/**
 * O que o formulário precisa do servidor. As telas só conhecem esta interface;
 * a implementação real fica em src/adapters/supabase e a simulada em mock.ts.
 * Erros chegam como ContractError (lançado), nunca como resposta do SDK.
 */
export interface RegistrationApi {
  /** Confere o link ao abrir o formulário (função registration-invite). */
  checkInvite(code: string): Promise<InviteCheck>;
  /** Envia o formulário (função submit-registration). Envio real na WEB05. */
  submit(payload: RegistrationPayload): Promise<SubmitResult>;
}

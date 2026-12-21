import type { InviteCheck, PublicLinkState, PublicStart, SubmitResult, UploadedPhoto } from '../domain/types';
import type { RegistrationPayload } from '../validation/payload';

/**
 * O que o formulário precisa do servidor. As telas só conhecem esta interface;
 * a implementação real fica em src/adapters/supabase e a simulada em mock.ts.
 * Erros chegam como ContractError (lançado), nunca como resposta do SDK.
 */
export interface RegistrationApi {
  /** Confere o link ao abrir o formulário (função registration-invite). */
  checkInvite(code: string): Promise<InviteCheck>;
  /** Confere o link público ao abrir (função public-link, check). Não cria nada. */
  checkPublicLink(code: string): Promise<PublicLinkState>;
  /** Começa um cadastro pelo link público (public-link, start): dali em diante, o convite é usado como os outros. */
  startPublic(code: string): Promise<PublicStart>;
  /** Envia o formulário (função submit-registration). */
  submit(payload: RegistrationPayload): Promise<SubmitResult>;
  /**
   * Sobe uma foto já preparada (WEB06): pede o link assinado (r2-upload-url, 10 min) e faz
   * o PUT no R2. Cada chamada pede um link novo, então "tentar de novo" nunca usa um vencido.
   */
  uploadPhoto(inviteCode: string, photo: Blob, mimeType: string): Promise<UploadedPhoto>;
}

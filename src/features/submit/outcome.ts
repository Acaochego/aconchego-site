import { ContractFailure } from '../../adapters/errors';
import type { InviteState } from '../../domain/types';

/** O que fazer com um erro do envio: tela do link ou aviso na revisão (WEB05 amplia). */
export type SubmitFailure =
  | { kind: 'link'; state: Exclude<InviteState, 'open'> }
  | { kind: 'notice'; title: string; detail: string };

const LINK: Record<string, Exclude<InviteState, 'open'>> = { invite_invalid: 'invalid', invite_used: 'used', invite_expired: 'expired' };

export function submitFailureOf(error: unknown): SubmitFailure {
  const message = error instanceof ContractFailure ? error.error.message : null;
  if (message && LINK[message]) return { kind: 'link', state: LINK[message] };
  return {
    kind: 'notice',
    title: 'Não conseguimos enviar agora.',
    detail: 'Seus dados continuam aqui. Confira a internet e toque em Enviar cadastro de novo.',
  };
}

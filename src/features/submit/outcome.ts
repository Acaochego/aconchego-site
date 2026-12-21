import { ContractFailure } from '../../adapters/errors';
import type { InviteState } from '../../domain/types';
import { messageFor } from '../../validation/messages';

/**
 * O que fazer com um erro do envio (registration.md › Códigos). O texto do servidor
 * nunca aparece: só a mensagem do código, e erro desconhecido vira um aviso genérico.
 */
export type SubmitFailure =
  /** Link fechado: tela do link (W01), nunca o formulário. */
  | { kind: 'link'; state: Exclude<InviteState, 'open'> }
  /** Campo do tutor: volta para a etapa 1 com o erro no campo. */
  | { kind: 'tutor'; field: string; message: string }
  /** Campo de um cão: abre o editor dele com o erro no campo. */
  | { kind: 'dog'; dogIndex: number; field: string; message: string }
  /** Uma foto de um cão (dogs[i].files[j]): volta para a foto (WEB06). */
  | { kind: 'photo'; dogIndex: number; fileIndex: number; code: string; message: string }
  /** Quantidade de cães: volta para a lista. */
  | { kind: 'dogs'; message: string }
  /** O aceite (não deveria acontecer: o site confere antes). */
  | { kind: 'consent'; message: string }
  /** Sem campo: aviso na revisão, com os dados preservados. */
  | { kind: 'notice'; title: string; detail: string; whatsApp?: boolean };

const LINK: Record<string, Exclude<InviteState, 'open'>> = { invite_invalid: 'invalid', invite_used: 'used', invite_expired: 'expired' };

const UNCERTAIN = {
  kind: 'notice',
  title: 'Não sabemos se o cadastro chegou.',
  detail: 'A conexão caiu durante o envio. Confira a internet e toque em Enviar cadastro de novo: se ele já tiver chegado, avisamos você.',
} as const;

/** Limites do link público (registration.md › Link público). */
const PUBLIC_LIMIT = {
  kind: 'notice',
  title: 'Limite de hoje atingido',
  detail: 'O hotel já recebeu todos os cadastros de hoje por este link. Seus dados continuam nesta página: não a feche e tente de novo amanhã, ou fale com a equipe pelo WhatsApp.',
  whatsApp: true,
} as const;

const TOO_MANY = {
  kind: 'notice',
  title: 'Muitos cadastros enviados.',
  detail: 'Seus dados continuam aqui. Aguarde alguns minutos e toque em Enviar cadastro de novo.',
} as const;

export const GENERIC = {
  kind: 'notice',
  title: 'Não conseguimos enviar agora.',
  detail: 'Seus dados continuam aqui. Confira a internet e toque em Enviar cadastro de novo.',
} as const;

export function submitFailureOf(error: unknown): SubmitFailure {
  if (!(error instanceof ContractFailure)) return GENERIC;
  const { message: code, hint } = error.error;
  if (LINK[code]) return { kind: 'link', state: LINK[code] };
  if (code === 'network_uncertain') return UNCERTAIN;
  if (code === 'public_link_limit') return PUBLIC_LIMIT;
  if (code === 'rate_limited') return TOO_MANY;
  if (code === 'consent_required') return { kind: 'consent', message: messageFor(code, 'consent_accepted') };
  if (!hint) return GENERIC;

  const file = /^dogs\[(\d+)\]\.files\[(\d+)\]\.(\w+)$/.exec(hint);
  if (file) return { kind: 'photo', dogIndex: Number(file[1]), fileIndex: Number(file[2]), code, message: messageFor(code, file[3]!) };
  const dog = /^dogs\[(\d+)\]\.(\w+)$/.exec(hint);
  if (dog) return { kind: 'dog', dogIndex: Number(dog[1]), field: dog[2]!, message: messageFor(code, hint) };
  if (hint === 'dogs') return { kind: 'dogs', message: messageFor(code, hint) };
  if (/^(tutor_|emergency_contact_)\w+$/.test(hint)) return { kind: 'tutor', field: hint, message: messageFor(code, hint) };
  return GENERIC;
}

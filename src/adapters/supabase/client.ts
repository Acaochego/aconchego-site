import type { InviteCheck, SubmitResult } from '../../domain/types';
import type { RegistrationApi } from '../api';
import { ContractFailure, contractErrorOf } from '../errors';
import type { RegistrationPayload } from '../../validation/payload';

/**
 * Edge Functions do Supabase, só com a chave PUBLICÁVEL (o site nunca tem secret key,
 * e o tutor não lê nenhuma tabela: RN07). DTOs ficam aqui dentro.
 */
export function supabaseApi(url: string, publishableKey: string, fetchImpl: typeof fetch = fetch): RegistrationApi {
  const call = async (fn: string, body: unknown): Promise<Response> => {
    try {
      return await fetchImpl(`${url}/functions/v1/${fn}`, {
        method: 'POST',
        headers: { apikey: publishableKey, Authorization: `Bearer ${publishableKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    } catch {
      throw new ContractFailure({ code: 'network', message: 'network', hint: null });
    }
  };

  return {
    async checkInvite(code) {
      const res = await call('registration-invite', { invite_code: code });
      if (res.ok) {
        const body = (await res.json()) as { status: 'open'; expires_at: string | null };
        return { state: 'open', expiresAt: body.expires_at } satisfies InviteCheck;
      }
      const error = await contractErrorOf(res);
      const state = ({ invite_used: 'used', invite_expired: 'expired', invite_invalid: 'invalid' } as const)[
        error.message as 'invite_used' | 'invite_expired' | 'invite_invalid'
      ];
      if (state) return { state };
      throw new ContractFailure(error);
    },
    async submit(_payload: RegistrationPayload): Promise<SubmitResult> {
      // WEB05: envio real (submit-registration) e erros por campo.
      throw new ContractFailure({ code: 'not_implemented', message: 'not_implemented', hint: null });
    },
  };
}

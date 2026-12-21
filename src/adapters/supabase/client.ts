import type { InviteCheck, PublicLinkState, PublicStart, SubmitResult, UploadedPhoto } from '../../domain/types';
import type { RegistrationApi } from '../api';
import { ContractFailure, contractErrorOf } from '../errors';
import type { RegistrationPayload } from '../../validation/payload';

/** Resposta de submit-registration (registration.md › Saída). */
type SubmitResponseDto = { request_id: string; dogs: Array<{ position: number; request_dog_id: string }> };

/** Resposta de r2-upload-url (registration.md › Upload de fotos). */
type UploadUrlDto = { storage_key: string; upload_url: string; expires_in: number; headers: Record<string, string> };

/** Erros da public-link que são um estado do link (registration.md › Link público). */
const PUBLIC_STATE: Record<string, Exclude<PublicLinkState, 'open'>> = {
  public_link_invalid: 'invalid', public_link_paused: 'paused', public_link_limit: 'limit',
};

/**
 * Edge Functions do Supabase, só com a chave PUBLICÁVEL (o site nunca tem secret key,
 * e o tutor não lê nenhuma tabela: RN07). DTOs ficam aqui dentro.
 */
export function supabaseApi(
  url: string,
  publishableKey: string,
  fetchImpl: typeof fetch = fetch,
  options: { submitTimeoutMs?: number } = {},
): RegistrationApi {
  /**
   * Sem resposta (rede caiu ou passou do tempo): `network`. No envio, isso vira
   * `network_uncertain`, porque o cadastro pode ter chegado mesmo assim.
   */
  const call = async (fn: string, body: unknown, timeoutMs?: number): Promise<Response> => {
    const controller = new AbortController();
    const timer = timeoutMs ? setTimeout(() => controller.abort(), timeoutMs) : undefined;
    try {
      return await fetchImpl(`${url}/functions/v1/${fn}`, {
        method: 'POST',
        headers: { apikey: publishableKey, Authorization: `Bearer ${publishableKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } catch {
      throw new ContractFailure({ code: 'network', message: 'network', hint: null });
    } finally {
      clearTimeout(timer);
    }
  };

  /** Chama a public-link: a resposta, ou o estado em que o link está fechado. */
  const callPublicLink = async (action: 'check' | 'start', code: string): Promise<Response | Exclude<PublicLinkState, 'open'>> => {
    const res = await call('public-link', { action, public_code: code });
    if (res.ok) return res;
    const error = await contractErrorOf(res);
    const state = PUBLIC_STATE[error.message];
    if (state) return state;
    throw new ContractFailure(error);
  };

  return {
    async checkPublicLink(code): Promise<PublicLinkState> {
      const res = await callPublicLink('check', code);
      return typeof res === 'string' ? res : 'open';
    },
    async startPublic(code): Promise<PublicStart> {
      const res = await callPublicLink('start', code);
      if (typeof res === 'string') return { state: res };
      const body = (await res.json()) as { invite_code: string };
      return { state: 'open', inviteCode: body.invite_code };
    },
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
    async submit(payload: RegistrationPayload): Promise<SubmitResult> {
      let res: Response;
      try {
        res = await call('submit-registration', payload, options.submitTimeoutMs ?? 45_000);
      } catch {
        // A função pode ter gravado antes de a resposta se perder: nunca reenviar sozinho.
        throw new ContractFailure({ code: 'network', message: 'network_uncertain', hint: null });
      }
      if (!res.ok) throw new ContractFailure(await contractErrorOf(res));
      const body = (await res.json()) as SubmitResponseDto;
      return {
        requestId: body.request_id,
        dogs: body.dogs.map((dog) => ({ position: dog.position, requestDogId: dog.request_dog_id })),
      };
    },
    async uploadPhoto(inviteCode: string, photo: Blob, mimeType: string): Promise<UploadedPhoto> {
      const res = await call('r2-upload-url', { scope: 'registration', invite_code: inviteCode, mime_type: mimeType, size_bytes: photo.size }, 30_000);
      if (!res.ok) throw new ContractFailure(await contractErrorOf(res));
      const link = (await res.json()) as UploadUrlDto;
      // Content-Length vai sozinho (o tamanho do Blob) e precisa bater com o assinado.
      const headers = Object.fromEntries(Object.entries(link.headers ?? {}).filter(([name]) => name.toLowerCase() !== 'content-length'));
      let put: Response;
      try {
        put = await fetchImpl(link.upload_url, { method: 'PUT', body: photo, headers });
      } catch {
        throw new ContractFailure({ code: 'network', message: 'upload_failed', hint: null });
      }
      if (!put.ok) throw new ContractFailure({ code: String(put.status), message: 'upload_failed', hint: null });
      return { storageKey: link.storage_key, mimeType };
    },
  };
}

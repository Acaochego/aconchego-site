import invites from '../../fixtures/registration/invites.json';
import oneDogResponse from '../../fixtures/registration/submit/one-dog.response.json';
import type { InviteCheck, InviteState, PublicLinkState, PublicStart, SubmitResult, UploadedPhoto } from '../domain/types';
import type { RegistrationApi } from './api';
import { ContractFailure } from './errors';

/**
 * Modo demonstração: sem rede. Os links de exemplo saem das fixtures do contrato
 * (invites.json) e mais quatro fáceis de digitar: demo-aberto, demo-usado,
 * demo-expirado e demo-cancelado. Qualquer outro código é inválido.
 * Links públicos (?p=): demo-publico, demo-pausado e demo-limite.
 */
const DEMO: Record<string, InviteState> = {
  'demo-aberto': 'open',
  'demo-usado': 'used',
  'demo-expirado': 'expired',
  'demo-cancelado': 'invalid',
};

const DEMO_PUBLIC: Record<string, PublicLinkState> = {
  'demo-publico': 'open',
  'demo-pausado': 'paused',
  'demo-limite': 'limit',
};
/** Convites que a demonstração cria ao começar pelo link público. */
const DEMO_STARTED = 'demo-cadastro-';

function stateOf(code: string): InviteState {
  if (code.startsWith(DEMO_STARTED)) return 'open';
  if (DEMO[code]) return DEMO[code];
  const fixture = invites.invites.find((invite) => invite.code === code);
  if (!fixture) return 'invalid';
  return ({ open: 'open', used: 'used', expired: 'expired', revoked: 'invalid' } as Record<string, InviteState>)[fixture.state] ?? 'invalid';
}

/** `failNext`: o próximo envio falha com este código (ou com o erro inteiro, para apontar um campo). */
type MockFailure = string | { message: string; hint: string | null };

const EXTENSION: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic' };
/** Pasta do link de demonstração no R2 simulado (o formato é o do contrato). */
const DEMO_INVITE_ID = '0c9a7e52-3d1f-4b8a-9e6c-5f4d3c2b1a00';

export function mockApi(
  options: { latencyMs?: number; failNext?: MockFailure; failNextUpload?: MockFailure } = {},
): RegistrationApi & { failNext?: MockFailure; failNextUpload?: MockFailure } {
  const wait = () => new Promise((resolve) => setTimeout(resolve, options.latencyMs ?? 300));
  const api = {
    failNext: options.failNext,
    failNextUpload: options.failNextUpload,
    async checkInvite(code: string): Promise<InviteCheck> {
      await wait();
      const state = stateOf(code);
      return state === 'open' ? { state, expiresAt: null } : { state };
    },
    async checkPublicLink(code: string): Promise<PublicLinkState> {
      await wait();
      return DEMO_PUBLIC[code] ?? 'invalid';
    },
    async startPublic(code: string): Promise<PublicStart> {
      await wait();
      const state = DEMO_PUBLIC[code] ?? 'invalid';
      return state === 'open' ? { state, inviteCode: `${DEMO_STARTED}${crypto.randomUUID()}` } : { state };
    },
    async submit(): Promise<SubmitResult> {
      await wait();
      if (api.failNext) {
        const failure = typeof api.failNext === 'string' ? { message: api.failNext, hint: null } : api.failNext;
        api.failNext = undefined;
        throw new ContractFailure({ code: 'P0001', ...failure });
      }
      return {
        requestId: oneDogResponse.request_id,
        dogs: oneDogResponse.dogs.map((dog) => ({ position: dog.position, requestDogId: dog.request_dog_id })),
      };
    },
    async uploadPhoto(_inviteCode: string, _photo: Blob, mimeType: string): Promise<UploadedPhoto> {
      await wait();
      if (api.failNextUpload) {
        const failure = typeof api.failNextUpload === 'string' ? { message: api.failNextUpload, hint: null } : api.failNextUpload;
        api.failNextUpload = undefined;
        throw new ContractFailure({ code: 'P0001', ...failure });
      }
      return { storageKey: `pending/${DEMO_INVITE_ID}/${crypto.randomUUID()}.${EXTENSION[mimeType] ?? 'jpg'}`, mimeType };
    },
  };
  return api;
}

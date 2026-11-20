import invites from '../../fixtures/registration/invites.json';
import oneDogResponse from '../../fixtures/registration/submit/one-dog.response.json';
import type { InviteCheck, InviteState, SubmitResult } from '../domain/types';
import type { RegistrationApi } from './api';
import { ContractFailure } from './errors';

/**
 * Modo demonstração: sem rede. Os links de exemplo saem das fixtures do contrato
 * (invites.json) e mais quatro fáceis de digitar: demo-aberto, demo-usado,
 * demo-expirado e demo-cancelado. Qualquer outro código é inválido.
 */
const DEMO: Record<string, InviteState> = {
  'demo-aberto': 'open',
  'demo-usado': 'used',
  'demo-expirado': 'expired',
  'demo-cancelado': 'invalid',
};

function stateOf(code: string): InviteState {
  if (DEMO[code]) return DEMO[code];
  const fixture = invites.invites.find((invite) => invite.code === code);
  if (!fixture) return 'invalid';
  return ({ open: 'open', used: 'used', expired: 'expired', revoked: 'invalid' } as Record<string, InviteState>)[fixture.state] ?? 'invalid';
}

/** `failNext`: o próximo envio falha com este código (ou com o erro inteiro, para apontar um campo). */
type MockFailure = string | { message: string; hint: string | null };

export function mockApi(options: { latencyMs?: number; failNext?: MockFailure } = {}): RegistrationApi & { failNext?: MockFailure } {
  const wait = () => new Promise((resolve) => setTimeout(resolve, options.latencyMs ?? 300));
  const api = {
    failNext: options.failNext,
    async checkInvite(code: string): Promise<InviteCheck> {
      await wait();
      const state = stateOf(code);
      return state === 'open' ? { state, expiresAt: null } : { state };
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
  };
  return api;
}

import type { ContractError } from '../domain/types';

export class ContractFailure extends Error {
  constructor(readonly error: ContractError) {
    super(error.message);
  }
}

/** Lê { code, message, hint } de uma resposta de erro das funções. */
export async function contractErrorOf(res: Response): Promise<ContractError> {
  try {
    const body = (await res.json()) as Partial<ContractError>;
    if (typeof body.message === 'string') return { code: body.code ?? String(res.status), message: body.message, hint: body.hint ?? null };
  } catch {
    // corpo que não é JSON: cai no erro genérico abaixo
  }
  return { code: String(res.status), message: res.status >= 500 ? 'internal_error' : 'unexpected', hint: null };
}

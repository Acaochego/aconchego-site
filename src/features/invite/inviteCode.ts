/** O código vem de /cadastro?c={code} (D72). Sem `c`, o link é inválido. */
export function inviteCodeFrom(search: string): string | null {
  const code = new URLSearchParams(search).get('c')?.trim();
  return code ? code : null;
}

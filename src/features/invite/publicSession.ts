// O que o navegador guarda no cadastro pelo link público.
//
// Na aba (sessionStorage): o código do convite que começou, para recarregar a página sem
// perder o lugar, mesmo com o link pausado. No aparelho (localStorage): só o nome dos cães
// e a data do último envio, por 30 dias, para o aviso de "já enviou". Nunca CPF, telefone
// ou endereço. Sem armazenamento (aba anônima, bloqueado), tudo segue sem ele.
const inviteKey = (publicCode: string) => `aconchego:convite:${publicCode}`;
const SENT_KEY = 'aconchego:enviado';
const SENT_DAYS = 30;

export type SentNote = { dogNames: string[]; sentAt: number };

function safely<T>(action: () => T, fallback: T): T {
  try {
    return action();
  } catch {
    return fallback;
  }
}

export const loadInvite = (publicCode: string): string | null => safely(() => sessionStorage.getItem(inviteKey(publicCode)), null);
export const saveInvite = (publicCode: string, inviteCode: string): void => safely(() => sessionStorage.setItem(inviteKey(publicCode), inviteCode), undefined);
export const clearInvite = (publicCode: string): void => safely(() => sessionStorage.removeItem(inviteKey(publicCode)), undefined);

export function saveSent(dogNames: string[], now = Date.now()): void {
  safely(() => localStorage.setItem(SENT_KEY, JSON.stringify({ dogNames, sentAt: now } satisfies SentNote)), undefined);
}

/** O último envio deste aparelho, ou null se não houve ou se passaram 30 dias (aí é apagado). */
export function loadSent(now = Date.now()): SentNote | null {
  return safely(() => {
    const raw = localStorage.getItem(SENT_KEY);
    if (!raw) return null;
    const note = JSON.parse(raw) as Partial<SentNote> | null;
    const valid = typeof note?.sentAt === 'number' && now - note.sentAt < SENT_DAYS * 24 * 60 * 60 * 1000
      && Array.isArray(note.dogNames) && note.dogNames.length > 0;
    if (valid) return note as SentNote;
    localStorage.removeItem(SENT_KEY);
    return null;
  }, null);
}

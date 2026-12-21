import { useEffect, useState, type ReactNode } from 'react';
import type { RegistrationApi } from '../../adapters/api';
import { clearDraft } from '../form/persistence';
import { AlreadySentScreen } from './AlreadySentScreen';
import { LinkStatusScreen, type ClosedState } from './LinkStatusScreen';
import { clearInvite, loadInvite, loadSent, type SentNote } from './publicSession';

type Gate =
  | { kind: 'checking' }
  | { kind: 'closed'; state: ClosedState }
  | { kind: 'sent'; note: SentNote }
  | { kind: 'open'; inviteCode: string | null }
  | { kind: 'error' };

/**
 * Entrada do link público (/cadastro?p={code}). Se esta aba já começou um cadastro que ainda
 * vale, volta para ele sem olhar o link: quem começou antes de pausar termina. Senão, confere
 * o link. Abrir não cria nada no banco: o convite nasce quando o tutor sai da 1ª etapa.
 */
export function PublicLinkGate({ api, code, children }: {
  api: RegistrationApi;
  code: string;
  /** `inviteCode` null = ainda não começou; `restart` começa outro cadastro, do zero. */
  children: (inviteCode: string | null, restart: () => void) => ReactNode;
}) {
  const [gate, setGate] = useState<Gate>({ kind: 'checking' });
  const [attempt, setAttempt] = useState(0);
  const [round, setRound] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const check = async (): Promise<Gate> => {
      const started = loadInvite(code);
      if (started) {
        const invite = await api.checkInvite(started);
        if (invite.state === 'open') return { kind: 'open', inviteCode: started };
        clearInvite(code);
        // O rascunho de um cadastro já recebido não serve mais. O de um convite vencido, sim.
        if (invite.state === 'used') {
          clearDraft(code);
          return { kind: 'closed', state: 'used' };
        }
      }
      const state = await api.checkPublicLink(code);
      if (state !== 'open') return { kind: 'closed', state };
      const note = loadSent();
      return note ? { kind: 'sent', note } : { kind: 'open', inviteCode: null };
    };
    setGate({ kind: 'checking' });
    check().then((next) => !cancelled && setGate(next), () => !cancelled && setGate({ kind: 'error' }));
    return () => { cancelled = true; };
  }, [api, code, attempt]);

  const restart = () => {
    clearInvite(code);
    clearDraft(code);
    window.history.replaceState({ step: 0 }, '', window.location.href);
    setGate({ kind: 'open', inviteCode: null });
    setRound((n) => n + 1); // formulário novo
  };

  switch (gate.kind) {
    case 'checking':
      return <div className="spinner" role="status" aria-label="Conferindo o link" />;
    case 'closed':
      return <LinkStatusScreen state={gate.state} publicLink onRestart={restart} />;
    case 'sent':
      return <AlreadySentScreen note={gate.note} onContinue={() => setGate({ kind: 'open', inviteCode: null })} />;
    case 'error':
      return (
        <main className="status">
          <h1 className="status__title">Não foi possível abrir o cadastro</h1>
          <p className="muted">Confira a internet e tente de novo.</p>
          <button className="button" type="button" onClick={() => setAttempt((n) => n + 1)}>Tentar de novo</button>
        </main>
      );
    case 'open':
      return <div key={round} style={{ display: 'contents' }}>{children(gate.inviteCode, restart)}</div>;
  }
}

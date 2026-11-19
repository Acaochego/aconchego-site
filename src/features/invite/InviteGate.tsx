import { useEffect, useState, type ReactNode } from 'react';
import type { RegistrationApi } from '../../adapters/api';
import type { InviteState } from '../../domain/types';
import { inviteCodeFrom } from './inviteCode';
import { LinkStatusScreen } from './LinkStatusScreen';

type Gate = { kind: 'checking' } | { kind: 'closed'; state: Exclude<InviteState, 'open'> } | { kind: 'open'; code: string } | { kind: 'error' };

/** Confere o link antes de tudo: sem link aberto, o formulário não aparece (D72). */
export function InviteGate({ api, search, children }: { api: RegistrationApi; search: string; children: (code: string) => ReactNode }) {
  const [gate, setGate] = useState<Gate>({ kind: 'checking' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const code = inviteCodeFrom(search);
    if (!code) {
      setGate({ kind: 'closed', state: 'invalid' });
      return;
    }
    let cancelled = false;
    setGate({ kind: 'checking' });
    api.checkInvite(code).then(
      (check) => !cancelled && setGate(check.state === 'open' ? { kind: 'open', code } : { kind: 'closed', state: check.state }),
      () => !cancelled && setGate({ kind: 'error' }),
    );
    return () => { cancelled = true; };
  }, [api, search, attempt]);

  switch (gate.kind) {
    case 'checking':
      return <div className="spinner" role="status" aria-label="Conferindo o link" />;
    case 'closed':
      return <LinkStatusScreen state={gate.state} />;
    case 'error':
      return (
        <main className="status">
          <h1 className="status__title">Não foi possível abrir o cadastro</h1>
          <p className="muted">Confira a internet e tente de novo.</p>
          <button className="button" type="button" onClick={() => setAttempt((n) => n + 1)}>Tentar de novo</button>
        </main>
      );
    case 'open':
      return <>{children(gate.code)}</>;
  }
}

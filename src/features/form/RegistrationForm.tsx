import { useEffect, useState } from 'react';
import type { RegistrationApi } from '../../adapters/api';
import type { RegistrationDraft } from '../../domain/types';
import { Steps } from '../../ui/components';
import { emptyDraft } from './draft';
import { isDirty, loadDraft, saveDraft, useLeaveWarning, useStepHistory } from './persistence';
import { TutorStep } from './TutorStep';

/**
 * O formulário em três etapas (Tutor · Cães · Enviar). O rascunho fica num estado só, e
 * também na aba (sessionStorage): nada se perde ao voltar, avançar, recarregar ou receber
 * erro do servidor. O "voltar" do navegador volta uma etapa, e sair da página com dado
 * preenchido pede confirmação. WEB03 preenche a etapa dos cães; WEB04/WEB05, revisar e enviar.
 */
export function RegistrationForm({ inviteCode, api }: { inviteCode: string; api: RegistrationApi }) {
  const { step, forward, back } = useStepHistory<0 | 1 | 2>(0);
  const [draft, setDraft] = useState<RegistrationDraft>(() => loadDraft(inviteCode) ?? emptyDraft());
  void api;

  useEffect(() => saveDraft(inviteCode, draft), [inviteCode, draft]);
  useLeaveWarning(isDirty(draft));

  return (
    <>
      <Steps current={step} />
      {step === 0 && (
        <TutorStep tutor={draft.tutor} onChange={(tutor) => setDraft((d) => ({ ...d, tutor }))} onNext={() => forward(1)} />
      )}
      {step > 0 && (
        <main className="content">
          <p className="hint">Etapa {step + 1} de 3 · em construção ({step === 1 ? 'WEB03' : 'WEB04/WEB05'}).</p>
          {step < 2 && <button className="button" type="button" onClick={() => forward(2)}>Continuar</button>}
          <button className="button button--link" type="button" onClick={back}>Voltar</button>
        </main>
      )}
    </>
  );
}

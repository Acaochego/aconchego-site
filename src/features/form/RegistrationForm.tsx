import { useState } from 'react';
import type { RegistrationApi } from '../../adapters/api';
import type { RegistrationDraft } from '../../domain/types';
import { Steps } from '../../ui/components';
import { emptyDraft } from './draft';
import { TutorStep } from './TutorStep';

/**
 * O formulário em três etapas (Tutor · Cães · Enviar). O rascunho fica num estado só,
 * então nada se perde ao voltar, avançar ou receber erro do servidor.
 * WEB03 preenche a etapa dos cães; WEB04/WEB05, revisar e enviar.
 */
export function RegistrationForm({ inviteCode, api }: { inviteCode: string; api: RegistrationApi }) {
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [draft, setDraft] = useState<RegistrationDraft>(emptyDraft);
  void api; void inviteCode;

  return (
    <>
      <Steps current={step} />
      {step === 0 && (
        <TutorStep tutor={draft.tutor} onChange={(tutor) => setDraft((d) => ({ ...d, tutor }))} onNext={() => setStep(1)} />
      )}
      {step > 0 && (
        <main className="content">
          <p className="hint">Etapa {step + 1} de 3 · em construção ({step === 1 ? 'WEB03' : 'WEB04/WEB05'}).</p>
          {step < 2 && <button className="button" type="button" onClick={() => setStep(2)}>Continuar</button>}
          <button className="button button--link" type="button" onClick={() => setStep((s) => (s - 1) as 0 | 1 | 2)}>Voltar</button>
        </main>
      )}
    </>
  );
}

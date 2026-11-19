import { useState } from 'react';
import type { RegistrationApi } from '../../adapters/api';
import type { RegistrationDraft } from '../../domain/types';
import { Steps } from '../../ui/components';
import { emptyDraft } from './draft';

/**
 * O formulário em três etapas (Tutor · Cães · Enviar). O rascunho fica num estado só,
 * então nada se perde ao voltar, avançar ou receber erro do servidor.
 * WEB02 preenche a etapa do tutor; WEB03, a dos cães; WEB04/WEB05, revisar e enviar.
 */
export function RegistrationForm({ inviteCode, api }: { inviteCode: string; api: RegistrationApi }) {
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [draft] = useState<RegistrationDraft>(emptyDraft);
  void api; void inviteCode; void draft;

  return (
    <>
      <Steps current={step} />
      <main className="content">
        <section className="notice">
          <p className="notice__title">Olá! Que bom ter vocês aqui.</p>
          <p className="muted">O Aconchego Pet Hotel convidou você para cadastrar sua família e seus cães. Leva uns 10 minutos. Os campos com * são obrigatórios.</p>
        </section>
        <p className="hint">Etapa {step + 1} de 3 · em construção (WEB02–WEB05).</p>
        {step < 2 && <button className="button" type="button" onClick={() => setStep((s) => (s + 1) as 0 | 1 | 2)}>Continuar</button>}
        {step > 0 && <button className="button button--link" type="button" onClick={() => setStep((s) => (s - 1) as 0 | 1 | 2)}>Voltar</button>}
      </main>
    </>
  );
}

import { useEffect, useRef, useState } from 'react';
import type { TutorDraft } from '../../domain/types';
import { messageFor } from '../../validation/messages';
import { fieldErrorsOf, tutorSchema, LIMITS } from '../../validation/payload';
import { CPF_MASK, PHONE_MASK } from '../../validation/masks';
import { Field } from '../../ui/components';
import { tutorPayload } from './serialize';

/** Erros por campo do payload (tutor_phone…) → mensagem. */
export type FieldErrors = Record<string, string>;

export function validateTutor(tutor: TutorDraft): FieldErrors {
  const result = tutorSchema.safeParse({ invite_code: 'x', ...tutorPayload(tutor) });
  return result.success ? {} : fieldErrorsOf(result.error, messageFor);
}

/** Leva o foco ao primeiro campo com erro, na ordem da tela. */
export function focusFirstError(errors: FieldErrors, order: string[]) {
  const first = order.find((field) => errors[field]);
  if (first) document.getElementById(first)?.focus();
}

const ORDER = ['tutor_name', 'tutor_phone', 'tutor_cpf', 'tutor_address', 'emergency_contact_name', 'emergency_contact_phone'];

/** W02 · Dados do tutor. Os valores ficam no rascunho do formulário: nada se perde ao voltar. */
export function TutorStep({
  tutor, onChange, onNext, serverErrors = {}, starting = 'idle',
}: {
  tutor: TutorDraft;
  onChange: (tutor: TutorDraft) => void;
  onNext: () => void;
  /** Erros que vieram do servidor (WEB05), já com a mensagem. */
  serverErrors?: FieldErrors;
  /** Link público: o cadastro começa no servidor ao continuar. */
  starting?: 'idle' | 'starting' | 'failed';
}) {
  const [errors, setErrors] = useState<FieldErrors>({});
  const touched = useRef(false);
  const shown = { ...serverErrors, ...errors };

  // Voltou do envio com erro num campo: o foco vai para ele.
  useEffect(() => {
    focusFirstError(serverErrors, ORDER);
  }, [serverErrors]);
  const set = (key: keyof TutorDraft) => (value: string) => {
    const next = { ...tutor, [key]: value };
    onChange(next);
    if (touched.current) setErrors(validateTutor(next)); // depois da 1ª tentativa, o erro some ao corrigir
  };

  const next = () => {
    touched.current = true;
    const found = validateTutor(tutor);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      focusFirstError(found, ORDER);
      return;
    }
    onNext();
  };

  return (
    <form className="content" noValidate onSubmit={(event) => { event.preventDefault(); next(); }}>
      <section className="notice">
        <p className="notice__title">Olá! Que bom ter vocês aqui.</p>
        <p className="muted">O Aconchego Pet Hotel convidou você para cadastrar sua família e seus cães. Leva uns 10 minutos. Os campos com * são obrigatórios.</p>
      </section>

      <h2 className="section-title">Seus dados</h2>
      <Field id="tutor_name" maxLength={LIMITS.tutor_name} label="Nome completo *" autoComplete="name" value={tutor.name} onChange={set('name')} error={shown.tutor_name} />
      <Field id="tutor_phone" mask={PHONE_MASK} label="Telefone (WhatsApp) *" type="tel" inputMode="tel" autoComplete="tel" placeholder="(61) 9xxxx-xxxx"
        value={tutor.phone} onChange={set('phone')} error={shown.tutor_phone} />
      <Field id="tutor_cpf" mask={CPF_MASK} label="CPF (opcional)" inputMode="numeric" placeholder="000.000.000-00" value={tutor.cpf} onChange={set('cpf')} error={shown.tutor_cpf} />
      <Field id="tutor_address" maxLength={LIMITS.tutor_address} label="Endereço (opcional)" autoComplete="street-address" placeholder="Rua, número, bairro"
        value={tutor.address} onChange={set('address')} error={shown.tutor_address} />

      <h2 className="section-title">Contato de emergência (opcional)</h2>
      <div className="row">
        <Field id="emergency_contact_name" maxLength={LIMITS.emergency_contact_name} label="Nome" value={tutor.emergencyName} onChange={set('emergencyName')} error={shown.emergency_contact_name} />
        <Field id="emergency_contact_phone" mask={PHONE_MASK} label="Telefone" type="tel" inputMode="tel" placeholder="(61) 9xxxx-xxxx"
          value={tutor.emergencyPhone} onChange={set('emergencyPhone')} error={shown.emergency_contact_phone} />
      </div>
      <p className="hint">Se preencher um, preencha os dois.</p>

      {starting === 'failed' && (
        <div className="notice notice--danger" role="alert">
          <p className="notice__title" style={{ color: 'inherit' }}>Não foi possível continuar agora.</p>
          <p style={{ margin: 0 }}>O que você digitou continua aqui. Confira a internet e tente de novo.</p>
        </div>
      )}
      <button className="button" type="submit" disabled={starting === 'starting'}>{starting === 'starting' ? 'Aguarde…' : 'Continuar · cães'}</button>
    </form>
  );
}

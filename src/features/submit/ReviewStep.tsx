import type { RegistrationDraft } from '../../domain/types';
import { hotelWhatsAppUrl, PRIVACY_PATH } from '../../site';

const SIZE_LABEL = { SMALL: 'P', MEDIUM: 'M', LARGE: 'G' } as const;

const photoCount = (n: number) => (n === 0 ? 'sem fotos' : n === 1 ? '1 foto' : `${n} fotos`);

/** Uma linha "rótulo · valor" do resumo. */
function Row({ label, value }: { label: string; value: string }) {
  return <div className="summary__row"><span>{label}</span><span>{value}</span></div>;
}

/**
 * W05 · Revisar, aceitar e enviar. O aceite começa desmarcado e, sem ele, o envio nem é
 * chamado (consent_required). Depois de um erro, os dados continuam aqui para corrigir.
 */
export function ReviewStep({
  draft, consentError, failure, sending, onConsentChange, onEditTutor, onEditDogs, onSubmit, whatsAppUrl = hotelWhatsAppUrl(),
}: {
  draft: RegistrationDraft;
  consentError: string | null;
  /** Erro que não é de um campo (sem internet, erro do servidor…), já com o texto. */
  failure: { title: string; detail: string; whatsApp?: boolean } | null;
  sending: boolean;
  onConsentChange: (accepted: boolean) => void;
  onEditTutor: () => void;
  onEditDogs: () => void;
  onSubmit: () => void;
  whatsAppUrl?: string | null;
}) {
  const { tutor, dogs } = draft;
  const emergency = tutor.emergencyName.trim() ? `${tutor.emergencyName.trim()} · ${tutor.emergencyPhone.trim()}` : 'não informado';
  return (
    <form className="content" noValidate aria-busy={sending} onSubmit={(event) => { event.preventDefault(); onSubmit(); }}>
      <h1 className="h1">Confira antes de enviar</h1>
      <p className="muted">Depois de enviar, não dá para mudar. Se algo estiver errado, a equipe corrige com você pelo WhatsApp.</p>

      <section className="card summary" aria-label="Seus dados">
        <div className="summary__head">
          <h2 className="section-title">Tutor</h2>
          <button className="button button--small" type="button" onClick={onEditTutor} disabled={sending}>Editar</button>
        </div>
        <Row label="Nome" value={tutor.name.trim()} />
        <Row label="Telefone" value={tutor.phone.trim()} />
        <Row label="CPF" value={tutor.cpf.trim() || 'não informado'} />
        <Row label="Emergência" value={emergency} />
      </section>

      <section className="card summary" aria-label="Seus cães">
        <div className="summary__head">
          <h2 className="section-title">Cães ({dogs.length})</h2>
          <button className="button button--small" type="button" onClick={onEditDogs} disabled={sending}>Editar</button>
        </div>
        {dogs.map((dog) => (
          <Row key={dog.localId} label={dog.name.trim()} value={[dog.breed.trim(), dog.size ? SIZE_LABEL[dog.size] : null, photoCount(dog.photos.length)].filter(Boolean).join(' · ')} />
        ))}
      </section>

      <div className={`field ${consentError ? 'field--error' : ''}`}>
        <label className="consent">
          <input
            type="checkbox"
            id="consent_accepted"
            checked={draft.consentAccepted}
            onChange={(event) => onConsentChange(event.target.checked)}
            aria-invalid={consentError ? true : undefined}
            aria-describedby={consentError ? 'consent_accepted-error' : 'consent_accepted-hint'}
          />
          <span>
            <span className="consent__label">Li e aceito a Política de Privacidade *</span>
            <br />
            <span className="muted" id="consent_accepted-hint">Autorizo o Aconchego Pet Hotel a guardar estes dados e as fotos para o atendimento dos meus cães.</span>
          </span>
        </label>
        <a className="button button--link" href={PRIVACY_PATH} target="_blank" rel="noreferrer">Ler a política (abre em outra aba)</a>
        {consentError && <p className="field__error" id="consent_accepted-error" role="alert">{consentError}</p>}
      </div>

      {failure && (
        <div className="notice notice--danger" role="alert">
          <p className="notice__title" style={{ color: 'inherit' }}>{failure.title}</p>
          <p style={{ margin: 0 }}>{failure.detail}</p>
        </div>
      )}
      {failure?.whatsApp && whatsAppUrl && (
        <a className="button button--link" href={whatsAppUrl} target="_blank" rel="noreferrer">Falar com o hotel pelo WhatsApp</a>
      )}

      <button className="button" type="submit" disabled={sending}>{sending ? 'Enviando…' : 'Enviar cadastro'}</button>
      {sending && <p className="hint" role="status">Enviando o cadastro. Não feche esta página.</p>}
    </form>
  );
}

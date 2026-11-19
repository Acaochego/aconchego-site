import { hotelWhatsAppUrl } from '../../site';

/** "Thor", "Thor e Mel", "Thor, Mel e Bidu". */
export function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`;
}

/**
 * W06 · Cadastro enviado. Enviar não é ser aprovado: a equipe confere e fala com o
 * tutor pelo WhatsApp (o canal combinado). Não promete prazo.
 */
export function SuccessScreen({ tutorName, dogNames, whatsAppUrl = hotelWhatsAppUrl() }: { tutorName: string; dogNames: string[]; whatsAppUrl?: string | null }) {
  const firstName = tutorName.trim().split(/\s+/)[0] ?? '';
  return (
    <main className="status">
      <div className="status__icon status__icon--ok" aria-hidden>✓</div>
      <h1 className="status__title">Cadastro enviado!</h1>
      <p className="muted">
        Obrigado{firstName ? `, ${firstName}` : ''}. A equipe do Aconchego vai conferir os dados {dogNames.length > 1 ? 'dos cães' : 'do cão'} {joinNames(dogNames)} e falar com você pelo WhatsApp.
      </p>
      <p className="muted">O cadastro só fica pronto depois dessa conferência. Se algo precisar de ajuste, a equipe combina com você por lá.</p>
      <div className="card">
        <p className="consent__label" style={{ margin: 0 }}>Este link já foi usado</p>
        <p className="hint">Se precisar cadastrar outro cão depois, peça um link novo ao hotel.</p>
      </div>
      {whatsAppUrl && (
        <a className="button button--link" href={whatsAppUrl} target="_blank" rel="noreferrer">Falar com o hotel pelo WhatsApp</a>
      )}
    </main>
  );
}

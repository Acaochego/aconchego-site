import { hotelWhatsAppUrl } from '../../site';
import { PRIVACY_REVIEWED, PRIVACY_SECTIONS, PRIVACY_UPDATED_AT } from './privacyText';

/** W07 · /privacidade. Abre numa aba nova a partir do formulário, que fica como estava. */
export function PrivacyPage({ whatsAppUrl = hotelWhatsAppUrl() }: { whatsAppUrl?: string | null }) {
  return (
    <main className="content">
      <h1 className="h1">Política de privacidade</h1>
      {!PRIVACY_REVIEWED && <p className="notice notice--warn">Rascunho · aguardando a revisão do hotel.</p>}
      <p className="hint">Atualizada em {PRIVACY_UPDATED_AT}.</p>
      {PRIVACY_SECTIONS.map((section) => (
        <section key={section.title} className="prose">
          <h2 className="section-title">{section.title}</h2>
          {section.paragraphs.map((paragraph) => <p key={paragraph} className="muted">{paragraph}</p>)}
        </section>
      ))}
      {whatsAppUrl && (
        <a className="button" href={whatsAppUrl} target="_blank" rel="noreferrer">Falar com o hotel pelo WhatsApp</a>
      )}
    </main>
  );
}

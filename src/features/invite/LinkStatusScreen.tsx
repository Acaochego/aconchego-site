import type { InviteState } from '../../domain/types';
import { hotelWhatsAppUrl } from '../../site';

// Título + texto = a mensagem do contrato (registration.md › Códigos), sem repetir a frase.
// Os mesmos ao abrir o link e no envio.
const TEXT: Record<Exclude<InviteState, 'open'>, { title: string; body: string }> = {
  expired: { title: 'Este link expirou', body: 'Os links de cadastro valem por 7 dias. Peça um novo link ao hotel.' },
  used: { title: 'Este link já foi usado', body: 'Se você acabou de enviar, seu cadastro foi recebido. Para cadastrar outro cão, peça um novo link ao hotel.' },
  invalid: { title: 'Link inválido', body: 'Este link não é válido. Peça um novo link ao hotel.' },
};

/** W01 · Link inválido, usado ou expirado. O formulário nunca aparece aqui. */
export function LinkStatusScreen({ state, whatsAppUrl = hotelWhatsAppUrl() }: { state: Exclude<InviteState, 'open'>; whatsAppUrl?: string | null }) {
  const text = TEXT[state];
  return (
    <main className="status">
      <div className="status__icon" aria-hidden>🔗</div>
      <h1 className="status__title">{text.title}</h1>
      <p className="muted">{text.body}</p>
      {whatsAppUrl && (
        <a className="button" href={whatsAppUrl} target="_blank" rel="noreferrer">Falar com o hotel pelo WhatsApp</a>
      )}
    </main>
  );
}

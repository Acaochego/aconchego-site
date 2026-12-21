import type { ReactNode } from 'react';
import type { InviteState, PublicLinkState } from '../../domain/types';
import { hotelWhatsAppUrl } from '../../site';
import { StatusIcon } from './StatusIcon';

/** Por que o formulário não abre: o link de convite (D72) ou o link público. */
export type ClosedState = Exclude<InviteState | PublicLinkState, 'open'>;

type Text = { title: string; body: string; icon?: ReactNode };

// Título + texto = a mensagem do contrato (registration.md › Códigos), sem repetir a frase.
// Os mesmos ao abrir o link e no envio.
const TEXT: Record<ClosedState, Text> = {
  expired: { title: 'Este link expirou', body: 'Os links de cadastro valem por 7 dias. Peça um novo link ao hotel.' },
  used: { title: 'Este link já foi usado', body: 'Se você acabou de enviar, seu cadastro foi recebido. Para cadastrar outro cão, peça um novo link ao hotel.' },
  invalid: { title: 'Link inválido', body: 'Este link não é válido. Peça um novo link ao hotel.' },
  paused: {
    title: 'Cadastros pausados',
    body: 'No momento o hotel não está recebendo cadastros por este link. Fale com a equipe pelo WhatsApp para combinar o seu.',
    icon: <StatusIcon name="pause" />,
  },
  limit: {
    title: 'Limite de hoje atingido',
    body: 'O hotel já recebeu todos os cadastros de hoje por este link. Tente de novo amanhã ou fale com a equipe pelo WhatsApp.',
    icon: <StatusIcon name="clock" />,
  },
};

/** No link público, o que muda de texto: o endereço vale para todos e serve de novo. */
const PUBLIC_TEXT: Partial<Record<ClosedState, Text>> = {
  used: { title: 'Este cadastro já foi enviado', body: 'Se você acabou de enviar, seu cadastro foi recebido.', icon: <StatusIcon name="check" /> },
  invalid: { title: 'Link inválido', body: 'Este link não é válido. Peça o link atual ao hotel.' },
};

/** W01 · O link não abre o formulário. No link público, `onRestart` começa outro cadastro. */
export function LinkStatusScreen({
  state, publicLink = false, onRestart, whatsAppUrl = hotelWhatsAppUrl(),
}: { state: ClosedState; publicLink?: boolean; onRestart?: () => void; whatsAppUrl?: string | null }) {
  const text = (publicLink && PUBLIC_TEXT[state]) || TEXT[state];
  const restart = state === 'used' ? onRestart : undefined;
  return (
    <main className="status">
      {text.icon ?? <div className="status__icon" aria-hidden>🔗</div>}
      <h1 className="status__title">{text.title}</h1>
      <p className="muted">{text.body}</p>
      {restart && <button className="button" type="button" onClick={restart}>Cadastrar outro cão</button>}
      {whatsAppUrl && (
        <a className={`button ${restart ? 'button--link' : ''}`} href={whatsAppUrl} target="_blank" rel="noreferrer">Falar com o hotel pelo WhatsApp</a>
      )}
    </main>
  );
}

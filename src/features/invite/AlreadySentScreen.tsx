import { hotelWhatsAppUrl } from '../../site';
import { joinNames } from '../submit/SuccessScreen';
import type { SentNote } from './publicSession';
import { StatusIcon } from './StatusIcon';

/** Link público aberto de novo por quem já enviou neste aparelho. Só avisa: dá para cadastrar outro cão. */
export function AlreadySentScreen({ note, onContinue, whatsAppUrl = hotelWhatsAppUrl() }: { note: SentNote; onContinue: () => void; whatsAppUrl?: string | null }) {
  const date = new Date(note.sentAt).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  return (
    <main className="status">
      <StatusIcon name="check" />
      <h1 className="status__title">Cadastro já enviado</h1>
      <p className="muted">Você já enviou um cadastro com {joinNames(note.dogNames)} em {date}. Quer cadastrar outro cão?</p>
      <button className="button" type="button" onClick={onContinue}>Cadastrar outro cão</button>
      {whatsAppUrl && (
        <a className="button button--link" href={whatsAppUrl} target="_blank" rel="noreferrer">Falar com o hotel pelo WhatsApp</a>
      )}
      <p className="hint">Este aviso aparece só neste aparelho.</p>
    </main>
  );
}

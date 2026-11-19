import type { InviteState } from '../../domain/types';

const TEXT: Record<Exclude<InviteState, 'open'>, { title: string; body: string }> = {
  expired: {
    title: 'Este link expirou',
    body: 'Os links de cadastro valem por 7 dias. Peça um link novo ao Aconchego Pet Hotel pelo WhatsApp.',
  },
  used: {
    title: 'Este link já foi usado',
    body: 'O cadastro deste link já foi enviado. Se precisar cadastrar outro cão, peça um link novo ao hotel.',
  },
  invalid: {
    title: 'Link inválido',
    body: 'Confira se o endereço está completo ou peça um link novo ao Aconchego Pet Hotel pelo WhatsApp.',
  },
};

/** W01 · Link inválido, usado ou expirado. O formulário nunca aparece aqui. */
export function LinkStatusScreen({ state }: { state: Exclude<InviteState, 'open'> }) {
  const text = TEXT[state];
  return (
    <main className="status">
      <div className="status__icon" aria-hidden>🔗</div>
      <h1 className="status__title">{text.title}</h1>
      <p className="muted">{text.body}</p>
    </main>
  );
}

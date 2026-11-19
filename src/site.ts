// Dados públicos do hotel usados nas telas (nada aqui é segredo).

/**
 * WhatsApp do hotel, só dígitos com o código do país (ex.: 5561999998888), em
 * VITE_HOTEL_WHATSAPP. Sem ele, as telas falam do WhatsApp mas não mostram o botão.
 */
export function hotelWhatsAppUrl(env: ImportMetaEnv = import.meta.env): string | null {
  const digits = (env.VITE_HOTEL_WHATSAPP ?? '').replace(/\D/g, '');
  return digits.length >= 12 && digits.length <= 13 ? `https://wa.me/${digits}` : null;
}

export const PRIVACY_PATH = '/privacidade';

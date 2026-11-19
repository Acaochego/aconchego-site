/// <reference types="vite/client" />
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
  /** WhatsApp do hotel, só dígitos com 55 + DDD (público). */
  readonly VITE_HOTEL_WHATSAPP?: string;
}

// Máscaras de telefone e CPF (08/12): formatam enquanto o tutor digita e só aceitam
// números. O rascunho guarda o texto formatado; o envio manda só os dígitos.

export type Mask = {
  maxDigits: number;
  format: (digits: string) => string;
  /** Texto colado ou digitado → dígitos que valem (ex.: tira o +55 colado). */
  digitsOf: (text: string, pasted: boolean) => string;
};

export const onlyDigits = (text: string): string => text.replace(/\D/g, '');

/** (61) 9987-6543 com 10 dígitos; (61) 99876-5432 com 11. Parcial enquanto digita. */
export function formatPhone(digits: string): string {
  const d = digits.slice(0, 11);
  if (d.length === 0) return '';
  if (d.length <= 2) return `(${d}`;
  const rest = d.slice(2);
  const split = d.length === 11 ? 5 : 4;
  return rest.length <= split ? `(${d.slice(0, 2)}) ${rest}` : `(${d.slice(0, 2)}) ${rest.slice(0, split)}-${rest.slice(split)}`;
}

/** 529.982.247-25, parcial enquanto digita. */
export function formatCpf(digits: string): string {
  const d = digits.slice(0, 11);
  const parts = [d.slice(0, 3), d.slice(3, 6), d.slice(6, 9)].filter(Boolean).join('.');
  return d.length > 9 ? `${parts}-${d.slice(9)}` : parts;
}

export const PHONE_MASK: Mask = {
  maxDigits: 11,
  format: formatPhone,
  // Colou "+55 61 99876-5432" (12 ou 13 dígitos com o 55): fica o número sem o país.
  digitsOf: (text, pasted) => {
    const d = onlyDigits(text);
    return (pasted && (d.length === 12 || d.length === 13) && d.startsWith('55') ? d.slice(2) : d).slice(0, 11);
  },
};

export const CPF_MASK: Mask = { maxDigits: 11, format: formatCpf, digitsOf: (text) => onlyDigits(text).slice(0, 11) };

/**
 * Aplica a máscara a uma edição do campo: `previous` é o texto antes, `raw` o que o campo
 * ficou e `caret` a posição do cursor nele. Devolve o texto formatado e onde o cursor fica.
 * Apagar só um separador (o ")" ou o "-") apaga o número antes dele, para o cursor não travar.
 */
export function applyMask(mask: Mask, previous: string, raw: string, caret: number): { value: string; caret: number } {
  const before = onlyDigits(previous);
  const pasted = Math.abs(onlyDigits(raw).length - before.length) > 1;
  let digits = mask.digitsOf(raw, pasted);
  let digitsBeforeCaret = Math.min(onlyDigits(raw.slice(0, caret)).length, digits.length);
  if (!pasted && onlyDigits(raw) === before && raw.length < previous.length && digitsBeforeCaret > 0) {
    digits = digits.slice(0, digitsBeforeCaret - 1) + digits.slice(digitsBeforeCaret);
    digitsBeforeCaret -= 1;
  }
  if (pasted) digitsBeforeCaret = digits.length;
  const value = mask.format(digits);
  return { value, caret: caretAfter(value, digitsBeforeCaret) };
}

/** Posição logo depois do n-ésimo dígito do texto formatado (0 → início). */
function caretAfter(value: string, n: number): number {
  if (n <= 0) return value.startsWith('(') && value.length > 0 ? 1 : 0;
  let seen = 0;
  for (let i = 0; i < value.length; i++) {
    if (/\d/.test(value[i]!)) seen += 1;
    if (seen === n) return i + 1;
  }
  return value.length;
}

/** Texto do rascunho (formatado ou não, de rascunhos antigos) → como o campo mostra. */
export const display = (mask: Mask, text: string): string => mask.format(mask.digitsOf(text, true));

// Telefone brasileiro → E.164. Algoritmo idêntico ao do banco e do app
// (docs/contracts/fields.md › Telefone).
export function normalizePhone(input: string): string | null {
  let digits = input.replace(/\D/g, '');
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith('55')) digits = digits.slice(2);
  if (digits.length !== 10 && digits.length !== 11) return null;
  const ddd = Number(digits.slice(0, 2));
  if (ddd < 11 || ddd > 99 || ddd % 10 === 0) return null;
  const third = digits.charAt(2);
  if (digits.length === 11 ? third !== '9' : !['2', '3', '4', '5'].includes(third)) return null;
  return `+55${digits}`;
}

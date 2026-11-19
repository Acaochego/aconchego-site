// CPF → 11 dígitos (fields.md › CPF). Vazio = ausente (null), inválido = undefined.
export function normalizeCpf(input: string): string | null | undefined {
  const digits = input.replace(/\D/g, '');
  if (digits.length === 0) return null;
  if (digits.length !== 11 || /^(\d)\1{10}$/.test(digits)) return undefined;
  const check = (len: number) => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(digits[i]) * (len + 1 - i);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  return check(9) === Number(digits[9]) && check(10) === Number(digits[10]) ? digits : undefined;
}

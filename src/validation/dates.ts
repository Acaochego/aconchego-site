// Datas sem hora (AAAA-MM-DD). "Não futura" = até hoje no fuso de São Paulo (fields.md).
export function todayInSaoPaulo(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(now);
}

export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number) as [number, number, number];
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

export function isNotFuture(value: string, now: Date = new Date()): boolean {
  return value <= todayInSaoPaulo(now);
}

/** "3 anos", "5 meses", "menos de 1 mês" a partir da data de nascimento. */
export function ageFrom(birth: string, now: Date = new Date()): string | null {
  if (!isValidIsoDate(birth) || !isNotFuture(birth, now)) return null;
  const today = todayInSaoPaulo(now);
  const [by, bm, bd] = birth.split('-').map(Number) as [number, number, number];
  const [ty, tm, td] = today.split('-').map(Number) as [number, number, number];
  const months = (ty - by) * 12 + (tm - bm) - (td < bd ? 1 : 0);
  if (months < 1) return 'menos de 1 mês';
  if (months < 12) return months === 1 ? '1 mês' : `${months} meses`;
  const years = Math.floor(months / 12);
  return years === 1 ? '1 ano' : `${years} anos`;
}

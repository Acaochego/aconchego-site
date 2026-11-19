import { normalizeCpf } from './cpf';
import { ageFrom, isNotFuture, isValidIsoDate, todayInSaoPaulo } from './dates';
import { normalizePhone } from './phone';

describe('telefone (fields.md › Telefone)', () => {
  it.each([
    ['(61) 99876-5432', '+5561998765432'],
    ['61998765432', '+5561998765432'],
    ['+55 61 99876-5432', '+5561998765432'],
    ['(61) 3322-1100', '+556133221100'],
  ])('%s → %s', (input, expected) => expect(normalizePhone(input)).toBe(expected));

  it.each(['99876-5432', '(10) 99876-5432', '(61) 89876-5432', '(61) 6322-1100', ''])('%s é inválido', (input) =>
    expect(normalizePhone(input)).toBeNull());
});

describe('CPF (fields.md › CPF)', () => {
  it('aceita os válidos das fixtures, com ou sem máscara', () => {
    expect(normalizeCpf('529.982.247-25')).toBe('52998224725');
    expect(normalizeCpf('11144477735')).toBe('11144477735');
  });
  it('vazio é ausente, inválido é recusado', () => {
    expect(normalizeCpf('  ')).toBeNull();
    expect(normalizeCpf('529.982.247-24')).toBeUndefined();
    expect(normalizeCpf('111.111.111-11')).toBeUndefined();
  });
});

describe('datas (fuso de São Paulo)', () => {
  const now = new Date('2026-11-19T02:30:00Z'); // ainda é dia 18 em São Paulo
  it('hoje é o dia de São Paulo', () => expect(todayInSaoPaulo(now)).toBe('2026-11-18'));
  it('não futura até hoje', () => {
    expect(isNotFuture('2026-11-18', now)).toBe(true);
    expect(isNotFuture('2026-11-19', now)).toBe(false);
  });
  it('formato e dia existente', () => {
    expect(isValidIsoDate('2023-02-29')).toBe(false);
    expect(isValidIsoDate('15/07/2023')).toBe(false);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
  });
  it('idade calculada', () => {
    expect(ageFrom('2023-07-15', now)).toBe('3 anos');
    expect(ageFrom('2026-06-01', now)).toBe('5 meses');
    expect(ageFrom('2026-11-10', now)).toBe('menos de 1 mês');
    expect(ageFrom('2027-01-01', now)).toBeNull();
  });
});

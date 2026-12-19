import { describe, expect, it } from './assert.ts';
import { formatRp, formatTyping, parseAmount } from '../src/lib/money.ts';

describe('parseAmount', () => {
  const ok = (input: string) => {
    const r = parseAmount(input);
    if (!r.ok) throw new Error(`harus valid: ${input} → ${r.error}`);
    return r.value;
  };

  it('menerima angka polos dan bertitik', () => {
    expect(ok('25000')).toBe(25_000);
    expect(ok('1.500.000')).toBe(1_500_000);
    expect(ok('Rp 25.000')).toBe(25_000);
    expect(ok('rp25000')).toBe(25_000);
    expect(ok('  2 5 0 0 0 ')).toBe(25_000);
  });

  it('menerima satuan rb/k/jt', () => {
    expect(ok('50rb')).toBe(50_000);
    expect(ok('50 k')).toBe(50_000);
    expect(ok('50ribu')).toBe(50_000);
    expect(ok('1,5jt')).toBe(1_500_000);
    expect(ok('2juta')).toBe(2_000_000);
    expect(ok('2jt500')).toBe(2_500_000);
    expect(ok('1jt500rb')).toBe(1_500_000);
    expect(ok('1,25jt')).toBe(1_250_000);
  });

  it('menolak input yang tidak masuk akal', () => {
    expect(parseAmount('').ok).toBe(false);
    expect(parseAmount('   ').ok).toBe(false);
    expect(parseAmount('0').ok).toBe(false);
    expect(parseAmount('-5000').ok).toBe(false);
    expect(parseAmount('abc').ok).toBe(false);
    expect(parseAmount('12x').ok).toBe(false);
    expect(parseAmount('1.2.3.4').ok).toBe(false);
    expect(parseAmount('999999999999999999999').ok).toBe(false);
  });

  it('selalu menghasilkan integer', () => {
    expect(Number.isInteger(ok('1500,75'))).toBe(true);
    expect(ok('1500,75')).toBe(1501);
  });
});

describe('formatRp', () => {
  it('memformat rupiah Indonesia', () => {
    expect(formatRp(25_000)).toBe('Rp 25.000');
    expect(formatRp(1_500_000)).toBe('Rp 1.500.000');
    expect(formatRp(-5000)).toBe('\u2212 Rp 5.000');
    expect(formatRp(0)).toBe('Rp 0');
  });
});

describe('formatTyping', () => {
  it('mengelompokkan ribuan sambil mengetik', () => {
    expect(formatTyping('25000')).toBe('25.000');
    expect(formatTyping('abc')).toBe('');
    expect(formatTyping('12a3b4')).toBe('1.234');
  });
});

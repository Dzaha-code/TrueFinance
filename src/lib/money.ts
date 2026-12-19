/**
 * Uang selalu integer rupiah. Tidak ada float untuk nominal.
 * parseAmount menerima input manusia: "50rb", "1,5jt", "2jt500", "1.500.000".
 */

export const MAX_AMOUNT = 1_000_000_000_000_000; // Rp 1.000 triliun (batas aman)

export type ParseOk = { ok: true; value: number; raw: string };
export type ParseErr = { ok: false; error: string };
export type ParseResult = ParseOk | ParseErr;

const UNITS: Record<string, number> = {
  '': 1,
  k: 1_000,
  rb: 1_000,
  ribu: 1_000,
  jt: 1_000_000,
  juta: 1_000_000
};

const nf = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });

function fail(error: string): ParseErr {
  return { ok: false, error };
}

function validate(n: number, raw: string): ParseResult {
  if (!Number.isFinite(n)) return fail('Nominal tidak valid.');
  const v = Math.round(n);
  if (v <= 0) return fail('Nominal harus lebih dari nol.');
  if (v > MAX_AMOUNT) return fail('Nominal terlalu besar.');
  if (!Number.isSafeInteger(v)) return fail('Nominal terlalu besar.');
  return { ok: true, value: v, raw };
}

/** Format angka ke tampilan rupiah: 25000 -> "Rp 25.000" */
export function formatRp(value: number, opts: { sign?: boolean; compact?: boolean } = {}): string {
  const abs = Math.abs(Math.round(value));
  const body = opts.compact && abs >= 1_000_000
    ? `${nf.format(Math.round(abs / 100_000) / 10)} jt`
    : nf.format(abs);
  const prefix = value < 0 ? '\u2212 ' : opts.sign ? '+ ' : '';
  return `${prefix}Rp ${body}`;
}

/** Tanpa "Rp", untuk kolom tabel */
export function formatNumber(value: number): string {
  return nf.format(Math.round(value));
}

export function parseAmount(raw: string): ParseResult {
  if (!raw || !raw.trim()) return fail('Nominal belum diisi.');

  let s = raw
    .toLowerCase()
    .replace(/rp\.?/g, '')
    .replace(/[\s\u00a0_]/g, '');

  if (!s) return fail('Nominal belum diisi.');
  if (s.startsWith('-')) return fail('Nominal harus lebih dari nol.');
  if (/[^0-9.,a-z]/.test(s)) return fail('Nominal hanya boleh angka.');

  // Tanpa huruf: hanya angka dan pemisah
  if (!/[a-z]/.test(s)) {
    let normalized: string;
    if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
      normalized = s.replace(/\./g, ''); // 1.500.000
    } else if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(s)) {
      normalized = s.replace(/\./g, '').replace(',', '.');
    } else if (/^\d+(,\d{1,2})?$/.test(s)) {
      normalized = s.replace(',', '.'); // 1500,50
    } else if (/^\d+(\.\d{1,2})?$/.test(s)) {
      normalized = s; // 1500.50
    } else {
      return fail('Format nominal tidak dikenali.');
    }
    return validate(Number(normalized), raw);
  }

  // Dengan satuan: 50rb, 1,5jt, 2jt500, 1jt500rb
  const terms = [...s.matchAll(/(\d+(?:[.,]\d+)?)(jt|juta|rb|ribu|k)?/g)];
  if (!terms.length) return fail('Nominal belum diisi.');

  const consumed = terms.map((t) => t[0]).join('');
  if (consumed !== s) return fail('Format nominal tidak dikenali.');

  let total = 0;
  let lastMagnitude = 0;
  for (const term of terms) {
    const num = Number(term[1].replace(/\./g, '').replace(',', '.'));
    if (!Number.isFinite(num)) return fail('Nominal tidak valid.');
    const suffix = term[2] ?? '';
    let magnitude: number;
    if (suffix) {
      magnitude = UNITS[suffix];
    } else {
      // "2jt500" -> 500 berarti 500 ribu
      magnitude = lastMagnitude >= 1_000_000 ? 1_000 : 1;
    }
    total += num * magnitude;
    lastMagnitude = magnitude;
  }

  return validate(total, raw);
}

/** Format sambil mengetik: hanya digit, dikelompokkan ribuan */
export function formatTyping(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 15);
  if (!digits) return '';
  return nf.format(Number(digits));
}

export function sum(values: number[]): number {
  return values.reduce((a, b) => a + b, 0);
}

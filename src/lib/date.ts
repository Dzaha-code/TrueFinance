/**
 * Tanggal disimpan sebagai ISO lokal tanpa zona ("2026-12-19T08:30:00").
 * Alasannya: batas hari harus mengikuti hari pengguna, bukan UTC.
 * Lihat docs/DECISIONS.md ADR-004.
 */

export const MONTHS_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

export const MONTHS_SHORT_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
export const DAYS_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

const pad = (n: number) => String(n).padStart(2, '0');

export function toLocalISO(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function nowISO(): string {
  return toLocalISO(new Date());
}

export function parseISO(iso: string): Date {
  // new Date("2026-12-19T08:30:00") diperlakukan sebagai waktu lokal: konsisten
  const d = new Date(iso);
  return isNaN(d.getTime()) ? new Date() : d;
}

export function dateKey(d: Date | string): string {
  const date = typeof d === 'string' ? parseISO(d) : d;
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function monthKey(d: Date | string): string {
  const date = typeof d === 'string' ? parseISO(d) : d;
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;
}

export function monthLabel(key: string): string {
  const [y, m] = key.split('-').map(Number);
  return `${MONTHS_ID[(m || 1) - 1]} ${y}`;
}

export function monthShortLabel(key: string): string {
  const [y, m] = key.split('-').map(Number);
  return `${MONTHS_SHORT_ID[(m || 1) - 1]} ${String(y).slice(2)}`;
}

export function daysInMonth(year: number, month1: number): number {
  return new Date(year, month1, 0).getDate();
}

export function addMonths(key: string, delta: number): string {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return monthKey(d);
}

export function startOfMonth(key: string): Date {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1, 0, 0, 0);
}

export function endOfMonth(key: string): Date {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m, 0, 23, 59, 59);
}

export function inMonth(iso: string, key: string): boolean {
  return monthKey(iso) === key;
}

export function formatDateID(d: Date | string): string {
  const date = typeof d === 'string' ? parseISO(d) : d;
  return `${date.getDate()} ${MONTHS_SHORT_ID[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatDateTimeID(d: Date | string): string {
  const date = typeof d === 'string' ? parseISO(d) : d;
  return `${formatDateID(date)} · ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function dayLabel(iso: string): string {
  const d = parseISO(iso);
  const today = new Date();
  const y = new Date();
  y.setDate(y.getDate() - 1);
  if (dateKey(d) === dateKey(today)) return 'Hari ini';
  if (dateKey(d) === dateKey(y)) return 'Kemarin';
  return `${DAYS_ID[d.getDay()]}, ${d.getDate()} ${MONTHS_SHORT_ID[d.getMonth()]}`;
}

export function daysBetween(a: Date | string, b: Date | string): number {
  const d1 = typeof a === 'string' ? parseISO(a) : a;
  const d2 = typeof b === 'string' ? parseISO(b) : b;
  const ms = new Date(d2.getFullYear(), d2.getMonth(), d2.getDate()).getTime()
    - new Date(d1.getFullYear(), d1.getMonth(), d1.getDate()).getTime();
  return Math.round(ms / 86_400_000);
}

export function lastNMonths(n: number, from = new Date()): string[] {
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(from.getFullYear(), from.getMonth() - i, 1);
    out.push(monthKey(d));
  }
  return out;
}

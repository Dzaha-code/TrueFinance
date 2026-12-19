import { daysInMonth, parseISO, toLocalISO } from '../lib/date.ts';
import type { RecurringRule } from './types.ts';

const pad = (n: number) => String(n).padStart(2, '0');
export const isoDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/**
 * Tanggal jatuh tempo bulanan dengan pengamanan akhir bulan:
 * aturan tanggal 31 → 28/29 Feb, 30 Apr, lalu kembali ke 31 di bulan berikutnya.
 */
export function monthlyDue(year: number, month1: number, dayOfMonth: number): Date {
  const dim = daysInMonth(year, month1);
  return new Date(year, month1 - 1, Math.min(Math.max(1, dayOfMonth), dim), 9, 0, 0);
}

export function addByFrequency(rule: RecurringRule, from: Date): Date {
  const interval = Math.max(1, rule.interval || 1);
  switch (rule.frequency) {
    case 'daily': {
      const d = new Date(from);
      d.setDate(d.getDate() + interval);
      return d;
    }
    case 'weekly': {
      const d = new Date(from);
      d.setDate(d.getDate() + 7 * interval);
      return d;
    }
    case 'yearly': {
      const targetYear = from.getFullYear() + interval;
      const month = from.getMonth() + 1;
      const day = rule.dayOfMonth ?? from.getDate();
      return monthlyDue(targetYear, month, day);
    }
    case 'monthly':
    default: {
      const total = from.getMonth() + interval;
      const year = from.getFullYear() + Math.floor(total / 12);
      const month = (total % 12) + 1;
      // gunakan day_of_month asli, bukan tanggal yang sudah dijepit bulan sebelumnya
      return monthlyDue(year, month, rule.dayOfMonth ?? from.getDate());
    }
  }
}

/** Semua jatuh tempo yang belum dibuat, sampai hari ini (maks 120 agar tidak menggantung). */
export function dueDates(rule: RecurringRule, todayISO = isoDay(new Date())): string[] {
  if (!rule.active) return [];
  const out: string[] = [];
  let cursor = parseISO(`${rule.nextDueDate}T09:00:00`);
  const today = parseISO(`${todayISO}T23:59:59`);
  const end = rule.endDate ? parseISO(`${rule.endDate}T23:59:59`) : null;
  let guard = 0;

  while (cursor.getTime() <= today.getTime() && guard < 120) {
    if (end && cursor.getTime() > end.getTime()) break;
    out.push(isoDay(cursor));
    cursor = addByFrequency(rule, cursor);
    guard++;
  }
  return out;
}

/** Setelah membuat transaksi, geser next_due_date ke masa depan. */
export function advanceRule(rule: RecurringRule, todayISO = isoDay(new Date())): RecurringRule {
  const occurrences = dueDates(rule, todayISO);
  if (!occurrences.length) return rule;
  let cursor = parseISO(`${rule.nextDueDate}T09:00:00`);
  let guard = 0;
  while (isoDay(cursor) <= todayISO && guard < 120) {
    cursor = addByFrequency(rule, cursor);
    guard++;
  }
  return { ...rule, nextDueDate: isoDay(cursor), lastRunAt: toLocalISO(new Date()) };
}

export function monthlyEquivalent(rule: RecurringRule): number {
  switch (rule.frequency) {
    case 'daily':
      return rule.amount * 30 * rule.interval;
    case 'weekly':
      return Math.round((rule.amount * 52 * rule.interval) / 12);
    case 'yearly':
      return Math.round(rule.amount / 12);
    case 'monthly':
    default:
      return Math.round(rule.amount / Math.max(1, rule.interval));
  }
}

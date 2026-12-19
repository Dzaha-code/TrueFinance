import { describe, expect, it } from './assert.ts';
import { addByFrequency, advanceRule, dueDates, isoDay, monthlyDue, monthlyEquivalent } from '../src/domain/recurring.ts';
import type { RecurringRule } from '../src/domain/types.ts';

function rule(over: Partial<RecurringRule> = {}): RecurringRule {
  return {
    id: 'rec_1',
    title: 'Kos',
    type: 'expense',
    amount: 1_200_000,
    accountId: 'acc_a',
    categoryId: 'cat_a',
    frequency: 'monthly',
    interval: 1,
    dayOfMonth: 31,
    nextDueDate: '2027-01-31',
    mode: 'auto',
    active: true,
    ...over
  };
}

describe('jatuh tempo bulanan', () => {
  it('menjepit tanggal 31 ke akhir bulan', () => {
    expect(isoDay(monthlyDue(2027, 2, 31))).toBe('2027-02-28');
    expect(isoDay(monthlyDue(2028, 2, 31))).toBe('2028-02-29'); // kabisat
    expect(isoDay(monthlyDue(2027, 4, 31))).toBe('2027-04-30');
  });

  it('kembali ke tanggal 31 setelah bulan pendek', () => {
    const jan = new Date(2027, 0, 31, 9, 0, 0);
    const feb = addByFrequency(rule(), jan);
    expect(isoDay(feb)).toBe('2027-02-28');
    const mar = addByFrequency(rule(), feb);
    expect(isoDay(mar)).toBe('2027-03-31'); // bukan 28 Maret
  });

  it('mendukung mingguan dan harian', () => {
    const weekly = rule({ frequency: 'weekly', interval: 2, dayOfMonth: null, nextDueDate: '2027-01-04' });
    expect(isoDay(addByFrequency(weekly, new Date(2027, 0, 4)))).toBe('2027-01-18');
    const daily = rule({ frequency: 'daily', interval: 3, dayOfMonth: null, nextDueDate: '2027-01-04' });
    expect(isoDay(addByFrequency(daily, new Date(2027, 0, 4)))).toBe('2027-01-07');
  });
});

describe('susul yang terlewat', () => {
  it('mengumpulkan semua jatuh tempo yang belum dibuat', () => {
    const r = rule({ nextDueDate: '2027-01-31' });
    const dates = dueDates(r, '2027-04-15');
    expect(dates).toEqual(['2027-01-31', '2027-02-28', '2027-03-31']);
  });

  it('tidak menghasilkan apa pun bila belum jatuh tempo', () => {
    const r = rule({ nextDueDate: '2027-02-28' });
    expect(dueDates(r, '2027-02-01')).toEqual([]);
  });

  it('berhenti di end_date', () => {
    const r = rule({ nextDueDate: '2027-01-31', endDate: '2027-02-28' });
    expect(dueDates(r, '2027-06-30')).toEqual(['2027-01-31', '2027-02-28']);
  });

  it('menggeser next_due_date ke masa depan setelah dijalankan', () => {
    const advanced = advanceRule(rule({ nextDueDate: '2027-01-31' }), '2027-04-15');
    expect(advanced.nextDueDate).toBe('2027-04-30');
    expect(advanced.lastRunAt).toBeTruthy();
  });

  it('aturan nonaktif tidak dijalankan', () => {
    expect(dueDates(rule({ active: false }), '2027-12-31')).toEqual([]);
  });
});

describe('padanan bulanan', () => {
  it('mengubah frekuensi menjadi angka bulanan', () => {
    expect(monthlyEquivalent(rule({ frequency: 'monthly', amount: 120_000 }))).toBe(120_000);
    expect(monthlyEquivalent(rule({ frequency: 'yearly', amount: 1_200_000 }))).toBe(100_000);
    expect(monthlyEquivalent(rule({ frequency: 'weekly', amount: 50_000 }))).toBe(216_667);
  });
});

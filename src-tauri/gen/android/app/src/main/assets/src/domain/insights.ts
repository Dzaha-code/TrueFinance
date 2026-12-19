import { formatRp } from '../lib/money.ts';
import { daysBetween, daysInMonth, monthKey, monthShortLabel, parseISO } from '../lib/date.ts';
import { active, assetValue } from './balances.ts';
import { scanTransactions, type TxScan } from './scan.ts';
import { budgetStatus, projectedRunOutDate } from './budgets.ts';
import { monthlyEquivalent, dueDates } from './recurring.ts';
import type { Db } from './types.ts';

export type InsightLevel = 'info' | 'warn' | 'alert';

export interface Insight {
  code: string;
  level: InsightLevel;
  title: string;
  message: string;
  why: string;
  action?: string;
  dismissible: boolean;
  params?: Record<string, number | string>;
}

export interface InsightInput {
  db: Db;
  period: string;
  now?: Date;
  inflationPct?: number; // asumsi, bisa diatur
  scan?: TxScan; // boleh diberikan agar tidak memindai ulang
}

/**
 * Mesin aturan deterministik: masukan data → pesan. Tidak memakai AI.
 * Semua pesan menjelaskan alasan dan menyebut bahwa ini pedoman umum.
 */
export function buildInsights({ db, period, now = new Date(), inflationPct = 3, scan: provided }: InsightInput): Insight[] {
  const out: Insight[] = [];
  const periodsForScan = [
    monthKey(now),
    monthKey(new Date(now.getFullYear(), now.getMonth() - 1, 1)),
    monthKey(new Date(now.getFullYear(), now.getMonth() - 2, 1))
  ];
  const needIds = new Set(db.categories.filter((c) => c.bucket === 'need').map((c) => c.id));
  const scan = provided ?? scanTransactions(db.txs, periodsForScan, needIds, now);
  const totals = scan.byPeriod[period] ?? { income: 0, expense: 0, count: 0 };
  const spent: Record<string, number> = scan.spend[period] ?? {};
  const day = now.getDate();
  const dim = daysInMonth(now.getFullYear(), now.getMonth() + 1);
  const categories = new Map(db.categories.map((c) => [c.id, c]));

  // 1. Budget: kategori paling mendesak (maks 1 agar tidak menumpuk)
  let worst: { name: string; pct: number; spent: number; amount: number } | null = null;
  for (const b of db.budgets.filter((x) => x.period === period)) {
    const cat = categories.get(b.categoryId);
    if (!cat) continue;
    const s = spent[b.categoryId] ?? 0;
    const st = budgetStatus(b.amount, s);
    if (st.pct >= 80 && (!worst || st.pct > worst.pct)) {
      worst = { name: cat.name, pct: st.pct, spent: s, amount: b.amount };
    }
  }
  if (worst) {
    const runOut = projectedRunOutDate(worst.amount, worst.spent, now);
    out.push({
      code: 'budget.pace',
      level: worst.pct >= 100 ? 'alert' : 'warn',
      title: worst.pct >= 100 ? `Budget ${worst.name} sudah terpakai` : `Budget ${worst.name} hampir habis`,
      message:
        worst.pct >= 100
          ? `Kamu sudah memakai ${worst.pct}% dari ${formatRp(worst.amount)} untuk ${worst.name} bulan ini.`
          : `Sudah ${worst.pct}% di tanggal ${day}${runOut ? `, dan dengan kecepatan ini akan habis sekitar tanggal ${runOut.getDate()}` : ''}.`,
      why: 'Dihitung dari rasio pemakaian terhadap budget dan kecepatan belanja harian. Pedoman umum, bukan aturan pasti.',
      action: worst.pct >= 100 ? 'Sesuaikan budget atau tahan kategori ini sampai bulan depan.' : 'Kurangi frekuensi kategori ini, atau naikkan budgetnya.',
      dismissible: true,
      params: { pct: worst.pct, spent: worst.spent, amount: worst.amount }
    });
  }

  // 2. Persen yang ditabung
  if (totals.income > 0) {
    const rate = Math.round(((totals.income - totals.expense) / totals.income) * 100);
    const target = db.settings.targetSavingsRate;
    if (rate < target) {
      out.push({
        code: 'savings.rate',
        level: rate < 0 ? 'alert' : 'warn',
        title: rate < 0 ? 'Pengeluaran lebih besar dari pemasukan' : 'Yang ditabung masih di bawah target',
        message: `Bulan ini ${rate}% dari pemasukan yang tersisa, targetmu ${target}%.`,
        why: 'Dihitung dari pemasukan dikurangi seluruh pengeluaran (termasuk biaya admin transfer).',
        action: rate < 0 ? 'Lihat kategori terbesar dan pilih satu yang bisa dipotong.' : `Selisih sekitar ${formatRp(Math.max(0, (totals.income * target) / 100 - (totals.income - totals.expense)))}.`,
        dismissible: true,
        params: { rate, target }
      });
    }
  }

  // 3. Dana darurat
  const essential = periodsForScan.length
    ? Math.round(periodsForScan.reduce((s, p) => s + (scan.need[p] ?? 0), 0) / periodsForScan.length)
    : 0;
  const savingsBalance = db.accounts
    .filter((a) => a.type === 'savings' && !a.archivedAt)
    .reduce((s, a) => s + a.openingBalance + active(db.txs).reduce((x, t) => {
      if (t.type === 'transfer') {
        if (t.accountId === a.id) return x - (t.amount + t.fee);
        if (t.toAccountId === a.id) return x + t.amount;
        return x;
      }
      if (t.accountId !== a.id) return x;
      return t.type === 'income' ? x + t.amount : x - t.amount;
    }, 0), 0);
  if (essential > 0) {
    const months = savingsBalance / essential;
    const targetMonths = db.settings.emergencyMonths;
    if (months < targetMonths) {
      out.push({
        code: 'emergency.fund',
        level: months < 1 ? 'alert' : 'warn',
        title: 'Dana darurat belum sampai target',
        message: `Tabunganmu setara ${months.toFixed(1).replace('.', ',')} bulan pengeluaran wajib (target ${targetMonths} bulan).`,
        why: `Pengeluaran wajib dihitung dari rata-rata 3 bulan kategori kebutuhan: ${formatRp(essential)}/bulan.`,
        action: `Idealnya ${formatRp(essential * targetMonths)}. Sisihkan sedikit-sedikit setiap bulan.`,
        dismissible: true,
        params: { months: Number(months.toFixed(2)), essential, target: targetMonths }
      });
    }
  }

  // 4. Konsentrasi aset
  const assets = db.assets.filter((a) => !a.archivedAt);
  const values = assets.map((a) => assetValue(a, db.assetTxs, db.valuations));
  const totalAssets = values.reduce((s, v) => s + v, 0);
  if (totalAssets > 0 && assets.length > 0) {
    const max = Math.max(...values);
    const pct = Math.round((max / totalAssets) * 100);
    if (pct >= 60) {
      const top = assets[values.indexOf(max)];
      out.push({
        code: 'asset.concentration',
        level: 'info',
        title: 'Asetmu terkonsentrasi di satu tempat',
        message: `${pct}% nilai aset ada di ${top.name}.`,
        why: 'Satu instrumen yang turun tajam bisa menghapus sebagian besar nilai portofolio.',
        action: 'Pertimbangkan menambah jenis aset lain secara bertahap.',
        dismissible: true,
        params: { pct }
      });
    }
  }

  // 5. Return vs inflasi
  const nominal = db.assets.length
    ? db.assets.reduce((s, a) => {
        const v = assetValue(a, db.assetTxs, db.valuations);
        const cost = db.assetTxs.filter((t) => t.assetId === a.id && t.kind === 'buy').reduce((x, t) => x + t.amount, 0)
          - db.assetTxs.filter((t) => t.assetId === a.id && t.kind === 'sell').reduce((x, t) => x + t.amount, 0);
        const pct = cost > 0 ? ((v - cost) / cost) * 100 : 0;
        return s + (v > 0 ? (pct * v) / Math.max(1, totalAssets) : 0);
      }, 0)
    : 0;
  if (totalAssets > 0 && nominal < inflationPct) {
    out.push({
      code: 'asset.realreturn',
      level: 'info',
      title: 'Pertumbuhan aset di bawah inflasi',
      message: `Rata-rata pertumbuhan asetmu ${nominal.toFixed(1).replace('.', ',')}% per tahun, asumsi inflasi ${inflationPct}%.`,
      why: 'Return nominal belum berarti kalau daya belinya tidak bertambah.',
      action: 'Tinjau ulang penempatan; ini pedoman umum, bukan saran investasi.',
      dismissible: true,
      params: { nominal: Number(nominal.toFixed(2)), inflationPct }
    });
  }

  // 6. Langganan berulang
  const subs = db.recurring.filter((r) => r.active && r.type === 'expense');
  if (subs.length >= 3) {
    const monthly = subs.reduce((s, r) => s + monthlyEquivalent(r), 0);
    out.push({
      code: 'recurring.count',
      level: 'info',
      title: `${subs.length} pengeluaran berulang aktif`,
      message: `Totalnya sekitar ${formatRp(monthly)} per bulan.`,
      why: 'Pengeluaran kecil yang berulang sering luput dari perhatian.',
      action: 'Cek satu per satu, hentikan yang sudah tidak terpakai.',
      dismissible: true,
      params: { count: subs.length, monthly }
    });
  }

  // 7. Jatuh tempo dekat
  for (const debt of db.debts.filter((d) => d.status === 'open' && d.dueDate)) {
    const diff = daysBetween(now, `${debt.dueDate}T09:00:00`);
    if (diff >= 0 && diff <= 7) {
      out.push({
        code: 'debt.due',
        level: diff <= 2 ? 'alert' : 'warn',
        title: 'Ada tagihan yang jatuh tempo',
        message: `${debt.counterparty} · ${formatRp(debt.principal)} · ${diff === 0 ? 'hari ini' : `${diff} hari lagi`}.`,
        why: 'Diambil dari tanggal jatuh tempo yang kamu simpan sendiri.',
        action: 'Siapkan dananya atau geser tanggalnya kalau sudah dibayar.',
        dismissible: true,
        params: { days: diff, amount: debt.principal }
      });
    }
  }

  // 8. Pengeluaran tak biasa (minggu ini vs rata-rata 3 bulan)
  for (const [catId, weekAmount] of Object.entries(scan.weekByCat)) {
    const hist = scan.histByCat[catId];
    if (!hist || hist.count < 6) continue;
    const avgWeekly = hist.amount / 13;
    if (avgWeekly > 0 && weekAmount > avgWeekly * 2) {
      const cat = categories.get(catId);
      if (!cat) continue;
      out.push({
        code: 'spend.unusual',
        level: 'info',
        title: `${cat.name} lebih tinggi dari biasanya`,
        message: `Minggu ini ${formatRp(weekAmount)}, sekitar ${(weekAmount / avgWeekly).toFixed(1).replace('.', ',')}× rata-rata 3 bulan terakhir.`,
        why: 'Dibandingkan dengan kebiasaanmu sendiri, bukan standar orang lain.',
        action: 'Kalau ini memang direncanakan, tidak perlu diubah.',
        dismissible: true,
        params: { weekAmount, ratio: Number((weekAmount / avgWeekly).toFixed(2)) }
      });
    }
  }

  // 9. Pengeluaran berulang yang menunggu konfirmasi
  const pending = db.recurring.filter((r) => r.active && r.mode === 'confirm' && dueDates(r).length > 0);
  if (pending.length) {
    out.push({
      code: 'recurring.pending',
      level: 'warn',
      title: 'Ada transaksi berulang menunggu konfirmasi',
      message: `${pending.length} pengeluaran berulang sudah jatuh tempo dan belum dicatat.`,
      why: 'Kamu memilih mode konfirmasi agar tidak ada pencatatan otomatis tanpa persetujuan.',
      action: 'Buka Rencana → Berulang untuk mencatat atau melewatinya.',
      dismissible: true,
      params: { count: pending.length }
    });
  }

  const order: Record<InsightLevel, number> = { alert: 0, warn: 1, info: 2 };
  return out.sort((a, b) => order[a.level] - order[b.level]);
}

export function topInsight(insights: Insight[]): Insight | null {
  return insights[0] ?? null;
}

export function periodSummaryLabel(period: string): string {
  return monthShortLabel(period);
}

import { useMemo, useState } from 'react';
import { useApp } from '../data/store.tsx';
import { EmptyState, Icon, Money, Progress, useToast } from '../components/ui.tsx';
import { active } from '../domain/balances.ts';
import { scanTransactions } from '../domain/scan.ts';
import { buildInsights } from '../domain/insights.ts';
import { addMonths, lastNMonths, monthKey, monthLabel, monthShortLabel } from '../lib/date.ts';
import { saveFile, toCsv, backupFilename } from '../data/backup.ts';

export function Laporan() {
  const { db } = useApp();
  const toast = useToast();
  const [period, setPeriod] = useState(monthKey(new Date()));

  const data = useMemo(() => {
    const txs = active(db.txs);
    const months = lastNMonths(6);
    const periods = [...new Set([...months, period])];
    const needIds = new Set(db.categories.filter((c) => c.bucket === 'need').map((c) => c.id));
    const scan = scanTransactions(txs, periods, needIds);
    const totals = scan.byPeriod[period] ?? { income: 0, expense: 0, count: 0 };
    const spent = scan.spend[period] ?? {};
    const earned = scan.income[period] ?? {};

    const catName = (id: string) => db.categories.find((c) => c.id === id)?.name ?? 'Tanpa kategori';
    const expenseRows = Object.entries(spent)
      .map(([id, amount]) => ({ name: catName(id), amount }))
      .sort((a, b) => b.amount - a.amount);
    const incomeRows = Object.entries(earned)
      .map(([id, amount]) => ({ name: catName(id), amount }))
      .sort((a, b) => b.amount - a.amount);

    const trend = months.map((m) => {
      const t = scan.byPeriod[m] ?? { income: 0, expense: 0, count: 0 };
      return { period: m, income: t.income, expense: t.expense };
    });

    const maxTrend = Math.max(...trend.map((t) => Math.max(t.income, t.expense)), 1);
    const insights = buildInsights({ db, period, scan });
    const savingsRate = totals.income > 0 ? Math.round(((totals.income - totals.expense) / totals.income) * 100) : 0;
    const diff = totals.income - totals.expense;

    return { totals, expenseRows, incomeRows, trend, maxTrend, insights, savingsRate, diff };
  }, [db, period]);

  const maxExpense = Math.max(...data.expenseRows.map((r) => r.amount), 1);

  return (
    <div className="stack">
      <div className="row-wrap">
        <button className="icon-btn" onClick={() => setPeriod(addMonths(period, -1))} aria-label="Bulan sebelumnya">
          <span style={{ transform: 'rotate(180deg)', display: 'inline-flex' }}><Icon name="chevron" /></span>
        </button>
        <h2 style={{ fontFamily: 'var(--display)', fontWeight: 400, fontSize: '1.5rem', minWidth: 150, textAlign: 'center' }}>
          {monthLabel(period)}
        </h2>
        <button
          className="icon-btn"
          onClick={() => setPeriod(addMonths(period, 1))}
          aria-label="Bulan berikutnya"
          disabled={period >= monthKey(new Date())}
          style={{ opacity: period >= monthKey(new Date()) ? .4 : 1 }}
        >
          <Icon name="chevron" />
        </button>
        <button
          className="btn btn-ghost btn-sm spacer"
          onClick={() => {
            void saveFile(backupFilename('truefinace-transaksi').replace('.json', '.csv'), toCsv(db), 'text/csv')
              .then((saved) => toast.show(saved.ok ? 'File CSV dibuat — cek folder Unduhan' : 'Gagal menyimpan file'));
          }}
        >
          <Icon name="download" size={15} /> Ekspor CSV
        </button>
      </div>

      <div className="grid-3">
        <div className="card">
          <div className="stat">
            <span className="stat-label">Masuk</span>
            <span className="stat-val sm" style={{ color: 'var(--income)' }}><Money value={data.totals.income} /></span>
            <span className="stat-sub">{data.totals.count} transaksi</span>
          </div>
        </div>
        <div className="card">
          <div className="stat">
            <span className="stat-label">Keluar</span>
            <span className="stat-val sm" style={{ color: 'var(--expense)' }}><Money value={data.totals.expense} /></span>
            <span className="stat-sub">termasuk biaya admin</span>
          </div>
        </div>
        <div className="card">
          <div className="stat">
            <span className="stat-label">Yang ditabung</span>
            <span className="stat-val sm">{data.savingsRate}%</span>
            <span className={`stat-sub ${data.diff >= 0 ? 'up' : 'down'}`}>
              {data.diff >= 0 ? 'surplus' : 'defisit'} <Money value={Math.abs(data.diff)} />
            </span>
          </div>
        </div>
      </div>

      <div className="card" data-tour="laporan-tren">
        <div className="card-head">
          <span className="card-title">Tren 6 bulan</span>
          <span className="right">
            <span style={{ color: 'var(--income)' }}>■</span> masuk · <span style={{ color: 'var(--expense)' }}>■</span> keluar
          </span>
        </div>
        <div className="row" style={{ alignItems: 'flex-end', gap: 14, height: 148 }}>
          {data.trend.map((t) => (
            <div key={t.period} style={{ flex: 1, display: 'grid', gap: 6, justifyItems: 'center', minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: 3, height: 108, width: '100%', justifyContent: 'center' }}>
                <i
                  title={`Masuk ${t.income}`}
                  style={{
                    width: '34%', maxWidth: 14, borderRadius: 4, background: 'var(--income)',
                    height: `${Math.max(3, (t.income / data.maxTrend) * 108)}px`, display: 'block', opacity: .9
                  }}
                />
                <i
                  title={`Keluar ${t.expense}`}
                  style={{
                    width: '34%', maxWidth: 14, borderRadius: 4, background: 'var(--expense)',
                    height: `${Math.max(3, (t.expense / data.maxTrend) * 108)}px`, display: 'block', opacity: .75
                  }}
                />
              </div>
              <span className="hint" style={{ fontSize: '.75rem', color: t.period === period ? 'var(--ink)' : 'var(--muted)' }}>
                {monthShortLabel(t.period)}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-head"><span className="card-title">Pengeluaran per kategori</span></div>
          {data.expenseRows.length === 0 ? (
            <EmptyState icon="list" title="Belum ada pengeluaran" body="Tidak ada pengeluaran tercatat di bulan ini." />
          ) : (
            <div className="stack-sm">
              {data.expenseRows.map((r) => (
                <div key={r.name} style={{ display: 'grid', gap: 4 }}>
                  <div className="row">
                    <span style={{ fontSize: '.86rem', color: 'var(--ink)' }}>{r.name}</span>
                    <span className="hint spacer">
                      <Money value={r.amount} /> · {Math.round((r.amount / (data.totals.expense || 1)) * 100)}%
                    </span>
                  </div>
                  <Progress pct={(r.amount / maxExpense) * 100} />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-head"><span className="card-title">Sumber pemasukan</span></div>
          {data.incomeRows.length === 0 ? (
            <EmptyState icon="down" title="Belum ada pemasukan" body="Catat uang saku, gaji, atau pemasukan lain agar persen menabung bisa dihitung." />
          ) : (
            <table className="table">
              <thead><tr><th>Sumber</th><th className="right">Nominal</th><th className="right">Porsi</th></tr></thead>
              <tbody>
                {data.incomeRows.map((r) => (
                  <tr key={r.name}>
                    <td>{r.name}</td>
                    <td className="right"><Money value={r.amount} /></td>
                    <td className="right">{Math.round((r.amount / (data.totals.income || 1)) * 100)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <span className="card-title">Catatan untukmu</span>
          <span className="right">pedoman umum, bukan nasihat keuangan</span>
        </div>
        <div className="stack-sm">
          {data.insights.slice(0, 4).map((ins) => (
            <div className="insight" data-level={ins.level} key={ins.code}>
              <div>
                <span className="tag">{ins.level === 'alert' ? 'Penting' : ins.level === 'warn' ? 'Perhatian' : 'Info'}</span>
                <div className="msg">{ins.title}</div>
                <div className="why">{ins.message}</div>
                {ins.action && <div className="do">{ins.action}</div>}
              </div>
            </div>
          ))}
          {data.insights.length === 0 && <p className="hint">Belum ada yang perlu diperhatikan bulan ini.</p>}
        </div>
      </div>
    </div>
  );
}

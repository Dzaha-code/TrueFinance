import { useMemo } from 'react';
import { useApp } from '../data/store.tsx';
import type { Route } from '../App.tsx';
import { useQuickAdd } from '../components/QuickAdd.tsx';
import { EmptyState, Icon, Money, Sparkline } from '../components/ui.tsx';
import { formatNumber } from '../lib/money.ts';
import { addMonths, dayLabel, monthKey, parseISO } from '../lib/date.ts';
import { active, balances, totalBalance } from '../domain/balances.ts';
import { scanTransactions } from '../domain/scan.ts';
import { buildInsights } from '../domain/insights.ts';

export function Dashboard({ onNavigate, greeting }: { onNavigate: (r: Route) => void; greeting: string }) {
  const { db } = useApp();
  const quickAdd = useQuickAdd();
  const period = monthKey(new Date());

  const data = useMemo(() => {
    const txs = active(db.txs);
    const periods = [period, addMonths(period, -1), addMonths(period, -2)];
    const needIds = new Set(db.categories.filter((c) => c.bucket === 'need').map((c) => c.id));
    const scan = scanTransactions(txs, periods, needIds);
    const totals = scan.byPeriod[period] ?? { income: 0, expense: 0, count: 0 };
    const prev = scan.byPeriod[addMonths(period, -1)] ?? { income: 0, expense: 0, count: 0 };
    const spent = scan.spend[period] ?? {};
    const bal = balances(db.accounts.filter((a) => !a.archivedAt), txs);

    let budgetTotal = 0;
    let budgetSpent = 0;
    const rows: { name: string; pct: number; level: 'ok' | 'warn' | 'over'; spent: number; amount: number }[] = [];
    for (const b of db.budgets.filter((x) => x.period === period)) {
      const cat = db.categories.find((c) => c.id === b.categoryId);
      if (!cat) continue;
      const s = spent[b.categoryId] ?? 0;
      budgetTotal += b.amount;
      budgetSpent += s;
      const pct = b.amount > 0 ? Math.round((s / b.amount) * 100) : 100;
      rows.push({
        name: cat.name,
        pct,
        level: pct >= 100 ? 'over' : pct >= 80 ? 'warn' : 'ok',
        spent: s,
        amount: b.amount
      });
    }
    rows.sort((a, b) => b.pct - a.pct);

    const insights = buildInsights({ db, period, scan });
    const recent = txs.slice(0, 5);
    const accounts = db.accounts.filter((a) => !a.archivedAt);

    const last7 = Array.from({ length: 7 }).map((_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - (6 - i));
      d.setHours(0, 0, 0, 0);
      const next = new Date(d);
      next.setDate(next.getDate() + 1);
      const dayTxs = txs.filter((t) => parseISO(t.occurredAt) >= d && parseISO(t.occurredAt) < next);
      const sum = dayTxs.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
      const din = dayTxs.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
      return { day: d.getDate(), sum, din };
    });

    const savings = totals.income > 0 ? Math.round(((totals.income - totals.expense) / totals.income) * 100) : 0;
    const incomeDelta = prev.income > 0 ? Math.round(((totals.income - prev.income) / prev.income) * 100) : null;
    const expenseDelta = prev.expense > 0 ? Math.round(((totals.expense - prev.expense) / prev.expense) * 100) : null;

    return {
      totals, spent, bal, accounts, rows, insights, recent, last7,
      budgetTotal, budgetSpent, savings, incomeDelta, expenseDelta,
      total: totalBalance(db.accounts, txs),
      max7: Math.max(...last7.map((x) => x.sum), 1),
      weekOut: last7.reduce((s, x) => s + x.sum, 0),
      weekIn: last7.reduce((s, x) => s + x.din, 0)
    };
  }, [db, period]);

  if (!db.accounts.length) {
    return (
      <div className="card">
        <EmptyState
          icon="wallet"
          title="Belum ada akun"
          body="TrueFinace butuh satu akun sebagai tempat uangmu tinggal. Mulai dari uang tunai atau rekening yang paling sering dipakai."
          action={<button className="btn btn-primary" onClick={() => onNavigate('akun')}>Buat akun pertama</button>}
        />
      </div>
    );
  }

  const budgetPct = data.budgetTotal > 0 ? Math.round((data.budgetSpent / data.budgetTotal) * 100) : 0;

  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="greet">
        <h1>{greeting}</h1>
        <p>Ini ringkasan keuanganmu bulan ini.</p>
      </div>

      <div className="bento">
        {/* saldo total — kolom kiri, setinggi blok metrik di kanannya */}
        <section className="card span-5" data-tour="saldo">
          <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}>
            <span className="stat-label">Total saldo</span>
            <span className="badge ok">{data.accounts.length} akun aktif</span>
          </div>
          <div className="balance">
            <Money value={data.total} split />
          </div>
          <p className="hint" style={{ marginTop: 6 }}>Dihitung dari transaksi, bukan diketik manual.</p>

          <div className="wallet-strip" style={{ marginTop: 16 }}>
            {data.accounts.map((a) => (
              <span className="wallet-chip" key={a.id} title={a.name}>
                <span className="dot" style={{ background: a.color }} />
                {a.name}
                <b style={{ fontWeight: 600 }}><Money value={data.bal[a.id] ?? 0} /></b>
              </span>
            ))}
          </div>

          <div className="row-wrap" style={{ marginTop: 'auto', paddingTop: 18 }}>
            <button className="btn btn-primary" onClick={() => quickAdd.open()}>
              <Icon name="plus" size={16} /> Catat
            </button>
            <button className="btn btn-ghost" onClick={() => quickAdd.open(undefined, 'transfer')}>
              <Icon name="swap" size={16} /> Transfer
            </button>
          </div>
        </section>

        {/* tiga metrik: mengisi penuh sisi kanan kartu saldo */}
        <div className="span-7 metrics">
          <section className="card metric" data-tour="ringkasan">
            <span className="stat-label">Pemasukan</span>
            <div className="stat-val sm" style={{ color: 'var(--income)' }}><Money value={data.totals.income} /></div>
            <p className="hint">
              bulan ini{data.incomeDelta !== null ? ` · ${data.incomeDelta >= 0 ? '▲' : '▼'} ${Math.abs(data.incomeDelta)}% dari bulan lalu` : ''}
            </p>
            {data.weekIn > 0 ? (
              <div className="metric-spark is-income">
                <Sparkline values={data.last7.map((x) => x.din)} height={38} label="Pemasukan 7 hari terakhir" />
              </div>
            ) : (
              <p className="metric-note">Tidak ada pemasukan dalam 7 hari terakhir.</p>
            )}
          </section>

          <section className="card metric">
            <span className="stat-label">Pengeluaran</span>
            <div className="stat-val sm" style={{ color: 'var(--expense)' }}><Money value={data.totals.expense} /></div>
            <p className="hint">
              bulan ini{data.expenseDelta !== null ? ` · ${data.expenseDelta >= 0 ? '▲' : '▼'} ${Math.abs(data.expenseDelta)}% dari bulan lalu` : ''}
            </p>
            {data.weekOut > 0 ? (
              <div className="metric-spark is-expense">
                <Sparkline values={data.last7.map((x) => x.sum)} height={38} label="Pengeluaran 7 hari terakhir" />
              </div>
            ) : (
              <p className="metric-note">Tidak ada pengeluaran dalam 7 hari terakhir.</p>
            )}
          </section>

          {/* satu kartu sorotan per layar */}
          <section className="card hl metric metric-wide">
            <div className="metric-split">
              <div>
                <span className="stat-label">Yang ditabung</span>
                <div className="hl-value">{data.savings}%</div>
              </div>
              <div className="hl-side">
                <span className="hl-chip">target {db.settings.targetSavingsRate}%</span>
                <p className="hint">
                  {data.totals.income > 0
                    ? <>selisih <Money value={data.totals.income - data.totals.expense} /></>
                    : 'belum ada pemasukan'}
                </p>
              </div>
            </div>
            <div className="meter" aria-hidden="true">
              <i style={{ width: `${Math.max(0, Math.min(100, data.savings))}%` }} />
            </div>
          </section>
        </div>

        {/* arus kas */}
        <section className="card span-7">
          <div className="card-head">
            <span className="card-title">Arus kas 7 hari</span>
            <span className="right">pengeluaran</span>
          </div>
          {data.max7 <= 1 ? (
            <div className="flow-empty">
              <p className="hint">Belum ada pengeluaran seminggu terakhir. Grafiknya terisi sendiri begitu kamu mencatat.</p>
            </div>
          ) : (
            <>
              <div className="flow">
                {data.last7.map((x, i) => (
                  <div className="col" key={x.day}>
                    <div
                      className={`bar${i === data.last7.length - 1 ? ' now' : ''}`}
                      style={{ height: `${Math.max(6, Math.round((x.sum / data.max7) * 100))}%` }}
                      title={`${x.day} · ${formatNumber(x.sum)}`}
                    />
                    <span className="lbl">{x.day}</span>
                  </div>
                ))}
              </div>
              <div className="card-foot">
                <span>Rata-rata <b><Money value={Math.round(data.weekOut / 7)} /></b> / hari</span>
                <span>Total <b><Money value={data.weekOut} /></b></span>
              </div>
            </>
          )}
        </section>

        {/* budget */}
        <section className="card span-5" data-tour="budget">
          <div className="card-head">
            <span className="card-title">Budget bulan ini</span>
            <span className="right">{data.budgetTotal > 0 ? `${budgetPct}%` : 'belum diatur'}</span>
          </div>
          {data.budgetTotal === 0 ? (
            <p className="hint">Belum ada budget. Atur satu kategori agar sisa uang lebih jelas.</p>
          ) : (
            <>
              <div className="progress" style={{ height: 10 }}>
                <i style={{ width: `${Math.min(100, budgetPct)}%` }} />
              </div>
              <p className="hint" style={{ marginTop: 6 }}>
                <Money value={data.budgetSpent} /> dari <Money value={data.budgetTotal} />
              </p>
              <div className="stack-sm" style={{ marginTop: 12 }}>
                {data.rows.slice(0, 3).map((r) => (
                  <div key={r.name} className="row" style={{ justifyContent: 'space-between' }}>
                    <span style={{ fontSize: '.84rem' }}>{r.name}</span>
                    <span className={`badge ${r.level === 'over' ? 'over' : r.level === 'warn' ? 'warn' : 'ok'}`}>{r.pct}%</span>
                  </div>
                ))}
              </div>
            </>
          )}
          <button className="btn btn-quiet btn-sm" style={{ marginTop: 'auto', alignSelf: 'flex-start' }} onClick={() => onNavigate('rencana')}>
            Atur budget <Icon name="chevron" size={14} />
          </button>
        </section>

        {/* insight */}
        <section className="card span-5" data-tour="insight">
          <div className="card-head">
            <span className="card-title">Catatan untukmu</span>
            <span className="right">maks 2</span>
          </div>
          {data.insights.length === 0 ? (
            <div className="insight-empty">
              <p className="hint">
                Belum ada yang perlu diperhatikan. Catatan muncul sendiri dari kebiasaanmu — mulai dari tiga hal ini:
              </p>
              <ul className="insight-tips">
                <li>Catat satu pengeluaran hari ini.</li>
                <li>Atur satu budget di Rencana.</li>
                <li>Buat satu target tabungan.</li>
              </ul>
            </div>
          ) : (
            <div className="stack-sm">
              {data.insights.slice(0, 2).map((ins) => (
                <div className="insight" data-level={ins.level} key={ins.code}>
                  <div>
                    <span className="tag">{ins.level === 'alert' ? 'Penting' : ins.level === 'warn' ? 'Perhatian' : 'Info'}</span>
                    <div className="msg">{ins.title}</div>
                    <div className="why">{ins.message}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
          <p className="card-foot-note">Pedoman umum dari kebiasaanmu sendiri, bukan nasihat keuangan.</p>
        </section>

        {/* transaksi terbaru */}
        <section className="card span-7">
          <div className="card-head">
            <span className="card-title">Transaksi terbaru</span>
            <button className="btn btn-quiet btn-sm right" onClick={() => onNavigate('transaksi')}>
              Lihat semua <Icon name="chevron" size={14} />
            </button>
          </div>

          {data.recent.length === 0 ? (
            <EmptyState
              icon="plus"
              title="Belum ada transaksi"
              body="Catat pengeluaran pertamamu — cukup nominal dan kategori."
              action={<button className="btn btn-primary" onClick={() => quickAdd.open()}>Catat sekarang</button>}
            />
          ) : (
            <table className="activity">
              <thead>
                <tr>
                  <th>Keterangan</th>
                  <th>Kategori</th>
                  <th>Tanggal</th>
                  <th style={{ textAlign: 'right' }}>Nominal</th>
                </tr>
              </thead>
              <tbody>
                {data.recent.map((t) => {
                  const cat = db.categories.find((c) => c.id === t.categoryId);
                  const acc = db.accounts.find((a) => a.id === t.accountId);
                  const to = db.accounts.find((a) => a.id === t.toAccountId);
                  return (
                    <tr key={t.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span
                            style={{
                              width: 28, height: 28, borderRadius: 10, display: 'grid', placeItems: 'center',
                              background: 'var(--surface-2)', border: '1px solid var(--border)', fontSize: '.7rem', fontWeight: 700
                            }}
                          >
                            {t.type === 'transfer' ? '⇄' : t.type === 'income' ? '+' : (cat?.name ?? 'X').charAt(0)}
                          </span>
                          <span>{t.note || t.merchant || (t.type === 'income' ? 'Pemasukan' : 'Pengeluaran')}</span>
                        </div>
                      </td>
                      <td style={{ color: 'var(--text-muted)' }}>
                        {t.type === 'transfer' ? `${acc?.name ?? '—'} → ${to?.name ?? '—'}` : `${cat?.name ?? 'Tanpa kategori'} · ${acc?.name ?? '—'}`}
                      </td>
                      <td style={{ color: 'var(--text-muted)' }}>{dayLabel(t.occurredAt)}</td>
                      <td
                        className="num"
                        style={{ color: t.type === 'income' ? 'var(--income)' : t.type === 'transfer' ? 'var(--text-muted)' : 'var(--expense)' }}
                      >
                        {t.type === 'income' ? '+' : t.type === 'expense' ? '−' : ''}
                        <Money value={t.amount} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </div>
  );
}

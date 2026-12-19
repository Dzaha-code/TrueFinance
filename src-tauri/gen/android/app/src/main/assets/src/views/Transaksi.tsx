import { useMemo, useState } from 'react';
import { useApp } from '../data/store.tsx';
import { useQuickAdd } from '../components/QuickAdd.tsx';
import { EmptyState, Icon, Money, useToast } from '../components/ui.tsx';
import { active } from '../domain/balances.ts';
import { dateKey, dayLabel, monthKey, nowISO } from '../lib/date.ts';
import { formatRp } from '../lib/money.ts';
import type { Tx, TxType } from '../domain/types.ts';

type Filter = 'all' | TxType;

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'Semua' },
  { value: 'expense', label: 'Keluar' },
  { value: 'income', label: 'Masuk' },
  { value: 'transfer', label: 'Transfer' }
];

export function Transaksi() {
  const { db, actions } = useApp();
  const quickAdd = useQuickAdd();
  const toast = useToast();
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<'month' | 'all'>('month');
  const [editing, setEditing] = useState<string | null>(null);

  const period = monthKey(new Date());

  const groups = useMemo(() => {
    const catName = new Map(db.categories.map((c) => [c.id, c.name]));
    const accName = new Map(db.accounts.map((a) => [a.id, a.name]));
    const q = query.trim().toLowerCase();

    const list = active(db.txs).filter((t) => {
      if (filter !== 'all' && t.type !== filter) return false;
      if (scope === 'month' && monthKey(t.occurredAt) !== period) return false;
      if (!q) return true;
      const hay = `${t.note ?? ''} ${t.merchant ?? ''} ${catName.get(t.categoryId ?? '') ?? ''} ${accName.get(t.accountId) ?? ''}`.toLowerCase();
      return hay.includes(q);
    });

    const map = new Map<string, Tx[]>();
    for (const t of list) {
      const key = dateKey(t.occurredAt);
      map.set(key, [...(map.get(key) ?? []), t]);
    }
    return [...map.entries()].map(([key, items]) => ({
      key,
      label: dayLabel(items[0].occurredAt),
      items,
      total: items.reduce((s, t) => (t.type === 'expense' ? s - t.amount - t.fee : t.type === 'income' ? s + t.amount : s), 0)
    }));
  }, [db.txs, db.categories, db.accounts, filter, query, scope, period]);

  const count = groups.reduce((s, g) => s + g.items.length, 0);

  function remove(t: Tx) {
    actions.deleteTx(t.id);
    toast.show('Transaksi dihapus', { label: 'Urungkan', run: () => actions.restoreTx(t.id) });
  }

  return (
    <div className="stack">
      <div className="card card-tight" data-tour="tx-filter">
        <div className="row-wrap">
          <div className="row" style={{ flex: 1, minWidth: 180 }}>
            <Icon name="search" size={16} />
            <input
              className="input"
              style={{ border: 0, background: 'transparent', padding: '4px 0' }}
              placeholder="Cari catatan, merchant, kategori, akun…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Cari transaksi"
            />
          </div>
          <div className="row-wrap">
            {FILTERS.map((f) => (
              <button
                key={f.value}
                className="chip"
                aria-pressed={filter === f.value}
                onClick={() => setFilter(f.value)}
              >
                {f.label}
              </button>
            ))}
            <button
              className="chip"
              aria-pressed={scope === 'all'}
              onClick={() => setScope(scope === 'month' ? 'all' : 'month')}
              title="Ubah rentang"
            >
              {scope === 'month' ? 'Bulan ini' : 'Semua waktu'}
            </button>
          </div>
        </div>
      </div>

      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span className="hint">{count} transaksi</span>
        <button className="btn btn-primary btn-sm" onClick={() => quickAdd.open()}>
          <Icon name="plus" /> Tambah
        </button>
      </div>

      {groups.length === 0 ? (
        <div className="card">
          <EmptyState
            icon="list"
            title="Tidak ada transaksi yang cocok"
            body={
              db.txs.length === 0
                ? 'Belum ada catatan sama sekali. Mulai dari pengeluaran terkecil hari ini.'
                : 'Coba ubah kata kunci, filter tipe, atau rentang waktu.'
            }
            action={<button className="btn btn-primary" onClick={() => quickAdd.open()}>Catat transaksi</button>}
          />
        </div>
      ) : (
        <div className="card">
          {groups.map((g) => (
            <div className="daygroup" key={g.key}>
              <div className="dayhead">
                <span>{g.label}</span>
                <span style={{ color: g.total >= 0 ? 'var(--income)' : 'var(--muted)' }}>
                  {g.total >= 0 ? '+ ' : '− '}{formatRp(Math.abs(g.total))}
                </span>
              </div>
              <div className="txlist">
                {g.items.map((t) => {
                  const cat = db.categories.find((c) => c.id === t.categoryId);
                  const acc = db.accounts.find((a) => a.id === t.accountId);
                  const to = db.accounts.find((a) => a.id === t.toAccountId);
                  const sub = t.type === 'transfer'
                    ? `${acc?.name ?? '—'} → ${to?.name ?? '—'}${t.fee ? ` · biaya ${formatRp(t.fee)}` : ''}`
                    : `${cat?.name ?? 'Tanpa kategori'} · ${acc?.name ?? '—'}`;
                  const open = editing === t.id;
                  return (
                    <div key={t.id}>
                      <div className="txrow">
                        <span className="ic">{t.type === 'transfer' ? '⇄' : t.type === 'income' ? '↓' : (cat?.name ?? 'X').charAt(0)}</span>
                        <span style={{ minWidth: 0 }}>
                          <div className="t">{t.note || t.merchant || (t.type === 'income' ? 'Pemasukan' : 'Pengeluaran')}</div>
                          <div className="s">{sub}</div>
                        </span>
                        <span className={`a ${t.type === 'income' ? 'pos' : t.type === 'transfer' ? 'transfer' : ''}`}>
                          {t.type === 'income' ? '+' : t.type === 'expense' ? '−' : ''}
                          <Money value={t.amount} />
                          <button
                            className="icon-btn menu"
                            style={{ width: 30, height: 30 }}
                            aria-expanded={open}
                            aria-label="Aksi transaksi"
                            onClick={() => setEditing(open ? null : t.id)}
                          >
                            <span aria-hidden="true">⋯</span>
                          </button>
                        </span>
                      </div>
                      {open && (
                        <div className="row-wrap" style={{ padding: '4px 4px 12px 45px' }}>
                          <button className="btn btn-ghost btn-sm" onClick={() => { quickAdd.open(t); setEditing(null); }}>
                            <Icon name="edit" size={14} /> Ubah
                          </button>
                          <button className="btn btn-ghost btn-sm" onClick={() => { actions.addTx({ type: t.type, amount: t.amount, accountId: t.accountId, toAccountId: t.toAccountId, fee: t.fee, categoryId: t.categoryId, note: t.note ? `${t.note} (salinan)` : undefined, occurredAt: nowISO() }); setEditing(null); toast.show('Transaksi diduplikasi'); }}>
                            Duplikat
                          </button>
                          <button className="btn btn-ghost btn-sm btn-danger" onClick={() => { remove(t); setEditing(null); }}>
                            <Icon name="trash" size={14} /> Hapus
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

import { useMemo, useState } from 'react';
import { useApp } from '../data/store.tsx';
import { EmptyState, Icon, Money, Progress, Sheet, Sparkline, Tabs, useToast } from '../components/ui.tsx';
import { allocation, assetStat, CLASS_LABEL, netWorthBreakdown } from '../domain/assets.ts';
import { formatRp, formatTyping, parseAmount } from '../lib/money.ts';
import { formatDateID, parseISO } from '../lib/date.ts';
import type { AssetClass } from '../domain/types.ts';

type SortKey = 'value' | 'gain';

export function Aset() {
  const { db, actions } = useApp();
  const toast = useToast();
  const [openAsset, setOpenAsset] = useState(false);
  const [openValue, setOpenValue] = useState(false);
  const [sort, setSort] = useState<SortKey>('value');
  const [name, setName] = useState('');
  const [platform, setPlatform] = useState('');
  const [assetClass, setAssetClass] = useState<AssetClass>('mutual_fund');
  const [cost, setCost] = useState('');
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<Record<string, string>>({});

  const stats = useMemo(
    () => db.assets.filter((a) => !a.archivedAt).map((a) => assetStat(a, db.assetTxs, db.valuations)),
    [db.assets, db.assetTxs, db.valuations]
  );
  const breakdown = useMemo(() => netWorthBreakdown(db), [db]);
  const alloc = useMemo(() => allocation(stats), [stats]);

  const series = useMemo(() => {
    const map: Record<string, number[]> = {};
    for (const s of stats) {
      const history = db.valuations
        .filter((v) => v.assetId === s.asset.id)
        .sort((a, b) => parseISO(a.valuedAt).getTime() - parseISO(b.valuedAt).getTime());
      const points = [
        ...(history.length ? [{ value: s.cost, at: s.asset.createdAt }] : []),
        ...history.map((v) => ({ value: v.value, at: `${v.valuedAt}T09:00:00` }))
      ].sort((a, b) => parseISO(a.at).getTime() - parseISO(b.at).getTime());
      map[s.asset.id] = points.map((p) => p.value);
    }
    return map;
  }, [stats, db.valuations]);

  const sorted = useMemo(() => {
    const list = [...stats];
    list.sort((a, b) => (sort === 'gain' ? b.gainPct - a.gainPct : b.value - a.value));
    return list;
  }, [stats, sort]);

  const gainTotal = stats.reduce((s, x) => s + x.gain, 0);
  const costTotal = stats.reduce((s, x) => s + x.cost, 0);
  const lastValuation = db.valuations.map((v) => v.valuedAt).sort((a, b) => (a < b ? 1 : -1))[0];

  function addAsset() {
    if (!name.trim()) { setError('Nama aset belum diisi.'); return; }
    const parsed = cost ? parseAmount(cost) : { ok: true as const, value: 0, raw: '' };
    if (!parsed.ok) { setError(parsed.error); return; }
    actions.addAsset(
      { name: name.trim(), assetClass, platform: platform.trim() || '—', riskLevel: 2, currency: 'IDR', archivedAt: null },
      parsed.value
    );
    toast.show('Aset ditambahkan');
    setOpenAsset(false); setName(''); setPlatform(''); setCost(''); setError('');
  }

  function saveValues() {
    let count = 0;
    for (const [assetId, raw] of Object.entries(draft)) {
      if (!raw) continue;
      const parsed = parseAmount(raw);
      if (!parsed.ok) { toast.show(parsed.error); return; }
      actions.addValuation(assetId, parsed.value);
      count++;
    }
    toast.show(count ? `${count} nilai aset diperbarui` : 'Belum ada nilai yang diubah');
    setOpenValue(false);
    setDraft({});
  }

  return (
    <div className="stack">
      <div className="card">
        <div className="row-wrap" style={{ alignItems: 'flex-start' }}>
          <div className="stat">
            <span className="stat-label">Kekayaan bersih</span>
            <span className="stat-val"><Money value={breakdown.total} /></span>
            <span className="stat-sub">saldo + aset − utang</span>
          </div>
          <div className="row-wrap spacer">
            <button className="btn btn-ghost btn-sm" onClick={() => { setDraft({}); setOpenValue(true); }}>
              <Icon name="edit" size={14} /> Update nilai
            </button>
            <button className="btn btn-primary btn-sm" onClick={() => setOpenAsset(true)}>
              <Icon name="plus" size={14} /> Aset
            </button>
          </div>
        </div>

        <div className="grid-3" style={{ marginTop: 18 }}>
          <div>
            <span className="stat-label">Saldo akun</span>
            <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: '1.25rem', color: 'var(--ink)' }}><Money value={breakdown.cash} /></div>
          </div>
          <div>
            <span className="stat-label">Nilai aset</span>
            <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: '1.25rem', color: 'var(--ink)' }}><Money value={breakdown.assets} /></div>
          </div>
          <div>
            <span className="stat-label">Utang</span>
            <div style={{ fontFamily: 'var(--font-sans)', fontWeight: 700, fontSize: '1.25rem', color: 'var(--expense)' }}>− <Money value={breakdown.debts} /></div>
          </div>
        </div>
      </div>

      {stats.length > 0 && (
        <div className="card">
          <div className="card-head">
            <span className="card-title">Alokasi</span>
            <span className="right">
              untung/rugi <span style={{ color: gainTotal >= 0 ? 'var(--income)' : 'var(--expense)', fontWeight: 650 }}>
                <Money value={gainTotal} sign />
              </span>
              {costTotal > 0 && ` · ${((gainTotal / costTotal) * 100).toFixed(1).replace('.', ',')}%`}
            </span>
          </div>
          <div className="stack-sm">
            {alloc.map((a) => (
              <div key={a.name} style={{ display: 'grid', gap: 5 }}>
                <div className="row">
                  <span className="hint">{a.name}</span>
                  <span className="hint spacer">{Math.round(a.pct)}% · <Money value={a.value} /></span>
                </div>
                <Progress pct={a.pct} />
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="row-wrap">
        <span className="hint">Evaluasi {db.settings.evaluationPeriod === 'monthly' ? 'bulanan' : 'tahunan'} · terakhir {lastValuation ? formatDateID(lastValuation) : 'belum pernah'}</span>
        <div className="spacer" />
        <Tabs
          label="Urutkan aset"
          value={sort}
          onChange={setSort}
          options={[{ value: 'value', label: 'Nilai' }, { value: 'gain', label: 'Return' }]}
        />
      </div>

      {stats.length === 0 ? (
        <div className="card">
          <EmptyState
            icon="chart"
            title="Belum ada aset"
            body="Reksa dana, emas, deposito, atau saham. Catat modalnya, lalu perbarui nilainya tiap bulan — grafiknya terbentuk sendiri."
            action={<button className="btn btn-primary" onClick={() => setOpenAsset(true)}>Tambah aset</button>}
          />
        </div>
      ) : (
        <div className="grid-2" data-tour="aset-chart">
          {sorted.map((s) => {
            const points = series[s.asset.id] ?? [];
            const positive = s.gain >= 0;
            return (
              <div className="card asset-card rise" key={s.asset.id}>
                <div className="asset-top">
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div className="acct-name">{s.asset.name}</div>
                    <div className="acct-meta">
                      {CLASS_LABEL[s.asset.assetClass]} · {s.asset.platform}
                      {!s.hasValuation && ' · belum ada valuasi'}
                    </div>
                  </div>
                  <span className={`badge ${positive ? 'ok' : 'over'}`}>
                    {positive ? '+' : '−'}{Math.abs(s.gainPct).toFixed(1).replace('.', ',')}%
                  </span>
                </div>

                <div>
                  <div className="asset-value"><Money value={s.value} /></div>
                  <div className="hint">
                    modal <Money value={s.cost} /> ·{' '}
                    <span style={{ color: positive ? 'var(--income)' : 'var(--expense)', fontWeight: 650 }}>
                      <Money value={s.gain} sign />
                    </span>
                  </div>
                </div>

                <div className="asset-chart">
                  <Sparkline values={points} height={64} label={`Grafik nilai ${s.asset.name}`} />
                  <div className="row" style={{ marginTop: 4 }}>
                    <span className="hint">{points.length > 1 ? `${points.length} titik nilai` : 'tambah valuasi untuk melihat tren'}</span>
                    <button
                      className="btn btn-quiet btn-sm spacer"
                      onClick={() => { setDraft({ [s.asset.id]: '' }); setOpenValue(true); }}
                    >
                      Update nilai
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Sheet open={openAsset} onClose={() => setOpenAsset(false)} title="Aset baru">
        <div className="stack">
          <div className="field">
            <label htmlFor="as-name">Nama aset</label>
            <input id="as-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="mis. Reksa dana pasar uang" />
          </div>
          <div className="field">
            <label>Jenis</label>
            <div className="row-wrap">
              {(Object.keys(CLASS_LABEL) as AssetClass[]).map((k) => (
                <button key={k} className="chip" aria-pressed={assetClass === k} onClick={() => setAssetClass(k)}>
                  {CLASS_LABEL[k]}
                </button>
              ))}
            </div>
          </div>
          <div className="grid-2">
            <div className="field">
              <label htmlFor="as-platform">Platform</label>
              <input id="as-platform" className="input" value={platform} onChange={(e) => setPlatform(e.target.value)} placeholder="Bibit, Pegadaian…" />
            </div>
            <div className="field">
              <label htmlFor="as-cost">Modal awal</label>
              <input id="as-cost" className="input" inputMode="numeric" value={cost} onChange={(e) => setCost(formatTyping(e.target.value))} placeholder="0" />
            </div>
          </div>
          {error && <p className="error-text">{error}</p>}
          <button className="btn btn-primary btn-block btn-lg" onClick={addAsset}>Simpan aset</button>
        </div>
      </Sheet>

      <Sheet open={openValue} onClose={() => setOpenValue(false)} title="Update nilai sekarang">
        <div className="stack">
          <p className="hint">
            Isi nilai terbaru tiap aset. Cukup yang berubah — sisanya boleh dikosongkan. Snapshot disimpan per tanggal
            dan langsung muncul di grafik aset.
          </p>
          {stats.map((s) => (
            <div className="field" key={s.asset.id}>
              <label htmlFor={`val-${s.asset.id}`}>{s.asset.name} · sekarang {formatRp(s.value)}</label>
              <div className="amount-wrap">
                <span className="prefix">Rp</span>
                <input
                  id={`val-${s.asset.id}`}
                  className="input"
                  inputMode="numeric"
                  placeholder="0"
                  value={draft[s.asset.id] ?? ''}
                  onChange={(e) => setDraft({ ...draft, [s.asset.id]: formatTyping(e.target.value) })}
                />
              </div>
            </div>
          ))}
          <button className="btn btn-primary btn-block btn-lg" onClick={saveValues}>Simpan semua</button>
        </div>
      </Sheet>
    </div>
  );
}

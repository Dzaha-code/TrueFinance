import { useMemo, useState } from 'react';
import { useApp } from '../data/store.tsx';
import { EmptyState, Icon, Money, Progress, Sheet, Tabs, useToast } from '../components/ui.tsx';
import { active, essentialMonthly, spendByCategory } from '../domain/balances.ts';
import { averageSpendByCategory, budgetStatus, TEMPLATES, splitAmount } from '../domain/budgets.ts';
import { dueDates, monthlyEquivalent } from '../domain/recurring.ts';
import { formatNumber, formatRp, formatTyping, parseAmount } from '../lib/money.ts';
import { addMonths, daysBetween, formatDateID, lastNMonths, monthKey, monthLabel, MONTHS_ID, parseISO } from '../lib/date.ts';
import type { Budget, Bucket, Frequency } from '../domain/types.ts';

type Tab = 'budget' | 'berulang' | 'target' | 'utang';

export function Rencana() {
  const [tab, setTab] = useState<Tab>('budget');
  return (
    <div className="stack">
      <div data-tour="rencana-tabs">
      <Tabs
        label="Bagian rencana"
        block
        value={tab}
        onChange={setTab}
        options={[
          { value: 'budget', label: 'Budget', icon: 'chart' },
          { value: 'berulang', label: 'Berulang', icon: 'refresh' },
          { value: 'target', label: 'Target', icon: 'target' },
          { value: 'utang', label: 'Utang', icon: 'card' }
        ]}
      />
      </div>
      {tab === 'budget' && <BudgetTab />}
      {tab === 'berulang' && <RecurringTab />}
      {tab === 'target' && <GoalTab />}
      {tab === 'utang' && <DebtTab />}
    </div>
  );
}

/* ------------------------------------------------------------------ budget */

function BudgetTab() {
  const { db, actions } = useApp();
  const toast = useToast();
  const period = monthKey(new Date());
  const history = lastNMonths(3);

  const [editing, setEditing] = useState<Budget | null>(null);
  const [editAmount, setEditAmount] = useState('');
  const [editRollover, setEditRollover] = useState(false);
  const [editCat, setEditCat] = useState('');
  const [catOpen, setCatOpen] = useState(false);
  const [newCat, setNewCat] = useState('');
  const [newKind, setNewKind] = useState<'expense' | 'income'>('expense');
  const [newBucket, setNewBucket] = useState<Bucket>('need');

  const spent = useMemo(() => spendByCategory(active(db.txs), period), [db.txs, period]);
  const budgets = db.budgets.filter((b) => b.period === period);
  const expenseCats = db.categories.filter((c) => c.kind === 'expense');

  const withBudget = expenseCats
    .map((c) => ({ cat: c, budget: budgets.find((b) => b.categoryId === c.id) }))
    .filter((x) => x.budget) as { cat: typeof expenseCats[number]; budget: Budget }[];
  const withoutBudget = expenseCats.filter((c) => !budgets.some((b) => b.categoryId === c.id));

  const totalBudget = budgets.reduce((s, b) => s + b.amount, 0);
  const totalSpent = budgets.reduce((s, b) => s + (spent[b.categoryId] ?? 0), 0);
  const pct = totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 100) : 0;

  function openEdit(categoryId: string) {
    const existing = budgets.find((b) => b.categoryId === categoryId);
    setEditing(existing ?? null);
    setEditCat(categoryId);
    setEditAmount(existing ? formatNumber(existing.amount) : '');
    setEditRollover(existing?.rollover ?? false);
  }

  function saveEdit() {
    const parsed = parseAmount(editAmount);
    if (!parsed.ok) { toast.show(parsed.error); return; }
    actions.setBudget(editCat, period, parsed.value, editRollover);
    toast.show('Budget disimpan');
    setEditing(null);
    setEditCat('');
  }

  function fillFromHistory() {
    const avg = averageSpendByCategory(active(db.txs), history);
    let n = 0;
    for (const cat of withoutBudget) {
      const suggested = avg[cat.id];
      if (!suggested) continue;
      actions.setBudget(cat.id, period, suggested);
      n++;
    }
    toast.show(n ? `${n} budget diisi dari rata-rata 3 bulan` : 'Semua kategori sudah punya budget');
  }

  function applyTemplate(tplId: string) {
    const tpl = TEMPLATES.find((t) => t.id === tplId);
    if (!tpl) return;
    const income = active(db.txs)
      .filter((t) => t.type === 'income' && monthKey(t.occurredAt) === period)
      .reduce((s, t) => s + t.amount, 0) || 1_500_000;
    const split = splitAmount(income, tpl);
    const needs = expenseCats.filter((c) => c.bucket === 'need').slice(0, 3);
    const wants = expenseCats.filter((c) => c.bucket === 'want').slice(0, 2);
    needs.forEach((c) => actions.setBudget(c.id, period, Math.round(split.need / Math.max(1, needs.length) / 1000) * 1000));
    wants.forEach((c) => actions.setBudget(c.id, period, Math.round(split.want / Math.max(1, wants.length) / 1000) * 1000));
    toast.show(`Template ${tpl.name} diterapkan`);
  }

  function addCategory() {
    const name = newCat.trim();
    if (!name) return;
    if (db.categories.some((c) => c.name.toLowerCase() === name.toLowerCase())) { toast.show('Kategori itu sudah ada'); return; }
    actions.addCategory({ name, kind: newKind, bucket: newKind === 'income' ? 'need' : newBucket, color: '#8a8f8c', parentId: null });
    setNewCat('');
    toast.show(`Kategori "${name}" ditambahkan`);
  }

  const editCatName = db.categories.find((c) => c.id === editCat)?.name ?? '';

  return (
    <div className="stack">
      <div className="card" data-tour="rencana-budget">
        <div className="row-wrap" style={{ alignItems: 'flex-start' }}>
          <div className="stat">
            <span className="stat-label">Budget {monthLabel(period)}</span>
            <span className="stat-val sm"><Money value={totalBudget} /></span>
            <span className="stat-sub">
              terpakai <Money value={totalSpent} /> · {pct}%
            </span>
          </div>
          <div className="row-wrap spacer">
            <button className="btn btn-ghost btn-sm" onClick={fillFromHistory}>
              <Icon name="sparkle" size={14} /> Isi dari riwayat
            </button>
            <button className="btn btn-ghost btn-sm" onClick={() => setCatOpen(true)}>
              <Icon name="settings" size={14} /> Kategori
            </button>
          </div>
        </div>

        <div style={{ marginTop: 16 }}>
          <Progress pct={pct} level={pct >= 100 ? 'over' : pct >= 80 ? 'warn' : 'ok'} />
          <div className="row-wrap" style={{ marginTop: 10 }}>
            <span className="hint">Template:</span>
            {TEMPLATES.map((t) => (
              <button key={t.id} className="chip chip-sm" onClick={() => applyTemplate(t.id)}>{t.name}</button>
            ))}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <span className="card-title">Sudah diatur</span>
          <span className="right">{withBudget.length} kategori</span>
        </div>

        {withBudget.length === 0 ? (
          <EmptyState
            icon="chart"
            title="Belum ada budget"
            body="Mulai dari satu kategori yang paling sering kamu pakai. Angkanya bisa diubah kapan saja."
          />
        ) : (
          <div className="stack">
            {withBudget.map(({ cat, budget }) => {
              const s = spent[cat.id] ?? 0;
              const st = budgetStatus(budget.amount, s);
              const level = st.remaining < 0 ? 'over' : st.pct >= 80 ? 'warn' : 'ok';
              return (
                <div key={cat.id} style={{ display: 'grid', gap: 7 }}>
                  <div className="row">
                    <span style={{ fontSize: '.9rem', fontWeight: 600, color: 'var(--ink)' }}>{cat.name}</span>
                    <span className={`badge ${level === 'over' ? 'over' : level === 'warn' ? 'warn' : 'ok'}`}>
                      {st.remaining < 0 ? `Lewat ${formatRp(-st.remaining)}` : st.pct >= 80 ? st.label : 'Aman'}
                    </span>
                    <span className="hint spacer"><Money value={s} /> / <Money value={budget.amount} /></span>
                    <button className="btn btn-quiet btn-sm" onClick={() => openEdit(cat.id)}>Ubah</button>
                  </div>
                  <Progress pct={st.pct} level={level} />
                </div>
              );
            })}
          </div>
        )}
      </div>

      {withoutBudget.length > 0 && (
        <div className="card card-flat">
          <div className="card-head">
            <span className="card-title">Belum diatur</span>
            <span className="right">{withoutBudget.length} kategori</span>
          </div>
          <div className="row-wrap">
            {withoutBudget.map((cat) => (
              <button key={cat.id} className="chip" onClick={() => openEdit(cat.id)}>
                <Icon name="plus" size={13} /> {cat.name}
              </button>
            ))}
          </div>
          <p className="hint" style={{ marginTop: 10 }}>
            Kategori tanpa budget tetap tercatat pengeluarannya, hanya tidak dibatasi.
          </p>
        </div>
      )}

      {/* ubah budget */}
      <Sheet open={!!editCat} onClose={() => { setEditCat(''); setEditing(null); }} title={`Budget ${editCatName}`}>
        <div className="stack">
          <div className="field">
            <label htmlFor="bud-amount">Batas bulan ini</label>
            <div className="amount-wrap">
              <span className="prefix">Rp</span>
              <input
                id="bud-amount" className="input" inputMode="numeric" placeholder="0"
                value={editAmount}
                onChange={(e) => setEditAmount(formatTyping(e.target.value))}
              />
            </div>
            <span className="hint">Sisa bulan lalu bisa dibawa ke bulan ini jika rollover aktif.</span>
          </div>
          <label className="row" style={{ cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={editRollover}
              onChange={(e) => setEditRollover(e.target.checked)}
              style={{ width: 18, height: 18, accentColor: 'var(--accent)' }}
            />
            <span style={{ fontSize: '.9rem' }}>Bawa sisa bulan lalu (rollover)</span>
          </label>
          <div className="row-wrap">
            <button className="btn btn-primary btn-lg" style={{ flex: 1 }} onClick={saveEdit}>Simpan budget</button>
            {editing && (
              <button
                className="btn btn-quiet btn-danger"
                onClick={() => { actions.removeBudget(editing.id); setEditCat(''); setEditing(null); toast.show('Budget dihapus'); }}
              >
                Hapus
              </button>
            )}
          </div>
        </div>
      </Sheet>

      {/* kelola kategori */}
      <Sheet open={catOpen} onClose={() => setCatOpen(false)} title="Kategori">
        <div className="stack">
          <div className="field">
            <label htmlFor="new-cat">Tambah kategori</label>
            <div className="row">
              <input
                id="new-cat" className="input" placeholder="mis. Bensin, Servis motor"
                value={newCat}
                onChange={(e) => setNewCat(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addCategory(); } }}
              />
              <button className="btn btn-ghost" onClick={addCategory}>Tambah</button>
            </div>
          </div>

          <div className="row-wrap">
            <Tabs
              label="Jenis kategori"
              value={newKind}
              onChange={setNewKind}
              options={[{ value: 'expense', label: 'Pengeluaran' }, { value: 'income', label: 'Pemasukan' }]}
            />
            {newKind === 'expense' && (
              <Tabs
                label="Kelompok kebutuhan"
                value={newBucket}
                onChange={setNewBucket}
                options={[
                  { value: 'need', label: 'Wajib' },
                  { value: 'want', label: 'Keinginan' },
                  { value: 'saving', label: 'Tabungan' }
                ]}
              />
            )}
          </div>

          <hr className="divider" />

          <div className="stack-sm">
            {(['expense', 'income'] as const).map((kind) => (
              <div key={kind}>
                <span className="label">{kind === 'expense' ? 'Pengeluaran' : 'Pemasukan'}</span>
                <div className="row-wrap" style={{ marginTop: 6 }}>
                  {db.categories.filter((c) => c.kind === kind).map((c) => (
                    <span key={c.id} className="chip chip-static chip-sm">{c.name}</span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </Sheet>
    </div>
  );
}

/* --------------------------------------------------------------- berulang */

function RecurringTab() {
  const { db, actions } = useApp();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [accountId, setAccountId] = useState(db.accounts[0]?.id ?? '');
  const [dayOfMonth, setDayOfMonth] = useState('1');
  const [mode, setMode] = useState<'auto' | 'confirm'>('confirm');
  const [frequency, setFrequency] = useState<Frequency>('monthly');
  const [error, setError] = useState('');

  const totalMonthly = db.recurring.filter((r) => r.active).reduce((s, r) => s + monthlyEquivalent(r), 0);

  function save() {
    const parsed = parseAmount(amount);
    if (!title.trim()) { setError('Nama pengeluaran belum diisi.'); return; }
    if (!parsed.ok) { setError(parsed.error); return; }
    if (!accountId) { setError('Pilih akun.'); return; }
    const day = Math.min(31, Math.max(1, Number(dayOfMonth) || 1));
    const now = new Date();
    const next = new Date(now.getFullYear(), now.getMonth() + (now.getDate() >= day ? 1 : 0), Math.min(day, 28));
    actions.addRecurring({
      title: title.trim(),
      type: 'expense',
      amount: parsed.value,
      accountId,
      categoryId: categoryId || null,
      frequency,
      interval: 1,
      dayOfMonth: frequency === 'monthly' ? day : null,
      nextDueDate: `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}`,
      mode,
      endDate: null
    });
    toast.show('Pengeluaran berulang dibuat');
    setOpen(false); setTitle(''); setAmount(''); setError('');
  }

  return (
    <div className="stack">
      <div className="card">
        <div className="card-head">
          <span className="card-title">Berulang aktif</span>
          <span className="right">± <Money value={totalMonthly} /> / bulan</span>
        </div>

        {db.recurring.length === 0 ? (
          <EmptyState
            icon="calendar"
            title="Belum ada transaksi berulang"
            body="Kos, langganan, dan cicilan paling enak dicatat sekali lalu berjalan sendiri."
            action={<button className="btn btn-primary" onClick={() => setOpen(true)}>Tambah</button>}
          />
        ) : (
          <div className="txlist">
            {db.recurring.map((r) => {
              const pending = dueDates(r);
              return (
                <div key={r.id} style={{ padding: '10px 0', borderBottom: '1px solid var(--line)' }}>
                  <div className="txrow" style={{ borderBottom: 0, padding: '2px 4px' }}>
                    <span className="ic"><Icon name="refresh" size={15} /></span>
                    <span style={{ minWidth: 0 }}>
                      <div className="t">{r.title}</div>
                      <div className="s">
                        Berikutnya {formatDateID(r.nextDueDate)} · {r.mode === 'auto' ? 'otomatis' : 'konfirmasi'}
                        {!r.active && ' · nonaktif'}
                        {pending.length > 0 && ` · ${pending.length} menunggu`}
                      </div>
                    </span>
                    <span className="a"><Money value={r.amount} /></span>
                  </div>
                  <div className="row-wrap" style={{ paddingLeft: 46 }}>
                    {pending.length > 0 && (
                      <button className="btn btn-primary btn-sm" onClick={() => { actions.runRecurring(r.id); toast.show('Transaksi dicatat'); }}>
                        Catat sekarang
                      </button>
                    )}
                    {pending.length > 0 && (
                      <button className="btn btn-quiet btn-sm" onClick={() => { actions.skipRecurring(r.id); toast.show('Jatuh tempo dilewati'); }}>
                        Lewati
                      </button>
                    )}
                    <button className="btn btn-quiet btn-sm" onClick={() => actions.toggleRecurring(r.id)}>
                      {r.active ? 'Nonaktifkan' : 'Aktifkan'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="row" style={{ marginTop: 12 }}>
          <button className="btn btn-ghost btn-sm" onClick={() => setOpen(true)}>
            <Icon name="plus" size={14} /> Tambah berulang
          </button>
        </div>
      </div>

      <p className="hint">
        Mode otomatis mencatat sendiri saat aplikasi dibuka (termasuk yang terlewat). Mode konfirmasi menunggu persetujuanmu.
      </p>

      <Sheet open={open} onClose={() => setOpen(false)} title="Transaksi berulang baru">
        <div className="stack">
          <div className="field">
            <label htmlFor="rec-title">Nama</label>
            <input id="rec-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="mis. Bayar kos" />
          </div>
          <div className="grid-2">
            <div className="field">
              <label htmlFor="rec-amount">Nominal</label>
              <input id="rec-amount" className="input" inputMode="numeric" value={amount} onChange={(e) => setAmount(formatTyping(e.target.value))} placeholder="0" />
            </div>
            <div className="field">
              <label htmlFor="rec-day">Tanggal tiap bulan</label>
              <input id="rec-day" className="input" inputMode="numeric" maxLength={2} value={dayOfMonth} onChange={(e) => setDayOfMonth(e.target.value.replace(/\D/g, ''))} />
            </div>
          </div>
          <div className="grid-2">
            <div className="field">
              <label htmlFor="rec-cat">Kategori</label>
              <select id="rec-cat" className="select" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                <option value="">Tanpa kategori</option>
                {db.categories.filter((c) => c.kind === 'expense').map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="rec-acc">Akun</label>
              <select id="rec-acc" className="select" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                {db.accounts.filter((a) => !a.archivedAt).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>
          </div>
          <div className="field">
            <label>Frekuensi</label>
            <div className="row-wrap">
              {(['monthly', 'weekly', 'yearly'] as Frequency[]).map((f) => (
                <button key={f} className="chip" aria-pressed={frequency === f} onClick={() => setFrequency(f)}>
                  {f === 'monthly' ? 'Bulanan' : f === 'weekly' ? 'Mingguan' : 'Tahunan'}
                </button>
              ))}
            </div>
          </div>
          <div className="field">
            <label>Mode</label>
            <Tabs
              label="Mode pencatatan"
              value={mode}
              onChange={setMode}
              options={[{ value: 'confirm', label: 'Minta konfirmasi' }, { value: 'auto', label: 'Otomatis' }]}
            />
          </div>
          {error && <p className="error-text">{error}</p>}
          <button className="btn btn-primary btn-block btn-lg" onClick={save}>Simpan</button>
        </div>
      </Sheet>
    </div>
  );
}

/* ------------------------------------------------------------------ target */

function GoalTab() {
  const { db, actions } = useApp();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [error, setError] = useState('');
  const [draftFund, setDraftFund] = useState<Record<string, string>>({});

  const periods = lastNMonths(3);
  const essential = essentialMonthly(active(db.txs), db.categories, periods);
  const months = db.settings.emergencyMonths;
  const emergencyTarget = essential * months;

  const emergencyGoal = db.goals.find((g) => g.name.toLowerCase() === 'dana darurat');
  const saved = (goalId: string) => db.contributions.filter((c) => c.goalId === goalId).reduce((s, c) => s + c.amount, 0);

  function ensureEmergencyGoal(): string {
    if (emergencyGoal) return emergencyGoal.id;
    const id = 'goal_darurat_' + Date.now().toString(36);
    actions.replaceDb({
      ...db,
      goals: [...db.goals, {
        id,
        name: 'Dana darurat',
        targetAmount: emergencyTarget || 5_000_000,
        targetDate: null,
        accountId: null,
        priority: 1,
        createdAt: new Date().toISOString()
      }]
    });
    return id;
  }

  function contribute(goalId: string, raw: string) {
    const parsed = parseAmount(raw);
    if (!parsed.ok) { toast.show(parsed.error); return; }
    actions.contributeGoal(goalId, parsed.value);
    setDraftFund((prev) => ({ ...prev, [goalId]: '' }));
    toast.show(`Dana ${formatRp(parsed.value)} tercatat`);
  }

  function saveGoal() {
    const parsed = parseAmount(target);
    if (!name.trim()) { setError('Nama target belum diisi.'); return; }
    if (!parsed.ok) { setError(parsed.error); return; }
    actions.addGoal({ name: name.trim(), targetAmount: parsed.value, targetDate: null, accountId: null, priority: db.goals.length + 1 });
    toast.show('Target dibuat');
    setOpen(false); setName(''); setTarget(''); setError('');
  }

  const others = db.goals.filter((g) => g.name.toLowerCase() !== 'dana darurat');
  const emergencyHave = emergencyGoal ? saved(emergencyGoal.id) : 0;
  const emergencyPct = emergencyTarget > 0 ? (emergencyHave / emergencyTarget) * 100 : 0;

  return (
    <div className="stack">
      <div className="card">
        <div className="card-head">
          <span className="card-title">Dana darurat</span>
          <span className="right">{months}× pengeluaran wajib</span>
        </div>

        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
          <span className="stat-val sm"><Money value={emergencyHave} /></span>
          <span className="hint">target <Money value={emergencyTarget} /></span>
        </div>
        <Progress pct={emergencyPct} level={emergencyPct >= 100 ? 'ok' : 'warn'} />

        <div className="row" style={{ marginTop: 14 }}>
          <input
            className="input"
            inputMode="numeric"
            placeholder={essential > 0 ? `mis. ${formatRp(Math.round(essential / 2))}` : 'Nominal'}
            aria-label="Isi dana darurat"
            value={draftFund.emergency ?? ''}
            onChange={(e) => setDraftFund({ ...draftFund, emergency: formatTyping(e.target.value) })}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                contribute(ensureEmergencyGoal(), draftFund.emergency ?? '');
              }
            }}
          />
          <button
            className="btn btn-primary"
            onClick={() => contribute(ensureEmergencyGoal(), draftFund.emergency ?? '')}
          >
            Sisihkan
          </button>
        </div>
        <p className="hint" style={{ marginTop: 8 }}>
          Catatan komitmen: setiap kali kamu menyisihkan uang, catat di sini. Saldo rekening tidak berubah otomatis —
          pindahkan uangnya sendiri ke tabungan, lalu catat.
        </p>
        <p className="hint">
          Target dihitung dari rata-rata pengeluaran wajib 3 bulan: <Money value={essential} /> per bulan.
        </p>
      </div>

      <div className="card">
        <div className="card-head">
          <span className="card-title">Target lain</span>
          <button className="btn btn-ghost btn-sm right" onClick={() => setOpen(true)}>
            <Icon name="plus" size={14} /> Target
          </button>
        </div>

        {others.length === 0 ? (
          <EmptyState
            icon="target"
            title="Belum ada target"
            body="Laptop, biaya kuliah, atau liburan. Target membuat menabung punya arah dan tanggal."
            action={<button className="btn btn-primary" onClick={() => setOpen(true)}>Buat target</button>}
          />
        ) : (
          <div className="stack">
            {others.map((g) => {
              const have = saved(g.id);
              const pct = g.targetAmount > 0 ? (have / g.targetAmount) * 100 : 0;
              return (
                <div key={g.id} style={{ display: 'grid', gap: 7 }}>
                  <div className="row">
                    <span style={{ fontWeight: 600, color: 'var(--ink)' }}>{g.name}</span>
                    <span className="hint spacer"><Money value={have} /> / <Money value={g.targetAmount} /> · {Math.round(pct)}%</span>
                  </div>
                  <Progress pct={pct} />
                  <div className="row">
                    <input
                      className="input"
                      inputMode="numeric"
                      placeholder="Tambah dana"
                      aria-label={`Tambah dana untuk ${g.name}`}
                      value={draftFund[g.id] ?? ''}
                      onChange={(e) => setDraftFund({ ...draftFund, [g.id]: formatTyping(e.target.value) })}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); contribute(g.id, draftFund[g.id] ?? ''); } }}
                    />
                    <button className="btn btn-ghost" onClick={() => contribute(g.id, draftFund[g.id] ?? '')}>Simpan</button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Sheet open={open} onClose={() => setOpen(false)} title="Target baru">
        <div className="stack">
          <div className="field">
            <label htmlFor="goal-name">Nama target</label>
            <input id="goal-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="mis. Laptop baru" />
          </div>
          <div className="field">
            <label htmlFor="goal-target">Nominal target</label>
            <div className="amount-wrap">
              <span className="prefix">Rp</span>
              <input
                id="goal-target" className="input" inputMode="numeric" placeholder="0"
                value={target}
                onChange={(e) => setTarget(formatTyping(e.target.value))}
              />
            </div>
          </div>
          {error && <p className="error-text">{error}</p>}
          <button className="btn btn-primary btn-block btn-lg" onClick={saveGoal}>Simpan target</button>
        </div>
      </Sheet>
    </div>
  );
}

/* ------------------------------------------------------------------- utang */

function DebtTab() {
  const { db, actions } = useApp();
  const toast = useToast();
  const [direction, setDirection] = useState<'owe' | 'owed'>('owe');
  const [open, setOpen] = useState(false);
  const [counterparty, setCounterparty] = useState('');
  const [principal, setPrincipal] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [paying, setPaying] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [error, setError] = useState('');

  const openDebts = db.debts.filter((d) => d.status === 'open' && d.direction === direction);
  const paidDebts = db.debts.filter((d) => d.status === 'paid' && d.direction === direction);
  const totalOpen = openDebts.reduce((s, d) => s + d.principal, 0);

  function save() {
    const parsed = parseAmount(principal);
    if (!counterparty.trim()) { setError('Nama pihak belum diisi.'); return; }
    if (!parsed.ok) { setError(parsed.error); return; }
    actions.addDebt({
      direction,
      counterparty: counterparty.trim(),
      principal: parsed.value,
      interestRate: null,
      dueDate: dueDate || null,
      note: undefined
    });
    toast.show('Catatan dibuat');
    setOpen(false); setCounterparty(''); setPrincipal(''); setDueDate(''); setError('');
  }

  const payingDebt = db.debts.find((d) => d.id === paying);

  return (
    <div className="stack">
      <Tabs
        label="Arah utang"
        block
        value={direction}
        onChange={setDirection}
        options={[
          { value: 'owe', label: 'Aku berutang' },
          { value: 'owed', label: 'Orang berutang padaku' }
        ]}
      />

      <div className="card">
        <div className="card-head">
          <span className="card-title">
            {direction === 'owe' ? 'Yang harus aku bayar' : 'Yang harus dibayar ke aku'}
          </span>
          <span className="right">
            {openDebts.length} · <Money value={totalOpen} />
          </span>
        </div>

        {openDebts.length === 0 ? (
          <EmptyState
            icon="card"
            title="Tidak ada catatan terbuka"
            body={direction === 'owe'
              ? 'Paylater, cicilan, atau pinjam ke teman bisa dicatat di sini beserta jatuh temponya.'
              : 'Kalau kamu meminjamkan uang ke teman, catat di sini agar tidak lupa.'}
            action={<button className="btn btn-primary" onClick={() => setOpen(true)}>Catat</button>}
          />
        ) : (
          <div className="txlist">
            {openDebts.map((d) => {
              const days = d.dueDate ? daysBetween(new Date(), `${d.dueDate}T09:00:00`) : null;
              return (
                <div key={d.id} style={{ padding: '12px 0', borderBottom: '1px solid var(--line)' }}>
                  <div className="txrow" style={{ borderBottom: 0, padding: '0 4px' }}>
                    <span className="ic"><Icon name={direction === 'owe' ? 'up' : 'down'} size={15} /></span>
                    <span style={{ minWidth: 0 }}>
                      <div className="t">{d.counterparty}</div>
                      <div className="s">
                        {d.dueDate ? `Jatuh tempo ${formatDateID(d.dueDate)}` : 'Tanpa jatuh tempo'}
                        {days !== null && days >= 0 ? ` · ${days} hari lagi` : ''}
                        {days !== null && days < 0 ? ' · sudah lewat' : ''}
                      </div>
                    </span>
                    <span className="a"><Money value={d.principal} /></span>
                  </div>
                  <div className="row-wrap" style={{ paddingLeft: 46, marginTop: 6 }}>
                    <button
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        actions.settleDebt(d.id);
                        toast.show('Ditandai lunas dan dipindah ke arsip', {
                          label: 'Urungkan',
                          run: () => actions.reopenDebt(d.id)
                        });
                      }}
                    >
                      <Icon name="check" size={14} /> Tandai lunas
                    </button>
                    <button className="btn btn-quiet btn-sm" onClick={() => { setPaying(d.id); setPayAmount(''); }}>
                      Bayar sebagian
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {paidDebts.length > 0 && (
        <div className="card">
          <div className="card-head">
            <span className="card-title">Arsip lunas</span>
            <span className="right">{paidDebts.length}</span>
          </div>
          <DebtArchive debts={paidDebts} onReopen={(id) => { actions.reopenDebt(id); toast.show('Dibuka kembali'); }} />
        </div>
      )}

      <Sheet open={open} onClose={() => setOpen(false)} title={direction === 'owe' ? 'Catat utang' : 'Catat piutang'}>
        <div className="stack">
          <div className="field">
            <label htmlFor="debt-name">{direction === 'owe' ? 'Kepada siapa' : 'Siapa yang berutang'}</label>
            <input
              id="debt-name" className="input" value={counterparty}
              placeholder={direction === 'owe' ? 'mis. Paylater, Budi' : 'mis. Dinda'}
              onChange={(e) => setCounterparty(e.target.value)}
            />
          </div>
          <div className="grid-2">
            <div className="field">
              <label htmlFor="debt-amount">Nominal</label>
              <input id="debt-amount" className="input" inputMode="numeric" value={principal} onChange={(e) => setPrincipal(formatTyping(e.target.value))} placeholder="0" />
            </div>
            <div className="field">
              <label htmlFor="debt-due">Jatuh tempo (opsional)</label>
              <input id="debt-due" className="input" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </div>
          </div>
          {error && <p className="error-text">{error}</p>}
          <button className="btn btn-primary btn-block btn-lg" onClick={save}>Simpan</button>
        </div>
      </Sheet>

      <Sheet open={!!paying} onClose={() => setPaying(null)} title={`Bayar ${payingDebt?.counterparty ?? ''}`}>
        <div className="stack">
          <p className="hint">
            Sisa saat ini <Money value={payingDebt?.principal ?? 0} />. Pembayaran penuh akan menandai lunas otomatis.
          </p>
          <div className="amount-wrap">
            <span className="prefix">Rp</span>
            <input
              className="input" inputMode="numeric" placeholder="0" autoFocus
              value={payAmount}
              onChange={(e) => setPayAmount(formatTyping(e.target.value))}
            />
          </div>
          <button
            className="btn btn-primary btn-block btn-lg"
            onClick={() => {
              if (!paying) return;
              const parsed = parseAmount(payAmount);
              if (!parsed.ok) { toast.show(parsed.error); return; }
              actions.payDebt(paying, parsed.value);
              setPaying(null); setPayAmount('');
              toast.show('Pembayaran dicatat');
            }}
          >
            Simpan pembayaran
          </button>
        </div>
      </Sheet>
    </div>
  );
}

function DebtArchive({ debts, onReopen }: { debts: { id: string; counterparty: string; principal: number; paidAt?: string | null }[]; onReopen: (id: string) => void }) {
  const groups = new Map<string, Map<string, typeof debts>>();
  for (const d of debts) {
    const when = d.paidAt ? parseISO(d.paidAt) : new Date();
    const year = String(when.getFullYear());
    const month = MONTHS_ID[when.getMonth()];
    if (!groups.has(year)) groups.set(year, new Map());
    const months = groups.get(year)!;
    months.set(month, [...(months.get(month) ?? []), d]);
  }

  return (
    <div className="archive">
      {[...groups.entries()].sort((a, b) => Number(b[0]) - Number(a[0])).map(([year, months]) => (
        <details className="archive-year" key={year} open>
          <summary>
            <Icon name="calendar" size={14} /> {year}
            <span className="hint spacer">{[...months.values()].reduce((s, list) => s + list.length, 0)} lunas</span>
          </summary>
          {[...months.entries()].map(([month, list]) => (
            <details className="archive-month" key={month} open>
              <summary>{month} <span className="hint spacer">{list.length}</span></summary>
              <div className="archive-body">
                {list.map((d) => (
                  <div className="archive-row" key={d.id}>
                    <span className="date">{d.paidAt ? formatDateID(d.paidAt) : '—'}</span>
                    <span>{d.counterparty}</span>
                    <span className="amt"><Money value={d.principal} /></span>
                    <button className="btn btn-quiet btn-sm" onClick={() => onReopen(d.id)}>Buka</button>
                  </div>
                ))}
              </div>
            </details>
          ))}
        </details>
      ))}
    </div>
  );
}

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useApp } from '../data/store.tsx';
import { formatRp, formatTyping, parseAmount } from '../lib/money.ts';
import { nowISO } from '../lib/date.ts';
import { institutionById } from '../data/institutions.ts';
import { Icon, Sheet, Tabs, useToast } from './ui.tsx';
import type { Tx, TxType } from '../domain/types.ts';

interface QuickAddApi {
  open: (tx?: Tx, initialType?: TxType) => void;
  close: () => void;
  isOpen: boolean;
}

const QuickAddContext = createContext<QuickAddApi>({ open: () => undefined, close: () => undefined, isOpen: false });

export function useQuickAdd(): QuickAddApi {
  return useContext(QuickAddContext);
}

const TYPE_LABEL: Record<TxType, string> = { expense: 'Keluar', income: 'Masuk', transfer: 'Transfer' };
const NEW_ACCOUNT = '__new';

export function QuickAddProvider({ children }: { children: ReactNode }) {
  const { db, actions } = useApp();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Tx | null>(null);

  const [type, setType] = useState<TxType>('expense');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [accountId, setAccountId] = useState<string>('');
  const [toAccountId, setToAccountId] = useState<string>('');
  const [fee, setFee] = useState('');
  const [note, setNote] = useState('');
  const [showNote, setShowNote] = useState(false);
  const [error, setError] = useState('');
  const [newAccName, setNewAccName] = useState('');

  const amountRef = useRef<HTMLInputElement>(null);

  const accounts = useMemo(() => db.accounts.filter((a) => !a.archivedAt), [db.accounts]);

  const favouriteCategories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const tx of db.txs) {
      if (tx.deletedAt || !tx.categoryId || tx.type === 'transfer') continue;
      counts.set(tx.categoryId, (counts.get(tx.categoryId) ?? 0) + 1);
    }
    const pool = db.categories.filter((c) => c.kind === (type === 'income' ? 'income' : 'expense'));
    return pool
      .map((c) => ({ c, n: counts.get(c.id) ?? 0 }))
      .sort((a, b) => b.n - a.n)
      .slice(0, 5)
      .map((x) => x.c);
  }, [db.txs, db.categories, type]);

  const lastAccount = useMemo(() => {
    const recent = db.txs.find((t) => !t.deletedAt);
    return recent?.accountId ?? accounts[0]?.id ?? '';
  }, [db.txs, accounts]);

  const reset = useCallback(() => {
    setType('expense');
    setAmount('');
    setCategoryId('');
    setAccountId(lastAccount);
    setToAccountId(accounts.find((a) => a.id !== lastAccount)?.id ?? '');
    setFee('');
    setNote('');
    setShowNote(false);
    setError('');
    setNewAccName('');
  }, [accounts, lastAccount]);

  const openSheet = useCallback((tx?: Tx, initialType?: TxType) => {
    if (tx) {
      setEditing(tx);
      setType(tx.type);
      setAmount(formatTyping(String(tx.amount)));
      setCategoryId(tx.categoryId ?? '');
      setAccountId(tx.accountId);
      setToAccountId(tx.toAccountId ?? '');
      setFee(tx.fee ? formatTyping(String(tx.fee)) : '');
      setNote(tx.note ?? '');
      setShowNote(!!tx.note);
      setError('');
      setNewAccName('');
      setOpen(true);
    } else {
      setEditing(null);
      reset();
      if (initialType) setType(initialType);
      setOpen(true);
    }
  }, [reset]);

  const close = useCallback(() => {
    setOpen(false);
    setEditing(null);
  }, []);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => amountRef.current?.focus(), 70);
    return () => clearTimeout(timer);
  }, [open]);

  const parsed = parseAmount(amount);
  const preview = parsed.ok ? parsed.value : 0;
  const categories = type === 'transfer'
    ? []
    : db.categories.filter((c) => c.kind === (type === 'income' ? 'income' : 'expense'));

  function createDestination() {
    const name = newAccName.trim();
    if (!name) { setError('Nama akun baru belum diisi.'); return; }
    const created = actions.addAccount({
      name,
      type: 'cash',
      openingBalance: 0,
      color: '#8a8f8c'
    });
    setToAccountId(created.id);
    setNewAccName('');
    setError('');
    toast.show(`Akun "${name}" dibuat`);
  }

  function submit(keepOpen: boolean) {
    if (!parsed.ok) { setError(parsed.error); amountRef.current?.focus(); return; }
    if (!accountId) { setError('Pilih akun dulu.'); return; }

    const isNewDest = toAccountId === NEW_ACCOUNT;
    if (type === 'transfer') {
      if (isNewDest) { setError('Buat akun tujuan dulu, lalu pilih.'); return; }
      if (!toAccountId) { setError('Pilih akun tujuan.'); return; }
      if (toAccountId === accountId) { setError('Akun asal dan tujuan tidak boleh sama.'); return; }
    } else if (!categoryId) {
      setError('Pilih kategori dulu.');
      return;
    }

    const feeParsed = fee ? parseAmount(fee) : { ok: true as const, value: 0, raw: '' };
    const feeValue = feeParsed.ok ? feeParsed.value : 0;

    if (editing) {
      actions.updateTx(editing.id, {
        type,
        amount: parsed.value,
        accountId,
        toAccountId: type === 'transfer' ? toAccountId : null,
        fee: type === 'transfer' ? feeValue : 0,
        categoryId: type === 'transfer' ? null : categoryId,
        note: note.trim() || undefined,
        updatedAt: nowISO()
      });
      toast.show('Perubahan disimpan');
      close();
      return;
    }

    const created = actions.addTx({
      type,
      amount: parsed.value,
      accountId,
      toAccountId: type === 'transfer' ? toAccountId : null,
      fee: type === 'transfer' ? feeValue : 0,
      categoryId: type === 'transfer' ? null : categoryId,
      note: note.trim() || undefined,
      occurredAt: nowISO()
    });

    const cat = db.categories.find((c) => c.id === categoryId);
    const to = db.accounts.find((a) => a.id === toAccountId);
    toast.show(
      type === 'transfer'
        ? `Transfer ${formatRp(parsed.value)} ke ${to?.name ?? 'akun'} tersimpan`
        : `${TYPE_LABEL[type]} · ${formatRp(parsed.value)}${cat ? ` · ${cat.name}` : ''} tersimpan`,
      { label: 'Urungkan', run: () => actions.deleteTx(created.id) }
    );

    if (keepOpen) {
      setAmount('');
      setNote('');
      setError('');
      amountRef.current?.focus();
    } else {
      close();
    }
  }

  const api = useMemo(() => ({ open: openSheet, close, isOpen: open }), [openSheet, close, open]);
  const destination = accounts.find((a) => a.id === toAccountId);

  return (
    <QuickAddContext.Provider value={api}>
      {children}

      <Sheet open={open} onClose={close} title={editing ? 'Ubah transaksi' : 'Tambah cepat'}>
        <form
          onSubmit={(e) => { e.preventDefault(); submit(false); }}
          className="stack"
          autoComplete="off"
        >
          <Tabs
            label="Tipe transaksi"
            block
            value={type}
            onChange={(v) => { setType(v); setCategoryId(''); setError(''); }}
            options={[
              { value: 'expense', label: 'Keluar', icon: 'up' },
              { value: 'income', label: 'Masuk', icon: 'down' },
              { value: 'transfer', label: 'Transfer', icon: 'swap' }
            ]}
          />

          <div className="field">
            <label htmlFor="qa-amount">Nominal</label>
            <div className="amount-wrap">
              <span className="prefix">Rp</span>
              <input
                id="qa-amount"
                ref={amountRef}
                className="input input-amount"
                inputMode="numeric"
                placeholder="0"
                value={amount}
                onChange={(e) => { setAmount(formatTyping(e.target.value)); setError(''); }}
                aria-describedby="qa-amount-hint"
              />
            </div>
            <span className="hint" id="qa-amount-hint">
              {amount && !parsed.ok
                ? parsed.error
                : preview > 0
                  ? `Tersimpan sebagai ${formatRp(preview)}`
                  : 'Bisa ketik 50rb, 1,5jt, atau 2jt500.'}
            </span>
          </div>

          {type !== 'transfer' && (
            <div className="field">
              <label>Kategori</label>
              <div className="row-wrap">
                {favouriteCategories.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className="chip"
                    aria-pressed={categoryId === c.id}
                    onClick={() => setCategoryId(c.id)}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
              <select
                className="select"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                aria-label="Semua kategori"
              >
                <option value="">Pilih kategori…</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
          )}

          <div className={type === 'transfer' ? 'grid-2' : 'field'}>
            <div className="field">
              <label htmlFor="qa-account">{type === 'transfer' ? 'Dari akun' : 'Akun'}</label>
              <select id="qa-account" className="select" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </div>

            {type === 'transfer' && (
              <div className="field">
                <label htmlFor="qa-to">Ke akun</label>
                <select
                  id="qa-to"
                  className="select"
                  value={toAccountId}
                  onChange={(e) => { setToAccountId(e.target.value); setError(''); }}
                >
                  <option value="">Pilih akun…</option>
                  {accounts.filter((a) => a.id !== accountId).map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                  <option value={NEW_ACCOUNT}>＋ Akun baru…</option>
                </select>
              </div>
            )}
          </div>

          {type === 'transfer' && toAccountId === NEW_ACCOUNT && (
            <div className="card card-flat" style={{ display: 'grid', gap: 8 }}>
              <span className="hint">
                Contoh: kamu pinjam uang teman untuk makan. Buat dompet "Pinjaman Budi" lalu transfer ke situ —
                utangnya tetap terlihat.
              </span>
              <div className="row">
                <input
                  className="input"
                  placeholder="Nama akun baru, mis. Pinjaman Budi"
                  value={newAccName}
                  onChange={(e) => setNewAccName(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); createDestination(); } }}
                />
                <button type="button" className="btn btn-ghost" onClick={createDestination}>Buat</button>
              </div>
            </div>
          )}

          {type === 'transfer' && destination && (
            <p className="hint" style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <Icon name="swap" size={14} />
              Uang pindah dari {accounts.find((a) => a.id === accountId)?.name ?? '—'} ke {destination.name}
              {destination.institution && ` · ${institutionById(destination.institution)?.name ?? ''}`}
            </p>
          )}

          {type === 'transfer' && (
            <div className="field">
              <label htmlFor="qa-fee">Biaya admin (opsional)</label>
              <input
                id="qa-fee"
                className="input"
                inputMode="numeric"
                placeholder="0"
                value={fee}
                onChange={(e) => setFee(formatTyping(e.target.value))}
              />
            </div>
          )}

          {showNote ? (
            <div className="field">
              <label htmlFor="qa-note">Catatan</label>
              <input
                id="qa-note"
                className="input"
                placeholder="mis. makan siang di kantin"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
          ) : (
            <button type="button" className="btn btn-quiet" onClick={() => setShowNote(true)} style={{ justifySelf: 'start' }}>
              <Icon name="plus" size={14} /> Tambah catatan
            </button>
          )}

          {error && <p className="error-text" role="alert">{error}</p>}

          <div className="row-wrap">
            <button type="submit" className="btn btn-primary btn-lg" style={{ flex: 1 }}>
              {editing ? 'Simpan perubahan' : 'Simpan'}
            </button>
            {!editing && (
              <button type="button" className="btn btn-ghost btn-lg" onClick={() => submit(true)}>
                Simpan &amp; tambah lagi
              </button>
            )}
          </div>
          <p className="hint">Enter menyimpan, Esc menutup. Setelah tersimpan kamu tetap di layar ini.</p>
        </form>
      </Sheet>
    </QuickAddContext.Provider>
  );
}

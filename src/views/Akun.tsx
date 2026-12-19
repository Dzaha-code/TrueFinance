import { useMemo, useState } from 'react';
import { useApp } from '../data/store.tsx';
import { INSTITUTIONS, institutionById, BANK_LIST, EWALLET_LIST } from '../data/institutions.ts';
import { EmptyState, Icon, Money, Sheet, useToast } from '../components/ui.tsx';
import { balances } from '../domain/balances.ts';
import { formatTyping, parseAmount } from '../lib/money.ts';
import { inkOn } from '../lib/color.ts';
import type { Account, AccountType } from '../domain/types.ts';

const TYPE_LABEL: Record<AccountType, string> = {
  cash: 'Tunai',
  bank: 'Bank',
  ewallet: 'E-wallet',
  savings: 'Tabungan',
  other: 'Lainnya'
};

interface Draft {
  id?: string;
  name: string;
  type: AccountType;
  institution?: string;
  username: string;
  last4: string;
  opening: string;
  color: string;
}

const EMPTY: Draft = { name: '', type: 'cash', username: '', last4: '', opening: '', color: '#7d8b84' };

export function Akun() {
  const { db, actions } = useApp();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [error, setError] = useState('');

  const bal = useMemo(() => balances(db.accounts, db.txs), [db.accounts, db.txs]);
  const activeAccounts = db.accounts.filter((a) => !a.archivedAt);
  const archived = db.accounts.filter((a) => a.archivedAt);
  const total = activeAccounts.reduce((s, a) => s + (bal[a.id] ?? 0), 0);

  function openNew() {
    setDraft(EMPTY);
    setError('');
    setOpen(true);
  }

  function openEdit(a: Account) {
    setDraft({
      id: a.id,
      name: a.name,
      type: a.type,
      institution: a.institution,
      username: a.username ?? '',
      last4: a.last4 ?? '',
      opening: formatTyping(String(a.openingBalance)),
      color: a.color
    });
    setError('');
    setOpen(true);
  }

  function pickInstitution(id: string) {
    const inst = INSTITUTIONS.find((i) => i.id === id);
    if (!inst) return;
    setDraft((d) => ({
      ...d,
      institution: inst.id,
      name: d.name || inst.name,
      type: inst.kind === 'bank' ? 'bank' : 'ewallet',
      color: inst.color
    }));
  }

  function save() {
    if (!draft.name.trim()) { setError('Nama akun belum diisi.'); return; }
    const parsed = draft.opening ? parseAmount(draft.opening) : { ok: true as const, value: 0, raw: '' };
    if (!parsed.ok) { setError(parsed.error); return; }

    const payload = {
      name: draft.name.trim(),
      type: draft.type,
      institution: draft.institution,
      username: draft.username.trim() || undefined,
      last4: draft.last4.trim() || undefined,
      openingBalance: parsed.value,
      color: draft.color
    };

    if (draft.id) {
      actions.updateAccount(draft.id, payload);
      toast.show('Akun diperbarui');
    } else {
      actions.addAccount(payload);
      toast.show('Akun ditambahkan');
    }
    setOpen(false);
  }

  return (
    <div className="stack">
      <div className="row-wrap">
        <span className="hint">
          {activeAccounts.length} akun aktif · total <Money value={total} />
        </span>
        <button className="btn btn-primary btn-sm spacer" onClick={openNew}>
          <Icon name="plus" size={14} /> Akun baru
        </button>
      </div>

      {activeAccounts.length === 0 ? (
        <div className="card">
          <EmptyState
            icon="wallet"
            title="Belum ada akun"
            body="Akun adalah tempat uangmu tinggal: rekening, e-wallet, uang tunai, atau dompet pinjaman."
            action={<button className="btn btn-primary" onClick={openNew}>Buat akun</button>}
          />
        </div>
      ) : (
        <div className="grid-2" data-tour="akun-list">
          {activeAccounts.map((a) => {
            const inst = institutionById(a.institution);
            return (
              <div className="card acct-card rise" key={a.id}>
                <div className="acct-top">
                  <span
                    className="acct-icon"
                    style={{ background: inst?.color ?? a.color, color: inkOn(inst?.color ?? a.color) }}
                    aria-hidden="true"
                  >
                    {inst ? inst.short : a.name.slice(0, 2).toUpperCase()}
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <div className="acct-name">{a.name}</div>
                    <div className="acct-meta">
                      {inst ? inst.name : TYPE_LABEL[a.type]}
                      {a.last4 ? ` · •••• ${a.last4}` : ''}
                    </div>
                    {a.username && (
                      <div className="acct-meta" style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
                        <Icon name="users" size={12} /> {a.username}
                      </div>
                    )}
                  </div>
                  <button className="icon-btn sm spacer" onClick={() => openEdit(a)} aria-label={`Ubah ${a.name}`}>
                    <Icon name="edit" size={14} />
                  </button>
                </div>

                <div className="stat">
                  <span className="acct-balance"><Money value={bal[a.id] ?? 0} /></span>
                  <span className="stat-sub">saldo awal <Money value={a.openingBalance} /></span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {archived.length > 0 && (
        <div className="card">
          <div className="card-head">
            <span className="card-title">Diarsipkan</span>
            <span className="right">{archived.length}</span>
          </div>
          <div className="stack-sm">
            {archived.map((a) => (
              <div className="row" key={a.id}>
                <span className="hint">{a.name} · {TYPE_LABEL[a.type]}</span>
                <span className="hint spacer"><Money value={bal[a.id] ?? 0} /></span>
                <button className="btn btn-quiet btn-sm" onClick={() => actions.restoreAccount(a.id)}>Kembalikan</button>
              </div>
            ))}
          </div>
          <p className="hint" style={{ marginTop: 10 }}>
            Akun dengan transaksi tidak dihapus permanen — hanya diarsipkan, agar laporan lama tetap benar.
          </p>
        </div>
      )}

      <Sheet open={open} onClose={() => setOpen(false)} title={draft.id ? 'Ubah akun' : 'Akun baru'}>
        <div className="stack">
          <div className="field">
            <label>Bank / e-wallet (opsional)</label>
            <div className="inst-grid" style={{ maxHeight: 220 }}>
              {[...BANK_LIST, ...EWALLET_LIST].map((inst) => (
                <button
                  key={inst.id}
                  type="button"
                  className="inst-chip"
                  aria-pressed={draft.institution === inst.id}
                  onClick={() => pickInstitution(inst.id)}
                >
                  <span className="mark" style={{ background: inst.color, color: inkOn(inst.color) }}>{inst.short}</span>
                  {inst.name}
                </button>
              ))}
            </div>
          </div>

          <div className="grid-2" data-tour="akun-list">
            <div className="field">
              <label htmlFor="acc-name">Nama akun</label>
              <input
                id="acc-name" className="input" value={draft.name}
                placeholder="mis. BCA Tahapan"
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="acc-user">Email / username</label>
              <input
                id="acc-user" className="input" value={draft.username}
                placeholder="supaya tidak lupa saat login"
                onChange={(e) => setDraft({ ...draft, username: e.target.value })}
              />
            </div>
          </div>

          <div className="field">
            <label>Jenis</label>
            <div className="row-wrap">
              {(Object.keys(TYPE_LABEL) as AccountType[]).map((t) => (
                <button
                  key={t}
                  className="chip"
                  aria-pressed={draft.type === t}
                  onClick={() => setDraft({ ...draft, type: t })}
                >
                  {TYPE_LABEL[t]}
                </button>
              ))}
            </div>
          </div>

          <div className="grid-2" data-tour="akun-list">
            <div className="field">
              <label htmlFor="acc-balance">Saldo awal</label>
              <input
                id="acc-balance" className="input" inputMode="numeric" placeholder="0"
                value={draft.opening}
                onChange={(e) => setDraft({ ...draft, opening: formatTyping(e.target.value) })}
              />
            </div>
            <div className="field">
              <label htmlFor="acc-last4">4 digit terakhir</label>
              <input
                id="acc-last4" className="input" inputMode="numeric" maxLength={4} placeholder="8821"
                value={draft.last4}
                onChange={(e) => setDraft({ ...draft, last4: e.target.value.replace(/\D/g, '') })}
              />
            </div>
          </div>

          <p className="hint">
            Tidak ada PIN, password, atau OTP yang disimpan — hanya nama, jenis, 4 digit terakhir, dan email/username.
          </p>

          {error && <p className="error-text">{error}</p>}

          <div className="row-wrap">
            <button className="btn btn-primary btn-lg" style={{ flex: 1 }} onClick={save}>
              {draft.id ? 'Simpan perubahan' : 'Simpan akun'}
            </button>
            {draft.id && (
              <button
                className="btn btn-quiet btn-danger"
                onClick={() => {
                  actions.archiveAccount(draft.id!);
                  toast.show('Akun diarsipkan', { label: 'Urungkan', run: () => actions.restoreAccount(draft.id!) });
                  setOpen(false);
                }}
              >
                Arsipkan
              </button>
            )}
          </div>
        </div>
      </Sheet>
    </div>
  );
}

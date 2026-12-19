import { lazy, Suspense, useMemo, useState } from 'react';
import { useApp } from '../data/store.tsx';
import { DEFAULT_CATEGORIES } from '../data/defaults.ts';
import { BANK_LIST, EWALLET_LIST, institutionById, type Institution } from '../data/institutions.ts';
import { formatTyping, parseAmount } from '../lib/money.ts';
import { hashPin, randomBytes } from '../lib/crypto.ts';
import { uid } from '../lib/ids.ts';
import { inkOn } from '../lib/color.ts';
import { Icon, Logo } from '../components/ui.tsx';
// dimuat terpisah: layar sambutan membawa WebGL (GradientASCII + ASCIIText),
// jadi pengguna yang sudah onboarding tidak perlu mengunduhnya sama sekali
const Welcome = lazy(() => import('./Welcome.tsx').then((m) => ({ default: m.Welcome })));
import type { AccountType, Bucket } from '../domain/types.ts';

const STEPS = 4;

interface DraftAccount {
  key: string;
  name: string;
  type: AccountType;
  institution?: string;
  color: string;
  balance: string;
}

const TYPE_OF: Record<'bank' | 'ewallet', AccountType> = { bank: 'bank', ewallet: 'ewallet' };

function draftFrom(inst: Institution): DraftAccount {
  return {
    key: uid('draft'),
    name: inst.name,
    type: TYPE_OF[inst.kind],
    institution: inst.id,
    color: inst.color,
    balance: ''
  };
}

export function Onboarding() {
  const { actions } = useApp();
  const [step, setStep] = useState(0);
  const [accounts, setAccounts] = useState<DraftAccount[]>([
    { key: uid('draft'), name: 'Uang tunai', type: 'cash', color: '#7d8b84', balance: '' }
  ]);
  const [pin, setPin] = useState('');
  const [pin2, setPin2] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [selectedCats, setSelectedCats] = useState<string[]>(
    DEFAULT_CATEGORIES.filter((c) => c.kind === 'expense').slice(0, 8).map((c) => c.name)
  );
  const [customCats, setCustomCats] = useState<{ name: string; kind: 'expense' | 'income'; bucket: Bucket }[]>([]);
  const [newCat, setNewCat] = useState('');

  const allCats = useMemo(
    () => [...DEFAULT_CATEGORIES.map((c) => ({ name: c.name, kind: c.kind, bucket: c.bucket })), ...customCats],
    [customCats]
  );

  function addInstitution(inst: Institution) {
    setAccounts((prev) => {
      if (prev.some((a) => a.institution === inst.id)) return prev;
      return [...prev, draftFrom(inst)];
    });
  }

  function addCustom() {
    setAccounts((prev) => [
      ...prev,
      { key: uid('draft'), name: '', type: 'other', color: '#8a8f8c', balance: '' }
    ]);
  }

  function update(key: string, patch: Partial<DraftAccount>) {
    setAccounts((prev) => prev.map((a) => (a.key === key ? { ...a, ...patch } : a)));
  }

  function saveAccounts() {
    const rows = accounts.filter((a) => a.name.trim());
    if (rows.length === 0) { setError('Isi minimal satu akun.'); return; }
    for (const row of rows) {
      const parsed = row.balance ? parseAmount(row.balance) : { ok: true as const, value: 0, raw: '' };
      if (!parsed.ok) { setError(`${row.name}: ${parsed.error}`); return; }
    }
    for (const row of rows) {
      const parsed = row.balance ? parseAmount(row.balance) : { ok: true as const, value: 0, raw: '' };
      actions.addAccount({
        name: row.name.trim(),
        type: row.type,
        institution: row.institution,
        openingBalance: parsed.ok ? parsed.value : 0,
        color: row.color
      });
    }
    setError('');
    setStep(2);
  }

  function toggleCat(name: string) {
    setSelectedCats((prev) => (prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name]));
  }

  function addCategory() {
    const name = newCat.trim();
    if (!name) return;
    if (allCats.some((c) => c.name.toLowerCase() === name.toLowerCase())) { setNewCat(''); return; }
    setCustomCats((prev) => [...prev, { name, kind: 'expense', bucket: 'want' }]);
    setSelectedCats((prev) => [...prev, name]);
    setNewCat('');
  }

  function installCategories() {
    for (const cat of allCats) {
      if (!selectedCats.includes(cat.name)) continue;
      actions.addCategory({ name: cat.name, kind: cat.kind, bucket: cat.bucket, color: '#8a8f8c', parentId: null });
    }
    setStep(3);
  }

  async function finish(withPin: boolean) {
    if (withPin) {
      if (pin.length < 4) { setError('PIN minimal 4 angka.'); return; }
      if (pin !== pin2) { setError('PIN belum sama. Coba lagi.'); return; }
      setBusy(true);
      const salt = btoa(String.fromCharCode(...randomBytes(12)));
      const pinHash = await hashPin(pin, salt);
      setBusy(false);
      actions.updateSettings({ onboarded: true, lockEnabled: true, pinHash, pinSalt: salt });
    } else {
      actions.updateSettings({ onboarded: true, lockEnabled: false, pinHash: null, pinSalt: null });
    }
  }

  const expenseCats = allCats.filter((c) => c.kind === 'expense');
  const incomeCats = allCats.filter((c) => c.kind === 'income');
  const filled = accounts.filter((a) => a.name.trim()).length;

  if (step === 0) {
    return (
      <Suspense fallback={<div className="welcome" data-stage="dark" />}>
        <Welcome onStart={() => setStep(1)} onDemo={() => actions.loadDemo()} />
      </Suspense>
    );
  }

  return (
    <div className="onb">
      <div className="onb-card rise">
        <div className="onb-steps" aria-hidden="true">
          {Array.from({ length: STEPS }).map((_, i) => <i key={i} className={i <= step ? 'on' : ''} />)}
        </div>

        {step === 1 && (
          <div className="stack">
            <div>
              <h1>Dompet &amp; rekeningmu</h1>
              <p className="lead" style={{ marginTop: 6 }}>
                Bisa lebih dari satu. Kalau saldonya belum tahu, biarkan kosong — bisa diisi kapan saja.
              </p>
            </div>

            <div className="field">
              <label>Bank</label>
              <div className="inst-grid">
                {BANK_LIST.map((inst) => {
                  const used = accounts.some((a) => a.institution === inst.id);
                  return (
                    <button
                      key={inst.id}
                      type="button"
                      className="inst-chip"
                      aria-pressed={used}
                      onClick={() => (used
                        ? setAccounts((prev) => prev.filter((a) => a.institution !== inst.id))
                        : addInstitution(inst))}
                    >
                      <span className="mark" style={{ background: inst.color, color: inkOn(inst.color) }}>{inst.short}</span>
                      {inst.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="field">
              <label>E-wallet</label>
              <div className="inst-grid">
                {EWALLET_LIST.map((inst) => {
                  const used = accounts.some((a) => a.institution === inst.id);
                  return (
                    <button
                      key={inst.id}
                      type="button"
                      className="inst-chip"
                      aria-pressed={used}
                      onClick={() => (used
                        ? setAccounts((prev) => prev.filter((a) => a.institution !== inst.id))
                        : addInstitution(inst))}
                    >
                      <span className="mark" style={{ background: inst.color, color: inkOn(inst.color) }}>{inst.short}</span>
                      {inst.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="stack-sm">
              {accounts.map((a) => {
                const inst = institutionById(a.institution);
                return (
                  <div className="acct-row" key={a.key}>
                    <span className="mark" style={{ background: a.color, color: inkOn(a.color) }} aria-hidden="true">
                      {inst ? inst.short : (a.name || '?').slice(0, 2).toUpperCase()}
                    </span>
                    <input
                      className="input"
                      value={a.name}
                      placeholder="Nama akun"
                      aria-label="Nama akun"
                      onChange={(e) => update(a.key, { name: e.target.value })}
                    />
                    <input
                      className="input amount-col"
                      inputMode="numeric"
                      placeholder="Saldo (opsional)"
                      aria-label="Saldo awal"
                      value={a.balance}
                      onChange={(e) => update(a.key, { balance: formatTyping(e.target.value) })}
                    />
                    <button
                      type="button"
                      className="icon-btn sm"
                      aria-label={`Hapus ${a.name || 'akun'}`}
                      onClick={() => setAccounts((prev) => prev.filter((x) => x.key !== a.key))}
                    >
                      <Icon name="x" size={14} />
                    </button>
                  </div>
                );
              })}
            </div>

            <div className="row-wrap">
              <button className="btn btn-quiet btn-sm" onClick={addCustom}>
                <Icon name="plus" size={14} /> Dompet lain (tunai, pinjaman teman, dompet khusus)
              </button>
            </div>

            {error && <p className="error-text">{error}</p>}

            <div className="row-wrap">
              <button className="btn btn-primary" onClick={saveAccounts}>
                Lanjut dengan {filled} akun
              </button>
              <button className="btn btn-quiet" onClick={() => setStep(0)}>
                <Icon name="arrowLeft" size={14} /> Kembali
              </button>
              <button className="btn btn-quiet" onClick={() => setStep(2)}>Lewati</button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="stack">
            <div>
              <h1>Kategori</h1>
              <p className="lead" style={{ marginTop: 6 }}>
                Pilih yang kamu pakai. Bisa ditambah sendiri sekarang atau nanti di Rencana.
              </p>
            </div>

            <div className="field">
              <label>Pengeluaran</label>
              <div className="row-wrap">
                {expenseCats.map((c) => (
                  <button
                    key={c.name}
                    type="button"
                    className="chip"
                    aria-pressed={selectedCats.includes(c.name)}
                    onClick={() => toggleCat(c.name)}
                  >
                    {selectedCats.includes(c.name) && <Icon name="check" size={13} />}
                    {c.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <label>Pemasukan</label>
              <div className="row-wrap">
                {incomeCats.map((c) => (
                  <button
                    key={c.name}
                    type="button"
                    className="chip"
                    aria-pressed={selectedCats.includes(c.name)}
                    onClick={() => toggleCat(c.name)}
                  >
                    {selectedCats.includes(c.name) && <Icon name="check" size={13} />}
                    {c.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="row">
              <input
                className="input"
                placeholder="Tambah kategori sendiri, mis. Bensin"
                value={newCat}
                onChange={(e) => setNewCat(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addCategory(); } }}
              />
              <button className="btn btn-ghost" onClick={addCategory}>Tambah</button>
            </div>

            <div className="row">
              <span className="hint">{selectedCats.length} kategori dipilih</span>
              <button
                className="btn btn-quiet btn-sm spacer"
                onClick={() => setSelectedCats(selectedCats.length === allCats.length ? [] : allCats.map((c) => c.name))}
              >
                {selectedCats.length === allCats.length ? 'Kosongkan' : 'Pilih semua'}
              </button>
            </div>

            <div className="row-wrap">
              <button className="btn btn-primary" onClick={installCategories}>
                Pakai {selectedCats.length} kategori
              </button>
              <button className="btn btn-quiet" onClick={() => setStep(1)}>
                <Icon name="arrowLeft" size={14} /> Kembali
              </button>
              <button className="btn btn-quiet" onClick={() => setStep(3)}>Nanti saja</button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="stack">
            <h1>Kunci aplikasi</h1>
            <p className="lead">PIN mencegah orang lain membuka catatanmu. Biometrik tersedia di versi HP.</p>
            <div className="grid-2">
              <div className="field">
                <label htmlFor="ob-pin">PIN (4–6 angka)</label>
                <input
                  id="ob-pin" className="input" inputMode="numeric" type="password" maxLength={6}
                  value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                />
              </div>
              <div className="field">
                <label htmlFor="ob-pin2">Ulangi PIN</label>
                <input
                  id="ob-pin2" className="input" inputMode="numeric" type="password" maxLength={6}
                  value={pin2} onChange={(e) => setPin2(e.target.value.replace(/\D/g, ''))}
                />
              </div>
            </div>
            <p className="hint" style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <Icon name="shield" size={15} /> PIN disimpan sebagai hash, bukan angka aslinya.
            </p>
            {error && <p className="error-text">{error}</p>}
            <div className="row-wrap">
              <button className="btn btn-primary" disabled={busy} onClick={() => void finish(true)}>
                {busy ? 'Menyimpan…' : 'Aktifkan kunci'}
              </button>
              <button className="btn btn-quiet" onClick={() => setStep(2)}>
                <Icon name="arrowLeft" size={14} /> Kembali
              </button>
              <button className="btn btn-quiet" onClick={() => void finish(false)}>Nanti saja</button>
            </div>
          </div>
        )}

        <p className="hint" style={{ marginTop: 20 }}>
          Langkah {step + 1} dari {STEPS}
          {step === 1 && ` · ${filled} akun siap`}
          {step === 2 && ` · ${selectedCats.length} dari ${allCats.length} kategori`}
        </p>
      </div>
    </div>
  );
}

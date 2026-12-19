import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { clearDb, emptyDb, loadDb, saveDb, storageBytes } from './db.ts';
import { dropOldest, takeSnapshot } from './snapshots.ts';
import { seedDemo } from './seed.ts';
import { nowISO, toLocalISO } from '../lib/date.ts';
import { uid } from '../lib/ids.ts';
import { advanceRule, dueDates, isoDay } from '../domain/recurring.ts';
import type {
  Account, Asset, Budget, Category, Db, Debt, Goal, RecurringRule, Settings, Tx
} from '../domain/types.ts';

export interface NewTxInput {
  type: Tx['type'];
  amount: number;
  accountId: string;
  toAccountId?: string | null;
  fee?: number;
  categoryId?: string | null;
  occurredAt?: string;
  paymentMethod?: 'cash' | 'cashless';
  note?: string;
  merchant?: string;
  isRecurringIncome?: boolean;
}

interface AppActions {
  addTx: (input: NewTxInput) => Tx;
  updateTx: (id: string, patch: Partial<Tx>) => void;
  deleteTx: (id: string) => void;
  restoreTx: (id: string) => void;
  addAccount: (input: Omit<Account, 'id' | 'createdAt'>) => Account;
  updateAccount: (id: string, patch: Partial<Account>) => void;
  archiveAccount: (id: string) => void;
  restoreAccount: (id: string) => void;
  addCategory: (input: Omit<Category, 'id'>) => Category;
  setBudget: (categoryId: string, period: string, amount: number, rollover?: boolean) => void;
  removeBudget: (id: string) => void;
  addRecurring: (input: Omit<RecurringRule, 'id' | 'active'> & { active?: boolean }) => void;
  toggleRecurring: (id: string) => void;
  runRecurring: (id: string) => void;
  skipRecurring: (id: string) => void;
  addGoal: (input: Omit<Goal, 'id' | 'createdAt'>) => void;
  contributeGoal: (goalId: string, amount: number) => void;
  addAsset: (asset: Omit<Asset, 'id' | 'createdAt'>, cost: number, accountId?: string) => void;
  addValuation: (assetId: string, value: number, valuedAt?: string) => void;
  addDebt: (input: Omit<Debt, 'id' | 'createdAt' | 'status'>) => void;
  payDebt: (debtId: string, amount: number) => void;
  settleDebt: (debtId: string) => void;
  reopenDebt: (debtId: string) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  /** Ganti seluruh database; `false` berarti penyimpanan menolak (data lama tetap utuh). */
  replaceDb: (db: Db) => boolean;
  /** dipakai mesin sinkronisasi: pasang hasil gabungan tanpa menaikkan meta.updatedAt */
  applyRemote: (db: Db) => void;
  loadDemo: () => void;
  resetAll: () => void;
  startFresh: () => void;
}

export interface StorageState {
  /** waktu penulisan sukses terakhir */
  savedAt: string | null;
  /** pesan kalau penulisan terakhir gagal */
  error: string | null;
  bytes: number;
}

interface AppState {
  db: Db;
  actions: AppActions;
  locked: boolean;
  unlock: () => void;
  lock: () => void;
  storage: StorageState;
}

const StoreContext = createContext<AppState | null>(null);

function withMeta(db: Db): Db {
  return { ...db, meta: { ...db.meta, updatedAt: nowISO() } };
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const initialDb = useRef<Db | null>(null);
  const [db, setDb] = useState<Db>(() => {
    const loaded = loadDb() ?? emptyDb();
    initialDb.current = loaded;
    /* dibuat sebelum layar pertama dirender supaya daftar snapshot langsung terisi;
       isi yang sama tidak pernah disimpan dua kali, jadi aman di StrictMode */
    takeSnapshot(loaded, 'harian');
    return loaded;
  });
  const [locked, setLocked] = useState<boolean>(() => {
    const loaded = initialDb.current;
    return !!(loaded?.settings.lockEnabled && loaded.settings.pinHash);
  });
  /** salinan terbaru untuk aksi yang tidak ikut bergantung pada `db` */
  const dbRef = useRef(db);
  dbRef.current = db;

  const [storage, setStorage] = useState<StorageState>(() => ({
    savedAt: null,
    error: null,
    bytes: storageBytes()
  }));

  useEffect(() => {
    let result = saveDb(db);
    /* penyimpanan penuh: buang snapshot paling lama, lalu coba sekali lagi */
    if (!result.ok && result.error === 'quota' && dropOldest()) {
      result = saveDb(db);
    }
    setStorage((prev) =>
      result.ok
        ? { savedAt: new Date().toISOString(), error: null, bytes: storageBytes() }
        : { ...prev, error: result.message, bytes: storageBytes() }
    );
  }, [db]);



  const mutate = useCallback((fn: (db: Db) => Db) => {
    setDb((prev) => withMeta(fn(prev)));
  }, []);

  const addTx = useCallback((input: NewTxInput): Tx => {
    const stamp = input.occurredAt ?? nowISO();
    const tx: Tx = {
      id: uid('tx'),
      type: input.type,
      amount: input.amount,
      accountId: input.accountId,
      toAccountId: input.type === 'transfer' ? input.toAccountId ?? null : null,
      fee: input.type === 'transfer' ? Math.max(0, input.fee ?? 0) : 0,
      categoryId: input.type === 'transfer' ? null : input.categoryId ?? null,
      occurredAt: stamp,
      paymentMethod: input.paymentMethod ?? 'cashless',
      isRecurringIncome: input.isRecurringIncome ?? false,
      note: input.note,
      merchant: input.merchant,
      createdAt: nowISO(),
      updatedAt: nowISO(),
      deletedAt: null
    };
    mutate((prev) => ({ ...prev, txs: [tx, ...prev.txs] }));
    return tx;
  }, [mutate]);

  const actions = useMemo<AppActions>(() => ({
    addTx,

    updateTx: (id, patch) => mutate((prev) => ({
      ...prev,
      txs: prev.txs.map((t) => (t.id === id ? { ...t, ...patch, updatedAt: nowISO() } : t))
    })),

    deleteTx: (id) => mutate((prev) => ({
      ...prev,
      txs: prev.txs.map((t) => (t.id === id ? { ...t, deletedAt: nowISO(), updatedAt: nowISO() } : t))
    })),

    restoreTx: (id) => mutate((prev) => ({
      ...prev,
      txs: prev.txs.map((t) => (t.id === id ? { ...t, deletedAt: null, updatedAt: nowISO() } : t))
    })),

    addAccount: (input) => {
      const account: Account = { ...input, id: uid('acc'), createdAt: nowISO() };
      mutate((prev) => ({ ...prev, accounts: [...prev.accounts, account] }));
      return account;
    },

    updateAccount: (id, patch) => mutate((prev) => ({
      ...prev,
      accounts: prev.accounts.map((a) => (a.id === id ? { ...a, ...patch } : a))
    })),

    archiveAccount: (id) => mutate((prev) => ({
      ...prev,
      accounts: prev.accounts.map((a) => (a.id === id ? { ...a, archivedAt: nowISO() } : a))
    })),

    restoreAccount: (id) => mutate((prev) => ({
      ...prev,
      accounts: prev.accounts.map((a) => (a.id === id ? { ...a, archivedAt: null } : a))
    })),

    addCategory: (input) => {
      const category: Category = { ...input, id: uid('cat') };
      mutate((prev) => ({ ...prev, categories: [...prev.categories, category] }));
      return category;
    },

    setBudget: (categoryId, period, amount, rollover = false) => mutate((prev) => {
      const existing = prev.budgets.find((b) => b.categoryId === categoryId && b.period === period);
      if (existing) {
        return {
          ...prev,
          budgets: prev.budgets.map((b) => (b.id === existing.id ? { ...b, amount, rollover } : b))
        };
      }
      const budget: Budget = { id: uid('bdg'), categoryId, period, amount, rollover };
      return { ...prev, budgets: [...prev.budgets, budget] };
    }),

    removeBudget: (id) => mutate((prev) => ({ ...prev, budgets: prev.budgets.filter((b) => b.id !== id) })),

    addRecurring: (input) => mutate((prev) => ({
      ...prev,
      recurring: [...prev.recurring, { ...input, id: uid('rec'), active: input.active ?? true }]
    })),

    toggleRecurring: (id) => mutate((prev) => ({
      ...prev,
      recurring: prev.recurring.map((r) => (r.id === id ? { ...r, active: !r.active } : r))
    })),

    runRecurring: (id) => mutate((prev) => {
      const rule = prev.recurring.find((r) => r.id === id);
      if (!rule) return prev;
      const dates = dueDates(rule);
      if (!dates.length) return prev;
      const created: Tx[] = dates.map((d) => ({
        id: uid('tx'),
        type: rule.type,
        amount: rule.amount,
        accountId: rule.accountId,
        toAccountId: rule.toAccountId ?? null,
        fee: 0,
        categoryId: rule.categoryId ?? null,
        occurredAt: `${d}T09:00:00`,
        paymentMethod: 'cashless',
        note: rule.title,
        recurringRuleId: rule.id,
        createdAt: nowISO(),
        updatedAt: nowISO(),
        deletedAt: null
      }));
      const advanced = advanceRule(rule);
      return {
        ...prev,
        txs: [...created, ...prev.txs],
        recurring: prev.recurring.map((r) => (r.id === id ? advanced : r))
      };
    }),

    skipRecurring: (id) => mutate((prev) => {
      const rule = prev.recurring.find((r) => r.id === id);
      if (!rule) return prev;
      const advanced = advanceRule(rule);
      return { ...prev, recurring: prev.recurring.map((r) => (r.id === id ? advanced : r)) };
    }),

    addGoal: (input) => mutate((prev) => ({
      ...prev,
      goals: [...prev.goals, { ...input, id: uid('goal'), createdAt: nowISO() }]
    })),

    contributeGoal: (goalId, amount) => mutate((prev) => ({
      ...prev,
      contributions: [
        ...prev.contributions,
        { id: uid('con'), goalId, amount, contributedAt: nowISO() }
      ],
      goals: prev.goals.map((g) => {
        if (g.id !== goalId) return g;
        const total = prev.contributions.filter((c) => c.goalId === goalId).reduce((s, c) => s + c.amount, 0) + amount;
        return { ...g, achievedAt: total >= g.targetAmount ? nowISO() : null };
      })
    })),

    addAsset: (asset, cost, accountId) => mutate((prev) => {
      const created: Asset = { ...asset, id: uid('asset'), createdAt: nowISO() };
      return {
        ...prev,
        assets: [...prev.assets, created],
        assetTxs: cost > 0
          ? [...prev.assetTxs, { id: uid('atx'), assetId: created.id, kind: 'buy', amount: cost, occurredAt: nowISO(), fromAccountId: accountId ?? null }]
          : prev.assetTxs
      };
    }),

    addValuation: (assetId, value, valuedAt) => mutate((prev) => {
      const day = valuedAt ?? isoDay(new Date());
      const others = prev.valuations.filter((v) => !(v.assetId === assetId && v.valuedAt === day));
      return {
        ...prev,
        valuations: [...others, { id: uid('val'), assetId, value, valuedAt: day }]
      };
    }),

    addDebt: (input) => mutate((prev) => ({
      ...prev,
      debts: [...prev.debts, { ...input, id: uid('debt'), status: 'open', createdAt: nowISO() }]
    })),

    payDebt: (debtId, amount) => mutate((prev) => {
      const debt = prev.debts.find((d) => d.id === debtId);
      if (!debt) return prev;
      const paid = amount >= debt.principal;
      const stamp = nowISO();
      return {
        ...prev,
        debtPayments: [...prev.debtPayments, { id: uid('dp'), debtId, amount, paidAt: stamp }],
        debts: prev.debts.map((d) => (d.id === debtId
          ? { ...d, status: paid ? 'paid' : d.status, principal: paid ? 0 : d.principal - amount, paidAt: paid ? stamp : d.paidAt ?? null }
          : d))
      };
    }),

    settleDebt: (debtId) => mutate((prev) => ({
      ...prev,
      debts: prev.debts.map((d) => (d.id === debtId
        ? { ...d, status: 'paid', paidAt: nowISO() }
        : d))
    })),

    reopenDebt: (debtId) => mutate((prev) => ({
      ...prev,
      debts: prev.debts.map((d) => (d.id === debtId ? { ...d, status: 'open', paidAt: null } : d))
    })),

    updateSettings: (patch) => mutate((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } })),

    /**
     * Ganti database dengan aman: snapshot dulu, lalu tulis. Kalau penulisan
     * ditolak (kuota penuh) data lama tetap utuh dan pemanggil diberi `false`.
     */
    replaceDb: (next) => {
      takeSnapshot(dbRef.current, 'sebelum-pulihkan', { force: true });
      const result = saveDb(withMeta(next));
      if (!result.ok) {
        setStorage((prev) => ({ ...prev, error: result.message }));
        return false;
      }
      setDb(withMeta(next));
      return true;
    },

    applyRemote: (next) => {
      /* hanya tersimpan kalau isinya memang berubah; ada jeda 10 menit */
      takeSnapshot(dbRef.current, 'sinkronisasi');
      setDb(next);
    },

    loadDemo: () => {
      takeSnapshot(dbRef.current, 'sebelum-reset', { force: true });
      setDb(seedDemo());
    },

    resetAll: () => {
      takeSnapshot(dbRef.current, 'sebelum-reset', { force: true });
      clearDb();
      setDb(emptyDb());
      setLocked(false);
    },

    // Selesai tour: mulai dari nol dengan akun milik pengguna sendiri
    startFresh: () => {
      takeSnapshot(dbRef.current, 'sebelum-reset', { force: true });
      const next = emptyDb();
      next.settings = { ...next.settings, onboarded: false, tourDone: true, lockEnabled: false };
      setDb(next);
      setLocked(false);
    }
  }), [addTx, mutate]);

  // Jalankan transaksi berulang yang terlewat (sekali per pembukaan aplikasi)
  const ran = useRef(false);
  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    const due = db.recurring.filter((r) => r.active && r.mode === 'auto' && dueDates(r).length > 0);
    if (!due.length) return;
    setDb((prev) => {
      let next = prev;
      for (const rule of due) {
        const r = next.recurring.find((x) => x.id === rule.id);
        if (!r) continue;
        const dates = dueDates(r);
        if (!dates.length) continue;
        const created: Tx[] = dates.map((d) => ({
          id: uid('tx'),
          type: r.type,
          amount: r.amount,
          accountId: r.accountId,
          toAccountId: r.toAccountId ?? null,
          fee: 0,
          categoryId: r.categoryId ?? null,
          occurredAt: `${d}T09:00:00`,
          paymentMethod: 'cashless',
          note: r.title,
          recurringRuleId: r.id,
          createdAt: toLocalISO(new Date()),
          updatedAt: toLocalISO(new Date()),
          deletedAt: null
        }));
        next = {
          ...next,
          txs: [...created, ...next.txs],
          recurring: next.recurring.map((x) => (x.id === r.id ? advanceRule(r) : x))
        };
      }
      return next;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const value = useMemo<AppState>(() => ({
    db,
    actions,
    locked,
    unlock: () => setLocked(false),
    lock: () => setLocked(!!(db.settings.lockEnabled && db.settings.pinHash)),
    storage
  }), [db, actions, locked, storage]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useApp(): AppState {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useApp harus dipakai di dalam StoreProvider');
  return ctx;
}

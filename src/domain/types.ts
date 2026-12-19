export type AccountType = 'cash' | 'bank' | 'ewallet' | 'savings' | 'other';

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  /** id institusi dari data/institutions.ts (mis. "bca", "dana") */
  institution?: string;
  /** email atau username akun, supaya tidak lupa saat login */
  username?: string;
  last4?: string;
  openingBalance: number;
  color: string;
  note?: string;
  archivedAt?: string | null;
  createdAt: string;
}

export type TxType = 'income' | 'expense' | 'transfer';

export interface Tx {
  id: string;
  type: TxType;
  amount: number; // integer rupiah, selalu > 0
  accountId: string;
  toAccountId?: string | null;
  fee: number; // integer rupiah, >= 0 (hanya transfer)
  categoryId?: string | null;
  occurredAt: string; // ISO lokal
  paymentMethod?: 'cash' | 'cashless';
  isRecurringIncome?: boolean;
  note?: string;
  merchant?: string;
  recurringRuleId?: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string | null;
}

export type Bucket = 'need' | 'want' | 'saving';
export type CategoryKind = 'income' | 'expense';

export interface Category {
  id: string;
  name: string;
  kind: CategoryKind;
  parentId?: string | null;
  bucket: Bucket;
  color: string;
  archivedAt?: string | null;
}

export interface Budget {
  id: string;
  categoryId: string;
  period: string; // YYYY-MM
  amount: number;
  rollover: boolean;
}

export type Frequency = 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface RecurringRule {
  id: string;
  title: string;
  type: TxType;
  amount: number;
  accountId: string;
  toAccountId?: string | null;
  categoryId?: string | null;
  note?: string;
  frequency: Frequency;
  interval: number;
  dayOfMonth?: number | null;
  nextDueDate: string; // YYYY-MM-DD
  endDate?: string | null;
  mode: 'auto' | 'confirm';
  active: boolean;
  lastRunAt?: string | null;
}

export interface Goal {
  id: string;
  name: string;
  targetAmount: number;
  targetDate?: string | null;
  accountId?: string | null;
  priority: number;
  createdAt: string;
  achievedAt?: string | null;
}

export interface GoalContribution {
  id: string;
  goalId: string;
  amount: number; // boleh negatif (penarikan)
  contributedAt: string;
  txId?: string | null;
}

export type AssetClass = 'mutual_fund' | 'deposit' | 'gold' | 'stock' | 'bond' | 'crypto' | 'property' | 'other';

export interface Asset {
  id: string;
  name: string;
  assetClass: AssetClass;
  platform: string;
  riskLevel: number; // 1-5
  currency: string;
  archivedAt?: string | null;
  createdAt: string;
}

export interface AssetTx {
  id: string;
  assetId: string;
  kind: 'buy' | 'sell' | 'dividend' | 'fee';
  amount: number;
  units?: number | null;
  occurredAt: string;
  fromAccountId?: string | null;
  note?: string;
}

export interface Valuation {
  id: string;
  assetId: string;
  value: number;
  valuedAt: string; // YYYY-MM-DD
}

export interface Debt {
  id: string;
  direction: 'owe' | 'owed';
  counterparty: string;
  principal: number;
  interestRate?: number | null;
  dueDate?: string | null;
  status: 'open' | 'paid';
  note?: string;
  createdAt: string;
  paidAt?: string | null;
}

export interface DebtPayment {
  id: string;
  debtId: string;
  amount: number;
  paidAt: string;
  txId?: string | null;
}

export interface Settings {
  lang: 'id' | 'en';
  theme: 'light' | 'dark' | 'system';
  privacyMode: boolean;
  lockEnabled: boolean;
  pinHash?: string | null;
  pinSalt?: string | null;
  targetSavingsRate: number; // persen
  emergencyMonths: number;
  evaluationPeriod: 'monthly' | 'yearly';
  lastBackupAt?: string | null;
  onboarded: boolean;
  /** tour berpemandu sudah diselesaikan/dilewati */
  tourDone?: boolean;
}

export interface Db {
  schemaVersion: number;
  accounts: Account[];
  categories: Category[];
  txs: Tx[];
  budgets: Budget[];
  recurring: RecurringRule[];
  goals: Goal[];
  contributions: GoalContribution[];
  assets: Asset[];
  assetTxs: AssetTx[];
  valuations: Valuation[];
  debts: Debt[];
  debtPayments: DebtPayment[];
  settings: Settings;
  meta: { createdAt: string; updatedAt: string; demo: boolean };
}

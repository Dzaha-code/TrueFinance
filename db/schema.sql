-- TrueFinace — skema SQLite target (untuk tahap Tauri).
-- Konvensi: uang = INTEGER rupiah, waktu = TEXT ISO lokal, ID = TEXT (ULID).
-- Versi skema disimpan di PRAGMA user_version dan dinaikkan satu per migrasi.

PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
PRAGMA user_version = 1;

CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL            -- JSON
);

CREATE TABLE IF NOT EXISTS accounts (
  id              TEXT PRIMARY KEY,
  name            TEXT NOT NULL,
  type            TEXT NOT NULL CHECK (type IN ('cash','bank','ewallet','savings','other')),
  last4           TEXT,                                   -- 4 digit terakhir, opsional
  opening_balance INTEGER NOT NULL DEFAULT 0,
  currency        TEXT NOT NULL DEFAULT 'IDR',
  color           TEXT,
  note            TEXT,
  archived_at     TEXT,
  created_at      TEXT NOT NULL,
  updated_at      TEXT
);

CREATE TABLE IF NOT EXISTS categories (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  kind        TEXT NOT NULL CHECK (kind IN ('income','expense')),
  parent_id   TEXT REFERENCES categories(id),
  bucket      TEXT CHECK (bucket IN ('need','want','saving')),
  color       TEXT,
  archived_at TEXT
);

CREATE TABLE IF NOT EXISTS transactions (
  id                TEXT PRIMARY KEY,
  type              TEXT NOT NULL CHECK (type IN ('income','expense','transfer')),
  amount            INTEGER NOT NULL CHECK (amount > 0),
  account_id        TEXT NOT NULL REFERENCES accounts(id),
  to_account_id     TEXT REFERENCES accounts(id),
  fee               INTEGER NOT NULL DEFAULT 0 CHECK (fee >= 0),
  category_id       TEXT REFERENCES categories(id),
  occurred_at       TEXT NOT NULL,
  payment_method    TEXT CHECK (payment_method IN ('cash','cashless')),
  is_recurring_income INTEGER NOT NULL DEFAULT 0,
  note              TEXT,
  merchant          TEXT,
  recurring_rule_id TEXT,
  attachment_path   TEXT,
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL,
  deleted_at        TEXT,
  CHECK (type <> 'transfer' OR (to_account_id IS NOT NULL AND to_account_id <> account_id))
);

CREATE INDEX IF NOT EXISTS idx_tx_date    ON transactions(occurred_at);
CREATE INDEX IF NOT EXISTS idx_tx_account ON transactions(account_id, occurred_at);
CREATE INDEX IF NOT EXISTS idx_tx_cat     ON transactions(category_id, occurred_at);

CREATE TABLE IF NOT EXISTS tags (id TEXT PRIMARY KEY, name TEXT UNIQUE NOT NULL);
CREATE TABLE IF NOT EXISTS transaction_tags (
  transaction_id TEXT NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  tag_id         TEXT NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (transaction_id, tag_id)
);

CREATE TABLE IF NOT EXISTS recurring_rules (
  id            TEXT PRIMARY KEY,
  title         TEXT NOT NULL,
  type          TEXT NOT NULL CHECK (type IN ('income','expense','transfer')),
  amount        INTEGER NOT NULL CHECK (amount > 0),
  account_id    TEXT NOT NULL REFERENCES accounts(id),
  to_account_id TEXT REFERENCES accounts(id),
  category_id   TEXT REFERENCES categories(id),
  frequency     TEXT NOT NULL CHECK (frequency IN ('daily','weekly','monthly','yearly')),
  interval      INTEGER NOT NULL DEFAULT 1 CHECK (interval > 0),
  day_of_month  INTEGER CHECK (day_of_month BETWEEN 1 AND 31),
  next_due_date TEXT NOT NULL,
  end_date      TEXT,
  mode          TEXT NOT NULL DEFAULT 'confirm' CHECK (mode IN ('auto','confirm')),
  active        INTEGER NOT NULL DEFAULT 1,
  last_run_at   TEXT
);

CREATE TABLE IF NOT EXISTS budgets (
  id          TEXT PRIMARY KEY,
  category_id TEXT NOT NULL REFERENCES categories(id),
  period      TEXT NOT NULL,                      -- YYYY-MM
  amount      INTEGER NOT NULL CHECK (amount >= 0),
  rollover    INTEGER NOT NULL DEFAULT 0,
  UNIQUE (category_id, period)
);

CREATE TABLE IF NOT EXISTS goals (
  id            TEXT PRIMARY KEY,
  name          TEXT NOT NULL,
  target_amount INTEGER NOT NULL CHECK (target_amount > 0),
  target_date   TEXT,
  account_id    TEXT REFERENCES accounts(id),
  priority      INTEGER NOT NULL DEFAULT 0,
  achieved_at   TEXT,
  created_at    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS goal_contributions (
  id             TEXT PRIMARY KEY,
  goal_id        TEXT NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
  amount         INTEGER NOT NULL,                -- boleh negatif (penarikan)
  contributed_at TEXT NOT NULL,
  transaction_id TEXT REFERENCES transactions(id)
);

CREATE TABLE IF NOT EXISTS assets (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  asset_class TEXT NOT NULL CHECK (asset_class IN
                ('mutual_fund','deposit','gold','stock','bond','crypto','property','other')),
  platform    TEXT,
  risk_level  INTEGER CHECK (risk_level BETWEEN 1 AND 5),
  currency    TEXT NOT NULL DEFAULT 'IDR',
  archived_at TEXT,
  created_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS asset_transactions (
  id              TEXT PRIMARY KEY,
  asset_id        TEXT NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  kind            TEXT NOT NULL CHECK (kind IN ('buy','sell','dividend','fee')),
  amount          INTEGER NOT NULL,
  units           REAL,
  occurred_at     TEXT NOT NULL,
  from_account_id TEXT REFERENCES accounts(id),
  note            TEXT
);

CREATE TABLE IF NOT EXISTS asset_valuations (
  id        TEXT PRIMARY KEY,
  asset_id  TEXT NOT NULL REFERENCES assets(id) ON DELETE CASCADE,
  value     INTEGER NOT NULL,
  valued_at TEXT NOT NULL,
  UNIQUE (asset_id, valued_at)
);

CREATE TABLE IF NOT EXISTS debts (
  id            TEXT PRIMARY KEY,
  direction     TEXT NOT NULL CHECK (direction IN ('owe','owed')),
  counterparty  TEXT NOT NULL,
  principal     INTEGER NOT NULL CHECK (principal >= 0),
  interest_rate REAL,
  due_date      TEXT,
  status        TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','paid')),
  note          TEXT,
  created_at    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS debt_payments (
  id             TEXT PRIMARY KEY,
  debt_id        TEXT NOT NULL REFERENCES debts(id) ON DELETE CASCADE,
  amount         INTEGER NOT NULL,
  paid_at        TEXT NOT NULL,
  transaction_id TEXT REFERENCES transactions(id)
);

CREATE TABLE IF NOT EXISTS category_rules (
  id          TEXT PRIMARY KEY,
  pattern     TEXT NOT NULL,
  category_id TEXT NOT NULL REFERENCES categories(id),
  priority    INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS net_worth_snapshots (
  date        TEXT PRIMARY KEY,
  assets      INTEGER NOT NULL,
  liabilities INTEGER NOT NULL
);

/**
 * Migrazioni in ordine: l'indice + 1 è il valore di `PRAGMA user_version`.
 * Non modificare mai una migrazione già rilasciata: aggiungine una nuova in fondo.
 */
const seed = (table: string, rows: [string, string][]) =>
  `INSERT INTO ${table} (id, name, icon, is_default, created_at) VALUES\n` +
  rows
    .map(([name, icon]) => `(lower(hex(randomblob(16))), '${name}', '${icon}', 1, strftime('%Y-%m-%dT%H:%M:%fZ','now'))`)
    .join(',\n') +
  ';';

const category = (table: string) => `
CREATE TABLE ${table} (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  icon TEXT NOT NULL,
  is_default INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);`;

const movement = (table: string, categoryTable: string, extra = '') => `
CREATE TABLE ${table} (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  category_id TEXT NOT NULL REFERENCES ${categoryTable}(id),
  amount REAL NOT NULL CHECK (amount > 0),
  bank_id TEXT REFERENCES banks(id),
  note TEXT,
  is_imported INTEGER NOT NULL DEFAULT 0, -- gli importati da CSV non toccano i saldi
  ${extra}
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX idx_${table}_date ON ${table}(date);
CREATE INDEX idx_${table}_category ON ${table}(category_id);
CREATE INDEX idx_${table}_bank ON ${table}(bank_id);`;

const initial = `
CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);

CREATE TABLE banks (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  iban TEXT,
  balance REAL NOT NULL DEFAULT 0,
  icon TEXT NOT NULL,
  min_balance_alert REAL,
  is_archived INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE bank_transfers (
  id TEXT PRIMARY KEY,
  from_bank_id TEXT NOT NULL REFERENCES banks(id),
  to_bank_id TEXT NOT NULL REFERENCES banks(id),
  amount REAL NOT NULL CHECK (amount > 0),
  date TEXT NOT NULL,
  reason TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE loans (
  id TEXT PRIMARY KEY,
  institution TEXT NOT NULL,
  purpose TEXT NOT NULL,
  amount_requested REAL NOT NULL,
  total_installments INTEGER NOT NULL,
  tan REAL NOT NULL,
  taeg REAL NOT NULL,
  first_installment_date TEXT NOT NULL,
  last_installment_date TEXT NOT NULL,
  first_installment_amount REAL NOT NULL,
  last_installment_amount REAL NOT NULL,
  recurring_installment_amount REAL NOT NULL,
  first_interest_amount REAL NOT NULL,
  is_completed INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE loan_payments (
  id TEXT PRIMARY KEY,
  loan_id TEXT NOT NULL REFERENCES loans(id) ON DELETE CASCADE,
  installment_number INTEGER NOT NULL,
  due_date TEXT NOT NULL,
  amount REAL NOT NULL,
  interest_amount REAL NOT NULL,
  capital_amount REAL NOT NULL,
  is_paid INTEGER NOT NULL DEFAULT 0,
  paid_date TEXT,
  bank_id TEXT REFERENCES banks(id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX idx_loan_payments_loan ON loan_payments(loan_id);

${category('expense_categories')}
${category('income_categories')}
${category('other_asset_categories')}
${movement('expenses', 'expense_categories', 'loan_payment_id TEXT REFERENCES loan_payments(id) ON DELETE SET NULL,')}
CREATE INDEX idx_expenses_loan_payment ON expenses(loan_payment_id);
${movement('incomes', 'income_categories')}

CREATE TABLE other_assets (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  purchase_date TEXT NOT NULL,
  purchase_price REAL NOT NULL,
  current_value REAL NOT NULL,
  note TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE investments (
  id TEXT PRIMARY KEY,
  asset_name TEXT NOT NULL,
  isin_ticker TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN (
    'azioni', 'etf', 'etn', 'obbligazioni', 'crypto',
    'fondo_pensione', 'materie_prime', 'fondi_comuni', 'reit'
  )),
  broker TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed', 'partial')),
  notes TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE investment_transactions (
  id TEXT PRIMARY KEY,
  investment_id TEXT NOT NULL REFERENCES investments(id) ON DELETE CASCADE,
  transaction_type TEXT NOT NULL CHECK (transaction_type IN ('buy', 'sell')),
  transaction_date TEXT NOT NULL,
  quantity REAL NOT NULL CHECK (quantity > 0),
  price_per_unit REAL NOT NULL CHECK (price_per_unit > 0),
  total_value REAL NOT NULL,
  fees REAL NOT NULL DEFAULT 0 CHECK (fees >= 0),
  notes TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX idx_investment_transactions_investment ON investment_transactions(investment_id);

CREATE TABLE investment_price_updates (
  id TEXT PRIMARY KEY,
  investment_id TEXT NOT NULL REFERENCES investments(id) ON DELETE CASCADE,
  price REAL NOT NULL CHECK (price > 0),
  update_date TEXT NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('manual', 'api'))
);
CREATE INDEX idx_investment_price_updates_investment ON investment_price_updates(investment_id);

CREATE TABLE investment_dividends (
  id TEXT PRIMARY KEY,
  investment_id TEXT NOT NULL REFERENCES investments(id) ON DELETE CASCADE,
  income_id TEXT REFERENCES incomes(id) ON DELETE SET NULL,
  payment_date TEXT NOT NULL,
  ex_dividend_date TEXT,
  gross_amount REAL NOT NULL CHECK (gross_amount > 0),
  tax_withheld REAL NOT NULL DEFAULT 0 CHECK (tax_withheld >= 0),
  net_amount REAL NOT NULL CHECK (net_amount > 0),
  currency TEXT NOT NULL DEFAULT 'EUR',
  notes TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX idx_investment_dividends_investment ON investment_dividends(investment_id);
CREATE INDEX idx_investment_dividends_income ON investment_dividends(income_id);

CREATE TABLE net_worth_history (date TEXT PRIMARY KEY, total_value REAL NOT NULL);

${seed('expense_categories', [
  ['Telefono', '📱'], ['Bollo Auto', '🚗'], ['Prestito/Mutuo', '💳'], ['Spedizioni', '📦'],
  ['Benzina', '⛽'], ['Uscite Fuori', '🍻'], ['Cibo', '🍕'], ['Netflix', '🎬'], ['Libri', '📚'],
  ['Amazon', '📦'], ['Tasse Investimenti', '📊'], ['Disney+', '🏰'], ['Now', '📺'],
  ['Ricarica Telefono', '💰'], ['Manga', '📖'], ['iTunes', '🍎'], ['Spese Mediche', '🏥'],
  ['Viaggi', '✈️'], ['Assicurazione Auto', '🛡️'], ['Vestiti', '👔'], ['Manutenzione Auto', '🔧'],
  ['Orologio', '⌚'], ['Spese Casa', '🏠'], ['Regali', '🎁'], ['Fantacalcio', '⚽'],
  ['Generatore Tasse', '💸'], ['Teatro', '🎭'], ['Trasporti', '🚌'], ['Gestione Fondo Pensione', '📈'],
  ['Spotify', '🎵'], ['Tasse', '🏛️'], ['Manutenzione Telefono', '🔨'], ['Cinema', '🎬'],
  ['Concerto', '🎤'], ['Musica', '🎵'], ['Università', '🎓'], ['Dazn', '⚽'], ['Crunchyroll', '🍥'],
  ['VPN', '🔒'], ['Museo', '🖼️'], ['Commissioni Banche', '🏦'],
])}
${seed('income_categories', [
  ['Stipendio', '💼'], ['Vendita Usato', '💰'], ['Soldi Da Nonna', '👵'], ['Soldi Da Mamma', '👩'],
  ['Soldi Da Papà', '👨'], ['Dividendi', '📈'], ['Borsa di studio', '🎓'], ['Regalo', '🎁'],
  ['Cashback', '💳'], ['Sondaggi', '📋'], ['Buoni Pasto', '🍽️'],
])}
${seed('other_asset_categories', [
  ['Arte', '🎨'], ['Collezionismo', '🏺'], ['Cripto', '₿'], ['Gioielli', '💎'], ['Immobile', '🏠'],
  ['NFT', '🖼️'], ['Oro/Metalli Preziosi', '🥇'], ['Orologio', '⌚'], ['Veicolo', '🚗'], ['Altro', '📦'],
])}
`;

export const MIGRATIONS: string[] = [initial];

import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import initSqlJs from 'sql.js';
import { Database } from '../src/data/database.ts';
import { createServices, type Services } from '../src/data/services/index.ts';
import { addMonths, buildSchedule } from '../src/data/services/loans.ts';
import type { CreateLoanData } from '../src/types/loan.ts';

const sql = await initSqlJs();
let api: Services;
let bankId: string;

const balance = (id = bankId) => api.banks.list().find((b) => b.id === id)!.balance;
const expenseCategory = (name = 'Cibo') => api.expenses.listCategories().find((c) => c.name === name)!.id;
const addExpense = (amount: number, bank: string | null = bankId) =>
  api.expenses.create({ date: '2026-03-10', category_id: expenseCategory(), amount, bank_id: bank });

const loan: CreateLoanData = {
  institution: 'Banca Uno', purpose: 'Auto', amount_requested: 290, total_installments: 3, tan: 5, taeg: 6,
  first_installment_date: '2026-01-31', last_installment_date: '2026-03-31',
  first_installment_amount: 100, last_installment_amount: 100, recurring_installment_amount: 100,
  first_interest_amount: 5,
};
const etf = {
  asset_name: 'ETF Mondo', isin_ticker: 'vwce', category: 'etf' as const,
  transaction_date: '2026-01-10', quantity: 10, price_per_unit: 100, fees: 1,
};

beforeEach(() => {
  api = createServices(new Database(sql));
  api.banks.create({ name: 'Conto', balance: 1000, icon: '🏦' });
  bankId = api.banks.list()[0].id;
});

test('un nuovo archivio contiene le categorie predefinite', () => {
  assert.equal(api.expenses.listCategories().length, 41);
  assert.ok(api.incomes.listCategories().every((c) => c.is_default === true));
  assert.equal(api.otherAssets.listCategories().length, 10);
});

test('creare, modificare ed eliminare un\'uscita mantiene il saldo corretto', () => {
  const id = addExpense(100.1);
  assert.equal(balance(), 899.9);
  api.expenses.update(id, { amount: 50 });
  assert.equal(balance(), 950);

  api.banks.create({ name: 'Secondo', balance: 0, icon: '💳' });
  const second = api.banks.list()[1].id;
  api.expenses.update(id, { bank_id: second });
  assert.equal(balance(), 1000);
  assert.equal(balance(second), -50);

  api.expenses.remove(id);
  assert.equal(balance(second), 0);
});

test('le entrate aumentano il saldo, senza errori di arrotondamento', () => {
  const category_id = api.incomes.listCategories()[0].id;
  for (let i = 0; i < 10; i++) api.incomes.create({ date: '2026-03-01', category_id, amount: 0.1, bank_id: bankId });
  assert.equal(balance(), 1001);
});

test('un\'operazione che fallisce non lascia modifiche a metà', () => {
  assert.throws(() => addExpense(10, 'inesistente'));
  assert.throws(() => addExpense(-5));
  assert.throws(() => addExpense(NaN));
  assert.equal(api.expenses.list().length, 0);
  assert.equal(balance(), 1000);
});

test('un campo svuotato nel form viene cancellato', () => {
  api.banks.update(bankId, { iban: 'IT00', min_balance_alert: 50 });
  api.banks.update(bankId, { iban: undefined, min_balance_alert: undefined });
  const [bank] = api.banks.list();
  assert.equal(bank.iban, null);
  assert.equal(bank.min_balance_alert, null);
  assert.equal(bank.name, 'Conto');
});

test('l\'importazione CSV crea le categorie e non tocca i saldi', () => {
  const rows = [
    { date: '2026-01-01', amount: 10, categoryName: 'cibo' },
    { date: '2026-01-02', amount: 20, categoryName: 'Palestra' },
    { date: '2026-01-03', amount: 30, categoryName: 'palestra' },
  ];
  assert.deepEqual(api.expenses.importRows(rows, bankId), { imported: 3, categoriesCreated: ['Palestra'] });
  assert.equal(balance(), 1000);
  const [last] = api.expenses.list();
  api.expenses.update(last.id, { amount: 500 });
  api.expenses.remove(last.id);
  assert.equal(balance(), 1000);
});

test('trasferimenti: spostano denaro e rifiutano saldi insufficienti', () => {
  api.banks.create({ name: 'Secondo', balance: 0, icon: '💳' });
  const second = api.banks.list()[1].id;
  const data = { from_bank_id: bankId, to_bank_id: second, amount: 300, date: '2026-01-01' };
  api.banks.transfer(data);
  assert.equal(balance(), 700);
  assert.equal(balance(second), 300);
  assert.equal(api.banks.listTransfers()[0].to_bank?.name, 'Secondo');
  assert.throws(() => api.banks.transfer({ ...data, amount: 701 }), /insufficiente/);
  assert.throws(() => api.banks.transfer({ ...data, to_bank_id: bankId }), /diverse/);
  assert.throws(() => api.banks.remove(second), /archiviala/);
});

test('categorie: duplicati, protezione, unione', () => {
  assert.throws(() => api.expenses.createCategory({ name: ' CIBO ', icon: 'x' }), /Esiste già/);
  assert.throws(() => api.expenses.deleteCategory(expenseCategory('Prestito/Mutuo')), /non può/);
  addExpense(10);
  assert.throws(() => api.expenses.deleteCategory(expenseCategory()), /1 transazione usa/);
  api.expenses.mergeCategories(expenseCategory('Cibo'), expenseCategory('Viaggi'));
  assert.equal(api.expenses.list()[0].category?.name, 'Viaggi');
  assert.ok(!api.expenses.listCategories().some((c) => c.name === 'Cibo'));
});

test('rinominare una categoria di altre attività aggiorna gli asset', () => {
  api.otherAssets.create({ name: 'Submariner', category: 'Orologio', purchase_date: '2020-01-01', purchase_price: 1, current_value: 2 });
  api.otherAssets.updateCategory(api.otherAssets.listCategories().find((c) => c.name === 'Orologio')!.id, { name: 'Orologi' });
  assert.equal(api.otherAssets.list()[0].category, 'Orologi');
});

test('il piano rate resta a fine mese', () => {
  assert.equal(addMonths('2026-01-31', 1), '2026-02-28');
  assert.equal(addMonths('2027-12-31', 2), '2028-02-29');
  assert.deepEqual(buildSchedule(loan).map((p) => p.due_date), ['2026-01-31', '2026-02-28', '2026-03-31']);
  assert.equal(buildSchedule({ ...loan, total_installments: 1 }).length, 1);
});

test('pagare una rata salda anche le precedenti; annullare rimborsa', () => {
  api.loans.create(loan);
  const payments = () => api.loans.list()[0].payments!;
  api.loans.pay({ payment_id: payments()[2].id, paid_date: '2026-03-31', bank_id: bankId });
  assert.equal(balance(), 700);
  assert.equal(api.expenses.list().length, 3);
  assert.equal(api.loans.list()[0].is_completed, true);

  api.loans.unpay(payments()[2].id);
  assert.equal(balance(), 800);
  assert.equal(api.expenses.list().length, 2);
  assert.equal(api.loans.list()[0].is_completed, false);
});

test('annullare una rata la cui uscita è già stata eliminata non rimborsa due volte', () => {
  api.loans.create(loan);
  const [first] = api.loans.list()[0].payments!;
  api.loans.pay({ payment_id: first.id, paid_date: '2026-01-31', bank_id: bankId });
  api.expenses.remove(api.expenses.list()[0].id);
  api.loans.unpay(first.id);
  assert.equal(balance(), 1000);
});

test('investimenti: stato della posizione e vendite eccessive', () => {
  const { id } = api.investments.create(etf);
  const sell = (quantity: number) => api.investments.addTransaction({
    investment_id: id, transaction_type: 'sell', transaction_date: '2026-02-01', quantity, price_per_unit: 110, fees: 0,
  });
  const current = () => api.investments.list()[0];
  assert.equal(current().isin_ticker, 'VWCE');
  sell(4);
  assert.equal(current().status, 'partial');
  assert.throws(() => sell(7), /superiore/);
  assert.equal(current().transactions.length, 2);
  sell(6);
  assert.equal(current().status, 'closed');
  assert.throws(() => api.investments.removeTransaction(current().transactions[0].id), /superiore/);
});

test('i prezzi piccoli delle criptovalute non vengono arrotondati a zero', () => {
  api.investments.create({ ...etf, isin_ticker: 'SHIB', category: 'crypto', quantity: 1e6, price_per_unit: 0.00001234 });
  assert.equal(api.investments.list()[0].price_updates[0].price, 0.00001234);
});

test('i dividendi con banca creano l\'entrata, eliminarli la annulla', () => {
  const { id } = api.investments.create(etf);
  api.investments.addDividend({ investment_id: id, payment_date: '2026-02-01', gross_amount: 100, tax_withheld: 26, bank_id: bankId });
  assert.equal(balance(), 1074);
  assert.equal(api.incomes.list()[0].category?.name, 'Dividendi');
  api.investments.removeDividend(api.investments.list()[0].dividends[0].id);
  assert.equal(balance(), 1000);
  assert.equal(api.incomes.list().length, 0);
});

test('importazione investimenti: le righe errate non bloccano le altre', () => {
  const result = api.investments.importRows([
    { ...etf, sell_date: '2026-02-01', sell_price: 120 },
    { ...etf, quantity: 5 },
    { ...etf, isin_ticker: 'BAD', quantity: -1 },
  ]);
  assert.equal(result.imported, 1);
  assert.equal(result.updated, 1);
  assert.equal(result.errors.length, 1);
  assert.equal(api.investments.list().length, 1);
  assert.equal(api.investments.list()[0].transactions.length, 3);
  assert.deepEqual(api.investments.importDividends([
    { ticker: 'VWCE', date: '2026-01-01', net_amount: 5 },
    { ticker: 'XXX', date: '2026-01-01', net_amount: 5 },
  ]), { imported: 1, errors: ['XXX: Investimento non trovato'] });
});

test('patrimonio netto: un valore per giorno e inserimento di un mese intero', () => {
  api.netWorth.save('2026-02-10', 5);
  api.netWorth.saveMonth(2026, 1, 100);
  assert.equal(api.netWorth.list().length, 28);
  assert.ok(api.netWorth.list().every((e) => e.total_value === 100));
  api.netWorth.removeMonth(2026, 1);
  assert.equal(api.netWorth.list().length, 0);
});

test('cancellazioni: banche conservano i movimenti, "all" azzera tutto', () => {
  addExpense(10);
  api.loans.create(loan);
  api.loans.pay({ payment_id: api.loans.list()[0].payments![0].id, paid_date: '2026-01-31', bank_id: bankId });
  api.data.clear('banks');
  assert.equal(api.banks.list().length, 0);
  assert.equal(api.expenses.list().length, 2);

  api.investments.create(etf);
  api.settings.set({ fullName: 'Prova', theme: 'light' });
  api.settings.set({ theme: null });
  assert.deepEqual(api.settings.getAll(), { fullName: 'Prova' });
  api.data.clear('all');
  assert.deepEqual(api.settings.getAll(), {});
  assert.equal(api.expenses.list().length + api.loans.list().length + api.investments.list().length, 0);
  assert.equal(api.expenses.listCategories().length, 41);
});

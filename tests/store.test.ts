import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, test } from 'node:test';
import { Store } from '../electron/store.ts';

let dir: string;
let store: Store;

const names = () => store.services.banks.list().map((b) => b.name);
const addBank = (name: string) => store.services.banks.create({ name, balance: 1, icon: '🏦' });

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'myfinance-'));
  store = new Store(join(dir, 'dati'));
});
afterEach(() => {
  store.close();
  rmSync(dir, { recursive: true });
});

test('i dati sopravvivono alla riapertura', () => {
  addBank('A');
  store.close();
  store = new Store(join(dir, 'dati'));
  assert.deepEqual(names(), ['A']);
});

test('esportazione e ripristino, con copia di sicurezza dei dati attuali', () => {
  const file = join(dir, 'esportato.db');
  addBank('A');
  store.exportTo(file);
  store.exportTo(file); // sovrascrivere un file esistente è consentito
  addBank('B');
  store.restoreFrom(file);
  assert.deepEqual(names(), ['A']);
  const [safety] = readdirSync(store.backupDir);
  store.restoreFrom(join(store.backupDir, safety));
  assert.deepEqual(names(), ['A', 'B']);
});

test('un file estraneo viene rifiutato senza toccare i dati', () => {
  addBank('A');
  const text = join(dir, 'testo.db');
  writeFileSync(text, 'non sono un database, solo del testo qualsiasi abbastanza lungo');
  const foreign = join(dir, 'altro.db');
  const other = new DatabaseSync(foreign);
  other.exec('CREATE TABLE x (y)');
  other.close();
  assert.throws(() => store.restoreFrom(text), /non è un archivio/);
  assert.throws(() => store.restoreFrom(foreign), /non è un archivio/);
  assert.throws(() => store.restoreFrom(join(dir, 'manca.db')));
  assert.deepEqual(names(), ['A']);
});

test('backup automatico: uno al giorno, ne restano dieci', () => {
  for (let day = 10; day < 25; day++) writeFileSync(join(store.backupDir, `myfinance-2020-01-${day}.db`), '');
  store.dailyBackup();
  store.dailyBackup();
  const files = readdirSync(store.backupDir).sort();
  assert.equal(files.length, 10);
  assert.equal(files[0], 'myfinance-2020-01-16.db');
});

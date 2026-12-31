import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import * as nodeFs from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import initSqlJs from 'sql.js';
import type { DesktopFs } from '../src/data/desktop.ts';
import { Store } from '../src/data/store.ts';

const sql = await initSqlJs();
const diskFs: DesktopFs = {
  readFile: async (p) => new Uint8Array(await nodeFs.readFile(p)),
  writeFile: (p, data) => nodeFs.writeFile(p, data),
  readdir: async (p) => (await nodeFs.readdir(p)).map((name) => ({ name, isFile: true })),
  stat: (p) => nodeFs.stat(p),
  exists: async (p) => existsSync(p),
  mkdir: async (p, o) => { await nodeFs.mkdir(p, o); },
  rm: (p, o) => nodeFs.rm(p, o),
  rename: nodeFs.rename,
  realpath: (p) => nodeFs.realpath(p),
};

let dir: string;
let store: Store;
const open = (fs = diskFs) => Store.open(sql, fs, dir);
const names = async (s = store) => ((await s.invoke('banks', 'list', [])) as { name: string }[]).map((b) => b.name);
const addBank = (name: string, s = store) => s.invoke('banks', 'create', [{ name, balance: 1, icon: '🏦' }]);

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'myfinance-'));
  store = await open();
});
afterEach(() => rmSync(dir, { recursive: true }));

test('ogni modifica è già su disco quando l\'operazione termina', async () => {
  await Promise.all([addBank('A'), addBank('B')]);
  assert.deepEqual(await names(await open()), ['A', 'B']);
  assert.ok(!existsSync(join(dir, 'myfinance.db.tmp')));
});

test('i vincoli restano attivi dopo un salvataggio', async () => {
  await addBank('A');
  await assert.rejects(store.invoke('banks', 'transfer', [{ from_bank_id: 'x', to_bank_id: 'y', amount: 1, date: '2026-01-01' }]));
  await assert.rejects(store.invoke('expenses', 'create', [{ date: '2026-01-01', category_id: 'manca', amount: 1, bank_id: null }]), /FOREIGN KEY/);
});

test('le letture non riscrivono il file', async () => {
  let writes = 0;
  const s = await open({ ...diskFs, writeFile: (p, d) => { writes++; return diskFs.writeFile(p, d); } });
  await names(s);
  assert.equal(writes, 0);
});

test('se il disco rifiuta la scrittura la modifica viene annullata', async () => {
  await addBank('A');
  let full = false;
  const s = await open({ ...diskFs, writeFile: (p, d) => (full ? Promise.reject(new Error('ENOSPC')) : diskFs.writeFile(p, d)) });
  full = true;
  await assert.rejects(addBank('B', s), /Modifica non salvata: ENOSPC/);
  assert.deepEqual(await names(s), ['A']);
  full = false;
  await addBank('C', s);
  assert.deepEqual(await names(await open()), ['A', 'C']);
});

test('una seconda finestra non sovrascrive le modifiche della prima', async () => {
  const other = await open();
  await new Promise((r) => setTimeout(r, 20));
  await addBank('A');
  await assert.rejects(addBank('B', other), /altra finestra/);
  assert.deepEqual(await names(await open()), ['A']);
});

test('un archivio illeggibile blocca l\'avvio e non viene toccato', async () => {
  const path = join(dir, 'myfinance.db');
  for (const content of ['', 'testo qualsiasi che non è un database '.repeat(50)]) {
    writeFileSync(path, content);
    await assert.rejects(open());
    assert.equal(readFileSync(path, 'utf8'), content);
  }
  await assert.rejects(open({ ...diskFs, readFile: () => Promise.reject(new Error('EACCES')) }), /EACCES/);
});

test('esportazione e ripristino, con copia di sicurezza dei dati attuali', async () => {
  await addBank('A');
  const file = readFileSync(await store.exportBackup());
  await addBank('B');
  await store.restore(new Uint8Array(file));
  assert.deepEqual(await names(), ['A']);
  await addBank('C');
  assert.deepEqual(await names(await open()), ['A', 'C']);
  const safety = readdirSync(join(dir, 'backup')).find((f) => f.startsWith('prima'))!;
  await store.restore(new Uint8Array(readFileSync(join(dir, 'backup', safety))));
  assert.deepEqual(await names(), ['A', 'B']);
});

test('un file estraneo viene rifiutato senza toccare i dati', async () => {
  await addBank('A');
  const foreign = new sql.Database();
  foreign.run('CREATE TABLE x (y)');
  for (const bytes of [foreign.export(), new Uint8Array(), new TextEncoder().encode('testo '.repeat(500))]) {
    await assert.rejects(store.restore(bytes), /non è un archivio/);
  }
  assert.deepEqual(await names(await open()), ['A']);
});

test('backup automatico: uno al giorno, ne restano dieci', async () => {
  for (let day = 10; day < 25; day++) writeFileSync(join(dir, 'backup', `myfinance-2020-01-${day}.db`), 'x');
  await store.dailyBackup();
  await store.dailyBackup();
  const files = readdirSync(join(dir, 'backup')).sort();
  assert.equal(files.length, 10);
  assert.equal(files[0], 'myfinance-2020-01-16.db');
});

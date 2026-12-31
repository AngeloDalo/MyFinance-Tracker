import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

const SQLITE_MODULE = 'virtual:sqlite-wasm';

// Incorpora il WebAssembly di SQLite come testo base64.
const sqliteWasm: Plugin = {
  name: 'sqlite-wasm',
  resolveId: (id) => (id === SQLITE_MODULE ? `\0${SQLITE_MODULE}` : undefined),
  async load(id) {
    if (id !== `\0${SQLITE_MODULE}`) return;
    const path = createRequire(import.meta.url).resolve('sql.js/dist/sql-wasm-browser.wasm');
    return `export default ${JSON.stringify((await readFile(path)).toString('base64'))}`;
  },
};

// L'artifact è un'unica pagina HTML: script, stili, font e SQLite sono incorporati.
export default defineConfig({
  plugins: [react(), sqliteWasm, viteSingleFile()],
});

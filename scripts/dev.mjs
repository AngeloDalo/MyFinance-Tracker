// Avvia Vite con aggiornamento a caldo e apre l'app su una cartella dati separata da quella reale.
import { spawn } from 'node:child_process';
import electron from 'electron';
import { createServer } from 'vite';
import { buildElectron } from './build-electron.mjs';

const server = await createServer();
await server.listen();
await buildElectron();

const child = spawn(electron, ['.'], {
  stdio: 'inherit',
  env: {
    ...process.env,
    MYFINANCE_DEV_URL: server.resolvedUrls.local[0],
    MYFINANCE_DATA_DIR: process.env.MYFINANCE_DATA_DIR ?? '.dev-data',
  },
});
child.on('exit', async (code) => {
  await server.close();
  process.exit(code ?? 0);
});

// Compila il processo principale e il preload in dist-electron/.
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const common = {
  bundle: true,
  platform: 'node',
  target: 'node24',
  external: ['electron'],
  absWorkingDir: fileURLToPath(new URL('..', import.meta.url)),
};

export const buildElectron = () =>
  Promise.all([
    build({ ...common, entryPoints: ['electron/main.ts'], outfile: 'dist-electron/main.js', format: 'esm' }),
    // I preload in sandbox devono essere CommonJS.
    build({ ...common, entryPoints: ['electron/preload.ts'], outfile: 'dist-electron/preload.cjs', format: 'cjs' }),
  ]);

if (process.argv[1] === fileURLToPath(import.meta.url)) await buildElectron();

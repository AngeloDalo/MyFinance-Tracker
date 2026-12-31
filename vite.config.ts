import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// In sviluppo Vite inietta script inline e usa un websocket, che la CSP dell'app vieta.
const relaxCspInDev: Plugin = {
  name: 'relax-csp-in-dev',
  apply: 'serve',
  transformIndexHtml: (html) => html.replace(/<meta\s+http-equiv="Content-Security-Policy"[\s\S]*?\/>/, ''),
};

export default defineConfig({
  // Percorsi relativi: la pagina viene aperta come file locale.
  base: './',
  plugins: [react(), relaxCspInDev],
});

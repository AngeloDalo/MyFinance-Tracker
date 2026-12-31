import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('myfinance', {
  invoke: (domain: string, method: string, args: unknown[]) =>
    ipcRenderer.invoke('myfinance', domain, method, args),
});

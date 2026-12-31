/** Parte dell'API `desktop` degli artifact installati che questa app utilizza. */
export interface DesktopFs {
  readFile(path: string): Promise<Uint8Array>;
  writeFile(path: string, data: string | Uint8Array): Promise<void>;
  readdir(path: string): Promise<{ name: string; isFile: boolean }[]>;
  stat(path: string): Promise<{ mtimeMs: number; size: number }>;
  exists(path: string): Promise<boolean>;
  mkdir(path: string, options?: { recursive?: boolean }): Promise<void>;
  rm(path: string, options?: { force?: boolean }): Promise<void>;
  rename(from: string, to: string): Promise<void>;
  realpath(path: string): Promise<string>;
}

type PermissionState = 'granted' | 'prompt' | 'denied' | 'unavailable';
type InstallState = 'available' | 'installed' | 'unavailable';

interface ChildProcess {
  stdout: { on(event: 'data', listener: (chunk: string) => void): void };
  on(event: 'close', listener: (code: number | null) => void): void;
  on(event: 'error', listener: (error: Error) => void): void;
}

export interface Desktop {
  install: {
    state(): Promise<InstallState>;
    request(): Promise<string>;
    open?(): Promise<string>;
  };
  // Presenti solo nella finestra dell'app installata.
  fs?: DesktopFs;
  permissions: {
    state(name: 'full-access'): Promise<PermissionState>;
    request(names: ['full-access']): Promise<Record<string, PermissionState>>;
    manage(): Promise<void>;
  };
  window: { setOptions(options: Record<string, unknown>): Promise<unknown> };
  app: { dock: { setIcon(pngDataUrl: string): Promise<unknown> } };
  childProcess: { spawn(command: string, args: string[]): ChildProcess };
  shell: { showItemInFolder(path: string): Promise<void> };
}

declare global {
  interface Window {
    claude?: { use(name: 'desktop'): Promise<Desktop | null> };
  }
}

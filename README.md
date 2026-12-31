# MyFinance Tracker

Applicazione desktop per Windows per gestire banche, entrate, uscite, investimenti, prestiti e altre attività.

Funziona senza internet e senza account: i dati restano in un file sul tuo computer. L'unica funzione che usa la
rete è la sincronizzazione dei prezzi da un foglio Google, facoltativa e avviata a mano.

## Installazione

Scarica `MyFinance-Tracker-Setup-<versione>.exe` dall'ultima esecuzione di **Actions → Installer Windows** e avvialo.
L'installer non è firmato: Windows può mostrare un avviso SmartScreen, da superare con *Ulteriori informazioni → Esegui comunque*.

## Dati e backup

I dati sono in `%APPDATA%\MyFinance Tracker\dati`:

- `myfinance.db`: l'archivio (SQLite);
- `backup\`: una copia automatica al giorno (le ultime 10) e una prima di ogni ripristino.

Il file non è cifrato. Le copie automatiche stanno sullo stesso disco: per proteggerti da un guasto usa ogni tanto
**Impostazioni → Esporta backup** e salva il file altrove. La disinstallazione non cancella i dati.

## Sviluppo

Serve Node.js 24.

| Comando | Cosa fa |
| --- | --- |
| `npm install` | installa le dipendenze |
| `npm run dev` | avvia l'app con aggiornamento a caldo, usando dati di prova in `.dev-data` |
| `npm test` | esegue i test su servizi, archivio e CSV |
| `npm run typecheck` | controlla i tipi |
| `npm run dist:win` | crea l'installer in `release/` (su Windows) |

## Struttura

- `electron/`: processo principale. `database.ts` e `schema.ts` gestiscono SQLite e le migrazioni, `services/` contiene
  le operazioni sui dati (ognuna in transazione), `store.ts` i backup.
- `src/`: interfaccia React. Accede ai dati solo tramite `src/lib/api.ts`, che ricava i tipi dai servizi.
- `tests/`: test automatici.

Per cambiare lo schema aggiungi una nuova migrazione in fondo a `MIGRATIONS` in `electron/schema.ts`, senza toccare le precedenti.

# MyFinance Tracker

App desktop per gestire banche, entrate, uscite, investimenti, prestiti e altre attività.
È un artifact di Claude da installare sul computer: l'interfaccia arriva da claude.ai, i dati restano in un file locale.

## Installazione

1. Apri l'artifact nell'app Claude per desktop.
2. Premi **Installa sul computer** (oppure "Install as app" dal menu dell'artifact).
3. Apri l'app installata e consenti l'accesso ai file. Claude lo richiede di nuovo dopo ogni nuova versione.

## Dati e backup

I dati sono nella cartella `MyFinance` del tuo utente (su Windows `C:\Users\<nome>\MyFinance`):

- `myfinance.db`: l'archivio (SQLite), riscritto a ogni modifica;
- `backup/`: una copia automatica al giorno (le ultime 10), quelle esportate e una prima di ogni ripristino;
- `modelli/`: i CSV di esempio.

Il file non è cifrato. Le copie stanno sullo stesso disco: per proteggerti da un guasto usa ogni tanto
**Impostazioni → Esporta backup** e copia il file altrove.

L'app contatta un altro sito solo se configuri un foglio Google per i prezzi e premi **Sincronizza**.

## Sviluppo

Serve Node.js 24.

| Comando | Cosa fa |
| --- | --- |
| `npm install` | installa le dipendenze |
| `npm test` | esegue i test su operazioni, archivio e CSV |
| `npm run typecheck` | controlla i tipi |
| `npm run build` | crea `dist/index.html`, l'unico file da pubblicare come artifact |

Fuori dall'app installata la pagina mostra solo la schermata di installazione, perché manca l'accesso ai file.

## Struttura

- `src/data/`: `database.ts` e `schema.ts` gestiscono SQLite (sql.js) e le migrazioni, `services/` le operazioni sui
  dati, `store.ts` il file su disco e i backup, `system.ts` ciò che richiede il computer.
- `src/components`, `src/pages`, `src/hooks`: interfaccia React. Accede ai dati solo tramite `src/lib/api.ts`.
- `tests/`: test automatici.

Per cambiare lo schema aggiungi una nuova migrazione in fondo a `MIGRATIONS` in `src/data/schema.ts`, senza toccare le precedenti.

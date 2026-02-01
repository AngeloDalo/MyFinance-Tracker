# Email Templates per Supabase

Questa cartella contiene i template HTML per le email di autenticazione di Supabase.

## Template Disponibili

| File | Descrizione | Colore Tema |
|------|-------------|-------------|
| `confirmation.html` | Email di conferma registrazione | Verde (#10B981) |
| `recovery.html` | Reset password | Blu (#3B82F6) |
| `magic_link.html` | Accesso senza password | Viola (#8B5CF6) |
| `invite.html` | Invito utente | Arancione (#F59E0B) |
| `email_change.html` | Conferma cambio email | Ciano (#06B6D4) |

## Come Configurare in Supabase

### Opzione 1: Dashboard Supabase (Consigliato)

1. Vai su [Supabase Dashboard](https://app.supabase.com)
2. Seleziona il tuo progetto
3. Vai su **Authentication** → **Email Templates**
4. Per ogni tipo di email:
   - Clicca sul tipo (Confirm signup, Reset password, ecc.)
   - Copia il contenuto del file HTML corrispondente
   - Incolla nel campo "Message"
   - Modifica il "Subject" come preferisci:
     - Conferma: `Conferma il tuo account - MyFinance Tracker`
     - Recovery: `Reimposta la tua password - MyFinance Tracker`
     - Magic Link: `Il tuo link di accesso - MyFinance Tracker`
     - Invite: `Sei stato invitato - MyFinance Tracker`
     - Email Change: `Conferma il nuovo indirizzo email - MyFinance Tracker`
5. Salva le modifiche

### Opzione 2: Supabase CLI

Se usi la Supabase CLI, puoi configurare i template nel file `config.toml`:

```toml
[auth.email]
enable_signup = true
double_confirm_changes = true
enable_confirmations = true

[auth.email.template.confirmation]
subject = "Conferma il tuo account - MyFinance Tracker"
content_path = "./templates/confirmation.html"

[auth.email.template.recovery]
subject = "Reimposta la tua password - MyFinance Tracker"
content_path = "./templates/recovery.html"

[auth.email.template.magic_link]
subject = "Il tuo link di accesso - MyFinance Tracker"
content_path = "./templates/magic_link.html"

[auth.email.template.invite]
subject = "Sei stato invitato - MyFinance Tracker"
content_path = "./templates/invite.html"

[auth.email.template.email_change]
subject = "Conferma il nuovo indirizzo email - MyFinance Tracker"
content_path = "./templates/email_change.html"
```

## Variabili Disponibili

Nei template puoi usare queste variabili Supabase:

| Variabile | Descrizione |
|-----------|-------------|
| `{{ .ConfirmationURL }}` | URL per confermare l'azione |
| `{{ .Token }}` | Token di conferma |
| `{{ .TokenHash }}` | Hash del token |
| `{{ .SiteURL }}` | URL del sito |
| `{{ .Email }}` | Email dell'utente |

## Personalizzazione

Per personalizzare i template:

1. **Colori**: Modifica i valori esadecimali nel CSS inline
2. **Logo**: Sostituisci l'emoji con un tag `<img>` con il tuo logo
3. **Testo**: Modifica i contenuti mantenendo le variabili `{{ }}`
4. **Stile**: I template usano stili inline per massima compatibilità email

## Test

Per testare i template:

1. Usa un servizio come [Litmus](https://litmus.com) o [Email on Acid](https://emailonacid.com)
2. Oppure crea un account di test su Supabase e verifica le email

## Note Importanti

- I template usano **stili inline** per compatibilità con tutti i client email
- Le tabelle HTML sono usate per il layout (standard per email)
- I colori sono coerenti con il tema dark dell'app
- Tutti i template sono **responsive** e funzionano su mobile

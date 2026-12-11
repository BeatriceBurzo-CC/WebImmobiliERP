# Avvio locale di WEB IMMOBILI

Guida per avviare in locale tutti i servizi: MySQL (Laragon), PHP e Vite. Per configurazione e deploy vedi [README.md](README.md).

## Servizi e porte

| Servizio | Origine | Indirizzo | Terminale |
|----------|---------|-----------|-----------|
| MySQL 8.4 | Laragon (`C:\Personale\laragon`) | `127.0.0.1:3306` | 1 |
| Vite (CSS/JS) | `npm run dev` | `http://localhost:5173` | 2 |
| PHP (app) | `php -S` | `http://localhost:8080` | 3 |

Apache e Nginx di Laragon **non servono**: l'app gira con il server integrato di PHP. Non usare "Start All" di Laragon, per evitare conflitti di porte.

La porta `8000` a volte è occupata (ad esempio da Python). Per questo qui si usa la `8080`; qualsiasi porta libera va bene.

## Prerequisiti (già installati)

- PHP 8.1+ con `pdo_mysql` e `mbstring` (verifica: `php -m | Select-String pdo_mysql`)
- Node.js 20.11+ e dipendenze in `node_modules/`
- Laragon in `C:\Personale\laragon` con database `webimmobili` già creato e schema importato (tabelle `users`, `immobili`, `clienti`, `scadenze`, `attivita`, `documenti`, `foto`, `opzioni`)

Le credenziali in [webimmobili/config.php](webimmobili/config.php) sono quelle di Laragon: host `localhost`, utente `root`, password vuota.

## Avvio

Apri **tre terminali PowerShell separati**, nell'ordine seguente.

### 1. MySQL

```powershell
& "C:\Personale\laragon\bin\mysql\mysql-8.4.3-winx64\bin\mysqld.exe" --console `
  --basedir="C:\Personale\laragon\bin\mysql\mysql-8.4.3-winx64" `
  --datadir="C:\Personale\laragon\data\mysql-8.4" `
  --bind-address=127.0.0.1
```

Il database è pronto quando compare `ready for connections ... port: 3306`.
L'avviso `component_reference_cache.dll` può essere ignorato.

### 2. Vite

```powershell
cd C:\Personale\WebImmobiliERP
npm run dev
```

### 3. PHP

```powershell
cd C:\Personale\WebImmobiliERP\webimmobili
php -d upload_max_filesize=10M -d post_max_size=64M -S localhost:8080 -t public
```

### 4. Accesso

Apri `http://localhost:8080` e accedi con `admin@webimmobili.it` / `admin123`. Cambia la password da **Password** in alto a destra.

## Verifica rapida

```powershell
# Database raggiungibile e tabelle presenti
& "C:\Personale\laragon\bin\mysql\mysql-8.4.3-winx64\bin\mysql.exe" -u root -h 127.0.0.1 -e "SHOW TABLES" webimmobili

# Pagina di login (atteso 200)
curl.exe -s -o NUL -w "%{http_code}" "http://localhost:8080/index.php?r=login"

# Sintassi di tutti i file PHP
Get-ChildItem C:\Personale\WebImmobiliERP\webimmobili -Recurse -Filter *.php | ForEach-Object { php -l $_.FullName }
```

## Arresto

Premi `Ctrl+C` in ciascun terminale. Chiudi MySQL con `Ctrl+C` (arresto pulito) e non terminare il processo a forza: i dati restano in `C:\Personale\laragon\data\mysql-8.4` e non vanno reimportati.

## Risoluzione problemi

| Sintomo | Causa e rimedio |
|---------|-----------------|
| Errore di connessione al database | MySQL non è avviato: avvia il terminale 1 e controlla la porta con `Get-NetTCPConnection -LocalPort 3306 -State Listen`. |
| `Failed to listen on localhost:8080` | Porta occupata: usa un'altra porta, ad esempio `8081`. Trova chi la usa con `Get-NetTCPConnection -LocalPort 8080 \| Select OwningProcess`. |
| Pagina senza stile o JS | Vite non è avviato e non esiste `public/dist/`. Avvia `npm run dev` oppure `npm run build:web`. |
| Vite non parte dopo un arresto forzato | Elimina il file `webimmobili/public/hot` (puntatore a Vite) e riavvia. |
| `npm ci` fallisce | `package-lock.json` punta all'Artifactory aziendale, non raggiungibile da fuori rete. Usa `npm install --no-package-lock`. |
| `mysqld` non parte, porta 3306 occupata | Un'altra istanza è già attiva: non avviarne una seconda. |
| Upload documenti rifiutato | Avvia PHP con i parametri `upload_max_filesize` e `post_max_size` indicati sopra. |

## Suite di test E2E (`C:\Personale\testE2E_WebImmobili`)

Suite Playwright con tre test: `WI_001_Login`, `WI_002_AggiuntaImmobile`, `WI_003_EliminazioneImmobile`.

**Attenzione: non testa questa applicazione locale.** Allo stato attuale:

- `login()` in `tests/utils.ts` apre `https://www.cocoscove.it/LoginAmministrazione_ax9ek!ld`, un altro sito, e usa credenziali segnaposto (`example@example.com`).
- I selettori (`#home`, `[aria-labelledby="property-modal-title"]`, `#mainImage`, `#imageSet`, ecc.) appartengono a quella web app React e non esistono in queste pagine PHP.
- `playwright.config.ts` non ha `baseURL` né `webServer`.

Per eseguirla così com'è (non richiede i servizi locali):

```powershell
cd C:\Personale\testE2E_WebImmobili
npm install
npx playwright install chromium
npx playwright test
npx playwright show-report
```

Per farla puntare a WEB IMMOBILI locale bisogna:

1. Impostare `use.baseURL: 'http://localhost:8080'` in `playwright.config.ts`.
2. Riscrivere `login()` per la pagina `index.php?r=login` (campi email/password, utente `admin@webimmobili.it`).
3. Riscrivere inserimento ed eliminazione immobile sui form di `views/immobili/` (`form.php`, `view.php`).
4. Avviare prima MySQL, PHP e Vite come sopra.

I test creano e cancellano dati: in locale usano il database `webimmobili`; non puntarli all'ambiente di produzione.

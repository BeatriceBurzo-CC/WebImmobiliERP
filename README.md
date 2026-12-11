# Gestionale WEB IMMOBILI

Gestionale web per agenzia immobiliare con backend **PHP puro** (nessun framework e nessun Composer) e frontend compilato con **Vite/Node.js**, con database **MySQL/MariaDB**.
Sostituisce il file Excel `Gestionale_WEB_IMMOBILI_V2`.

## Funzionalità

- **Dashboard**: indicatori del portafoglio (immobili attivi, in vendita, in trattativa, venduti, valore richiesto, documenti mancanti, incarichi scaduti/in scadenza, richiami scaduti) e scadenze dei prossimi 30 giorni.
- **Immobili**: anagrafica completa, codice automatico `WEB-AAAA-NNN`, cliente collegato, caratteristiche, stato documentale, scadenze, attività e documenti dell'immobile.
- **Clienti**: persone o aziende, immobili collegati e attività collegate.
- **Scadenze**: incarico, APE, proposta, compromesso, rogito; giorni mancanti, priorità, stato di completamento.
- **Attività / CRM**: telefonate, visite, richiami con esito e data del prossimo richiamo.
- **Documenti**: upload di PDF/JPG/PNG (max 10 MB). La categoria si ricava dal suffisso del nome file e aggiorna automaticamente lo stato documentale dell'immobile:

  | Suffisso nel nome file    | Categoria              |
  |---------------------------|------------------------|
  | `_APE`                    | APE                    |
  | `_PLANIMETRIA`            | PLANIMETRIE            |
  | `_ATTO_PROVENIENZA`       | DOCUMENTI PROPRIETA    |
  | `_INCARICO_FIRMATO`       | INCARICO               |
  | `_VISURA_CATASTALE`       | VISURE E CATASTO       |
  | `_CONFORMITA_URBANISTICA` | CONFORMITA URBANISTICA |

  Esempio: `via-roma-12_APE.pdf`.
- **Liste (Impostazioni)**: valori delle tendine (stati, tipologie, contratti, priorità, tipi di scadenza/attività, esiti) modificabili dall'interfaccia.
- **Ricerca globale** su immobili e clienti, **cambio password** utente.

## Requisiti

- PHP **8.1 o superiore** con estensioni `pdo_mysql` e `mbstring`
- Node.js **20.11 o superiore** e npm, solo per sviluppo e compilazione frontend
- MySQL 5.7+ o MariaDB 10.3+
- Apache con `mod_rewrite` (o qualsiasi web server che punti alla cartella `public/`)

## Struttura del progetto

```
webimmobili/
├── .htaccess            # instrada tutto verso public/ e blocca l'accesso al resto
├── index.php            # fallback: reindirizza a public/
├── config.php           # configurazione (database, cartella upload, ...)
├── database/
│   └── schema.sql       # script SQL per phpMyAdmin (tabelle + dati iniziali)
├── public/              # unica cartella accessibile dal web
│   ├── index.php        # punto d'ingresso: index.php?r=<pagina>
│   ├── assets/          # sorgenti CSS e JavaScript per Vite
│   ├── dist/            # output compilato (generato da npm run build:web)
│   └── images/          # logo
├── src/
│   ├── bootstrap.php    # avvio: sessione, configurazione, caricamento file
│   ├── helpers.php      # database, sicurezza (CSRF, escaping), validazione, paginazione
│   ├── models.php       # logica di dominio (codici, documenti, opzioni)
│   └── controllers/     # una funzione per ogni pagina/azione
├── storage/
│   └── documenti/       # file caricati (NON accessibili direttamente dal web)
└── views/               # template HTML/PHP
```

Le cartelle `src/`, `views/`, `storage/`, `database/` e il file `config.php` sono protetti da `.htaccess`.
`node_modules/` serve solo sul PC; su SiteGround si caricano gli asset compilati `public/dist/` assieme ai file PHP, non le dipendenze Node.

## Configurazione

Tutte le impostazioni sono in [webimmobili/config.php](webimmobili/config.php):

| Chiave             | Descrizione                                                         |
|--------------------|---------------------------------------------------------------------|
| `debug`            | `true` mostra gli errori PHP (solo in sviluppo, **mai in produzione**) |
| `db.host`          | host MySQL (su SiteGround: `localhost`)                              |
| `db.name`          | nome del database                                                   |
| `db.user` / `db.pass` | credenziali del database                                         |
| `upload_dir`       | cartella dei documenti caricati                                     |
| `foto_dir`         | cartella delle foto caricate (default nel file: `__DIR__.'/storage/foto'`) |
| `upload_max_bytes` | dimensione massima per file (default 10 MB)                         |
| `per_page`         | righe per pagina negli elenchi                                      |

## Sviluppo locale

1. Installa un ambiente con PHP + MySQL (es. XAMPP, Laragon) e verifica che `pdo_mysql` sia attivo. Installa Node.js 20.11+.
2. In phpMyAdmin crea il database `webimmobili` (collation `utf8mb4_unicode_ci`) e importa `webimmobili/database/schema.sql`.
3. Imposta le credenziali in `webimmobili/config.php` (per comodità anche `'debug' => true`).
4. Dalla radice del progetto installa le dipendenze frontend (una volta o quando cambia `package-lock.json`):

   ```powershell
   cd C:\Personale\WebImmobiliERP
   npm ci
   ```

5. Avvia PHP e Vite in **due terminali separati**:

   ```powershell
   cd C:\Personale\WebImmobiliERP\webimmobili
   php -d upload_max_filesize=10M -d post_max_size=64M -S localhost:8000 -t public
   ```

   ```powershell
   cd C:\Personale\WebImmobiliERP
   npm run dev
   ```

6. Apri `http://localhost:8000` e accedi con **admin@webimmobili.it** / **admin123**, poi cambia la password da **Password** in alto a destra. Ferma Vite con `Ctrl+C` quando hai finito: PHP userà automaticamente gli asset compilati se la build esiste.

Per controllare la sintassi di tutti i file PHP:

```powershell
Get-ChildItem C:\Personale\WebImmobiliERP\webimmobili -Recurse -Filter *.php | ForEach-Object { php -l $_.FullName }
```

---

## Deploy su SiteGround

Su SiteGround il sito viene servito dalla cartella `public_html`. Il contenuto dell'app PHP va copiato **dentro** `public_html`: il file `.htaccess` principale instrada le richieste verso `public/` e blocca l'accesso diretto alle cartelle interne.

Il trasferimento avviene esclusivamente tramite **Site Tools → Site → File Manager**, senza SSH, SCP o comandi sul server. Negli esempi sostituisci `tuodominio.it` con il tuo dominio.

`npm run build:web` compila solo CSS e JavaScript in `webimmobili/public/dist/`. **La cartella `dist` da sola non è il sito completo**: su SiteGround vanno caricati anche backend PHP, viste, configurazione e cartelle protette. Il pacchetto del punto 4 include `public/dist/` insieme a tutto il codice PHP necessario. Node/npm servono sul PC per sviluppo e build, non sul server.

### Cosa copiare e cosa no

| Elemento                      | Primo deploy | Aggiornamenti | Note |
|-------------------------------|:------------:|:-------------:|------|
| `.htaccess` (radice)          | ✅ | ✅ | indispensabile per la sicurezza |
| `index.php` (radice)          | ✅ | ✅ | |
| `public/` (incluso `dist/`)   | ✅ | ✅ | `dist/` va generata sul PC con `npm run build:web` prima di creare lo ZIP |
| `node_modules/`               | ❌ | ❌ | dipendenze di sviluppo, mai caricarle sul server |
| `src/`                        | ✅ | ✅ | |
| `views/`                      | ✅ | ✅ | |
| `config.php`                  | ✅ | ❌ | sul server contiene le credenziali di produzione: **non sovrascriverlo** |
| `storage/` (`.htaccess` + cartelle upload vuote) | ✅ | ❌ | contiene documenti e foto caricati dagli utenti: **non sovrascrivere né cancellare** |
| `database/schema.sql`         | ❌ | ❌ | si importa da phpMyAdmin, non serve sul server |
| `design-reference/`, `README.md`, `.git/`, `.gitignore`, `.gitattributes` | ❌ | ❌ | file di sviluppo |
| Documenti di prova presenti in locale in `storage/documenti/` | ❌ | ❌ | |

### Foto e documenti persistenti

I contenuti di `webimmobili/storage/` sono esclusi da Git; resta versionato solo `.htaccess`, che blocca l'accesso diretto ai file. Le foto caricate dall'applicazione vengono salvate in `storage/foto/` (configurazione `foto_dir`), creata automaticamente al primo upload se PHP ha i permessi di scrittura. I riferimenti alle foto sono nella tabella `foto`; PHP serve le immagini agli utenti autenticati tramite la rotta `foto.view`.

Per aggiornare un sito precedente alla funzione foto, prima di pubblicare il nuovo codice:

1. Fai un backup del database e dello storage di produzione.
2. In phpMyAdmin esegui il blocco `CREATE TABLE IF NOT EXISTS foto` presente nello schema aggiornato, senza importare i dati iniziali o modificare gli utenti esistenti. L'elenco immobili usa questa tabella anche quando non ci sono foto.
3. Aggiungi al `config.php` del server la voce `'foto_dir' => __DIR__.'/storage/foto',`, senza sostituire le credenziali di produzione, e verifica che PHP possa scrivere nello storage.
4. Se il sito precede anche le nuove liste, importa soltanto le voci `ASCENSORE`, `BOX_POSTO_AUTO` e `CLASSE_ENERGETICA` del blocco `INSERT IGNORE INTO opzioni` dello schema, oppure inseriscile da Impostazioni.

Negli aggiornamenti carica il pacchetto `siteground-update` sopra i file esistenti, senza cancellare o sostituire l'intera installazione: lo storage e il database di produzione devono rimanere invariati. `.gitignore` riguarda solo Git, non protegge i file da cancellazioni via File Manager o da strumenti di sincronizzazione. Conserva un backup sia dello storage sia del database: per ripristinare le immagini servono entrambi. Le foto locali non vengono trasferite automaticamente sul sito.

Se aggiorni invece un'installazione tramite Git, fai prima un backup: il commit che rimuove foto precedentemente tracciate puo' cancellare quelle stesse foto anche sul server. `.gitignore` non elimina le immagini dai vecchi commit: per rimuoverle anche dalla cronologia serve un intervento separato e coordinato sul repository.

### 1. Preparazione del piano (solo la prima volta)

1. **Versione PHP**: *Site Tools → Devs → PHP Manager* → imposta PHP **8.1 o superiore** (consigliata l'ultima disponibile).
2. **Limiti di upload**: *Site Tools → Devs → PHP Manager → PHP Variables* → verifica che `upload_max_filesize` sia almeno `10M` e `post_max_size` almeno `64M` (per caricare più file insieme).
3. **HTTPS**: *Site Tools → Security → SSL Manager* → installa il certificato Let's Encrypt; poi *Security → HTTPS Enforce* → attiva.
4. **File Manager**: *Site Tools → Site → File Manager* → apri la cartella `public_html` del dominio corretto. Non è necessario configurare chiavi SSH.

### 2. Database (solo la prima volta)

1. *Site Tools → Site → MySQL → Databases* → **Create Database**. SiteGround assegna un nome automatico (es. `dbabc123xyz`): annotalo.
2. *Site Tools → Site → MySQL → Users* → **Create User** con una password robusta: annota utente e password.
3. Sempre in *Users*, dal menu azioni dell'utente → **Add New Database** → seleziona il database creato con privilegi **All Privileges**.

### 3. Importazione dello script SQL

> Lo script `webimmobili/database/schema.sql` si importa **solo la prima volta**, su un database nuovo. Se cambia la struttura del database, si eseguono soltanto le istruzioni di modifica indicate sotto. Nessuna operazione SQL è necessaria per un normale aggiornamento del codice.

**Prima installazione**

1. *Site Tools → Site → MySQL → phpMyAdmin* → **Access phpMyAdmin**.
2. Nella colonna di sinistra clicca sul database creato (es. `dbabc123xyz`).
3. Scheda **Importa** → *Scegli file* → seleziona `webimmobili/database/schema.sql` dal tuo PC → lascia il formato **SQL** → **Esegui** (in fondo alla pagina).
4. Verifica che siano presenti le tabelle `attivita`, `clienti`, `documenti`, `immobili`, `opzioni`, `scadenze`, `users`.

Non decommentare le righe `CREATE DATABASE` / `USE` all'inizio dello script: su SiteGround il database si crea da Site Tools.

Lo script è idempotente (`CREATE TABLE IF NOT EXISTS`, `INSERT IGNORE`): rilanciarlo per errore non cancella né duplica dati, ma **non modifica tabelle già esistenti**.

**Modifiche successive alla struttura del database**

1. Fai prima un backup: phpMyAdmin → seleziona il database → scheda **Esporta** → *Rapido*, formato SQL → **Esegui**.
2. Esegui **solo le istruzioni di modifica** (es. `ALTER TABLE ...`, nuove `CREATE TABLE`) dalla scheda **SQL** di phpMyAdmin.
3. Aggiorna anche `schema.sql` nel progetto, così una nuova installazione parte già dalla struttura aggiornata.

### 4. Preparazione del pacchetto sul PC

Esegui questi comandi nel **terminale PowerShell di VS Code sul PC**, dalla radice del progetto. Servono PHP, Node.js 20.11+ e npm nel PATH.

**Controllo sintassi**, prima di ogni pacchetto:

```powershell
Set-Location C:\Personale\WebImmobiliERP
Get-ChildItem .\webimmobili -Recurse -Filter *.php | ForEach-Object {
   php -l $_.FullName
   if ($LASTEXITCODE -ne 0) { throw "Errore PHP: $($_.FullName)" }
}
```

Se il controllo segnala errori, correggili prima di proseguire. Questo controllo non verifica la connessione al database.

**Build frontend di produzione** (prima di creare un pacchetto):

```powershell
Set-Location C:\Personale\WebImmobiliERP
npm ci
npm run build:web
```

Vite compila CSS e JavaScript e scrive gli asset con hash e il manifest in `webimmobili/public/dist/`. Non compila né sostituisce il backend PHP.

**Build del primo deploy**: crea `build/siteground-primo/` con il solo necessario e `build/siteground-primo.zip`. Il comando ricrea solo questa cartella generata; non modifica l'applicazione originale.

```powershell
Set-Location C:\Personale\WebImmobiliERP
npm run build:web
if ($LASTEXITCODE -ne 0) { throw 'Build frontend non riuscita' }
if (-not (Test-Path '.\webimmobili\public\dist\.vite\manifest.json')) { throw 'Manifest Vite mancante: controlla la build frontend' }
$destinazione = '.\build\siteground-primo'
if (Test-Path $destinazione) { Remove-Item $destinazione -Recurse -Force }
New-Item -ItemType Directory -Path $destinazione -Force | Out-Null
foreach ($elemento in @('.htaccess', 'index.php', 'config.php', 'public', 'src', 'views')) {
   Copy-Item -LiteralPath ".\webimmobili\$elemento" -Destination $destinazione -Recurse -Force
}
New-Item -ItemType Directory -Path "$destinazione\storage\documenti" -Force | Out-Null
Copy-Item -LiteralPath '.\webimmobili\storage\.htaccess' -Destination "$destinazione\storage" -Force
tar -a -cf .\build\siteground-primo.zip -C $destinazione .
if ($LASTEXITCODE -ne 0) { throw 'Creazione ZIP non riuscita' }
$contenuto = @(tar -tf .\build\siteground-primo.zip)
if ($contenuto -notcontains './public/dist/.vite/manifest.json') { throw 'Lo ZIP non contiene gli asset frontend compilati' }
$contenuto
```

**Build degli aggiornamenti**: crea `build/siteground-update/` e `build/siteground-update.zip`. Esclude sempre `config.php`, `storage/` e `database/`.

```powershell
Set-Location C:\Personale\WebImmobiliERP
npm run build:web
if ($LASTEXITCODE -ne 0) { throw 'Build frontend non riuscita' }
if (-not (Test-Path '.\webimmobili\public\dist\.vite\manifest.json')) { throw 'Manifest Vite mancante: controlla la build frontend' }
$destinazione = '.\build\siteground-update'
if (Test-Path $destinazione) { Remove-Item $destinazione -Recurse -Force }
New-Item -ItemType Directory -Path $destinazione -Force | Out-Null
foreach ($elemento in @('.htaccess', 'index.php', 'public', 'src', 'views')) {
   Copy-Item -LiteralPath ".\webimmobili\$elemento" -Destination $destinazione -Recurse -Force
}
tar -a -cf .\build\siteground-update.zip -C $destinazione .
if ($LASTEXITCODE -ne 0) { throw 'Creazione ZIP non riuscita' }
$contenuto = @(tar -tf .\build\siteground-update.zip)
if ($contenuto -notcontains './public/dist/.vite/manifest.json') { throw 'Lo ZIP non contiene gli asset frontend compilati' }
$contenuto
```

Non condividere il pacchetto iniziale: contiene una copia di `config.php`, che potrebbe includere credenziali locali. Le cartelle `build/`, `node_modules/`, `webimmobili/public/dist/` e gli ZIP sono artefatti generati; `package.json` e `package-lock.json` descrivono invece gli strumenti frontend.

### 5. Cosa trascinare e installazione dal File Manager

**Primo deploy**

1. In *Site Tools → Site → File Manager*, apri `public_html` del dominio. Se ospita già un altro sito, fai un backup e non sovrascriverlo: usa un dominio o sottodominio dedicato. Rimuovi l'eventuale pagina predefinita (`default.html` o `index.html`) solo dopo aver verificato che sia effettivamente quella di SiteGround.
2. **Trascina il file `build/siteground-primo.zip`** nell'area di caricamento del File Manager. Seleziona lo ZIP caricato e usa **Extract / Estrai**, scegliendo `public_html` come destinazione. Il pacchetto include backend PHP e asset compilati in `public/dist/`.
3. Lo ZIP contiene direttamente i file: **non devi caricare la cartella `webimmobili/`, né la cartella contenitore `siteground-primo/`, né soltanto `public/`**. Se preferisci il caricamento diretto e l'interfaccia supporta le cartelle, trascina **il contenuto** di `build/siteground-primo/` dentro `public_html`, includendo tutti i `.htaccess` nascosti. Lo ZIP evita omissioni dei file nascosti.
4. Controlla questa struttura sul server:

```text
public_html/
   .htaccess
   index.php
   config.php
   public/
      index.php
      assets/
      dist/
         .vite/manifest.json
         assets/ (CSS e JS compilati)
      images/
   src/
      .htaccess
      controllers/
      ...
   views/
      .htaccess
      ...
   storage/
      .htaccess
      documenti/
```

5. Nel File Manager apri **`public_html/config.php` → Edit / Modifica**. Modifica la copia sul server, non quella locale. **Non eliminare nessuna riga**: conserva `<?php`, `return [`, parentesi, virgole e tutte le impostazioni. Sostituisci soltanto i valori di `name`, `user` e `pass` nella sezione `db`; verifica inoltre che `debug` sia `false`.

| Riga attuale | Cosa impostare sul server | Dove trovare il valore |
|--------------|---------------------------|------------------------|
| `'debug' => false,` | Lascia `false`, senza virgolette. | È l'impostazione per la produzione. |
| `'host' => 'localhost',` | Lascia `'localhost'`. | Connessione dal sito al MySQL dello stesso hosting SiteGround. |
| `'port' => 3306,` | Lascia `3306`, senza virgolette. | Porta MySQL standard. |
| `'name' => 'webimmobili',` | Sostituisci `webimmobili` con il **nome tecnico del database**, non la sua etichetta descrittiva. | *Site Tools → Site → MySQL → Databases*: il database in cui hai importato lo script SQL. |
| `'user' => 'root',` | Sostituisci `root` con il **nome dell'utente MySQL** associato a quel database. | *Site Tools → Site → MySQL → Users*: l'utente a cui hai assegnato i privilegi al punto 2. |
| `'pass' => '',` | Inserisci tra le virgolette la **password di quell'utente MySQL**. | La password scelta alla creazione dell'utente; se non la conosci, reimpostala dalle azioni dell'utente in Site Tools e aggiorna questa configurazione. |
| `'charset' => 'utf8mb4',` | Lascia `'utf8mb4'`. | Codifica già utilizzata dalle tabelle. |

**Esempio della sezione database** (sostituisci tutti e tre i segnaposto prima di salvare):

```php
   'db' => [
      'host' => 'localhost',
      'port' => 3306,
      'name' => 'NOME_DATABASE_SITEGROUND',
      'user' => 'UTENTE_MYSQL_SITEGROUND',
      'pass' => 'PASSWORD_UTENTE_MYSQL',
      'charset' => 'utf8mb4',
   ],
```

Il nome del database **non è necessariamente uguale** al nome dell'utente. La password da inserire non è quella dell'account SiteGround e non è `admin123`: quest'ultima serve soltanto per il primo accesso al gestionale. Non pubblicare né condividere le credenziali.

Mantieni le virgolette singole attorno ai valori testuali e la virgola alla fine di ogni riga. Se la password contiene un apostrofo, scrivilo come `\'`; se contiene una barra inversa, scrivila come `\\`, per preservare il valore nella stringa PHP.

Lascia invariati `app_name`, `timezone`, `upload_dir`, `upload_max_bytes` e `per_page`. In particolare, **non sostituire `__DIR__`**: calcola automaticamente il percorso dei documenti sul server. Salva il file con il pulsante del File Manager.

6. Dal menu **Permissions / Permessi** imposta `storage/` e `storage/documenti/` a `755` e lascia `config.php` a `644` (permesso predefinito). Verifica al punto 9 che il file non sia accessibile dal browser. Non usare `777`. Se `documenti/` non compare, creala dal File Manager dentro `storage/`.
7. Elimina lo ZIP dal server dopo l'estrazione: non deve restare scaricabile da `public_html`.
8. Apri `https://tuodominio.it`, accedi con **admin@webimmobili.it** / **admin123** e **cambia subito la password** (link **Password** in alto a destra).
9. Verifica che questi indirizzi rispondano con errore 403/404 senza mostrare contenuti:

   - `https://tuodominio.it/config.php`
   - `https://tuodominio.it/src/helpers.php`
   - `https://tuodominio.it/storage/documenti/`

**Aggiornamenti successivi del codice**

1. Esegui il controllo sintassi e la build degli aggiornamenti del punto 4 sul PC.
2. Fai un backup di file e database prima di sovrascrivere il codice.
3. **Trascina `build/siteground-update.zip`** nel File Manager, dentro `public_html`, ed estrailo nella stessa cartella confermando la sovrascrittura dei file del codice.
4. **Non sostituire o eliminare `config.php` e `storage/`**. Non usare il pacchetto del primo deploy per aggiornare un sito già attivo. Non caricare soltanto `public/dist/`: senza controller, viste e bootstrap PHP il gestionale non funziona.
5. Elimina lo ZIP caricato. L'estrazione non rimuove i file cancellati in locale: elimina eventuali file obsoleti del codice dal File Manager, senza toccare i documenti degli utenti.
6. Se la versione richiede modifiche al database, applica le istruzioni SQL del punto 3 nell'ordine previsto dall'aggiornamento. Altrimenti **non importare alcun SQL**. Un dump esportato da phpMyAdmin è un backup, non uno script di aggiornamento da reimportare a ogni deploy.

Dopo ogni aggiornamento usa *Site Tools → Speed → Caching → Dynamic Cache → Flush Cache*, per evitare che vengano servite pagine o CSS vecchi.

### 6. Backup

- **Automatici**: SiteGround esegue backup giornalieri (*Site Tools → Security → Backups*), da cui puoi anche creare backup manuali prima di un aggiornamento.
- **Database manuale**: phpMyAdmin → database → **Esporta**.
- **Documenti caricati**: dal File Manager seleziona `public_html/storage/documenti/`, crea un archivio con **Archive / Comprimi** se disponibile e scaricalo con **Download**. Poi elimina l'archivio dal server. Conserva il backup sul PC insieme all'esportazione del database.

### Risoluzione problemi

| Problema | Soluzione |
|----------|-----------|
| Pagina bianca o errore 500 | Imposta temporaneamente `'debug' => true` in `config.php`, ricarica la pagina, correggi e rimetti `false`. Controlla anche *Site Tools → Statistics → Error Log*. |
| "SQLSTATE[HY000] [1045] Access denied" | Credenziali o privilegi del database errati in `config.php` (punto 2). |
| "Base table or view not found" | Lo script SQL non è stato importato nel database giusto (punto 3). |
| Upload non riuscito | Controlla `upload_max_filesize`/`post_max_size` (punto 1) e i permessi `755` di `storage/documenti` dal File Manager. |
| "Sessione scaduta" all'invio di un modulo | Ricarica la pagina; se si ripete, svuota la Dynamic Cache e verifica che il sito sia raggiungibile solo in HTTPS. |
| CSS o JavaScript non aggiornati | Svuota la Dynamic Cache di SiteGround e la cache del browser (`Ctrl+F5`). |

# WEB IMMOBILI Node

Riscrittura parallela all'app PHP: dashboard, clienti, immobili, scadenze, attivita e calendario, liste, ricerca, foto, documenti e cartellone. SQLite e il database previsto sia per lo sviluppo sia per la produzione. L'app PHP e i relativi dati non vengono modificati automaticamente.

**Non sostituire ancora il sito in produzione.** Collaudare prima su copie del database e degli allegati e verificare configurazione e persistenza su SiteGround. La conversione non e stata eseguita sui dati reali.

## Avvio locale

Serve Node.js 22.18 o successivo. Dalla cartella `webimmobili-node`:

```powershell
npm ci
Copy-Item .env.example .env
npm run build
npm run db:create-user -- admin@example.com
npm run dev
```

`db:create-user` crea un utente nel database SQLite locale e stampa una password temporanea: usala per accedere a `http://127.0.0.1:3000` e cambiala subito. Esegui il comando solo una volta per ogni indirizzo. Durante lo sviluppo le sessioni sono in memoria e si perdono al riavvio.

SQLite usa il modulo incluso in Node e inizializza `storage/webimmobili.sqlite`, senza installare un server database. Foto e documenti locali sono in `storage/foto` e `storage/documenti`. Tutta la cartella `storage` e esclusa da Git. I dati PHP non vengono importati automaticamente.

## Verifiche

```powershell
npm test
npm run db:check
npm run db:check-files
```

`npm test` compila e verifica i flussi con database isolati. Gli altri comandi usano il codice compilato: eseguire prima `npm run build`. `db:check-files` controlla che le cartelle configurate esistano e che ogni foto e documento referenziato sia presente; segnala gli identificativi mancanti e termina con errore. Eseguirlo a scritture ferme per evitare risultati incoerenti. In un'installazione locale vuota, creare prima le cartelle `storage/documenti` e `storage/foto` se non sono ancora state create dagli upload.

Gli upload accettano fino a 6 file per volta, massimo 10 MB ciascuno. I documenti devono essere PDF, JPG o PNG e terminare, prima dell'estensione, con `_APE`, `_PLANIMETRIA`, `_ATTO_PROVENIENZA`, `_INCARICO_FIRMATO`, `_VISURA_CATASTALE` oppure `_CONFORMITA_URBANISTICA`. Le foto possono essere JPG, PNG o WEBP. Dopo aver creato l'immobile, gli allegati si gestiscono dalla sua scheda.

Gli upload usano sottocartelle private `.incoming`. In caso di arresto improvviso possono rimanere file temporanei: controllali ed eliminali solo dopo aver fermato tutte le istanze e verificato che nessun upload sia in corso. Se la rimozione o il ripristino di un allegato fallisce, il server segnala nei log file con suffisso `.deleting-`: non cancellarli prima di aver verificato il database e il backup.

## Migrazione da phpMyAdmin

Questa procedura non richiede MySQL installato sul computer. Prima esegui una prova completa su **copie**, non sui dati attivi. Per il passaggio definitivo ferma le modifiche sul sito PHP e mantienile ferme fino alla verifica di database e allegati: esportazioni e file devono riferirsi allo stesso momento.

1. Crea e verifica un backup separato del database MySQL e delle cartelle PHP `storage/documenti` e `storage/foto`. Conserva la versione PHP per il rollback.
2. In phpMyAdmin seleziona il database e usa **Esporta**, formato **JSON**, includendo tutti i dati e tutte le colonne delle tabelle `users`, `clienti`, `immobili`, `scadenze`, `attivita`, `documenti`, `foto`, `opzioni`, anche se vuote. Il formato atteso e un array JSON di phpMyAdmin con oggetti `type: table`, `database`, `name` e `data`. Non esportare dati di altri database o tabelle aggiuntive nel medesimo file.
3. Colloca l'esportazione e una copia degli allegati in cartelle private. Il JSON contiene dati personali e hash password: non metterlo nel repository, non renderlo accessibile dal web e non condividerlo in chat.
4. Crea una cartella privata per il risultato, poi dalla cartella `webimmobili-node` esegui `npm run build` e imposta percorsi assoluti. Modifica gli esempi in base al tuo computer:

   ```powershell
   $env:IMPORT_CONFIRM = 'PHPMYADMIN_JSON_TO_NEW_SQLITE'
   $env:IMPORT_JSON_PATH = 'C:\PercorsoPrivato\export.json'
   $env:IMPORT_SQLITE_PATH = 'C:\PercorsoPrivato\sqlite-nuovo\database.sqlite'
   npm run db:import-json
   Remove-Item Env:\IMPORT_CONFIRM
   ```

   La cartella di destinazione deve gia esistere e il file SQLite **non** deve esistere: non viene sovrascritto. L'importazione rifiuta JSON incompleti, colonne personalizzate presenti nei dati, hash password non bcrypt, dati incompatibili e relazioni non valide; in caso di errore annulla la transazione. Poiche il formato JSON non descrive le colonne delle tabelle vuote, confronta anche la struttura MySQL con lo schema previsto prima della migrazione. La dimensione massima del JSON e 64 MB. Il conteggio delle righe importate viene mostrato per tabella: confrontalo con phpMyAdmin.
5. Copia separatamente le cartelle documenti e foto corrispondenti all'esportazione, conservando i nomi dei file. Imposta `DB_DRIVER=sqlite`, `SQLITE_PATH`, `DOCUMENT_DIR` e `PHOTO_DIR` sulle copie, poi esegui `npm run db:check-files`. Verifica anche login, clienti, importi, date, liste, foto, documenti, ricerche e cartellone. Gli account mantengono gli hash bcrypt PHP; le sessioni precedenti non vengono migrate.

Per esportazioni oltre 64 MB, oppure se e disponibile un server MySQL di prova, e disponibile anche `npm run db:import-mysql`: richiede `MIGRATE_CONFIRM=READ_ONLY_MYSQL_TO_NEW_SQLITE`, `MIGRATE_SQLITE_PATH` assoluto e nuovo e `SOURCE_DB_HOST`, `SOURCE_DB_PORT`, `SOURCE_DB_NAME`, `SOURCE_DB_USER`, `SOURCE_DB_PASSWORD`. Usa un utente MySQL con soli permessi `SELECT`; il comando legge una snapshot transazionale in sola lettura. Non inserire password in chat. Questa modalita non e ancora stata collaudata su un server MySQL reale in questo ambiente.

I vecchi URL PHP di visualizzazione vengono reindirizzati alle nuove pagine; vecchi form e POST non sono supportati.

## Connessione MySQL sicura

Se si usa MySQL e compare `PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED`, il server richiede uno scambio di chiave per autenticare l'utente. Il driver non recupera automaticamente una chiave non verificata. Richiedere al provider una delle seguenti configurazioni, senza disattivare la verifica dei certificati:

- **TLS verificato:** impostare `DB_TLS=verify` e `DB_HOST` al nome DNS riportato nel certificato del server MySQL. Se la CA non e gia attendibile nel sistema, impostare `DB_TLS_CA_PATH` al percorso assoluto del certificato CA fornito dal provider. `DB_TLS=verify` non accetta un indirizzo IP come host.
- **Socket Unix locale:** impostare `DB_SOCKET_PATH` al percorso assoluto indicato dal provider se l'app puo accedere in modo sicuro al socket. In produzione `DB_HOST` deve comunque essere valorizzato. Non combinare il socket con `DB_TLS=verify`.
- **Chiave RSA fissata:** impostare `DB_SERVER_PUBLIC_KEY_PATH` al percorso assoluto della chiave pubblica del server ottenuta e verificata tramite il provider. Questa protegge lo scambio della password, ma **non cifra le query o i dati**: usarla solo su un collegamento locale fidato.

Le opzioni sono configurabili tramite variabili d'ambiente. Non impostare `NODE_TLS_REJECT_UNAUTHORIZED=0` e non consentire il recupero automatico della chiave su un collegamento non verificato. Il supporto TLS e socket del piano SiteGround e la connessione MySQL effettiva non sono ancora stati verificati in questo ambiente.

## Backup e ripristino SQLite

Per una copia coerente di database **e** allegati, ferma tutte le istanze dell'app e mantienile ferme fino al completamento. Il comando usa l'API di backup SQLite, verifica integrita e relazioni, copia gli allegati referenziati ed esclude sessioni e contatori di accesso. La cartella di destinazione deve essere privata, separata dalle sorgenti e **non deve esistere**.

```powershell
$env:DB_DRIVER = 'sqlite'
$env:SQLITE_PATH = 'C:\PercorsoPrivato\database.sqlite'
$env:DOCUMENT_DIR = 'C:\PercorsoPrivato\documenti'
$env:PHOTO_DIR = 'C:\PercorsoPrivato\foto'
$env:BACKUP_DIR = 'C:\BackupPrivati\backup-nuovo'
$env:BACKUP_CONFIRM = 'APPLICATION_STOPPED'
npm run db:backup-sqlite
Remove-Item Env:\BACKUP_CONFIRM
```

Modifica i percorsi per l'ambiente effettivo. Il comando non puo verificare che altri processi siano fermi: la conferma e responsabilita dell'operatore. Un backup contenente `.incomplete` non e utilizzabile; il file rimane se un allegato manca o si verifica un errore. Conserva copie cifrate e separate dal server e prova periodicamente il ripristino.

Per provare il ripristino, ad app fermata prepara una **nuova** cartella privata e copiavi `database.sqlite`, `documenti` e `foto` dal backup completato. Configura i tre percorsi sulla nuova copia, esegui `npm run db:check-files`, avvia un'istanza di staging e verifica login e allegati. Per ripristinare in produzione usa la stessa procedura con app fermata e conserva i dati attuali finche il ripristino non e confermato. Non sovrascrivere il file SQLite attivo e non copiare il solo database mentre WAL e in uso.

## Preparazione produzione

1. Conferma con SiteGround Node 22.18+, modalita di avvio e riavvio di **una sola istanza**, reverse proxy HTTPS e una cartella locale persistente, scrivibile e privata che non venga cancellata nei deploy. SQLite in modalita WAL necessita che database, `-wal` e `-shm` siano sullo stesso filesystem locale; non usare un filesystem di rete o storage temporaneo. Verifica spazio, permessi, backup e ripristino con il provider.
2. Importa e collauda una copia con la procedura sopra. Trasferisci in staging il database gia inizializzato e le cartelle di allegati corrispondenti; non collocare questi dati nella document root o in cartelle servite dal web server.
3. Configura le variabili sul server senza inserirle in file versionati:

   ```text
   NODE_ENV=production
   HOST=127.0.0.1
   PORT=3000
   DB_DRIVER=sqlite
   SQLITE_PATH=<percorso assoluto del database SQLite esistente>
   DOCUMENT_DIR=<percorso assoluto della cartella documenti privata>
   PHOTO_DIR=<percorso assoluto della cartella foto privata>
   SESSION_SECRET=<segreto casuale di almeno 32 byte>
   TRUST_PROXY=1
   ```

   Genera il segreto sul server con `node -p "require('crypto').randomBytes(48).toString('hex')"` e conservalo fuori dal repository. Il processo deve essere raggiungibile solo dal proxy fidato, non direttamente da Internet: `TRUST_PROXY=1` considera attendibile un proxy e non protegge da header falsificati se il server e esposto direttamente. L'app controlla che database e storage non si sovrappongano alle proprie cartelle pubbliche; il controllo non verifica altre directory esposte dal web server.
4. Compila con `npm ci` e `npm run build` nell'ambiente previsto. Il deploy deve includere `dist`, `views`, `public`, `database`, `package.json`, `package-lock.json`, le dipendenze runtime e, come cartella sorella, `webimmobili/public/assets` e `webimmobili/public/images`, usate per stile, QR e logo. Non pubblicare codice, `.env`, database, backup o storage come file statici. Avvia il codice compilato con `npm start` tramite il gestore dell'hosting.
5. In staging esegui `npm run db:check-files` e verifica HTTPS, cookie `Secure`/`HttpOnly`, login, riavvio, upload/download, backup e ripristino. La produzione non crea un database mancante e non aggiorna automaticamente uno schema obsoleto. Sessioni e limiti di accesso sono persistenti in SQLite.
6. Dopo l'approvazione, blocca le modifiche sul PHP, ripeti backup ed esportazione aggiornati, trasferisci e verifica database e file, poi cambia l'instradamento. Non e prevista una sincronizzazione automatica da SQLite a MySQL: tornare a un backup PHP precedente dopo aver acquisito nuovi dati in Node comporterebbe la perdita di quelle modifiche, salvo una migrazione inversa separata.
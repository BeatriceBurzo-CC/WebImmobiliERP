# Gestionale Immobili

Gestionale web per agenzia immobiliare (Laravel + Filament), che sostituisce il file Excel
`Gestionale_WEB_IMMOBILI_V2`. Moduli: Immobili, Scadenze, Attività/CRM, Documenti (upload),
Liste configurabili, Dashboard con KPI.

## Requisiti

- PHP >= 8.2 con estensioni: openssl, mbstring, pdo_sqlite/pdo_mysql, curl, fileinfo, zip, gd, intl
- Composer
- MySQL (produzione) o SQLite (sviluppo locale, già configurato)

## Sviluppo locale

```powershell
composer install
php artisan migrate --seed   # crea tabelle e liste a discesa (stati, tipologie, ecc.)
php artisan make:filament-user   # crea il primo utente admin
php artisan storage:link     # necessario per vedere foto/documenti caricati
php artisan serve
```

Poi apri `http://127.0.0.1:8000/admin`.

> Nota ambiente Windows: se sul PC esiste una variabile d'ambiente di sistema `APP_ENV`
> (verificabile con `[System.Environment]::GetEnvironmentVariable("APP_ENV","User")`), questa
> ha priorità sul file `.env`. Per questo il modello `User` implementa `FilamentUser::canAccessPanel()`
> restituendo sempre `true`, invece di affidarsi al solo controllo `APP_ENV=local` di Filament.

## Struttura dati

- **Immobile**: anagrafica, prezzo, caratteristiche, stato documentale (equivalente al foglio IMMOBILI)
- **Scadenza**: incarico/APE/proposta/compromesso/rogito collegati a un immobile (foglio SCADENZE)
- **Attivita**: log CRM (telefonate, visite, richiami) collegato a un immobile (foglio ATTIVITA)
- **Documento**: file caricati (foto, planimetrie, atti...) per categoria, sostituisce le cartelle locali
- **Opzione**: liste a discesa modificabili da "Impostazioni → Liste" (equivalente al foglio CONFIG)

## Deploy su SiteGround (piano GrowBig)

1. **Database**: in Site Tools → Databases, crea un database MySQL e un utente con tutti i privilegi.
2. **Codice**: da Site Tools → Devs → Git, collega il repository, oppure carica i file via SFTP
   (escludi `vendor/` e `node_modules/`, verranno generati sul server).
3. Via SSH (Site Tools → Devs → SSH Keys Manager per abilitare l'accesso):
   ```bash
   cd ~/www/tuodominio.it/public_html   # o sottocartella dell'app
   composer install --no-dev --optimize-autoloader
   cp .env.example .env   # poi modifica con i dati reali (vedi sotto)
   php artisan key:generate
   php artisan migrate --seed --force
   php artisan storage:link
   php artisan config:cache
   php artisan route:cache
   php artisan make:filament-user   # crea l'utente admin di produzione
   ```
4. **`.env` di produzione**: imposta
   ```
   APP_ENV=production
   APP_DEBUG=false
   APP_URL=https://tuodominio.it
   DB_CONNECTION=mysql
   DB_HOST=localhost
   DB_DATABASE=...   (nome db SiteGround)
   DB_USERNAME=...
   DB_PASSWORD=...
   FILESYSTEM_DISK=public
   ```
5. **Document root**: SiteGround serve i file da `public_html`. Laravel invece espone solo la
   cartella `public/` come document root. Due opzioni:
   - Punta il document root del dominio/sottodominio direttamente alla cartella `public/` del progetto
     (consigliato, configurabile in Site Tools → Domain → dove punta il documento root), oppure
   - Sposta il contenuto di `public/` in `public_html` e adatta i percorsi `index.php` (`../vendor/autoload.php`, ecc.).
6. Imposta un cron job (Site Tools → Devs → Cron Jobs) per lo scheduler Laravel, se in futuro si
   aggiungono notifiche automatiche per scadenze/richiami:
   ```
   * * * * * php /percorso/artisan schedule:run >> /dev/null 2>&1
   ```

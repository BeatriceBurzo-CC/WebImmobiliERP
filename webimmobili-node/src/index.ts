import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.ts';
import { databaseBackend, serverConfig } from './config.ts';
import { openDatabase } from './database.ts';
import { cleanExpired, DatabaseRateLimitStore, DatabaseSessionStore } from './stores.ts';
import { validateSqlitePath, validateStoragePaths } from './storage-config.ts';

const production = process.env.NODE_ENV === 'production';
const { host, port } = serverConfig();
if (!production && !['127.0.0.1', 'localhost', '::1'].includes(host)) {
    throw new Error('Il servizio di sviluppo puo essere avviato solo su localhost.');
}
const secret = production ? process.env.SESSION_SECRET : randomBytes(32).toString('hex');
if (production) {
    if (!secret || Buffer.byteLength(secret) < 32) throw new Error('SESSION_SECRET deve contenere almeno 32 byte.');
    if (process.env.TRUST_PROXY !== '1') throw new Error('Produzione richiede TRUST_PROXY=1 e un reverse proxy HTTPS attendibile.');
    const backendKeys = databaseBackend() === 'sqlite' ? ['SQLITE_PATH'] : ['DB_HOST', 'DB_NAME', 'DB_USER', 'DB_PASSWORD'];
    for (const key of [...backendKeys, 'DOCUMENT_DIR', 'PHOTO_DIR']) {
        if (!process.env[key]) throw new Error(`Configurazione di produzione mancante: ${key}.`);
    }
    const publicPaths = [fileURLToPath(new URL('../public/', import.meta.url)), fileURLToPath(new URL('../../webimmobili/public/', import.meta.url))];
    await validateStoragePaths([process.env.DOCUMENT_DIR!, process.env.PHOTO_DIR!], publicPaths);
    if (databaseBackend() === 'sqlite') await validateSqlitePath(process.env.SQLITE_PATH!, publicPaths);
}
const database = await openDatabase();
if (production) {
    await database.check();
    await database.all('SELECT sid FROM node_sessions LIMIT 1');
    await database.all('SELECT client_key FROM node_rate_limits LIMIT 1');
    await cleanExpired(database);
    setInterval(() => { cleanExpired(database).catch(() => console.error('Pulizia sessioni non riuscita.')); }, 15 * 60 * 1000).unref();
}
const options = production ? { production: true, trustProxy: true, sessionStore: new DatabaseSessionStore(database), limiterStore: new DatabaseRateLimitStore(database, 5 * 60 * 1000) } : {};
createApp(database, secret!, options).listen(port, host, () => {
    console.log(`WEB IMMOBILI Node in ascolto su http://${host}:${port}`);
});
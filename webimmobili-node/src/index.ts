import { randomBytes } from 'node:crypto';
import { constants } from 'node:fs';
import { open } from 'node:fs/promises';
import { isAbsolute, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Database } from './database.ts';

function startupError(code: string): Error {
    return Object.assign(new Error(code), { code });
}

async function reportStartupError(stage: string, error: unknown): Promise<void> {
    const code = error instanceof Error && 'code' in error && typeof error.code === 'string'
        && /^[A-Z0-9_]{1,64}$/.test(error.code) ? error.code : 'STARTUP_ERROR';
    const message = `${new Date().toISOString()} fase=${stage} codice=${code}\n`;
    console.error(message.trim());
    const directory = process.env.DATA_DIR;
    if (!directory || !isAbsolute(directory)) return;
    try {
        const flags = constants.O_WRONLY | constants.O_APPEND | constants.O_CREAT | (constants.O_NOFOLLOW || 0);
        const file = await open(join(directory, 'webimmobili-startup.log'), flags, 0o600);
        try { await file.writeFile(message); } finally { await file.close(); }
    } catch { console.error('Impossibile scrivere il registro di avvio privato.'); }
}

async function start(): Promise<void> {
    let stage = 'configurazione';
    let database: Database | undefined;
    try {
        stage = 'caricamento_moduli';
        await import('dotenv/config');
        const { createApp } = await import('./app.ts');
        const { databaseBackend, serverConfig } = await import('./config.ts');
        const { openDatabase } = await import('./database.ts');
        const { cleanExpired, DatabaseRateLimitStore, DatabaseSessionStore } = await import('./stores.ts');
        const { validateSqlitePath, validateStoragePaths } = await import('./storage-config.ts');
        stage = 'configurazione';
        const production = process.env.NODE_ENV === 'production';
        const { host, port } = serverConfig();
        if (!production && !['127.0.0.1', 'localhost', '::1'].includes(host)) throw startupError('LOCALHOST_ONLY');
        const secret = production ? process.env.SESSION_SECRET : randomBytes(32).toString('hex');
        if (production) {
            if (!secret || Buffer.byteLength(secret) < 32) throw startupError('INVALID_SESSION_SECRET');
            if (process.env.TRUST_PROXY !== '1') throw startupError('INVALID_TRUST_PROXY');
            const backendKeys = databaseBackend() === 'sqlite' ? ['SQLITE_PATH'] : ['DB_HOST', 'DB_NAME', 'DB_USER', 'DB_PASSWORD'];
            for (const key of [...backendKeys, 'DOCUMENT_DIR', 'PHOTO_DIR']) {
                if (!process.env[key]) throw startupError(`MISSING_${key}`);
            }
            const publicPaths = [fileURLToPath(new URL('../../webimmobili/public/', import.meta.url))];
            stage = 'cartella_documenti_o_asset';
            await validateStoragePaths([process.env.DOCUMENT_DIR!], publicPaths);
            stage = 'cartella_foto_o_asset';
            await validateStoragePaths([process.env.PHOTO_DIR!], publicPaths);
            if (databaseBackend() === 'sqlite') {
                stage = 'file_sqlite_o_asset';
                await validateSqlitePath(process.env.SQLITE_PATH!, publicPaths);
            }
        }
        stage = 'apertura_database';
        database = await openDatabase();
        if (production) {
            stage = 'connessione_database';
            await database.check();
            stage = 'tabella_sessioni';
            await database.all('SELECT sid FROM node_sessions LIMIT 1');
            stage = 'tabella_limiti';
            await database.all('SELECT client_key FROM node_rate_limits LIMIT 1');
            stage = 'pulizia_sessioni';
            await cleanExpired(database);
            const activeDatabase = database;
            setInterval(() => { cleanExpired(activeDatabase).catch(() => console.error('Pulizia sessioni non riuscita.')); }, 15 * 60 * 1000).unref();
        }
        stage = 'avvio_server';
        const options = production ? { production: true, trustProxy: true, sessionStore: new DatabaseSessionStore(database), limiterStore: new DatabaseRateLimitStore(database, 5 * 60 * 1000) } : {};
        const server = createApp(database, secret!, options).listen(port, host);
        await new Promise<void>((resolve, reject) => {
            server.once('listening', resolve);
            server.once('error', reject);
        });
        console.log(`WEB IMMOBILI Node in ascolto su http://${host}:${port}`);
    } catch (error) {
        await reportStartupError(stage, error);
        if (database) await database.close().catch(() => undefined);
        process.exitCode = 1;
    }
}

await start();
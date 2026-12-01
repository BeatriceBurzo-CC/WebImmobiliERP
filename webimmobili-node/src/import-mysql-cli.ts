import 'dotenv/config';
import { open, unlink } from 'node:fs/promises';
import { dirname, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase } from './database.ts';
import { importMysql } from './import-mysql.ts';
import { validateStoragePaths } from './storage-config.ts';

if (process.env.NODE_ENV === 'production') throw new Error('Esegui la migrazione separatamente dall’applicazione di produzione.');
if (process.env.MIGRATE_CONFIRM !== 'READ_ONLY_MYSQL_TO_NEW_SQLITE') throw new Error('Conferma la migrazione impostando MIGRATE_CONFIRM=READ_ONLY_MYSQL_TO_NEW_SQLITE.');
const destination = process.env.MIGRATE_SQLITE_PATH;
if (!destination || !isAbsolute(destination)) throw new Error('MIGRATE_SQLITE_PATH deve essere un percorso assoluto per un nuovo file.');
for (const key of ['SOURCE_DB_HOST', 'SOURCE_DB_NAME', 'SOURCE_DB_USER']) {
    if (!process.env[key]) throw new Error(`Configurazione sorgente mancante: ${key}.`);
}
if (process.env.SOURCE_DB_PASSWORD === undefined) throw new Error('Configurazione sorgente mancante: SOURCE_DB_PASSWORD.');
const publicPaths = [fileURLToPath(new URL('../public/', import.meta.url)), fileURLToPath(new URL('../../webimmobili/public/', import.meta.url))];
await validateStoragePaths([dirname(destination)], publicPaths);
const file = await open(destination, 'wx', 0o600);
await file.close();
let success = false;
try {
    const source = await openDatabase({ DB_DRIVER: 'mysql', DB_HOST: process.env.SOURCE_DB_HOST, DB_PORT: process.env.SOURCE_DB_PORT || '3306', DB_NAME: process.env.SOURCE_DB_NAME, DB_USER: process.env.SOURCE_DB_USER, DB_PASSWORD: process.env.SOURCE_DB_PASSWORD });
    try {
        const target = await openDatabase({ DB_DRIVER: 'sqlite', SQLITE_PATH: destination });
        try {
            const counts = await importMysql(source, target);
            console.log('Importazione completata:', counts);
            success = true;
        } finally { await target.close(); }
    } finally { await source.close(); }
} finally {
    if (!success) await unlink(destination);
}
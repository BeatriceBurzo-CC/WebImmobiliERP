import 'dotenv/config';
import { lstat, open, readFile, unlink } from 'node:fs/promises';
import { dirname, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDatabase } from './database.ts';
import { importPhpMyAdmin } from './import-json.ts';
import { validateStoragePaths } from './storage-config.ts';

if (process.env.NODE_ENV === 'production') throw new Error('Esegui la migrazione separatamente dall’applicazione di produzione.');
if (process.env.IMPORT_CONFIRM !== 'PHPMYADMIN_JSON_TO_NEW_SQLITE') throw new Error('Conferma impostando IMPORT_CONFIRM=PHPMYADMIN_JSON_TO_NEW_SQLITE.');
const sourcePath = process.env.IMPORT_JSON_PATH;
const destination = process.env.IMPORT_SQLITE_PATH;
if (!sourcePath || !destination || !isAbsolute(sourcePath) || !isAbsolute(destination)) throw new Error('I percorsi di origine e destinazione devono essere assoluti.');
const sourceInfo = await lstat(sourcePath);
if (!sourceInfo.isFile() || sourceInfo.size > 64 * 1024 * 1024) throw new Error('Il file JSON deve essere regolare e non superare 64 MB.');
const publicPaths = [fileURLToPath(new URL('../public/', import.meta.url)), fileURLToPath(new URL('../../webimmobili/public/', import.meta.url))];
await validateStoragePaths([dirname(destination)], publicPaths);
const source = JSON.parse(await readFile(sourcePath, 'utf8')) as unknown;
const file = await open(destination, 'wx', 0o600);
await file.close();
let success = false;
try {
    const database = await openDatabase({ DB_DRIVER: 'sqlite', SQLITE_PATH: destination });
    try {
        const counts = await importPhpMyAdmin(source, database);
        console.log('Importazione completata:', counts);
        success = true;
    } finally { await database.close(); }
} finally {
    if (!success) await unlink(destination);
}
import 'dotenv/config';
import { databaseBackend } from './config.ts';
import { openDatabase } from './database.ts';

try {
    const connection = await openDatabase();
    try {
        await connection.check();
        console.log(`Connessione ${databaseBackend()} riuscita.`);
    } finally {
        await connection.close();
    }
} catch (error) {
    const code = error instanceof Error && 'code' in error && typeof error.code === 'string' ? error.code : 'CONFIG_ERROR';
    console.error(`Connessione database non riuscita (${code}). Verifica configurazione e disponibilita del database.`);
    process.exitCode = 1;
}
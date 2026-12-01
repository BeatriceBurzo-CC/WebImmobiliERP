import 'dotenv/config';
import { backupSqlite } from './backup-sqlite.ts';

if (process.env.BACKUP_CONFIRM !== 'APPLICATION_STOPPED') throw new Error('Ferma tutte le istanze e imposta BACKUP_CONFIRM=APPLICATION_STOPPED.');
for (const key of ['SQLITE_PATH', 'DOCUMENT_DIR', 'PHOTO_DIR', 'BACKUP_DIR']) {
    if (!process.env[key]) throw new Error(`Configurazione di backup mancante: ${key}.`);
}
const counts = await backupSqlite({ databasePath: process.env.SQLITE_PATH!, documentDir: process.env.DOCUMENT_DIR!, photoDir: process.env.PHOTO_DIR!, destination: process.env.BACKUP_DIR! });
console.log('Backup completato:', counts);
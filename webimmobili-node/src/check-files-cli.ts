import 'dotenv/config';
import { checkFiles } from './check-files.ts';
import { openDatabase } from './database.ts';

const database = await openDatabase();
try {
    const missing = await checkFiles(database, process.env.DOCUMENT_DIR || './storage/documenti', process.env.PHOTO_DIR || './storage/foto');
    if (missing.length) {
        console.error('Allegati mancanti o non regolari:', missing);
        process.exitCode = 1;
    } else console.log('Tutti gli allegati referenziati sono presenti.');
} finally { await database.close(); }
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const project = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const workspace = resolve(project, '..');
const destination = resolve(workspace, 'build/siteground-mysql/init.sql');
const schema = await readFile(resolve(workspace, 'webimmobili/database/schema.sql'), 'utf8');
const sessions = await readFile(resolve(project, 'database/production-mysql.sql'), 'utf8');
const marker = '-- Utente amministratore iniziale';
const position = schema.indexOf(marker);
if (position < 0 || schema.indexOf(marker, position + marker.length) !== -1 || !schema.slice(position).includes('INSERT IGNORE INTO `users`')) {
    throw new Error('Blocco utente iniziale non riconosciuto: nessuno script generato.');
}
const safeSchema = schema.slice(0, position).replace(/^--\s*3\..*\r?\n/m, '');
if (/INSERT\s+(?:IGNORE\s+)?INTO\s+`?users`?/i.test(safeSchema)) throw new Error('Inserimento utenti non previsto nello schema.');
const header = '-- WEB IMMOBILI Node: usare solo su un database nuovo dopo averlo selezionato in phpMyAdmin.\n-- Non viene creato alcun utente applicativo.\n\n';
await mkdir(dirname(destination), { recursive: true });
await writeFile(destination, header + safeSchema + '\n' + sessions + '\n', { encoding: 'utf8', flag: 'wx' });
console.log(`Script creato: ${destination}`);
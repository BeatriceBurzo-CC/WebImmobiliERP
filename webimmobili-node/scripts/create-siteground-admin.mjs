import { randomBytes } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import mysql from 'mysql2';

const email = process.argv[2]?.trim();
if (!email || email.length > 254 || !/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(email)) {
    throw new Error('Indica un indirizzo email valido come primo argomento.');
}
const workspace = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const destination = process.argv[3] ? resolve(process.argv[3]) : resolve(workspace, 'build/siteground-mysql/admin.sql');
const password = randomBytes(18).toString('base64url');
const hash = (await bcrypt.hash(password, 12)).replace(/^\$2[ab]\$/, () => '$2y$');
const sql = mysql.format(
    'SET @webimmobili_user_count = (SELECT COUNT(*) FROM `users`);\nINSERT INTO `users` (`name`, `email`, `password`) SELECT ?, ?, ? WHERE @webimmobili_user_count = 0;',
    ['Amministratore', email, hash],
);
await mkdir(dirname(destination), { recursive: true });
await writeFile(destination, '-- Usare solo nel database nuovo selezionato in phpMyAdmin.\n' + sql + '\n', { encoding: 'utf8', mode: 0o600, flag: 'wx' });
console.log(`Script creato: ${destination}\nEmail: ${email}\nPassword temporanea: ${password}\nCambiala dopo il primo accesso.`);
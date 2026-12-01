import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { databaseBackend } from './config.ts';
import { openDatabase } from './database.ts';

const email = process.argv[2]?.trim();
if (databaseBackend() !== 'sqlite' || process.env.NODE_ENV === 'production') {
    throw new Error('La creazione guidata e disponibile solo per SQLite locale.');
}
const emailParts = email?.split('@');
if (!email || /\s/.test(email) || emailParts?.length !== 2 || !emailParts[0] || !emailParts[1]?.includes('.')) {
    throw new Error('Indica un indirizzo email valido: npm run db:create-user -- email@example.com');
}
const database = await openDatabase();
try {
    if (await database.findUserByEmail(email)) throw new Error('Utente gia esistente.');
    const password = randomBytes(18).toString('base64url');
    const hash = (await bcrypt.hash(password, 12)).replace(/^\$2[ab]\$/, () => '$2y$');
    await database.createUser('Amministratore locale', email, hash);
    console.log(`Utente locale creato: ${email}\nPassword temporanea: ${password}\nCambiala dopo il primo accesso.`);
} finally {
    await database.close();
}
import assert from 'node:assert/strict';
import { access, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { openDatabase } from '../dist/database.js';

test('SQLite crea il file, conserva gli utenti e non li sovrascrive al riavvio', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'webimmobili-'));
    const env = { SQLITE_PATH: join(directory, 'nested', 'test.sqlite') };
    try {
        let database = await openDatabase(env);
        await database.check();
        await assert.rejects(database.transaction(async transaction => {
            await transaction.run('INSERT INTO clienti (nome) VALUES (?)', ['Annullato']);
            throw new Error('annulla');
        }));
        assert.equal((await database.all('SELECT * FROM clienti')).length, 0);
        assert.ok((await database.all('SELECT * FROM opzioni WHERE categoria = ?', ['STATO'])).length > 0);
        await database.createUser('Test', 'test@example.test', 'hash');
        const client = await database.run('INSERT INTO clienti (nome) VALUES (?)', ['Test']);
        await database.run('INSERT INTO immobili (codice, titolo, cliente_id) VALUES (?, ?, ?)', ['WEB-2026-001', 'Casa', client.insertId]);
        await database.run('DELETE FROM clienti WHERE id = ?', [client.insertId]);
        assert.equal((await database.all('SELECT cliente_id FROM immobili'))[0].cliente_id, null);
        await database.run('DELETE FROM opzioni WHERE categoria = ? AND valore = ?', ['STATO', 'Venduto']);
        await database.close();
        database = await openDatabase(env);
        const user = await database.findUserByEmail('TEST@example.test');
        assert.equal(user.name, 'Test');
        assert.equal((await database.all('SELECT * FROM opzioni WHERE categoria = ? AND valore = ?', ['STATO', 'Venduto'])).length, 0);
        await database.updatePassword(user.id, 'nuovo-hash');
        assert.equal((await database.findUserById(user.id)).password, 'nuovo-hash');
        await assert.rejects(database.createUser('Altro', 'test@example.test', 'hash'));
        await database.close();
    } finally {
        await rm(directory, { recursive: true, force: true });
    }
});

test('migra il database utenti iniziale senza perdere i dati', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'webimmobili-migration-'));
    const path = join(directory, 'original.sqlite');
    try {
        const old = new DatabaseSync(path);
        old.exec(`CREATE TABLE users (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, password TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
            INSERT INTO users (name, email, password) VALUES ('Utente precedente', 'old@example.test', 'hash');`);
        old.close();
        const database = await openDatabase({ SQLITE_PATH: path });
        assert.equal((await database.findUserByEmail('old@example.test')).name, 'Utente precedente');
        assert.ok((await database.all('SELECT * FROM opzioni')).length > 0);
        assert.deepEqual(await database.all('SELECT * FROM node_sessions'), []);
        await database.close();
    } finally { await rm(directory, { recursive: true, force: true }); }
});

test('SQLite in produzione richiede un file gia inizializzato', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'webimmobili-production-'));
    const path = join(directory, 'database.sqlite');
    const production = { NODE_ENV: 'production', DB_DRIVER: 'sqlite', SQLITE_PATH: path };
    try {
        await assert.rejects(openDatabase(production));
        await assert.rejects(access(path));
        await writeFile(path, '');
        await assert.rejects(openDatabase(production), /non e inizializzato/);
        const initialized = await openDatabase({ SQLITE_PATH: path });
        await initialized.createUser('Test', 'test@example.test', 'hash');
        await initialized.close();
        const database = await openDatabase(production);
        assert.equal((await database.findUserByEmail('test@example.test')).name, 'Test');
        assert.equal((await database.all('PRAGMA journal_mode'))[0].journal_mode, 'wal');
        await database.close();
    } finally { await rm(directory, { recursive: true, force: true }); }
});
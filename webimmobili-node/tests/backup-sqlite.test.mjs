import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import bcrypt from 'bcryptjs';
import { openDatabase } from '../dist/database.js';
import { backupSqlite } from '../dist/backup-sqlite.js';
import { checkFiles } from '../dist/check-files.js';

test('il backup include snapshot coerente e allegati, senza sessioni', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'webimmobili-backup-'));
    const databasePath = join(directory, 'database', 'live.sqlite');
    const documentDir = join(directory, 'documenti');
    const photoDir = join(directory, 'foto');
    const destination = join(directory, 'backup');
    try {
        await mkdir(documentDir);
        await mkdir(photoDir);
        const database = await openDatabase({ SQLITE_PATH: databasePath });
        await database.createUser('Test', 'test@example.test', '$2y$12$LsNi9EytJ.V5nQoYHNDns.2FCSfX3tG80G88qyuAlwDY3fd6FMxMG');
        const property = await database.run('INSERT INTO immobili (codice, titolo) VALUES (?, ?)', ['WEB-2026-001', 'Casa']);
        await database.run('INSERT INTO documenti (immobile_id, categoria, percorso_file) VALUES (?, ?, ?)', [property.insertId, 'APE', 'ape.pdf']);
        await database.run('INSERT INTO foto (immobile_id, percorso_file) VALUES (?, ?)', [property.insertId, 'foto.png']);
        await database.run('INSERT INTO node_sessions (sid, expires_at, data) VALUES (?, ?, ?)', ['sessione', Date.now() + 100000, '{}']);
        await database.close();
        await writeFile(join(documentDir, 'ape.pdf'), 'documento');
        await writeFile(join(photoDir, 'foto.png'), 'immagine');
        const counts = await backupSqlite({ databasePath, documentDir, photoDir, destination });
        assert.deepEqual(counts, { documenti: 1, foto: 1 });
        assert.equal(await readFile(join(destination, 'documenti', 'ape.pdf'), 'utf8'), 'documento');
        assert.equal(await readFile(join(destination, 'foto', 'foto.png'), 'utf8'), 'immagine');
        const snapshot = new DatabaseSync(join(destination, 'database.sqlite'), { readOnly: true });
        assert.equal(snapshot.prepare('SELECT COUNT(*) AS totale FROM immobili').get().totale, 1);
        assert.equal(snapshot.prepare('SELECT COUNT(*) AS totale FROM node_sessions').get().totale, 0);
        snapshot.close();
        const restored = await openDatabase({ NODE_ENV: 'production', SQLITE_PATH: join(destination, 'database.sqlite') });
        try {
            const user = await restored.findUserByEmail('test@example.test');
            assert.equal(await bcrypt.compare('admin123', user.password.replace(/^\$2y\$/, () => '$2b$')), true);
            assert.deepEqual(await checkFiles(restored, join(destination, 'documenti'), join(destination, 'foto')), []);
        } finally { await restored.close(); }
        await assert.rejects(backupSqlite({ databasePath, documentDir, photoDir, destination }), /EEXIST/);
    } finally { await rm(directory, { recursive: true, force: true }); }
});

test('un allegato mancante lascia un backup marcato come incompleto', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'webimmobili-incomplete-'));
    const databasePath = join(directory, 'database', 'live.sqlite');
    const documentDir = join(directory, 'documenti');
    const photoDir = join(directory, 'foto');
    const destination = join(directory, 'backup');
    try {
        await mkdir(documentDir);
        await mkdir(photoDir);
        const database = await openDatabase({ SQLITE_PATH: databasePath });
        const property = await database.run('INSERT INTO immobili (codice, titolo) VALUES (?, ?)', ['WEB-2026-001', 'Casa']);
        await database.run('INSERT INTO documenti (immobile_id, categoria, percorso_file) VALUES (?, ?, ?)', [property.insertId, 'APE', 'assente.pdf']);
        await database.close();
        await assert.rejects(backupSqlite({ databasePath, documentDir, photoDir, destination }));
        assert.match(await readFile(join(destination, '.incomplete'), 'utf8'), /Backup incompleto/);
    } finally { await rm(directory, { recursive: true, force: true }); }
});
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { openDatabase } from '../dist/database.js';
import { importPhpMyAdmin } from '../dist/import-json.js';
import { importTables } from '../dist/import-mysql.js';

async function exportFixture(database) {
    const result = [{ type: 'header', version: '5.2.1' }, { type: 'database', name: 'test' }];
    for (const name of importTables) {
        const rows = await database.all(`SELECT * FROM ${name}`);
        result.push({ type: 'table', database: 'test', name, data: rows.map(row => Object.fromEntries(Object.entries(row).map(([key, value]) => [key, value === null ? null : String(value)]))) });
    }
    return result;
}

test('importa esportazioni JSON di phpMyAdmin mantenendo utenti e riferimenti', async () => {
    const source = await openDatabase({ SQLITE_PATH: ':memory:' });
    const target = await openDatabase({ SQLITE_PATH: ':memory:' });
    try {
        await source.createUser('Test', 'test@example.test', '$2y$12$LsNi9EytJ.V5nQoYHNDns.2FCSfX3tG80G88qyuAlwDY3fd6FMxMG');
        const property = await source.run('INSERT INTO immobili (codice, titolo, prezzo_richiesto) VALUES (?, ?, ?)', ['WEB-2026-001', 'Casa', 123456.78]);
        await source.run('INSERT INTO foto (immobile_id, percorso_file) VALUES (?, ?)', [property.insertId, 'foto.png']);
        const fixture = await exportFixture(source);
        const counts = await importPhpMyAdmin(fixture, target);
        assert.equal(counts.users, 1);
        assert.equal(counts.foto, 1);
        assert.equal((await target.all('SELECT percorso_file FROM foto'))[0].percorso_file, 'foto.png');
        assert.equal((await target.all('SELECT prezzo_richiesto FROM immobili'))[0].prezzo_richiesto, 123456.78);
    } finally { await source.close(); await target.close(); }
});

test('rifiuta JSON incompleti, duplicati o provenienti da piu database', async () => {
    const source = await openDatabase({ SQLITE_PATH: ':memory:' });
    const target = await openDatabase({ SQLITE_PATH: ':memory:' });
    try {
        const fixture = await exportFixture(source);
        await assert.rejects(importPhpMyAdmin(fixture.filter(item => item.name !== 'foto'), target), /tutte le tabelle/);
        await assert.rejects(importPhpMyAdmin([...fixture, fixture.find(item => item.name === 'users')], target), /duplicata/);
        const other = fixture.map(item => item.name === 'foto' ? { ...item, database: 'altro' } : item);
        await assert.rejects(importPhpMyAdmin(other, target), /un solo database/);
        assert.equal((await target.all('SELECT COUNT(*) AS totale FROM users'))[0].totale, 0);
    } finally { await source.close(); await target.close(); }
});

test('il comando JSON crea un file nuovo e non lo sovrascrive', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'webimmobili-json-'));
    const sourcePath = join(directory, 'export.json');
    const targetPath = join(directory, 'database.sqlite');
    const source = await openDatabase({ SQLITE_PATH: ':memory:' });
    try {
        await source.createUser('Test', 'test@example.test', '$2y$12$LsNi9EytJ.V5nQoYHNDns.2FCSfX3tG80G88qyuAlwDY3fd6FMxMG');
        await writeFile(sourcePath, JSON.stringify(await exportFixture(source)));
        const env = { ...process.env, NODE_ENV: 'development', IMPORT_CONFIRM: 'PHPMYADMIN_JSON_TO_NEW_SQLITE', IMPORT_JSON_PATH: sourcePath, IMPORT_SQLITE_PATH: targetPath };
        const first = spawnSync(process.execPath, ['dist/import-json-cli.js'], { env, encoding: 'utf8' });
        assert.equal(first.status, 0, first.stderr);
        const imported = await openDatabase({ SQLITE_PATH: targetPath });
        assert.equal((await imported.findUserByEmail('test@example.test')).name, 'Test');
        await imported.close();
        const before = await readFile(targetPath);
        const second = spawnSync(process.execPath, ['dist/import-json-cli.js'], { env, encoding: 'utf8' });
        assert.notEqual(second.status, 0);
        assert.match(second.stderr, /EEXIST/);
        assert.deepEqual(await readFile(targetPath), before);
    } finally { await source.close(); await rm(directory, { recursive: true, force: true }); }
});

test('rifiuta campi JSON non supportati senza perdere dati', async () => {
    const source = await openDatabase({ SQLITE_PATH: ':memory:' });
    const target = await openDatabase({ SQLITE_PATH: ':memory:' });
    try {
        await source.run('INSERT INTO clienti (nome) VALUES (?)', ['Maria']);
        const fixture = await exportFixture(source);
        fixture.find(item => item.name === 'clienti').data[0].campo_personalizzato = 'valore';
        await assert.rejects(importPhpMyAdmin(fixture, target), /campi non supportati/);
        assert.equal((await target.all('SELECT COUNT(*) AS totale FROM clienti'))[0].totale, 0);
    } finally { await source.close(); await target.close(); }
});

test('importa piu blocchi di righe anche se l’export non e ordinato', async () => {
    const source = await openDatabase({ SQLITE_PATH: ':memory:' });
    const target = await openDatabase({ SQLITE_PATH: ':memory:' });
    try {
        for (let index = 0; index < 251; index++) await source.run('INSERT INTO clienti (nome) VALUES (?)', [`Cliente ${index}`]);
        const fixture = await exportFixture(source);
        fixture.find(item => item.name === 'clienti').data.reverse();
        const counts = await importPhpMyAdmin(fixture, target);
        assert.equal(counts.clienti, 251);
        assert.equal((await target.all('SELECT COUNT(*) AS totale FROM clienti'))[0].totale, 251);
    } finally { await source.close(); await target.close(); }
});
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { openDatabase } from '../dist/database.js';
import { importMysql } from '../dist/import-mysql.js';

function mysqlLike(sqlite) {
    return {
        ...sqlite,
        kind: 'mysql',
        transaction: work => sqlite.transaction(transaction => work({
            ...transaction,
            all: async (sql, params) => {
                const match = /^SHOW COLUMNS FROM `([a-z_]+)`$/.exec(sql);
                if (match) return (await transaction.all(`PRAGMA table_info(${match[1]})`)).map(column => ({ Field: column.name }));
                return transaction.all(sql, params);
            },
        })),
    };
}

test('importa utenti, relazioni, opzioni e riferimenti ai file senza sovrascrivere dati', async () => {
    const source = await openDatabase({ SQLITE_PATH: ':memory:' });
    const target = await openDatabase({ SQLITE_PATH: ':memory:' });
    try {
        const hash = '$2y$12$LsNi9EytJ.V5nQoYHNDns.2FCSfX3tG80G88qyuAlwDY3fd6FMxMG';
        await source.createUser('Amministratore', 'admin@example.test', hash);
        const client = await source.run('INSERT INTO clienti (nome, note) VALUES (?, ?)', ['Maria', '0000-00-00 testo libero']);
        const property = await source.run('INSERT INTO immobili (codice, titolo, cliente_id, prezzo_richiesto) VALUES (?, ?, ?, ?)', ['WEB-2026-001', 'Casa', client.insertId, '123456.78']);
        await source.run('INSERT INTO documenti (immobile_id, categoria, percorso_file, caricato_da_id) VALUES (?, ?, ?, ?)', [property.insertId, 'APE', 'originale.pdf', 1]);
        await source.run('DELETE FROM opzioni WHERE categoria = ? AND valore = ?', ['STATO', 'Venduto']);
        const counts = await importMysql(mysqlLike(source), target);
        assert.equal(counts.users, 1);
        assert.equal(counts.immobili, 1);
        assert.equal(counts.documenti, 1);
        assert.equal((await target.findUserByEmail('admin@example.test')).password, hash);
        assert.equal((await target.all('SELECT cliente_id FROM immobili'))[0].cliente_id, client.insertId);
        assert.equal((await target.all('SELECT note FROM clienti'))[0].note, '0000-00-00 testo libero');
        assert.equal((await target.all('SELECT percorso_file FROM documenti'))[0].percorso_file, 'originale.pdf');
        assert.equal((await target.all('SELECT id FROM opzioni WHERE categoria = ? AND valore = ?', ['STATO', 'Venduto'])).length, 0);
        await assert.rejects(importMysql(mysqlLike(source), target), /non e vuoto/);
        assert.equal((await target.all('SELECT * FROM immobili')).length, 1);
    } finally { await source.close(); await target.close(); }
});

test('un hash non supportato annulla l’importazione e non cancella le opzioni locali', async () => {
    const source = await openDatabase({ SQLITE_PATH: ':memory:' });
    const target = await openDatabase({ SQLITE_PATH: ':memory:' });
    try {
        await source.createUser('Test', 'test@example.test', 'hash-non-supportato');
        const options = (await target.all('SELECT COUNT(*) AS totale FROM opzioni'))[0].totale;
        await assert.rejects(importMysql(mysqlLike(source), target), /hash password non supportato/);
        assert.equal((await target.all('SELECT COUNT(*) AS totale FROM opzioni'))[0].totale, options);
        assert.equal((await target.all('SELECT COUNT(*) AS totale FROM users'))[0].totale, 0);
    } finally { await source.close(); await target.close(); }
});

test('il comando di migrazione non sovrascrive un file SQLite esistente', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'webimmobili-import-'));
    const destination = join(directory, 'database.sqlite');
    try {
        await writeFile(destination, 'dati-preesistenti');
        const result = spawnSync(process.execPath, ['dist/import-mysql-cli.js'], {
            encoding: 'utf8',
            env: { ...process.env, NODE_ENV: 'development', MIGRATE_CONFIRM: 'READ_ONLY_MYSQL_TO_NEW_SQLITE', MIGRATE_SQLITE_PATH: destination, SOURCE_DB_HOST: 'localhost', SOURCE_DB_NAME: 'test', SOURCE_DB_USER: 'test', SOURCE_DB_PASSWORD: '' },
        });
        assert.notEqual(result.status, 0);
        assert.match(result.stderr, /EEXIST/);
        assert.equal(await readFile(destination, 'utf8'), 'dati-preesistenti');
    } finally { await rm(directory, { recursive: true, force: true }); }
});

test('colonne aggiuntive nella sorgente interrompono la migrazione', async () => {
    const source = await openDatabase({ SQLITE_PATH: ':memory:' });
    const target = await openDatabase({ SQLITE_PATH: ':memory:' });
    try {
        await source.run('ALTER TABLE clienti ADD COLUMN campo_personalizzato TEXT');
        await assert.rejects(importMysql(mysqlLike(source), target), /campi non supportati/);
        assert.equal((await target.all('SELECT COUNT(*) AS totale FROM users'))[0].totale, 0);
        assert.ok((await target.all('SELECT COUNT(*) AS totale FROM opzioni'))[0].totale > 0);
    } finally { await source.close(); await target.close(); }
});
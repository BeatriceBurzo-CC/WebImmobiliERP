import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { openDatabase } from '../dist/database.js';
import { testApp } from './helpers.mjs';

test('migra uno SQLite v2 a v3 mantenendo comune e dati esistenti', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'webimmobili-migrazione-'));
    const path = join(directory, 'v2.sqlite');
    try {
        const legacy = new DatabaseSync(path);
        legacy.exec(await readFile(new URL('../database/schema.sqlite.sql', import.meta.url), 'utf8'));
        legacy.exec(`CREATE TABLE node_sessions (sid TEXT PRIMARY KEY, expires_at INTEGER NOT NULL, data TEXT NOT NULL);
            CREATE TABLE node_rate_limits (client_key TEXT PRIMARY KEY, expires_at INTEGER NOT NULL, hits INTEGER NOT NULL);
            INSERT INTO immobili (codice, titolo, zona_comune) VALUES ('WEB-2026-001', 'Casa', 'Genova');
            PRAGMA user_version = 2;`);
        legacy.close();
        const database = await openDatabase({ SQLITE_PATH: path });
        const property = (await database.all('SELECT * FROM immobili'))[0];
        assert.equal(property.comune, 'Genova');
        assert.ok(Object.hasOwn(property, 'superficie_calpestabile_mq'));
        assert.equal('zona_comune' in property, false);
        assert.equal((await database.all("SELECT valore FROM opzioni WHERE categoria = 'BOX_POSTO_AUTO' AND valore = 'Due box'")).length, 1);
        await database.close();
        const reopened = await openDatabase({ SQLITE_PATH: path });
        assert.equal((await reopened.all('SELECT COUNT(*) AS n FROM immobili'))[0].n, 1);
        await reopened.close();
    } finally { await rm(directory, { recursive: true, force: true }); }
});

test('il form immobile salva allegati con la scheda e mostra i messaggi come in PHP', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'webimmobili-form-'));
    process.env.DOCUMENT_DIR = join(directory, 'documenti');
    process.env.PHOTO_DIR = join(directory, 'foto');
    const app = await testApp();
    try {
        const pdf = Buffer.from('%PDF-1.4 test');
        const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]);
        let response = await app.multipart('/immobili/save', { _csrf: 'errato', titolo: 'Casa' }, [['documenti[]', 'casa_APE.pdf', pdf]]);
        assert.equal(response.status, 403);
        assert.equal((await app.database.all('SELECT id FROM immobili')).length, 0);
        response = await app.multipart('/immobili/save', { _csrf: app.csrf, titolo: 'Casa' }, [['foto[]', 'note.txt', 'testo']]);
        const rejected = await response.text();
        assert.equal(response.status, 400);
        assert.match(rejected, /sono ammesse solo immagini JPG, PNG o WEBP/);
        assert.match(rejected, /Correggi gli errori evidenziati\./);
        assert.equal((await app.database.all('SELECT id FROM immobili')).length, 0);
        response = await app.multipart('/immobili/save', { _csrf: app.csrf, titolo: 'Casa con allegati', comune: 'Vigevano', superficie_calpestabile_mq: '81,5' }, [['documenti[]', 'casa_APE.pdf', pdf], ['foto[]', 'uno.png', png]]);
        assert.equal(response.status, 302);
        assert.equal(response.headers.get('location'), '/immobili');
        const property = (await app.database.all('SELECT * FROM immobili'))[0];
        assert.equal(property.comune, 'Vigevano');
        assert.equal(Number(property.superficie_calpestabile_mq), 81.5);
        assert.equal(property.ape, 'Completi');
        assert.equal((await app.database.all('SELECT categoria FROM documenti'))[0].categoria, 'APE');
        assert.equal((await app.database.all('SELECT * FROM foto')).length, 1);
        const list = await (await app.request('/immobili')).text();
        assert.match(list, /<div class="alert alert-success">Immobile creato\.<\/div>/);
        assert.doesNotMatch(await (await app.request('/immobili')).text(), /Immobile creato\./);
        assert.deepEqual(await readdir(join(process.env.DOCUMENT_DIR, '.incoming')), []);
        const view = await (await app.request(`/immobili/${property.id}`)).text();
        assert.match(view, /81,5 m²/);
        assert.match(view, /data-viewer="foto"/);
    } finally {
        await app.close();
        await rm(directory, { recursive: true, force: true });
    }
});

test('gli errori dei form sono per campo e il ritorno accetta solo percorsi interni', async () => {
    const app = await testApp();
    try {
        const property = await app.database.run('INSERT INTO immobili (codice, titolo) VALUES (?, ?)', ['WEB-2026-001', 'Casa']);
        let response = await app.request('/scadenze/save', { _csrf: app.csrf, tipo_scadenza: 'APE' });
        const html = await response.text();
        assert.equal(response.status, 400);
        assert.match(html, /<p class="field-error">Il campo «Immobile» è obbligatorio\.<\/p>/);
        assert.match(html, /<label class="field has-error">/);
        response = await app.request('/scadenze/save', { _csrf: app.csrf, immobile_id: String(property.insertId), tipo_scadenza: 'APE', data: '2026-12-01', back: '//example.test/x' });
        assert.equal(response.headers.get('location'), '/scadenze');
        response = await app.request('/scadenze/save', { _csrf: app.csrf, immobile_id: String(property.insertId), tipo_scadenza: 'APE', data: '2026-12-02', back: `/immobili/${property.insertId}/edit` });
        assert.equal(response.headers.get('location'), `/immobili/${property.insertId}/edit`);
        assert.match(await (await app.request(`/immobili/${property.insertId}/edit`)).text(), /<div class="alert alert-success">Scadenza salvata\.<\/div>/);
        response = await app.request('/immobili/999');
        const missing = await response.text();
        assert.equal(response.status, 404);
        assert.match(missing, /<div class="card error-page">\s*<h1>404<\/h1>\s*<p>Immobile non trovato\.<\/p>/);
        assert.match(missing, /<title>WEB IMMOBILI<\/title>/);
    } finally { await app.close(); }
});

import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createConnection } from 'mysql2/promise';
import { createApp } from '../dist/app.js';
import { openDatabase } from '../dist/database.js';
import { DatabaseRateLimitStore, DatabaseSessionStore } from '../dist/stores.js';
import { mysqlTestConfig, requireEmptyDatabase } from './mysql-fixture.mjs';

test('integrazione MySQL su database dedicato e vuoto', { timeout: 60000 }, async () => {
    const config = mysqlTestConfig(process.env);
    const connection = await createConnection({ ...config, charset: 'utf8mb4', multipleStatements: true });
    try {
        await requireEmptyDatabase(connection, config.database);
        const schema = await readFile(new URL('../../webimmobili/database/schema.sql', import.meta.url), 'utf8');
        const marker = schema.lastIndexOf('-- Utente amministratore iniziale');
        if (marker < 0) throw new Error('Blocco utente iniziale non trovato: schema non importato.');
        await connection.query(schema.slice(0, marker));
        await connection.query(await readFile(new URL('../database/production-mysql.sql', import.meta.url), 'utf8'));
    } finally { await connection.end(); }

    const database = await openDatabase({ DB_DRIVER: 'mysql', DB_HOST: config.host, DB_PORT: String(config.port), DB_USER: config.user, DB_PASSWORD: config.password, DB_NAME: config.database });
    const directory = await mkdtemp(join(tmpdir(), 'webimmobili-mysql-'));
    const previousDocumentDir = process.env.DOCUMENT_DIR;
    const previousPhotoDir = process.env.PHOTO_DIR;
    process.env.DOCUMENT_DIR = join(directory, 'documenti');
    process.env.PHOTO_DIR = join(directory, 'foto');
    let server;
    try {
        const phpHash = '$2y$12$LsNi9EytJ.V5nQoYHNDns.2FCSfX3tG80G88qyuAlwDY3fd6FMxMG';
        await database.createUser('Utente test', 'mysql@example.test', phpHash);
        const secret = 'segreto-esclusivamente-per-il-test-mysql';
        const start = () => createApp(database, secret, { production: true, trustProxy: true, sessionStore: new DatabaseSessionStore(database), limiterStore: new DatabaseRateLimitStore(database, 300000) }).listen(0, '127.0.0.1');
        server = start();
        await once(server, 'listening');
        let base = `http://127.0.0.1:${server.address().port}`;
        let cookie = '';
        async function request(path, fields) {
            const response = await fetch(base + path, { method: fields ? 'POST' : 'GET', redirect: 'manual', headers: { cookie, 'x-forwarded-proto': 'https', ...(fields ? { 'content-type': 'application/x-www-form-urlencoded' } : {}) }, ...(fields ? { body: new URLSearchParams(fields) } : {}) });
            const setCookie = response.headers.getSetCookie()[0];
            if (setCookie) cookie = setCookie.split(';')[0];
            return response;
        }
        const login = await request('/login');
        const loginCsrf = /name="_csrf" value="([^"]+)"/.exec(await login.text())[1];
        assert.equal((await request('/login', { _csrf: loginCsrf, email: 'mysql@example.test', password: 'admin123' })).status, 302);
        let response = await request('/');
        assert.equal(response.status, 200);
        const csrf = /name="_csrf" value="([^"]+)"/.exec(await response.text())[1];
        response = await request('/clienti/save', { _csrf: csrf, tipo_cliente: 'Persona', nome: 'Maria', cognome: 'Rossi' });
        assert.equal(response.status, 302);
        const clientId = Number(response.headers.get('location').split('/').pop());
        const properties = await Promise.all(['Casa A', 'Casa B'].map(titolo => request('/immobili/save', { _csrf: csrf, titolo, cliente_id: String(clientId), stato: 'In vendita', scadenza_incarico: '2027-01-10', prezzo_richiesto: '123456.78' })));
        assert.ok(properties.every(item => item.status === 302));
        const rows = await database.all('SELECT id, codice, prezzo_richiesto, scadenza_incarico FROM immobili ORDER BY id');
        assert.equal(rows.length, 2);
        assert.notEqual(rows[0].codice, rows[1].codice);
        assert.equal(String(rows[0].prezzo_richiesto), '123456.78');
        assert.equal(rows[0].scadenza_incarico, '2027-01-10');
        assert.equal((await database.all('SELECT id FROM scadenze WHERE immobile_id = ?', [Number(rows[0].id)])).length, 1);
        response = await request('/attivita/save', { _csrf: csrf, immobile_id: String(rows[0].id), cliente_id: String(clientId), data: '2027-01-02', tipo_attivita: 'Visita', prossimo_richiamo: '2027-01-05' });
        assert.equal(response.status, 302);
        const upload = new FormData();
        upload.append('files', new Blob([Buffer.from('%PDF-1.4 test')]), 'prova_APE.pdf');
        response = await fetch(`${base}/documenti/upload/${rows[0].id}`, { method: 'POST', headers: { cookie, 'x-forwarded-proto': 'https', 'x-csrf-token': csrf }, body: upload });
        assert.equal(response.status, 204);
        assert.equal((await database.all('SELECT ape FROM immobili WHERE id = ?', [Number(rows[0].id)]))[0].ape, 'Completi');
        await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
        server = start();
        await once(server, 'listening');
        base = `http://127.0.0.1:${server.address().port}`;
        assert.equal((await request('/')).status, 200);
        assert.equal((await request(`/immobili/${rows[0].id}/delete`, { _csrf: csrf })).status, 302);
        assert.equal((await database.all('SELECT id FROM documenti WHERE immobile_id = ?', [Number(rows[0].id)])).length, 0);
    } finally {
        if (server?.listening) await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
        await database.close();
        if (previousDocumentDir === undefined) delete process.env.DOCUMENT_DIR; else process.env.DOCUMENT_DIR = previousDocumentDir;
        if (previousPhotoDir === undefined) delete process.env.PHOTO_DIR; else process.env.PHOTO_DIR = previousPhotoDir;
        await rm(directory, { recursive: true, force: true });
    }
});
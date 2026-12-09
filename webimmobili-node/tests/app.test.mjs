import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { test } from 'node:test';
import bcrypt from 'bcryptjs';
import { createApp } from '../dist/app.js';
import { databaseBackend, databaseConfig, serverConfig, sqlitePath } from '../dist/config.js';
import { openDatabase } from '../dist/database.js';

test('la configurazione usa i valori locali e valida le porte', () => {
    assert.equal(serverConfig({}).host, '127.0.0.1');
    assert.equal(databaseConfig({}).database, 'webimmobili');
    assert.equal(databaseConfig({ DB_PORT: '3307' }).port, 3307);
    assert.deepEqual(databaseConfig({ DB_TLS: 'verify', DB_HOST: 'mysql.example.test' }).ssl, { rejectUnauthorized: true, verifyIdentity: true });
    assert.equal(databaseConfig({ DB_TLS: 'verify', DB_HOST: 'mysql.example.test' }).allowPublicKeyRetrieval, undefined);
    assert.throws(() => databaseConfig({ DB_TLS: 'verify', DB_HOST: '127.0.0.1' }), /hostname/);
    assert.throws(() => databaseConfig({ DB_TLS: 'insecure' }), /DB_TLS/);
    assert.throws(() => databaseConfig({ DB_TLS_CA_PATH: 'relative.pem' }), /DB_TLS_CA_PATH/);
    assert.throws(() => databaseConfig({ DB_SERVER_PUBLIC_KEY_PATH: 'relative.pem' }), /DB_SERVER_PUBLIC_KEY_PATH/);
    assert.equal(databaseBackend({}), 'sqlite');
    assert.equal(databaseBackend({ DB_DRIVER: 'mysql' }), 'mysql');
    assert.equal(sqlitePath({}), './storage/webimmobili.sqlite');
    assert.throws(() => databaseBackend({ DB_DRIVER: 'unknown' }), /DB_DRIVER/);
    assert.throws(() => serverConfig({ PORT: '0' }), /PORT/);
    assert.throws(() => databaseConfig({ DB_PORT: 'abc' }), /DB_PORT/);
});

test('login, CSRF, password e logout funzionano con hash PHP', async () => {
    const database = await openDatabase({ SQLITE_PATH: ':memory:' });
    const phpHash = '$2y$12$LsNi9EytJ.V5nQoYHNDns.2FCSfX3tG80G88qyuAlwDY3fd6FMxMG';
    await database.createUser('Utente test', 'test@example.test', phpHash);
    const server = createApp(database, 'segreto-per-i-test-lungo-almeno-32-caratteri').listen(0, '127.0.0.1');
    await once(server, 'listening');
    try {
        const address = server.address();
        assert.ok(address && typeof address !== 'string');
        const base = `http://127.0.0.1:${address.port}`;
        let cookie = '';
        async function request(path, fields) {
            const response = await fetch(base + path, {
                method: fields ? 'POST' : 'GET', redirect: 'manual',
                headers: { cookie, ...(fields ? { 'content-type': 'application/x-www-form-urlencoded' } : {}) },
                ...(fields ? { body: new URLSearchParams(fields) } : {}),
            });
            const setCookie = response.headers.getSetCookie()[0];
            if (setCookie) cookie = setCookie.split(';')[0];
            return response;
        }
        const token = html => html.match(/name="_csrf" value="([^"]+)"/)[1];
        assert.equal((await request('/')).status, 302);
        let response = await request('/login');
        assert.equal(response.status, 200);
        assert.equal(response.headers.get('x-powered-by'), null);
        let csrf = token(await response.text());
        const anonymousCookie = cookie;
        assert.equal((await request('/login', { email: 'test@example.test', password: 'admin123' })).status, 403);
        assert.equal((await request('/login', { _csrf: csrf, email: 'test@example.test', password: 'errata' })).status, 401);
        response = await request('/login', { _csrf: csrf, email: 'test@example.test', password: 'admin123' });
        assert.equal(response.status, 302);
        assert.notEqual(cookie, anonymousCookie);
        const loginCookie = cookie;
        cookie = anonymousCookie;
        assert.equal((await request('/')).headers.get('location'), '/login');
        cookie = loginCookie;
        response = await request('/');
        assert.match(await response.text(), /Utente test/);
        response = await request('/password');
        csrf = token(await response.text());
        assert.equal((await request('/password', { _csrf: csrf, password_attuale: 'errata', password_nuova: 'NuovaPassword', password_conferma: 'NuovaPassword' })).status, 400);
        assert.equal((await request('/password', { _csrf: csrf, password_attuale: 'admin123', password_nuova: 'NuovaPassword', password_conferma: 'NuovaPassword' })).status, 302);
        const passwordCookie = cookie;
        cookie = loginCookie;
        assert.equal((await request('/')).headers.get('location'), '/login');
        cookie = passwordCookie;
        const updatedHash = (await database.findUserByEmail('test@example.test')).password;
        assert.match(updatedHash, /^\$2y\$/);
        assert.equal(await bcrypt.compare('NuovaPassword', updatedHash.replace(/^\$2y\$/, () => '$2b$')), true);
        response = await request('/');
        csrf = token(await response.text());
        assert.equal((await request('/logout', { _csrf: 'errato' })).status, 403);
        assert.equal((await request('/logout', { _csrf: csrf })).status, 302);
        cookie = passwordCookie;
        assert.equal((await request('/')).headers.get('location'), '/login');
    } finally {
        await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
        await database.close();
    }
});

test('i tentativi di login sono limitati', async () => {
    const database = await openDatabase({ SQLITE_PATH: ':memory:' });
    const server = createApp(database, 'segreto-per-i-test-lungo-almeno-32-caratteri').listen(0, '127.0.0.1');
    await once(server, 'listening');
    try {
        const address = server.address();
        const url = `http://127.0.0.1:${address.port}/login`;
        for (let attempt = 0; attempt < 6; attempt++) {
            const response = await fetch(url, { method: 'POST' });
            assert.equal(response.status, attempt < 5 ? 403 : 429);
        }
    } finally {
        await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
        await database.close();
    }
});

test('il server rifiuta configurazioni di produzione incomplete e indirizzi di sviluppo non locali', () => {
    const production = spawnSync(process.execPath, ['dist/index.js'], { env: { ...process.env, NODE_ENV: 'production', DB_DRIVER: 'sqlite', SESSION_SECRET: '' }, encoding: 'utf8' });
    assert.notEqual(production.status, 0);
    assert.match(production.stderr, /SESSION_SECRET/);
    const external = spawnSync(process.execPath, ['dist/index.js'], { env: { ...process.env, NODE_ENV: 'development', HOST: '0.0.0.0' }, encoding: 'utf8' });
    assert.notEqual(external.status, 0);
    assert.match(external.stderr, /LOCALHOST_ONLY/);
});
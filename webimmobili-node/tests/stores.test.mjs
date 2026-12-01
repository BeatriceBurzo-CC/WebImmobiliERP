import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import bcrypt from 'bcryptjs';
import { createApp } from '../dist/app.js';
import { openDatabase } from '../dist/database.js';
import { cleanExpired, DatabaseRateLimitStore, DatabaseSessionStore } from '../dist/stores.js';

test('sessioni e limiti persistono tra istanze e scadono', async () => {
    const database = await openDatabase({ SQLITE_PATH: ':memory:' });
    const secret = 'segreto-per-i-test-lungo-almeno-32-caratteri';
    await database.createUser('Utente test', 'test@example.test', await bcrypt.hash('password-test', 4));
    const makeServer = () => createApp(database, secret, { sessionStore: new DatabaseSessionStore(database), limiterStore: new DatabaseRateLimitStore(database, 300000) }).listen(0, '127.0.0.1');
    let server = makeServer();
    await once(server, 'listening');
    try {
        let base = `http://127.0.0.1:${server.address().port}`;
        let response = await fetch(`${base}/login`);
        let cookie = response.headers.getSetCookie()[0].split(';')[0];
        const csrf = (await response.text()).match(/name="_csrf" value="([^"]+)"/)[1];
        response = await fetch(`${base}/login`, { method: 'POST', redirect: 'manual', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ _csrf: csrf, email: 'test@example.test', password: 'password-test' }) });
        assert.equal(response.status, 302);
        cookie = response.headers.getSetCookie()[0].split(';')[0];
        await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
        server = makeServer();
        await once(server, 'listening');
        base = `http://127.0.0.1:${server.address().port}`;
        response = await fetch(`${base}/`, { headers: { cookie }, redirect: 'manual' });
        assert.equal(response.status, 200);
        assert.match(await response.text(), /Utente test/);
        const first = new DatabaseRateLimitStore(database, 300000);
        const second = new DatabaseRateLimitStore(database, 300000);
        assert.equal((await first.increment('test-key')).totalHits, 1);
        assert.equal((await second.increment('test-key')).totalHits, 2);
        await database.run('UPDATE node_rate_limits SET expires_at = ? WHERE client_key = ?', [Date.now() - 1, 'test-key']);
        assert.equal((await first.increment('test-key')).totalHits, 1);
        await database.run('UPDATE node_sessions SET expires_at = ?', [Date.now() - 1]);
        await database.run('UPDATE node_rate_limits SET expires_at = ?', [Date.now() - 1]);
        await cleanExpired(database);
        assert.equal((await database.all('SELECT * FROM node_sessions')).length, 0);
        assert.equal((await database.all('SELECT * FROM node_rate_limits')).length, 0);
        assert.equal((await fetch(`${base}/`, { headers: { cookie }, redirect: 'manual' })).status, 302);
    } finally {
        await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
        await database.close();
    }
});

test('cookie di produzione richiede HTTPS e store espliciti', async () => {
    const database = await openDatabase({ SQLITE_PATH: ':memory:' });
    const secret = 'segreto-per-i-test-lungo-almeno-32-caratteri';
    assert.throws(() => createApp(database, secret, { production: true }), /sicurezza/);
    const server = createApp(database, secret, { production: true, trustProxy: true, sessionStore: new DatabaseSessionStore(database), limiterStore: new DatabaseRateLimitStore(database, 300000) }).listen(0, '127.0.0.1');
    await once(server, 'listening');
    try {
        const base = `http://127.0.0.1:${server.address().port}`;
        const response = await fetch(`${base}/login`, { headers: { 'x-forwarded-proto': 'https' } });
        const cookie = response.headers.getSetCookie()[0];
        assert.match(cookie, /Secure/);
        assert.match(cookie, /HttpOnly/);
        assert.match(cookie, /SameSite=Lax/);
    } finally {
        await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
        await database.close();
    }
});
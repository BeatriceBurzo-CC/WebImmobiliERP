import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createApp } from '../dist/app.js';
import { openDatabase } from '../dist/database.js';

test('registra il codice database senza esporre credenziali o messaggi', async () => {
    const database = await openDatabase({ SQLITE_PATH: ':memory:' });
    const failingDatabase = { ...database, async findUserByEmail() { throw Object.assign(new Error('password-segreta'), { code: 'ER_NO_SUCH_TABLE' }); } };
    const server = createApp(failingDatabase, 'segreto-per-i-test-lungo-almeno-32-caratteri').listen(0, '127.0.0.1');
    await once(server, 'listening');
    const messages = [];
    const original = console.error;
    console.error = (...args) => messages.push(args.join(' '));
    try {
        const base = `http://127.0.0.1:${server.address().port}`;
        const page = await fetch(`${base}/login`);
        const cookie = page.headers.getSetCookie()[0].split(';')[0];
        const csrf = /name="_csrf" value="([^"]+)"/.exec(await page.text())[1];
        const response = await fetch(`${base}/login`, { method: 'POST', redirect: 'manual', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ _csrf: csrf, email: 'privato@example.test', password: 'password-segreta' }) });
        assert.equal(response.status, 500);
        assert.equal(await response.text(), 'Errore interno.');
        assert.deepEqual(messages, ['Errore POST /login: ER_NO_SUCH_TABLE']);
        assert.doesNotMatch(messages.join(' '), /privato|password-segreta/);
    } finally {
        console.error = original;
        await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
        await database.close();
    }
});
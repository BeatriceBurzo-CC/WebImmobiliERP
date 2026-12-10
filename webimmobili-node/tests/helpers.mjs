import { once } from 'node:events';
import bcrypt from 'bcryptjs';
import { createApp } from '../dist/app.js';
import { openDatabase } from '../dist/database.js';

export async function testApp(wrapDatabase = database => database) {
    const database = await openDatabase({ SQLITE_PATH: ':memory:' });
    await database.createUser('Utente test', 'test@example.test', await bcrypt.hash('password-test', 4));
    const server = createApp(wrapDatabase(database), 'segreto-per-i-test-lungo-almeno-32-caratteri').listen(0, '127.0.0.1');
    await once(server, 'listening');
    const base = `http://127.0.0.1:${server.address().port}`;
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
    const login = await request('/login');
    const csrf = (await login.text()).match(/name="_csrf" value="([^"]+)"/)[1];
    await request('/login', { _csrf: csrf, email: 'test@example.test', password: 'password-test' });
    const home = await request('/');
    const token = (await home.text()).match(/name="_csrf" value="([^"]+)"/)[1];
    return {
        database, request, csrf: token, base,
        async upload(path, files, csrf = token) {
            const body = new FormData();
            for (const [name, content] of files) body.append('files', new Blob([content]), name);
            return fetch(base + path, { method: 'POST', headers: { cookie, 'x-csrf-token': csrf }, body, redirect: 'manual' });
        },
        // Invio multipart come il form del browser: campi di testo piu allegati [campo, nome file, contenuto].
        async multipart(path, fields, files = []) {
            const body = new FormData();
            for (const [name, value] of Object.entries(fields)) body.append(name, value);
            for (const [field, name, content] of files) body.append(field, new Blob([content]), name);
            return fetch(base + path, { method: 'POST', headers: { cookie }, body, redirect: 'manual' });
        },
        async close() {
            await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
            await database.close();
        },
    };
}
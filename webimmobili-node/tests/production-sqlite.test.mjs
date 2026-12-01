import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import bcrypt from 'bcryptjs';
import { openDatabase } from '../dist/database.js';

test('avvio produzione SQLite e sessione persistente dopo riavvio', { timeout: 30000 }, async () => {
    const directory = await mkdtemp(join(tmpdir(), 'webimmobili-production-server-'));
    const databasePath = join(directory, 'db', 'database.sqlite');
    const documentDir = join(directory, 'documenti');
    const photoDir = join(directory, 'foto');
    let child;
    try {
        await mkdir(documentDir);
        await mkdir(photoDir);
        const database = await openDatabase({ SQLITE_PATH: databasePath });
        await database.createUser('Utente produzione', 'prod@example.test', await bcrypt.hash('password-test', 4));
        await database.close();
        const socket = createServer().listen(0, '127.0.0.1');
        await once(socket, 'listening');
        const port = socket.address().port;
        await new Promise((resolve, reject) => socket.close(error => error ? reject(error) : resolve()));
        const env = { ...process.env, NODE_ENV: 'production', DB_DRIVER: 'sqlite', SQLITE_PATH: databasePath, DOCUMENT_DIR: documentDir, PHOTO_DIR: photoDir, SESSION_SECRET: 'segreto-temporaneo-test-produzione-sqlite', TRUST_PROXY: '1', HOST: '127.0.0.1', PORT: String(port) };
        async function start() {
            const processChild = spawn(process.execPath, ['dist/index.js'], { env, stdio: ['ignore', 'pipe', 'pipe'] });
            let errors = '';
            processChild.stderr.on('data', chunk => { errors += chunk.toString(); });
            await new Promise((resolve, reject) => {
                const timer = setTimeout(() => { processChild.kill(); reject(new Error('Avvio scaduto.')); }, 10000);
                processChild.stdout.once('data', () => { clearTimeout(timer); resolve(); });
                processChild.once('error', error => { clearTimeout(timer); reject(error); });
                processChild.once('exit', code => { clearTimeout(timer); reject(new Error(`Avvio terminato (${code}): ${errors}`)); });
            });
            return processChild;
        }
        async function stop(processChild) {
            const ended = once(processChild, 'exit');
            processChild.kill();
            await ended;
        }
        const base = `http://127.0.0.1:${port}`;
        child = await start();
        let response = await fetch(`${base}/login`, { headers: { 'x-forwarded-proto': 'https' } });
        let cookie = response.headers.getSetCookie()[0].split(';')[0];
        const csrf = /name="_csrf" value="([^"]+)"/.exec(await response.text())[1];
        response = await fetch(`${base}/login`, { method: 'POST', redirect: 'manual', headers: { cookie, 'x-forwarded-proto': 'https', 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ _csrf: csrf, email: 'prod@example.test', password: 'password-test' }) });
        assert.equal(response.status, 302);
        assert.match(response.headers.getSetCookie()[0], /Secure/);
        cookie = response.headers.getSetCookie()[0].split(';')[0];
        await stop(child);
        child = await start();
        response = await fetch(`${base}/`, { redirect: 'manual', headers: { cookie, 'x-forwarded-proto': 'https' } });
        assert.equal(response.status, 200);
        assert.match(await response.text(), /Utente produzione/);
    } finally {
        if (child && child.exitCode === null && child.signalCode === null) {
            const ended = once(child, 'exit');
            child.kill();
            await ended;
        }
        await rm(directory, { recursive: true, force: true });
    }
});
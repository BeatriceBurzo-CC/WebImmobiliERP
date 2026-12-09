import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

test('registra la fase MySQL senza scrivere password e segreti', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'webimmobili-startup-'));
    const documentDir = join(directory, 'documenti');
    const photoDir = join(directory, 'foto');
    try {
        await mkdir(documentDir);
        await mkdir(photoDir);
        const env = { ...process.env, NODE_ENV: 'production', DB_DRIVER: 'mysql', DB_HOST: '127.0.0.1', DB_PORT: '1', DB_NAME: 'prova', DB_USER: 'prova', DB_PASSWORD: 'password-segreta', SESSION_SECRET: 'segreto-temporaneo-test-di-avvio', TRUST_PROXY: '1', DOCUMENT_DIR: documentDir, PHOTO_DIR: photoDir, DATA_DIR: directory };
        const result = spawnSync(process.execPath, ['dist/index.js'], { env, encoding: 'utf8', timeout: 10000 });
        assert.notEqual(result.status, 0);
        const log = await readFile(join(directory, 'webimmobili-startup.log'), 'utf8');
        assert.match(log, /fase=connessione_database codice=ECONNREFUSED/);
        assert.doesNotMatch(log + result.stderr, /password-segreta|segreto-temporaneo/);
    } finally { await rm(directory, { recursive: true, force: true }); }
});

test('distingue una cartella allegati mancante', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'webimmobili-missing-dir-'));
    try {
        const env = { ...process.env, NODE_ENV: 'production', DB_DRIVER: 'mysql', DB_HOST: '127.0.0.1', DB_NAME: 'prova', DB_USER: 'prova', DB_PASSWORD: 'password-segreta', SESSION_SECRET: 'segreto-temporaneo-test-di-avvio', TRUST_PROXY: '1', DOCUMENT_DIR: join(directory, 'mancante'), PHOTO_DIR: directory, DATA_DIR: directory };
        const result = spawnSync(process.execPath, ['dist/index.js'], { env, encoding: 'utf8', timeout: 10000 });
        assert.notEqual(result.status, 0);
        assert.match(await readFile(join(directory, 'webimmobili-startup.log'), 'utf8'), /fase=cartella_documenti_o_asset codice=ENOENT/);
    } finally { await rm(directory, { recursive: true, force: true }); }
});
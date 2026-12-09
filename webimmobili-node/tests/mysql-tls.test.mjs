import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { databaseConfig } from '../dist/config.js';

test('configura TLS verificato o chiave pubblica attendibile senza recupero automatico', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'webimmobili-mysql-tls-'));
    try {
        const caPath = join(directory, 'ca.pem');
        const keyPath = join(directory, 'public.pem');
        await writeFile(caPath, 'certificato-test');
        await writeFile(keyPath, 'chiave-test');
        const tls = databaseConfig({ DB_TLS: 'verify', DB_TLS_CA_PATH: caPath, DB_HOST: 'mysql.example.test' });
        assert.equal(tls.ssl.rejectUnauthorized, true);
        assert.equal(tls.ssl.verifyIdentity, true);
        assert.equal(tls.ssl.ca.toString(), 'certificato-test');
        assert.equal(tls.allowPublicKeyRetrieval, undefined);
        const pinned = databaseConfig({ DB_SERVER_PUBLIC_KEY_PATH: keyPath });
        assert.equal(pinned.serverPublicKey.toString(), 'chiave-test');
        assert.equal(pinned.allowPublicKeyRetrieval, undefined);
        assert.throws(() => databaseConfig({ DB_TLS: 'verify', DB_SOCKET_PATH: join(directory, 'mysql.sock') }), /socket/);
        assert.throws(() => databaseConfig({ DB_TLS: 'verify', DB_HOST: '::1' }), /hostname/);
    } finally { await rm(directory, { recursive: true, force: true }); }
});
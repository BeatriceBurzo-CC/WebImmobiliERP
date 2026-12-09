import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import bcrypt from 'bcryptjs';

test('genera SQL del primo utente con password cifrata senza sovrascrivere file', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'webimmobili-admin-'));
    const path = join(directory, 'admin.sql');
    try {
        const run = () => spawnSync(process.execPath, ['scripts/create-siteground-admin.mjs', 'test@example.test', path], { encoding: 'utf8' });
        const result = run();
        assert.equal(result.status, 0, result.stderr);
        const password = /Password temporanea: ([^\r\n]+)/.exec(result.stdout)[1];
        const sql = await readFile(path, 'utf8');
        const hash = /\$2y\$\d{2}\$[./A-Za-z0-9]{53}/.exec(sql)[0];
        assert.doesNotMatch(sql, new RegExp(password));
        assert.match(sql, /SET @webimmobili_user_count = \(SELECT COUNT\(\*\) FROM `users`\)/);
        assert.match(sql, /WHERE @webimmobili_user_count = 0/);
        assert.equal(await bcrypt.compare(password, hash.replace(/^\$2y\$/, () => '$2b$')), true);
        assert.notEqual(run().status, 0);
        assert.equal(await readFile(path, 'utf8'), sql);
    } finally { await rm(directory, { recursive: true, force: true }); }
});
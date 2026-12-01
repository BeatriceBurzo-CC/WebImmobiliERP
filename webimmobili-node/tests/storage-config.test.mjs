import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { validateStoragePaths } from '../dist/storage-config.js';

test('lo storage di produzione deve essere assoluto, privato e fuori dalle cartelle pubbliche', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'webimmobili-storage-'));
    const publicRoot = join(directory, 'public');
    const privateRoot = join(directory, 'private');
    const publicChild = join(publicRoot, 'files');
    try {
        await mkdir(publicChild, { recursive: true });
        await mkdir(privateRoot);
        await validateStoragePaths([privateRoot], [publicRoot]);
        await assert.rejects(validateStoragePaths(['relative/path'], [publicRoot]), /assoluti/);
        await assert.rejects(validateStoragePaths([publicRoot], [publicRoot]), /pubbliche/);
        await assert.rejects(validateStoragePaths([publicChild], [publicRoot]), /pubbliche/);
        await assert.rejects(validateStoragePaths([directory], [publicRoot]), /pubbliche/);
        const alias = join(directory, 'alias');
        try {
            await symlink(publicChild, alias, 'junction');
            await assert.rejects(validateStoragePaths([alias], [publicRoot]), /pubbliche/);
        } catch (error) {
            if (!['EPERM', 'EACCES', 'ENOSYS'].includes(error?.code)) throw error;
        }
    } finally { await rm(directory, { recursive: true, force: true }); }
});
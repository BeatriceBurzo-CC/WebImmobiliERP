import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { openDatabase } from '../dist/database.js';
import { checkFiles } from '../dist/check-files.js';

test('individua allegati mancanti e non considera validi i collegamenti simbolici', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'webimmobili-files-'));
    const documentDir = join(directory, 'documenti');
    const photoDir = join(directory, 'foto');
    const database = await openDatabase({ SQLITE_PATH: ':memory:' });
    try {
        await assert.rejects(checkFiles(database, documentDir, photoDir));
        await mkdir(documentDir);
        await mkdir(photoDir);
        const property = await database.run('INSERT INTO immobili (codice, titolo) VALUES (?, ?)', ['WEB-2026-001', 'Casa']);
        const document = await database.run('INSERT INTO documenti (immobile_id, categoria, percorso_file) VALUES (?, ?, ?)', [property.insertId, 'APE', 'ape.pdf']);
        const photo = await database.run('INSERT INTO foto (immobile_id, percorso_file) VALUES (?, ?)', [property.insertId, 'foto.png']);
        await writeFile(join(documentDir, 'ape.pdf'), 'documento');
        assert.deepEqual(await checkFiles(database, documentDir, photoDir), [{ section: 'foto', id: photo.insertId }]);
        await writeFile(join(photoDir, 'foto.png'), 'immagine');
        assert.deepEqual(await checkFiles(database, documentDir, photoDir), []);
        const link = join(documentDir, 'link.pdf');
        try {
            await symlink(join(documentDir, 'ape.pdf'), link);
            await database.run('UPDATE documenti SET percorso_file = ? WHERE id = ?', ['link.pdf', document.insertId]);
            assert.deepEqual(await checkFiles(database, documentDir, photoDir), [{ section: 'documenti', id: document.insertId }]);
        } catch (error) {
            if (!['EPERM', 'EACCES', 'ENOSYS'].includes(error?.code)) throw error;
        }
    } finally { await database.close(); await rm(directory, { recursive: true, force: true }); }
});
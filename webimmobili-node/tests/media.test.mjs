import assert from 'node:assert/strict';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { testApp } from './helpers.mjs';

test('upload protetto, stato documenti e copertina foto', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'webimmobili-media-'));
    process.env.DOCUMENT_DIR = join(directory, 'documenti');
    process.env.PHOTO_DIR = join(directory, 'foto');
    const app = await testApp();
    try {
        const property = await app.database.run('INSERT INTO immobili (codice, titolo) VALUES (?, ?)', ['WEB-2026-001', 'Casa']);
        const id = property.insertId;
        const pdf = Buffer.from('%PDF-1.4 test');
        const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]);
        assert.equal((await app.upload(`/documenti/upload/${id}`, [['casa_APE.pdf', pdf]], 'errato')).status, 403);
        assert.equal((await app.upload(`/documenti/upload/${id}`, [['casa_APE.pdf', png]])).status, 400);
        assert.equal((await app.upload(`/documenti/upload/${id}`, [['casa.pdf', pdf]])).status, 400);
        assert.deepEqual(await readdir(join(process.env.DOCUMENT_DIR, '.incoming')), []);
        assert.equal((await app.upload(`/foto/upload/${id}`, [['grande.png', Buffer.alloc(10 * 1024 * 1024 + 1)]])).status, 400);
        assert.deepEqual(await readdir(join(process.env.PHOTO_DIR, '.incoming')), []);
        assert.equal((await app.upload(`/documenti/upload/${id}`, [['città_APE.pdf', pdf]])).status, 204);
        let document = (await app.database.all('SELECT * FROM documenti'))[0];
        assert.equal(document.nome_originale, 'città_APE.pdf');
        assert.equal((await app.database.all('SELECT ape FROM immobili WHERE id = ?', [id]))[0].ape, 'Completi');
        assert.equal((await fetch(`${app.base}/documenti/${document.id}`, { redirect: 'manual' })).status, 302);
        let response = await app.request(`/documenti/${document.id}`);
        assert.equal(response.status, 200);
        assert.equal(Buffer.from(await response.arrayBuffer()).toString(), pdf.toString());
        assert.equal((await app.upload(`/foto/upload/${id}`, [['uno.png', png], ['due.png', png]])).status, 204);
        const photos = await app.database.all('SELECT * FROM foto ORDER BY ordine');
        assert.equal(photos.length, 2);
        assert.equal((await app.request(`/foto/${photos[1].id}/cover`, { _csrf: app.csrf })).status, 302);
        assert.equal((await app.database.all('SELECT id FROM foto ORDER BY ordine'))[0].id, photos[1].id);
        await app.database.run("CREATE TRIGGER test_blocco BEFORE DELETE ON immobili BEGIN SELECT RAISE(ABORT, 'blocco'); END");
        assert.equal((await app.request(`/immobili/${id}/delete`, { _csrf: app.csrf })).status, 500);
        assert.equal((await app.database.all('SELECT * FROM documenti')).length, 1);
        assert.equal((await app.database.all('SELECT * FROM foto')).length, 2);
        assert.equal((await app.request(`/documenti/${document.id}`)).status, 200);
        assert.equal((await app.request(`/foto/${photos[0].id}`)).status, 200);
        assert.ok((await readdir(process.env.PHOTO_DIR)).every(name => !name.includes('.deleting-')));
        await app.database.run('DROP TRIGGER test_blocco');
        assert.equal((await app.request(`/documenti/${document.id}/delete`, { _csrf: app.csrf })).status, 302);
        assert.equal((await app.database.all('SELECT ape FROM immobili WHERE id = ?', [id]))[0].ape, 'Mancanti');
        assert.equal((await app.request(`/documenti/${document.id}`)).status, 404);
        assert.equal((await app.request(`/immobili/${id}/delete`, { _csrf: app.csrf })).status, 302);
        assert.equal((await app.database.all('SELECT * FROM foto')).length, 0);
        assert.deepEqual((await readdir(process.env.PHOTO_DIR)).filter(name => name !== '.incoming'), []);
    } finally {
        await app.close();
        delete process.env.DOCUMENT_DIR;
        delete process.env.PHOTO_DIR;
        await rm(directory, { recursive: true, force: true });
    }
});
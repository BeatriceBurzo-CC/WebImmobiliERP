import assert from 'node:assert/strict';
import { test } from 'node:test';
import { testApp } from './helpers.mjs';

test('ordinamento e paginazione mantengono i filtri e rifiutano colonne arbitrarie', async () => {
    const app = await testApp();
    try {
        for (let index = 0; index < 27; index++) {
            await app.database.run('INSERT INTO clienti (nome, cognome) VALUES (?, ?)', ['Cliente', `Cognome ${String(index).padStart(2, '0')}`]);
            await app.database.run('INSERT INTO immobili (codice, titolo, prezzo_richiesto) VALUES (?, ?, ?)', [`WEB-2026-${String(index).padStart(3, '0')}`, `Casa ${index}`, index]);
        }
        let response = await app.request('/clienti?q=Cliente&sort=nominativo&dir=desc');
        let html = await response.text();
        assert.equal(response.status, 200);
        assert.ok(html.indexOf('Cognome 26') < html.indexOf('Cognome 25'));
        assert.match(html, /q=Cliente&amp;sort=nominativo&amp;dir=desc&amp;page=2/);
        response = await app.request('/clienti?q=Cliente&sort=nominativo&dir=desc&page=2');
        assert.match(await response.text(), /Cognome 00/);
        response = await app.request('/immobili?sort=prezzo_richiesto&dir=asc');
        html = await response.text();
        assert.ok(html.indexOf('Casa 0') < html.indexOf('Casa 1'));
        assert.equal((await app.request('/immobili?sort=1%3BDELETE%20FROM%20immobili')).status, 200);
        assert.equal((await app.database.all('SELECT id FROM immobili')).length, 27);
        response = await app.request('/opzioni?sort=ordine&dir=desc');
        assert.equal(response.status, 200);
    } finally { await app.close(); }
});
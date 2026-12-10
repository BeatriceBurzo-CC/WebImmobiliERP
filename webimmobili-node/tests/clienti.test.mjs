import assert from 'node:assert/strict';
import { test } from 'node:test';
import { testApp } from './helpers.mjs';

test('gestione clienti, ricerca e collegamenti agli immobili', async () => {
    const app = await testApp();
    try {
        const property = await app.database.run('INSERT INTO immobili (codice, titolo) VALUES (?, ?)', ['WEB-2026-001', 'Casa']);
        let response = await app.request('/clienti/new');
        assert.equal(response.status, 200);
        assert.match(await response.text(), /Nuovo cliente/);
        response = await app.request('/clienti/save', { _csrf: 'errato', tipo_cliente: 'Persona' });
        assert.equal(response.status, 403);
        response = await app.request('/clienti/save', { _csrf: app.csrf, tipo_cliente: 'Sconosciuto' });
        assert.equal(response.status, 400);
        response = await app.request('/clienti/save', { _csrf: app.csrf, tipo_cliente: 'Persona', nome: 'Mario', cognome: 'Rossi', immobili_ids: String(property.insertId), email: 'mario@example.test' });
        assert.equal(response.status, 302);
        const location = response.headers.get('location');
        const clientId = Number(location.split('/').pop());
        assert.equal((await app.database.all('SELECT cliente_id FROM immobili WHERE id = ?', [property.insertId]))[0].cliente_id, clientId);
        await app.database.run('INSERT INTO attivita (immobile_id, cliente_id, data, tipo_attivita) VALUES (?, ?, ?, ?)', [property.insertId, clientId, '2000-01-01', 'Telefonata']);
        response = await app.request(location);
        const clientPage = await response.text();
        assert.match(clientPage, /Mario Rossi/);
        assert.match(clientPage, /view-tags/);
        assert.match(clientPage, new RegExp(`<a href="/immobili/${property.insertId}">Casa</a>`));
        assert.doesNotMatch(clientPage, /WEB-2026-001/);
        response = await app.request('/clienti?q=Mario');
        assert.match(await response.text(), /Mario Rossi/);
        response = await app.request('/clienti/save', { _csrf: app.csrf, id: String(clientId), tipo_cliente: 'Azienda', ragione_sociale: '<script>test</script>' });
        assert.equal(response.status, 302);
        assert.equal((await app.database.all('SELECT cliente_id FROM immobili WHERE id = ?', [property.insertId]))[0].cliente_id, null);
        response = await app.request(location);
        const html = await response.text();
        assert.match(html, /&lt;script&gt;test&lt;\/script&gt;/);
        assert.doesNotMatch(html, /<script>test<\/script>/);
        response = await app.request(`/clienti/${clientId}/delete`, { _csrf: app.csrf });
        assert.equal(response.status, 302);
        assert.equal((await app.request(location)).status, 404);
    } finally { await app.close(); }
});
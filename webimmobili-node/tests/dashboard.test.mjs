import assert from 'node:assert/strict';
import { test } from 'node:test';
import { testApp } from './helpers.mjs';

test('dashboard, ricerca globale e cartellone', async () => {
    const app = await testApp();
    try {
        const client = await app.database.run('INSERT INTO clienti (nome) VALUES (?)', ['Maria']);
        const property = await app.database.run('INSERT INTO immobili (codice, titolo, stato, zona_comune, cliente_id, prezzo_richiesto, stato_documenti, link_annuncio) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', ['WEB-2026-001', 'Villa Maria', 'In vendita', 'Genova', client.insertId, 120000, 'Mancanti', 'https://example.test/annuncio']);
        await app.database.run('INSERT INTO scadenze (immobile_id, tipo_scadenza, data) VALUES (?, ?, ?)', [property.insertId, 'APE', '2000-01-01']);
        await app.database.run('INSERT INTO attivita (immobile_id, cliente_id, data, tipo_attivita, prossimo_richiamo) VALUES (?, ?, ?, ?, ?)', [property.insertId, client.insertId, '2000-01-01', 'Telefonata', '2000-01-02']);
        let response = await app.request('/');
        const dashboard = await response.text();
        assert.equal(response.status, 200);
        assert.match(dashboard, /Portafoglio attivo/);
        assert.match(dashboard, /120\.000/);
        assert.match(dashboard, new RegExp(`<a href="/immobili/${property.insertId}">Villa Maria</a>`));
        assert.match(dashboard, /Comuni con più immobili/);
        assert.doesNotMatch(dashboard, /WEB-2026-001/);
        assert.match(dashboard, /Genova/);
        response = await app.request('/search?q=Maria');
        const results = await response.text();
        assert.equal(response.status, 200);
        assert.match(results, /Villa Maria/);
        assert.match(results, new RegExp(`<a href="/immobili/${property.insertId}">Villa Maria</a>`));
        assert.match(results, /Clienti \(1\)/);
        response = await app.request(`/immobili/${property.insertId}/cartellone`);
        const poster = await response.text();
        assert.equal(response.status, 200);
        assert.match(poster, /Villa Maria/);
        assert.match(poster, /data-poster-reset/);
        assert.match(poster, /poster-energy-extra/);
        assert.match(poster, /data-qr="https:\/\/example.test\/annuncio"/);
        assert.equal((await app.request('/immobili/999/cartellone')).status, 404);
    } finally { await app.close(); }
});
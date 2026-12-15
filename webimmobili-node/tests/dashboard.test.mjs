import assert from 'node:assert/strict';
import { test } from 'node:test';
import { testApp } from './helpers.mjs';

test('dashboard, ricerca globale e cartellone', async () => {
    const app = await testApp();
    try {
        const client = await app.database.run('INSERT INTO clienti (nome) VALUES (?)', ['Maria']);
        const property = await app.database.run('INSERT INTO immobili (codice, titolo, stato, comune, cliente_id, prezzo_richiesto, stato_documenti, link_annuncio) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', ['WEB-2026-001', 'Villa Maria', 'In vendita', 'Genova', client.insertId, 120000, 'Mancanti', 'https://example.test/annuncio']);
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
        assert.match(poster, /id="poster-reset"/);
        assert.match(poster, /poster-energy-extra/);
        assert.match(poster, /data-qr="https:\/\/example.test\/annuncio"/);
        assert.equal((await app.request('/immobili/999/cartellone')).status, 404);
    } finally { await app.close(); }
});

test('dashboard: completamento rapido, gruppi, controlli e liste filtrate', async () => {
    const app = await testApp();
    try {
        const client = await app.database.run('INSERT INTO clienti (nome) VALUES (?)', ['Luca']);
        const property = await app.database.run('INSERT INTO immobili (codice, titolo, stato, cliente_id, stato_documenti, scadenza_incarico) VALUES (?, ?, ?, ?, ?, ?)', ['WEB-2026-010', 'Casa Rossa', 'In vendita', client.insertId, 'Mancanti', '2000-01-01']);
        await app.database.run('INSERT INTO immobili (codice, titolo, stato, prezzo_richiesto) VALUES (?, ?, ?, ?)', ['WEB-2026-011', 'Casa Venduta', 'Venduto', 100]);
        const deadline = await app.database.run('INSERT INTO scadenze (immobile_id, tipo_scadenza, data) VALUES (?, ?, ?)', [property.insertId, 'APE', '2000-01-01']);
        const recall = await app.database.run('INSERT INTO attivita (immobile_id, cliente_id, data, tipo_attivita, prossimo_richiamo, telefono) VALUES (?, ?, ?, ?, ?, ?)', [property.insertId, client.insertId, '2000-01-01', 'Telefonata', '2000-01-02', '+39 010 123']);
        const dashboard = await (await app.request('/')).text();
        assert.match(dashboard, /Scadute/);
        assert.match(dashboard, /Da controllare/);
        assert.match(dashboard, /immobile attivo senza foto/);
        assert.match(dashboard, /proprietario non contattato/);
        assert.match(dashboard, /href="tel:\+39010123"/);
        assert.match(dashboard, new RegExp(`action="/scadenze/${deadline.insertId}/complete"`));
        assert.match(dashboard, new RegExp(`action="/attivita/${recall.insertId}/complete"`));

        let page = await (await app.request('/immobili?attivi=1&incarico_fino=2026-12-31&sort=scadenza_incarico')).text();
        assert.match(page, /Casa Rossa/);
        assert.doesNotMatch(page, /Casa Venduta/);
        page = await (await app.request('/immobili?controllo=senza_prezzo')).text();
        assert.match(page, /Casa Rossa/);
        assert.doesNotMatch(page, /Casa Venduta/);
        page = await (await app.request('/immobili?attivi=1&stato_documenti=Mancanti')).text();
        assert.match(page, /Casa Rossa/);
        page = await (await app.request('/clienti?controllo=senza_contatto')).text();
        assert.match(page, /Luca/);
        page = await (await app.request('/scadenze?completata=0&fino=1999-12-31')).text();
        assert.match(page, /Non sono presenti scadenze/);
        page = await (await app.request('/attivita?vista=lista&richiamo_fino=2026-12-31')).text();
        assert.match(page, /Casa Rossa/);

        let response = await app.request(`/scadenze/${deadline.insertId}/complete`, { _csrf: app.csrf, back: '/' });
        assert.equal(response.status, 302);
        assert.equal(response.headers.get('location'), '/');
        assert.equal((await app.database.all('SELECT completata FROM scadenze WHERE id = ?', [deadline.insertId]))[0].completata, 1);
        response = await app.request(`/attivita/${recall.insertId}/complete`, { _csrf: app.csrf, back: '/' });
        assert.equal(response.status, 302);
        assert.equal((await app.database.all('SELECT esito FROM attivita WHERE id = ?', [recall.insertId]))[0].esito, 'Fatto');
        assert.equal((await app.request('/scadenze/999/complete', { _csrf: app.csrf })).status, 404);
        assert.equal((await app.request(`/scadenze/${deadline.insertId}/complete`, { _csrf: 'sbagliato' })).status, 403);
    } finally { await app.close(); }
});
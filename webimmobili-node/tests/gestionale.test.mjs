import assert from 'node:assert/strict';
import { test } from 'node:test';
import { testApp } from './helpers.mjs';

test('scadenze, attivita, calendario e liste configurabili', async () => {
    const app = await testApp();
    try {
        const property = await app.database.run('INSERT INTO immobili (codice, titolo) VALUES (?, ?)', ['WEB-2026-001', 'Casa']);
        const client = await app.database.run('INSERT INTO clienti (nome) VALUES (?)', ['Maria']);
        let response = await app.request('/scadenze/save', { _csrf: app.csrf, immobile_id: String(property.insertId), tipo_scadenza: 'APE', data: '2026-12-01', priorita: 'Alta' });
        assert.equal(response.status, 302);
        const deadline = (await app.database.all('SELECT * FROM scadenze'))[0];
        response = await app.request('/scadenze?q=WEB-2026');
        assert.equal(response.status, 200);
        const deadlines = await response.text();
        assert.match(deadlines, /APE/);
        assert.match(deadlines, new RegExp(`<a href="/immobili/${property.insertId}"><strong>Casa</strong></a>`));
        assert.doesNotMatch(deadlines, /WEB-2026-001/);
        response = await app.request('/scadenze/save', { _csrf: app.csrf, id: String(deadline.id), immobile_id: String(property.insertId), tipo_scadenza: 'APE', data: '2026-12-02', completata: '1' });
        assert.equal(response.status, 302);
        assert.equal((await app.database.all('SELECT completata FROM scadenze WHERE id = ?', [deadline.id]))[0].completata, 1);
        response = await app.request('/attivita/save', { _csrf: app.csrf, immobile_id: String(property.insertId), cliente_id: String(client.insertId), data: '2026-12-03', tipo_attivita: 'Visita', prossimo_richiamo: '2026-12-08' });
        assert.equal(response.status, 302);
        const activity = (await app.database.all('SELECT * FROM attivita'))[0];
        response = await app.request('/attivita?mese=2026-12');
        const calendar = await response.text();
        assert.equal(response.status, 200);
        assert.match(calendar, /Visita/);
        assert.match(calendar, /↻ Visita/);
        response = await app.request('/attivita?vista=lista&q=Maria');
        const activities = await response.text();
        assert.match(activities, /Visita/);
        assert.match(activities, new RegExp(`<a href="/immobili/${property.insertId}">Casa</a>`));
        response = await app.request('/opzioni/save', { _csrf: app.csrf, categoria: 'STATO', valore: 'Nuovo stato', ordine: '20' });
        assert.equal(response.status, 302);
        const option = (await app.database.all('SELECT * FROM opzioni WHERE valore = ?', ['Nuovo stato']))[0];
        response = await app.request('/opzioni?categoria=STATO');
        assert.match(await response.text(), /<td class="num">0<\/td>/);
        response = await app.request('/opzioni/save', { _csrf: app.csrf, categoria: 'STATO', valore: 'Nuovo stato', ordine: '20' });
        assert.equal(response.status, 400);
        response = await app.request(`/opzioni/${option.id}/delete`, { _csrf: app.csrf });
        assert.equal(response.status, 302);
        response = await app.request(`/attivita/${activity.id}/delete`, { _csrf: app.csrf });
        assert.equal(response.status, 302);
        response = await app.request(`/scadenze/${deadline.id}/delete`, { _csrf: app.csrf });
        assert.equal(response.status, 302);
    } finally { await app.close(); }
});
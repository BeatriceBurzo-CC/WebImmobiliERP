import assert from 'node:assert/strict';
import { test } from 'node:test';
import { testApp } from './helpers.mjs';

test('immobili: proprietario, codice, scadenze e validazione', async () => {
    const app = await testApp();
    try {
        assert.equal((await app.request('/immobili/new')).status, 200);
        let response = await app.request('/immobili/save', { _csrf: app.csrf, titolo: 'Casa', scadenza_incarico: '2026-02-30' });
        assert.equal(response.status, 400);
        assert.equal((await app.database.all('SELECT id FROM immobili')).length, 0);
        response = await app.request('/immobili/save', { _csrf: app.csrf, titolo: 'Casa al mare', stato: 'In vendita', proprietario: 'Mario Rossi', tipo_cliente_nuovo: 'Persona', email: 'mario@example.test', scadenza_incarico: '2026-12-01', prezzo_richiesto: '120000.50' });
        assert.equal(response.status, 302);
        assert.equal(response.headers.get('location'), '/immobili');
        const id = Number((await app.database.all('SELECT id FROM immobili'))[0].id);
        const location = `/immobili/${id}`;
        const property = (await app.database.all('SELECT * FROM immobili WHERE id = ?', [id]))[0];
        assert.match(property.codice, /^WEB-\d{4}-001$/);
        assert.equal(property.stato_documenti, 'Mancanti');
        assert.equal((await app.database.all('SELECT nome FROM clienti WHERE id = ?', [property.cliente_id]))[0].nome, 'Mario');
        assert.equal((await app.database.all('SELECT data FROM scadenze WHERE immobile_id = ?', [id]))[0].data, '2026-12-01');
        await app.database.run('INSERT INTO clienti (nome) VALUES (?)', ['</script><script>alert(1)</script>']);
        const formHtml = await (await app.request('/immobili/new')).text();
        assert.doesNotMatch(formHtml, /<script>alert\(1\)<\/script>/);
        assert.match(await (await app.request(location)).text(), /Casa al mare/);
        assert.match(await (await app.request('/immobili?q=mare')).text(), /Casa al mare/);
        response = await app.request('/immobili/save', { _csrf: app.csrf, id: String(id), titolo: 'Casa aggiornata', cliente_id: String(property.cliente_id), scadenza_incarico: '2027-01-01' });
        assert.equal(response.status, 302);
        assert.equal((await app.database.all('SELECT data FROM scadenze WHERE immobile_id = ?', [id]))[0].data, '2027-01-01');
        response = await app.request(`/immobili/${id}/delete`, { _csrf: app.csrf });
        assert.equal(response.status, 302);
        assert.equal((await app.database.all('SELECT * FROM scadenze WHERE immobile_id = ?', [id])).length, 0);
    } finally { await app.close(); }
});

test('creazioni concorrenti mantengono codici immobili distinti su SQLite', async () => {
    const app = await testApp();
    try {
        const results = await Promise.all(Array.from({ length: 10 }, (_, index) => app.request('/immobili/save', { _csrf: app.csrf, titolo: `Casa ${index}` })));
        assert.ok(results.every(response => response.status === 302));
        const codes = (await app.database.all('SELECT codice FROM immobili')).map(row => row.codice);
        assert.equal(new Set(codes).size, 10);
    } finally { await app.close(); }
});

test('ripete una transazione MySQL annullata senza riutilizzare il cliente annullato', async () => {
    let attempts = 0;
    const app = await testApp(database => ({
        ...database,
        kind: 'mysql',
        transaction: work => database.transaction(async transaction => {
            const result = await work(transaction);
            if (++attempts === 1) throw Object.assign(new Error('deadlock simulato'), { code: 'ER_LOCK_DEADLOCK' });
            return result;
        }),
    }));
    try {
        const response = await app.request('/immobili/save', { _csrf: app.csrf, titolo: 'Casa', proprietario: 'Mario Rossi', tipo_cliente_nuovo: 'Persona', email: 'mario@example.test' });
        assert.equal(response.status, 302);
        assert.equal(attempts, 2);
        const clients = await app.database.all('SELECT id FROM clienti');
        const properties = await app.database.all('SELECT cliente_id FROM immobili');
        assert.equal(clients.length, 1);
        assert.equal(properties.length, 1);
        assert.equal(properties[0].cliente_id, clients[0].id);
    } finally { await app.close(); }
});

test('ripete un conflitto sul codice immobile, ma non altri duplicati', async () => {
    let attempts = 0;
    let conflict = 'property';
    const app = await testApp(database => ({
        ...database,
        kind: 'mysql',
        transaction: work => {
            attempts++;
            return database.transaction(transaction => work({
                ...transaction,
                run: (sql, params) => {
                    if ((conflict === 'property' && sql.startsWith('INSERT INTO immobili')) || (conflict === 'client' && sql.startsWith('INSERT INTO clienti'))) {
                        const message = conflict;
                        conflict = '';
                        throw Object.assign(new Error(`duplicato ${message}`), { code: 'ER_DUP_ENTRY' });
                    }
                    return transaction.run(sql, params);
                },
            }));
        },
    }));
    try {
        let response = await app.request('/immobili/save', { _csrf: app.csrf, titolo: 'Casa A', proprietario: 'Mario Rossi', tipo_cliente_nuovo: 'Persona' });
        assert.equal(response.status, 302);
        assert.equal(attempts, 2);
        assert.equal((await app.database.all('SELECT id FROM clienti')).length, 1);
        assert.equal((await app.database.all('SELECT id FROM immobili')).length, 1);
        conflict = 'client';
        attempts = 0;
        response = await app.request('/immobili/save', { _csrf: app.csrf, titolo: 'Casa B', proprietario: 'Altra Persona', tipo_cliente_nuovo: 'Persona' });
        assert.equal(response.status, 500);
        assert.equal(attempts, 1);
        assert.equal((await app.database.all('SELECT id FROM immobili')).length, 1);
    } finally { await app.close(); }
});
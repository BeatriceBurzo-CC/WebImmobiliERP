import assert from 'node:assert/strict';
import { test } from 'node:test';
import { testApp } from './helpers.mjs';

test('collegamenti PHP esistenti reindirizzano alle nuove pagine', async () => {
    const app = await testApp();
    try {
        let response = await app.request('/index.php?r=immobili.view&id=123');
        assert.equal(response.headers.get('location'), '/immobili/123');
        response = await app.request('/index.php?r=attivita.form&cliente_id=12');
        assert.equal(response.headers.get('location'), '/attivita/new?cliente_id=12');
        response = await app.request('/index.php?r=search&q=casa');
        assert.equal(response.headers.get('location'), '/search?q=casa');
        assert.equal((await app.request('/index.php?r=constructor')).status, 404);
    } finally { await app.close(); }
});
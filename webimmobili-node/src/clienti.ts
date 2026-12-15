import { Router } from 'express';
import type { Request, Response } from 'express';
import type { Database, SqlRow, SqlValue } from './database.ts';
import { TIPI_CLIENTE } from './constants.ts';
import { immobiliOptions, nominativoSql, paginate } from './lookups.ts';
import { resolveSort } from './sorting.ts';
import { collectInput, postParam } from './validation.ts';
import type { Rule } from './validation.ts';
import { clientsWithoutContact } from './controlli.ts';
import { flash, nominativo, options, renderError, today } from './view-helpers.ts';

const rules: Record<string, Rule> = {
    tipo_cliente: { label: 'Tipo cliente', required: true, options: TIPI_CLIENTE },
    nome: { label: 'Nome' }, cognome: { label: 'Cognome' }, ragione_sociale: { label: 'Ragione sociale' },
    codice_fiscale: { label: 'Codice fiscale' }, partita_iva: { label: 'Partita IVA' },
    email: { label: 'Email', type: 'email' }, telefono: { label: 'Telefono' }, telefono_secondario: { label: 'Telefono secondario' },
    indirizzo: { label: 'Indirizzo' }, citta: { label: 'Città' }, cap: { label: 'CAP' }, note: { label: 'Note', type: 'text' },
};

function idValue(value: unknown): number | null {
    if (typeof value !== 'string' || !/^[1-9]\d{0,8}$/.test(value)) return null;
    return Number(value);
}

async function findClient(database: Database, id: number | null) {
    return id ? (await database.all('SELECT * FROM clienti WHERE id = ?', [id]))[0] : undefined;
}

export function clientiRouter(database: Database) {
    const router = Router();

    router.get('/', async (request, response) => {
        const query = typeof request.query.q === 'string' ? request.query.q.trim().slice(0, 255) : '';
        const tipo = request.query.tipo_cliente === 'Persona' || request.query.tipo_cliente === 'Azienda' ? request.query.tipo_cliente : '';
        const where = ['1 = 1'];
        const params: SqlValue[] = [];
        if (query) {
            where.push('(c.nome LIKE ? OR c.cognome LIKE ? OR c.ragione_sociale LIKE ? OR c.telefono LIKE ? OR c.email LIKE ?)');
            params.push(...Array.from({ length: 5 }, () => `%${query}%`));
        }
        if (tipo) { where.push('c.tipo_cliente = ?'); params.push(tipo); }
        const senzaContatto = request.query.controllo === 'senza_contatto';
        if (senzaContatto) { const check = clientsWithoutContact(today()); where.push(check.sql); params.push(...check.params); }
        const sort = resolveSort(request.query, { nominativo: nominativoSql('c'), updated_at: 'c.updated_at' }, 'updated_at', 'desc');
        const result = await paginate(database, `FROM clienti c WHERE ${where.join(' AND ')}`, params,
            'c.*, (SELECT COUNT(*) FROM immobili i WHERE i.cliente_id = c.id) AS immobili_count, (SELECT COUNT(*) FROM attivita a WHERE a.cliente_id = c.id) AS attivita_count',
            `${sort.order}, c.id DESC`, request.query.page);
        response.render('layout', { title: 'Clienti', page: 'clienti/index', result, sort, query: request.query, q: query, tipo, senzaContatto, tipi: options(TIPI_CLIENTE) });
    });

    async function form(response: Response, client: SqlRow, errors: Record<string, string> = {}, selected?: number[]) {
        const id = client.id ? Number(client.id) : null;
        const linked = id ? await database.all('SELECT * FROM immobili WHERE cliente_id = ? ORDER BY codice', [id]) : [];
        const activities = id ? await database.all('SELECT a.*, i.codice FROM attivita a LEFT JOIN immobili i ON i.id = a.immobile_id WHERE a.cliente_id = ? ORDER BY a.data DESC, a.id DESC', [id]) : [];
        response.render('layout', {
            title: id ? `Modifica cliente: ${nominativo(client)}` : 'Nuovo cliente', page: 'clienti/form', client, isEdit: id !== null, errors,
            immobiliIds: selected ?? linked.map(property => Number(property.id)), immobiliOptions: await immobiliOptions(database), immobiliCollegati: linked, attivitaCollegate: activities, tipi: options(TIPI_CLIENTE),
        });
    }

    router.get('/new', async (_request, response) => form(response, { tipo_cliente: 'Persona' }));
    router.get('/:id/edit', async (request, response) => {
        const client = await findClient(database, idValue(request.params.id));
        if (!client) { renderError(response, 404, 'Cliente non trovato.'); return; }
        await form(response, client);
    });
    router.get('/:id', async (request, response) => {
        const id = idValue(request.params.id);
        const client = await findClient(database, id);
        if (!client || !id) { renderError(response, 404, 'Cliente non trovato.'); return; }
        response.render('layout', {
            title: nominativo(client), page: 'clienti/view', client,
            immobiliCollegati: await database.all('SELECT * FROM immobili WHERE cliente_id = ? ORDER BY codice', [id]),
            attivitaCollegate: await database.all('SELECT a.*, i.codice, i.titolo AS immobile_titolo FROM attivita a LEFT JOIN immobili i ON i.id = a.immobile_id WHERE a.cliente_id = ? ORDER BY a.data DESC, a.id DESC', [id]),
        });
    });
    router.post('/save', async (request: Request, response: Response) => {
        const rawId = postParam(request.body, 'id');
        const id = rawId ? idValue(rawId) : null;
        if (rawId && !id) { renderError(response, 400, 'Identificativo non valido.'); return; }
        const existing = id ? await findClient(database, id) : undefined;
        if (id && !existing) { renderError(response, 404, 'Cliente non trovato.'); return; }
        const { data, errors } = collectInput(request.body, rules);
        const rawIds: unknown[] = [request.body['immobili_ids[]'], request.body.immobili_ids].flatMap(value => value === undefined ? [] : Array.isArray(value) ? value : [value]);
        const parsedIds = rawIds.filter((value): value is string => typeof value === 'string' && /^\d+$/.test(value)).map(Number);
        const selected = [...new Set(parsedIds)];
        if (data.tipo_cliente === 'Azienda') { data.nome = null; data.cognome = null; }
        else { data.ragione_sociale = null; data.partita_iva = null; }
        if (selected.length > 500) errors.immobili_ids = 'Troppi immobili selezionati.';
        else if (selected.length) {
            const found = await database.all(`SELECT id FROM immobili WHERE id IN (${selected.map(() => '?').join(',')})`, selected);
            if (found.length !== selected.length) errors.immobili_ids = 'Uno o più immobili selezionati non esistono.';
        }
        if (Object.keys(errors).length) {
            flash(request, 'error', 'Correggi gli errori evidenziati.');
            response.status(400);
            await form(response, { ...existing, ...data, id }, errors, selected);
            return;
        }
        const fields = Object.keys(data);
        const clientId = await database.transaction(async transaction => {
            let savedId = id;
            if (savedId) {
                await transaction.run(`UPDATE clienti SET ${fields.map(field => `${field} = ?`).join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [...fields.map(field => data[field] ?? null), savedId]);
            } else {
                savedId = (await transaction.run(`INSERT INTO clienti (${fields.join(', ')}) VALUES (${fields.map(() => '?').join(', ')})`, fields.map(field => data[field] ?? null))).insertId;
            }
            await transaction.run('UPDATE immobili SET cliente_id = NULL WHERE cliente_id = ?', [savedId]);
            if (selected.length) await transaction.run(`UPDATE immobili SET cliente_id = ? WHERE id IN (${selected.map(() => '?').join(',')})`, [savedId, ...selected]);
            return savedId;
        });
        flash(request, 'success', existing ? 'Cliente salvato.' : 'Cliente creato.');
        response.redirect(`/clienti/${clientId}`);
    });
    router.post('/:id/delete', async (request, response) => {
        const id = idValue(request.params.id);
        if (!await findClient(database, id) || !id) { renderError(response, 404, 'Cliente non trovato.'); return; }
        await database.run('DELETE FROM clienti WHERE id = ?', [id]);
        flash(request, 'success', 'Cliente eliminato.');
        response.redirect('/clienti');
    });
    return router;
}

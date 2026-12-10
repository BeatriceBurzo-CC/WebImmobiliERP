import { Router } from 'express';
import type { Request, Response } from 'express';
import type { Database, SqlValue } from './database.ts';
import { queryLink, resolveSort } from './sorting.ts';

const fields = ['tipo_cliente', 'nome', 'cognome', 'ragione_sociale', 'codice_fiscale', 'partita_iva', 'email', 'telefono', 'telefono_secondario', 'indirizzo', 'citta', 'cap', 'note'] as const;
type ClientData = Record<(typeof fields)[number], string | null>;

function clientName(row: Record<string, unknown>): string {
    return row.tipo_cliente === 'Azienda' ? String(row.ragione_sociale || 'Azienda senza nome') : `${row.nome || ''} ${row.cognome || ''}`.trim() || 'Cliente senza nome';
}

function idValue(value: unknown): number | null {
    if (typeof value !== 'string' || !/^[1-9]\d{0,8}$/.test(value)) return null;
    return Number(value);
}

async function findClient(database: Database, id: number | null) {
    return id ? (await database.all('SELECT * FROM clienti WHERE id = ?', [id]))[0] : undefined;
}

export function clientiRouter(database: Database) {
    const router = Router();
    router.use((_request, response, next) => { response.locals.clientName = clientName; next(); });

    router.get('/', async (request, response) => {
        const query = typeof request.query.q === 'string' ? request.query.q.trim().slice(0, 255) : '';
        const tipo = request.query.tipo_cliente === 'Persona' || request.query.tipo_cliente === 'Azienda' ? request.query.tipo_cliente : '';
        const where: string[] = [];
        const params: SqlValue[] = [];
        if (query) {
            where.push('(c.nome LIKE ? OR c.cognome LIKE ? OR c.ragione_sociale LIKE ? OR c.telefono LIKE ? OR c.email LIKE ?)');
            params.push(...Array(5).fill(`%${query}%`));
        }
        if (tipo) { where.push('c.tipo_cliente = ?'); params.push(tipo); }
        const condition = where.length ? `WHERE ${where.join(' AND ')}` : '';
        const page = Math.max(1, Math.min(100000, Number(request.query.page) || 1));
        const count = Number((await database.all(`SELECT COUNT(*) AS totale FROM clienti c ${condition}`, params))[0]?.totale ?? 0);
        const currentPage = Math.min(Math.floor(page), Math.max(1, Math.ceil(count / 25)));
        const sort = resolveSort(request.query, { nominativo: "COALESCE(c.ragione_sociale, c.cognome, c.nome, '')", updated_at: 'c.updated_at' }, 'updated_at', 'desc');
        const rows = await database.all(`SELECT c.*, (SELECT COUNT(*) FROM immobili i WHERE i.cliente_id = c.id) AS immobili_count, (SELECT COUNT(*) FROM attivita a WHERE a.cliente_id = c.id) AS attivita_count FROM clienti c ${condition} ORDER BY ${sort.order}, c.id DESC LIMIT 25 OFFSET ${25 * (currentPage - 1)}`, params);
        response.render('layout', { title: 'Clienti', page: 'clienti/index', rows, query, tipo, currentPage, pages: Math.ceil(count / 25), sort, filters: request.query, queryLink });
    });

    async function form(response: Response, client: Record<string, unknown>, errors: string[] = [], selected?: number[]) {
        const properties = await database.all('SELECT id, codice, titolo, cliente_id FROM immobili ORDER BY codice');
        const selectedIds = selected ?? properties.filter(property => property.cliente_id === client.id).map(property => Number(property.id));
        response.render('layout', { title: client.id ? 'Modifica cliente' : 'Nuovo cliente', page: 'clienti/form', client, errors, properties, selectedIds });
    }

    router.get('/new', async (_request, response) => form(response, { tipo_cliente: 'Persona' }));
    router.get('/:id/edit', async (request, response) => {
        const client = await findClient(database, idValue(request.params.id));
        if (!client) { response.status(404).send('Cliente non trovato.'); return; }
        await form(response, client);
    });
    router.get('/:id', async (request, response) => {
        const id = idValue(request.params.id);
        const client = await findClient(database, id);
        if (!client || !id) { response.status(404).send('Cliente non trovato.'); return; }
        const properties = await database.all('SELECT * FROM immobili WHERE cliente_id = ? ORDER BY codice', [id]);
        const activities = await database.all('SELECT a.*, i.titolo AS immobile_titolo FROM attivita a LEFT JOIN immobili i ON i.id = a.immobile_id WHERE a.cliente_id = ? ORDER BY a.data DESC, a.id DESC', [id]);
        response.render('layout', { title: clientName(client), page: 'clienti/view', client, properties, activities });
    });
    router.post('/save', async (request: Request, response: Response) => {
        const id = request.body.id ? idValue(request.body.id) : null;
        if (request.body.id && !id) { response.status(400).send('Identificativo non valido.'); return; }
        const existing = id ? await findClient(database, id) : undefined;
        if (id && !existing) { response.status(404).send('Cliente non trovato.'); return; }
        const data = Object.fromEntries(fields.map(field => [field, typeof request.body[field] === 'string' ? request.body[field].trim() || null : null])) as ClientData;
        const errors: string[] = [];
        if (data.tipo_cliente !== 'Persona' && data.tipo_cliente !== 'Azienda') errors.push('Seleziona un tipo di cliente valido.');
        for (const field of fields) if (data[field] && data[field]!.length > (field === 'note' ? 65535 : 255)) errors.push(`Il campo ${field} e troppo lungo.`);
        if (data.email && (!data.email.includes('@') || /\s/.test(data.email))) errors.push('Indirizzo email non valido.');
        if (data.tipo_cliente === 'Azienda') { data.nome = null; data.cognome = null; }
        else { data.ragione_sociale = null; data.partita_iva = null; }
        const rawIds: unknown[] = request.body.immobili_ids === undefined ? [] : Array.isArray(request.body.immobili_ids) ? request.body.immobili_ids : [request.body.immobili_ids];
        const parsedIds = rawIds.map(idValue);
        if (parsedIds.some(value => value === null)) errors.push('Selezione immobili non valida.');
        const selected = [...new Set(parsedIds.filter((value): value is number => value !== null))];
        if (selected.length > 500) errors.push('Troppi immobili selezionati.');
        if (selected.length && selected.length <= 500) {
            const found = await database.all(`SELECT id FROM immobili WHERE id IN (${selected.map(() => '?').join(',')})`, selected);
            if (found.length !== selected.length) errors.push('Uno o piu immobili selezionati non esistono.');
        }
        if (errors.length) { response.status(400); await form(response, { ...data, id }, errors, selected); return; }
        const clientId = await database.transaction(async transaction => {
            let savedId = id;
            if (savedId) {
                await transaction.run(`UPDATE clienti SET ${fields.map(field => `${field} = ?`).join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [...fields.map(field => data[field]), savedId]);
            } else {
                savedId = (await transaction.run(`INSERT INTO clienti (${fields.join(', ')}) VALUES (${fields.map(() => '?').join(', ')})`, fields.map(field => data[field]))).insertId;
            }
            await transaction.run('UPDATE immobili SET cliente_id = NULL WHERE cliente_id = ?', [savedId]);
            if (selected.length) await transaction.run(`UPDATE immobili SET cliente_id = ? WHERE id IN (${selected.map(() => '?').join(',')})`, [savedId, ...selected]);
            return savedId;
        });
        response.redirect(`/clienti/${clientId}`);
    });
    router.post('/:id/delete', async (request, response) => {
        const id = idValue(request.params.id);
        if (!await findClient(database, id) || !id) { response.status(404).send('Cliente non trovato.'); return; }
        await database.run('DELETE FROM clienti WHERE id = ?', [id]);
        response.redirect('/clienti');
    });
    return router;
}
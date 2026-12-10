import { Router } from 'express';
import type { Request, Response } from 'express';
import { CATEGORIE_OPZIONI } from './constants.ts';
import type { Database, SqlRow, SqlValue } from './database.ts';
import { paginate } from './lookups.ts';
import { resolveSort } from './sorting.ts';
import { collectInput, postParam } from './validation.ts';
import { flash, renderError } from './view-helpers.ts';
import type { Option } from './view-helpers.ts';

function idValue(value: unknown): number | null {
    return typeof value === 'string' && /^[1-9]\d{0,8}$/.test(value) ? Number(value) : null;
}

function param(request: Request, key: string): string {
    const value = request.query[key];
    return typeof value === 'string' ? value.trim() : '';
}

const categorie: Option[] = Object.entries(CATEGORIE_OPZIONI);

export function opzioniRouter(database: Database) {
    const router = Router();
    const find = async (id: number | null): Promise<SqlRow | undefined> => id ? (await database.all('SELECT * FROM opzioni WHERE id = ?', [id]))[0] : undefined;

    async function form(response: Response, record: SqlRow, errors: Record<string, string> = {}) {
        const isEdit = Boolean(record.id);
        response.render('layout', { title: isEdit ? 'Modifica opzione' : 'Nuova opzione', page: 'opzioni/form', opzione: record, isEdit, errors, categorie });
    }

    router.get('/', async (request, response) => {
        const where = ['1 = 1'];
        const params: SqlValue[] = [];
        const q = param(request, 'q').slice(0, 255);
        if (q) { where.push('(categoria LIKE ? OR valore LIKE ?)'); params.push(`%${q}%`, `%${q}%`); }
        const categoria = param(request, 'categoria');
        if (categoria && Object.hasOwn(CATEGORIE_OPZIONI, categoria)) { where.push('categoria = ?'); params.push(categoria); }
        const sort = resolveSort(request.query, { categoria: 'categoria', ordine: 'ordine' }, 'categoria', 'asc');
        const result = await paginate(database, `FROM opzioni WHERE ${where.join(' AND ')}`, params, '*', `${sort.order}, ordine, valore`, request.query.page);
        response.render('layout', { title: 'Liste (Impostazioni)', page: 'opzioni/index', result, sort, query: request.query, q, categoria, categorie });
    });
    router.get('/new', async (request, response) => form(response, { categoria: param(request, 'categoria') || null, ordine: 0 }));
    router.get('/:id/edit', async (request, response) => {
        const record = await find(idValue(request.params.id));
        if (!record) { renderError(response, 404, 'Opzione non trovata.'); return; }
        await form(response, record);
    });
    router.post('/save', async (request, response) => {
        const rawId = postParam(request.body, 'id');
        const id = rawId ? idValue(rawId) : null;
        if (rawId && !id) { renderError(response, 400, 'Identificativo non valido.'); return; }
        const existing = id ? await find(id) : undefined;
        if (id && !existing) { renderError(response, 404, 'Opzione non trovata.'); return; }
        const { data, errors } = collectInput(request.body, {
            categoria: { label: 'Categoria', required: true, options: Object.keys(CATEGORIE_OPZIONI) },
            valore: { label: 'Valore', required: true },
            ordine: { label: 'Ordine', type: 'int', required: true },
        });
        if (!Object.keys(errors).length && (await database.all('SELECT id FROM opzioni WHERE categoria = ? AND valore = ? AND id <> ?', [data.categoria ?? null, data.valore ?? null, id ?? 0])).length) errors.valore = 'Questo valore esiste già per la categoria selezionata.';
        if (Object.keys(errors).length) {
            flash(request, 'error', 'Correggi gli errori evidenziati.');
            response.status(400);
            await form(response, { ...existing, ...data, id }, errors);
            return;
        }
        if (existing) await database.run('UPDATE opzioni SET categoria = ?, valore = ?, ordine = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [data.categoria ?? null, data.valore ?? null, data.ordine ?? null, id!]);
        else await database.run('INSERT INTO opzioni (categoria, valore, ordine) VALUES (?, ?, ?)', [data.categoria ?? null, data.valore ?? null, data.ordine ?? null]);
        flash(request, 'success', 'Opzione salvata.');
        response.redirect('/opzioni');
    });
    router.post('/:id/delete', async (request, response) => {
        const id = idValue(request.params.id);
        if (!await find(id) || !id) { renderError(response, 404, 'Opzione non trovata.'); return; }
        await database.run('DELETE FROM opzioni WHERE id = ?', [id]);
        flash(request, 'success', 'Opzione eliminata.');
        response.redirect('/opzioni');
    });
    return router;
}

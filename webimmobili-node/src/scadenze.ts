import { Router } from 'express';
import type { Request, Response } from 'express';
import type { Database, SqlRow, SqlValue } from './database.ts';
import { immobiliOptions, opzioni, paginate } from './lookups.ts';
import { resolveSort } from './sorting.ts';
import { collectInput, isValidDate, postParam } from './validation.ts';
import type { Rule } from './validation.ts';
import { backParam, flash, options, renderError } from './view-helpers.ts';

function idValue(value: unknown): number | null {
    return typeof value === 'string' && /^[1-9]\d{0,8}$/.test(value) ? Number(value) : null;
}

function param(request: Request, key: string): string {
    const value = request.query[key];
    return typeof value === 'string' ? value.trim() : '';
}

export function scadenzeRouter(database: Database) {
    const router = Router();
    const find = async (id: number | null): Promise<SqlRow | undefined> => id ? (await database.all('SELECT * FROM scadenze WHERE id = ?', [id]))[0] : undefined;

    async function form(request: Request, response: Response, record: SqlRow, errors: Record<string, string> = {}) {
        const isEdit = Boolean(record.id);
        response.render('layout', {
            title: isEdit ? 'Modifica scadenza' : 'Nuova scadenza', page: 'scadenze/form', scadenza: record, isEdit, errors, back: backParam(request.body?.back ?? request.query.back),
            immobiliOptions: await immobiliOptions(database), tipi: options(await opzioni(database, 'TIPO_SCADENZA')), priorita: options(await opzioni(database, 'PRIORITA')),
        });
    }

    router.get('/', async (request, response) => {
        const where = ['1 = 1'];
        const params: SqlValue[] = [];
        const q = param(request, 'q').slice(0, 255);
        if (q) { where.push('(i.codice LIKE ? OR i.titolo LIKE ? OR s.tipo_scadenza LIKE ? OR s.responsabile LIKE ?)'); params.push(...Array.from({ length: 4 }, () => `%${q}%`)); }
        const completata = param(request, 'completata');
        if (completata === '0' || completata === '1') { where.push('s.completata = ?'); params.push(Number(completata)); }
        const current: Record<string, string> = { completata };
        for (const filter of ['tipo_scadenza', 'priorita']) {
            current[filter] = param(request, filter);
            if (current[filter]) { where.push(`s.${filter} = ?`); params.push(current[filter]); }
        }
        const sort = resolveSort(request.query, { immobile: 'i.titolo', data: 's.data' }, 'data', 'asc');
        const fino = param(request, 'fino');
        if (fino && isValidDate(fino)) { where.push('s.data <= ?'); params.push(fino); }
        const result = await paginate(database, `FROM scadenze s JOIN immobili i ON i.id = s.immobile_id WHERE ${where.join(' AND ')}`, params, 's.*, i.codice, i.titolo', `${sort.order}, s.id`, request.query.page);
        response.render('layout', {
            title: 'Scadenze', page: 'scadenze/index', result, sort, query: request.query, q, current, currentUrl: request.originalUrl,
            tipi: options(await opzioni(database, 'TIPO_SCADENZA')), priorita: options(await opzioni(database, 'PRIORITA')),
        });
    });
    router.get('/new', async (request, response) => form(request, response, { immobile_id: idValue(request.query.immobile_id), completata: 0 }));
    router.get('/:id/edit', async (request, response) => {
        const record = await find(idValue(request.params.id));
        if (!record) { renderError(response, 404, 'Scadenza non trovata.'); return; }
        await form(request, response, record);
    });
    router.post('/save', async (request, response) => {
        const rawId = postParam(request.body, 'id');
        const id = rawId ? idValue(rawId) : null;
        if (rawId && !id) { renderError(response, 400, 'Identificativo non valido.'); return; }
        const existing = id ? await find(id) : undefined;
        if (id && !existing) { renderError(response, 404, 'Scadenza non trovata.'); return; }
        const rules: Record<string, Rule> = {
            immobile_id: { label: 'Immobile', type: 'int', required: true },
            tipo_scadenza: { label: 'Tipo scadenza', required: true, options: await opzioni(database, 'TIPO_SCADENZA') },
            data: { label: 'Data', type: 'date', required: true },
            priorita: { label: 'Priorità', options: await opzioni(database, 'PRIORITA') },
            completata: { label: 'Completata', type: 'bool' },
            responsabile: { label: 'Responsabile / riferimento' },
            note: { label: 'Note', type: 'text' },
        };
        const { data, errors } = collectInput(request.body, rules);
        if (!errors.immobile_id && !(await database.all('SELECT id FROM immobili WHERE id = ?', [data.immobile_id ?? null])).length) errors.immobile_id = "L'immobile selezionato non esiste.";
        if (Object.keys(errors).length) {
            flash(request, 'error', 'Correggi gli errori evidenziati.');
            response.status(400);
            await form(request, response, { ...existing, ...data, id }, errors);
            return;
        }
        const columns = Object.keys(data);
        if (existing) await database.run(`UPDATE scadenze SET ${columns.map(column => `${column} = ?`).join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [...columns.map(column => data[column] ?? null), id!]);
        else await database.run(`INSERT INTO scadenze (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`, columns.map(column => data[column] ?? null));
        flash(request, 'success', 'Scadenza salvata.');
        response.redirect(backParam(postParam(request.body, 'back')) ?? '/scadenze');
    });
    router.post('/:id/complete', async (request, response) => {
        const id = idValue(request.params.id);
        if (!await find(id) || !id) { renderError(response, 404, 'Scadenza non trovata.'); return; }
        await database.run('UPDATE scadenze SET completata = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [id]);
        flash(request, 'success', 'Scadenza completata.');
        response.redirect(backParam(postParam(request.body, 'back')) ?? '/scadenze');
    });
    router.post('/:id/delete', async (request, response) => {
        const id = idValue(request.params.id);
        if (!await find(id) || !id) { renderError(response, 404, 'Scadenza non trovata.'); return; }
        await database.run('DELETE FROM scadenze WHERE id = ?', [id]);
        flash(request, 'success', 'Scadenza eliminata.');
        response.redirect(backParam(postParam(request.body, 'back')) ?? '/scadenze');
    });
    return router;
}

import { Router } from 'express';
import type { Request, Response } from 'express';
import type { Database, SqlRow, SqlValue } from './database.ts';
import { clientiOptions, immobiliOptions, nominativoSql, opzioni, paginate } from './lookups.ts';
import { resolveSort } from './sorting.ts';
import { collectInput, isValidDate, postParam } from './validation.ts';
import type { Rule } from './validation.ts';
import { addDays, backParam, flash, options, renderError, today } from './view-helpers.ts';
import { OPEN_RECALL } from './controlli.ts';

const SELECT = 'a.*, i.codice, i.titolo AS immobile_titolo, c.tipo_cliente, c.nome, c.cognome, c.ragione_sociale';
const FROM = 'FROM attivita a LEFT JOIN immobili i ON i.id = a.immobile_id LEFT JOIN clienti c ON c.id = a.cliente_id';

function idValue(value: unknown): number | null {
    return typeof value === 'string' && /^[1-9]\d{0,8}$/.test(value) ? Number(value) : null;
}

function param(request: Request, key: string): string {
    const value = request.query[key];
    return typeof value === 'string' ? value.trim() : '';
}

// Giorno della settimana ISO: 1 = lunedi ... 7 = domenica.
function isoWeekday(date: string): number {
    return new Date(`${date}T00:00:00Z`).getUTCDay() || 7;
}

function lastDayOfMonth(first: string): string {
    const value = new Date(`${first}T00:00:00Z`);
    value.setUTCMonth(value.getUTCMonth() + 1, 0);
    return value.toISOString().slice(0, 10);
}

function shiftMonth(first: string, months: number): string {
    const value = new Date(`${first}T00:00:00Z`);
    value.setUTCMonth(value.getUTCMonth() + months, 1);
    return value.toISOString().slice(0, 7);
}

export function attivitaRouter(database: Database) {
    const router = Router();
    const find = async (id: number | null): Promise<SqlRow | undefined> => id ? (await database.all('SELECT * FROM attivita WHERE id = ?', [id]))[0] : undefined;

    async function lists() {
        return { tipi: options(await opzioni(database, 'TIPO_ATTIVITA')), esiti: options(await opzioni(database, 'ESITO')) };
    }

    async function form(request: Request, response: Response, record: SqlRow, errors: Record<string, string> = {}) {
        const isEdit = Boolean(record.id);
        response.render('layout', {
            title: isEdit ? 'Modifica attività' : 'Nuova attività', page: 'attivita/form', attivita: record, isEdit, errors, back: backParam(request.body?.back ?? request.query.back),
            immobiliOptions: await immobiliOptions(database), clientiOptions: await clientiOptions(database), ...await lists(),
        });
    }

    router.get('/', async (request, response) => {
        const where = ['1 = 1'];
        const params: SqlValue[] = [];
        const q = param(request, 'q').slice(0, 255);
        if (q) { where.push(`(i.codice LIKE ? OR i.titolo LIKE ? OR a.tipo_attivita LIKE ? OR a.cliente_contatto LIKE ? OR a.telefono LIKE ? OR ${nominativoSql('c')} LIKE ?)`); params.push(...Array.from({ length: 6 }, () => `%${q}%`)); }
        const current: Record<string, string> = {};
        for (const filter of ['tipo_attivita', 'esito']) {
            current[filter] = param(request, filter);
            if (current[filter]) { where.push(`a.${filter} = ?`); params.push(current[filter]); }
        }
        const vista = param(request, 'vista') === 'lista' ? 'lista' : 'calendario';
        const requestedRecall = param(request, 'richiamo_fino');
        const richiamoFino = requestedRecall && isValidDate(requestedRecall) ? requestedRecall : '';
        if (richiamoFino) { where.push(`${OPEN_RECALL} AND a.prossimo_richiamo <= ?`); params.push(richiamoFino); }
        const filtri = Object.fromEntries(Object.entries({ q, tipo_attivita: current.tipo_attivita, esito: current.esito, richiamo_fino: richiamoFino }).filter(([, value]) => value));
        const base = { title: 'Attività', q, current, richiamoFino, vista, filtri, query: request.query, currentUrl: request.originalUrl, mese: param(request, 'mese'), ...await lists() };

        if (vista === 'lista') {
            const sortQuery = richiamoFino && !request.query.sort ? { ...request.query, sort: 'prossimo_richiamo', dir: 'asc' } : request.query;
            const sort = resolveSort(sortQuery, { data: 'a.data', immobile: 'i.titolo', prossimo_richiamo: 'a.prossimo_richiamo' }, 'data', 'desc');
            const result = await paginate(database, `${FROM} WHERE ${where.join(' AND ')}`, params, SELECT, `${sort.order}, a.id DESC`, request.query.page);
            response.render('layout', { ...base, page: 'attivita/index', result, sort, today: today() });
            return;
        }

        const requested = param(request, 'mese');
        const first = requested && isValidDate(`${requested}-01`) ? `${requested}-01` : `${today().slice(0, 7)}-01`;
        const last = lastDayOfMonth(first);
        const gridStart = addDays(first, -(isoWeekday(first) - 1));
        const gridEnd = addDays(last, 7 - isoWeekday(last));
        const rows = await database.all(`SELECT ${SELECT} ${FROM} WHERE ${[...where, '((a.data BETWEEN ? AND ?) OR (a.prossimo_richiamo BETWEEN ? AND ?))'].join(' AND ')} ORDER BY a.id`, [...params, gridStart, gridEnd, gridStart, gridEnd]);
        const days: Record<string, { fatte: SqlRow[]; richiami: SqlRow[] }> = {};
        const bucket = (date: string) => (days[date] ??= { fatte: [], richiami: [] });
        for (const row of rows) {
            const date = String(row.data);
            if (date >= gridStart && date <= gridEnd) bucket(date).fatte.push(row);
            const recall = row.prossimo_richiamo === null || row.prossimo_richiamo === undefined ? null : String(row.prossimo_richiamo);
            if (recall !== null && recall >= gridStart && recall <= gridEnd) bucket(recall).richiami.push(row);
        }
        let giorno = param(request, 'giorno');
        if (!giorno || !isValidDate(giorno) || giorno < gridStart || giorno > gridEnd) giorno = today() >= first && today() <= last ? today() : first;
        response.render('layout', {
            ...base, page: 'attivita/calendario', first, last, gridStart, gridEnd, days, giorno, previousMonth: shiftMonth(first, -1), nextMonth: shiftMonth(first, 1), today: today(), weekday: isoWeekday,
        });
    });
    router.get('/new', async (request, response) => {
        const date = param(request, 'data');
        await form(request, response, { immobile_id: idValue(request.query.immobile_id), cliente_id: idValue(request.query.cliente_id), data: date && isValidDate(date) ? date : today() });
    });
    router.get('/:id/edit', async (request, response) => {
        const record = await find(idValue(request.params.id));
        if (!record) { renderError(response, 404, 'Attività non trovata.'); return; }
        await form(request, response, record);
    });
    router.post('/save', async (request, response) => {
        const rawId = postParam(request.body, 'id');
        const id = rawId ? idValue(rawId) : null;
        if (rawId && !id) { renderError(response, 400, 'Identificativo non valido.'); return; }
        const existing = id ? await find(id) : undefined;
        if (id && !existing) { renderError(response, 404, 'Attività non trovata.'); return; }
        const rules: Record<string, Rule> = {
            immobile_id: { label: 'Immobile', type: 'int' }, cliente_id: { label: 'Cliente', type: 'int' },
            data: { label: 'Data', type: 'date', required: true },
            tipo_attivita: { label: 'Tipo attività', required: true, options: await opzioni(database, 'TIPO_ATTIVITA') },
            cliente_contatto: { label: 'Cliente / contatto' }, telefono: { label: 'Telefono' },
            esito: { label: 'Esito', options: await opzioni(database, 'ESITO') },
            prossimo_richiamo: { label: 'Prossimo richiamo', type: 'date' }, note: { label: 'Note', type: 'text' },
        };
        const { data, errors } = collectInput(request.body, rules);
        if (data.immobile_id !== null && !errors.immobile_id && !(await database.all('SELECT id FROM immobili WHERE id = ?', [data.immobile_id ?? null])).length) errors.immobile_id = "L'immobile selezionato non esiste.";
        if (data.cliente_id !== null && !errors.cliente_id && !(await database.all('SELECT id FROM clienti WHERE id = ?', [data.cliente_id ?? null])).length) errors.cliente_id = 'Il cliente selezionato non esiste.';
        if (Object.keys(errors).length) {
            flash(request, 'error', 'Correggi gli errori evidenziati.');
            response.status(400);
            await form(request, response, { ...existing, ...data, id }, errors);
            return;
        }
        const columns = Object.keys(data);
        if (existing) await database.run(`UPDATE attivita SET ${columns.map(column => `${column} = ?`).join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [...columns.map(column => data[column] ?? null), id!]);
        else await database.run(`INSERT INTO attivita (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`, columns.map(column => data[column] ?? null));
        flash(request, 'success', 'Attività salvata.');
        response.redirect(backParam(postParam(request.body, 'back')) ?? '/attivita');
    });
    router.post('/:id/complete', async (request, response) => {
        const id = idValue(request.params.id);
        if (!await find(id) || !id) { renderError(response, 404, 'Attività non trovata.'); return; }
        await database.run("UPDATE attivita SET esito = 'Fatto', updated_at = CURRENT_TIMESTAMP WHERE id = ?", [id]);
        flash(request, 'success', 'Richiamo segnato come fatto.');
        response.redirect(backParam(postParam(request.body, 'back')) ?? '/attivita');
    });
    router.post('/:id/delete', async (request, response) => {
        const id = idValue(request.params.id);
        if (!await find(id) || !id) { renderError(response, 404, 'Attività non trovata.'); return; }
        await database.run('DELETE FROM attivita WHERE id = ?', [id]);
        flash(request, 'success', 'Attività eliminata.');
        response.redirect(backParam(postParam(request.body, 'back')) ?? '/attivita');
    });
    return router;
}

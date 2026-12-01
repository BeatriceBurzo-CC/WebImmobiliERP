import { Router } from 'express';
import type { Response } from 'express';
import type { Database, SqlRow, SqlValue } from './database.ts';
import { queryLink, resolveSort } from './sorting.ts';

type Section = 'scadenze' | 'attivita' | 'opzioni';
type Field = { name: string; label: string; type: 'text' | 'date' | 'option' | 'property' | 'client' | 'bool' | 'number' | 'textarea' | 'category'; required?: boolean; category?: string };
const categories: Record<string, string> = { STATO: 'Stato', TIPOLOGIA: 'Tipologia', CONTRATTO: 'Contratto', DOCUMENTI: 'Documenti', PRIORITA: 'Priorità', TIPO_SCADENZA: 'Tipo scadenza', TIPO_ATTIVITA: 'Tipo attività', ESITO: 'Esito', ASCENSORE: 'Ascensore', BOX_POSTO_AUTO: 'Box / Posto auto', CLASSE_ENERGETICA: 'Classe energetica' };
const sections: Record<Section, { title: string; fields: Field[]; order: string }> = {
    scadenze: { title: 'Scadenze', order: 'data ASC, id ASC', fields: [
        { name: 'immobile_id', label: 'Immobile', type: 'property', required: true }, { name: 'tipo_scadenza', label: 'Tipo scadenza', type: 'option', category: 'TIPO_SCADENZA', required: true },
        { name: 'data', label: 'Data', type: 'date', required: true }, { name: 'priorita', label: 'Priorità', type: 'option', category: 'PRIORITA' },
        { name: 'completata', label: 'Completata', type: 'bool' }, { name: 'responsabile', label: 'Responsabile', type: 'text' }, { name: 'note', label: 'Note', type: 'textarea' },
    ] },
    attivita: { title: 'Attività', order: 'data DESC, id DESC', fields: [
        { name: 'immobile_id', label: 'Immobile', type: 'property' }, { name: 'cliente_id', label: 'Cliente', type: 'client' },
        { name: 'data', label: 'Data', type: 'date', required: true }, { name: 'tipo_attivita', label: 'Tipo attività', type: 'option', category: 'TIPO_ATTIVITA', required: true },
        { name: 'cliente_contatto', label: 'Cliente / contatto', type: 'text' }, { name: 'telefono', label: 'Telefono', type: 'text' },
        { name: 'esito', label: 'Esito', type: 'option', category: 'ESITO' }, { name: 'prossimo_richiamo', label: 'Prossimo richiamo', type: 'date' }, { name: 'note', label: 'Note', type: 'textarea' },
    ] },
    opzioni: { title: 'Liste (Impostazioni)', order: 'categoria, ordine, valore', fields: [
        { name: 'categoria', label: 'Categoria', type: 'category', required: true }, { name: 'valore', label: 'Valore', type: 'text', required: true }, { name: 'ordine', label: 'Ordine', type: 'number', required: true },
    ] },
};
function parseId(value: unknown): number | null { return typeof value === 'string' && /^[1-9]\d{0,8}$/.test(value) ? Number(value) : null; }
function validDate(value: string): boolean { return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value; }
function today(): string { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }

export function gestionaleRouter(database: Database, section: Section) {
    const router = Router();
    const config = sections[section];
    async function context() {
        const [options, properties, clients] = await Promise.all([
            database.all('SELECT categoria, valore FROM opzioni ORDER BY ordine, valore'),
            database.all('SELECT id, codice, titolo FROM immobili ORDER BY codice'),
            database.all('SELECT id, tipo_cliente, nome, cognome, ragione_sociale FROM clienti ORDER BY cognome, nome, ragione_sociale'),
        ]);
        return { options, properties, clients };
    }
    async function form(response: Response, record: SqlRow, errors: string[] = []) {
        response.render('layout', { title: record.id ? `Modifica ${config.title}` : `Nuovo: ${config.title}`, page: 'gestionale/form', section, config, categories, record, errors, ...await context() });
    }
    router.get('/', async (request, response) => {
        const query = typeof request.query.q === 'string' ? request.query.q.trim().slice(0, 255) : '';
        const searchFields = section === 'scadenze' ? ['tipo_scadenza', 'responsabile'] : section === 'attivita' ? ['tipo_attivita', 'cliente_contatto', 'telefono'] : ['categoria', 'valore'];
        const where: string[] = [];
        const params: SqlValue[] = [];
        if (query) {
            const terms = searchFields.map(field => `${field} LIKE ?`);
            params.push(...searchFields.map(() => `%${query}%`));
            if (section !== 'opzioni') {
                terms.push('immobile_id IN (SELECT id FROM immobili WHERE codice LIKE ? OR titolo LIKE ?)');
                params.push(`%${query}%`, `%${query}%`);
            }
            if (section === 'attivita') {
                terms.push('cliente_id IN (SELECT id FROM clienti WHERE nome LIKE ? OR cognome LIKE ? OR ragione_sociale LIKE ?)');
                params.push(`%${query}%`, `%${query}%`, `%${query}%`);
            }
            where.push(`(${terms.join(' OR ')})`);
        }
        for (const field of config.fields.filter(field => field.type === 'option' || field.type === 'category' || field.type === 'bool')) {
            const value = request.query[field.name];
            if (typeof value === 'string' && value !== '' && (field.type !== 'bool' || ['0', '1'].includes(value))) { where.push(`${field.name} = ?`); params.push(field.type === 'bool' ? Number(value) : value); }
        }
        const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
        const total = Number((await database.all(`SELECT COUNT(*) AS totale FROM ${section} ${clause}`, params))[0]?.totale ?? 0);
        const page = Math.max(1, Math.min(100000, Math.floor(Number(request.query.page) || 1)));
        const currentPage = Math.min(page, Math.max(1, Math.ceil(total / 25)));
        const calendar = section === 'attivita' && request.query.vista !== 'lista';
        const allowed = section === 'opzioni' ? { categoria: 'categoria', ordine: 'ordine' } : section === 'scadenze' ? { data: 'data', immobile_id: '(SELECT codice FROM immobili WHERE id = scadenze.immobile_id)' } : { data: 'data', immobile_id: '(SELECT codice FROM immobili WHERE id = attivita.immobile_id)', prossimo_richiamo: 'prossimo_richiamo' };
        const sort = resolveSort(request.query, allowed, section === 'opzioni' ? 'categoria' : 'data', section === 'attivita' ? 'desc' : 'asc');
        let rows: SqlRow[];
        let month = typeof request.query.mese === 'string' && /^\d{4}-\d{2}$/.test(request.query.mese) && validDate(`${request.query.mese}-01`) ? request.query.mese : today().slice(0, 7);
        if (calendar) {
            const first = new Date(`${month}-01T00:00:00Z`);
            const start = new Date(first); start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7));
            const end = new Date(first); end.setUTCMonth(end.getUTCMonth() + 1); end.setUTCDate(end.getUTCDate() + ((7 - (end.getUTCDay() + 6) % 7) % 7));
            const from = start.toISOString().slice(0, 10), to = end.toISOString().slice(0, 10);
            rows = await database.all(`SELECT * FROM attivita ${clause ? `${clause} AND` : 'WHERE'} ((data >= ? AND data < ?) OR (prossimo_richiamo >= ? AND prossimo_richiamo < ?)) ORDER BY data, id`, [...params, from, to, from, to]);
        } else {
            rows = await database.all(`SELECT * FROM ${section} ${clause} ORDER BY ${sort.order}, id DESC LIMIT 25 OFFSET ${25 * (currentPage - 1)}`, params);
        }
        response.render('layout', { title: config.title, page: 'gestionale/index', section, config, categories, rows, query, filters: request.query, currentPage, pages: Math.ceil(total / 25), calendar, month, sort, sortFields: Object.keys(allowed), queryLink, ...await context() });
    });
    router.get('/new', async (request, response) => {
        const record: SqlRow = section === 'attivita' ? { data: typeof request.query.data === 'string' && validDate(request.query.data) ? request.query.data : today() } : section === 'opzioni' ? { ordine: 0 } : {};
        for (const field of ['immobile_id', 'cliente_id', 'categoria']) if (typeof request.query[field] === 'string') record[field] = request.query[field];
        await form(response, record);
    });
    router.get('/:id/edit', async (request, response) => {
        const id = parseId(request.params.id);
        const record = id ? (await database.all(`SELECT * FROM ${section} WHERE id = ?`, [id]))[0] : undefined;
        if (!record) { response.status(404).send('Elemento non trovato.'); return; }
        await form(response, record);
    });
    router.post('/save', async (request, response) => {
        const id = request.body.id ? parseId(request.body.id) : null;
        if (request.body.id && !id) { response.status(400).send('Identificativo non valido.'); return; }
        if (id && !(await database.all(`SELECT id FROM ${section} WHERE id = ?`, [id])).length) { response.status(404).send('Elemento non trovato.'); return; }
        const data: Record<string, SqlValue> = {};
        const errors: string[] = [];
        for (const field of config.fields) {
            const input: unknown = request.body[field.name];
            const value = typeof input === 'string' ? input.trim() : '';
            data[field.name] = field.type === 'bool' ? (input === '1' ? 1 : 0) : value || null;
            if (!value && field.required) { errors.push(`${field.label} e obbligatorio.`); continue; }
            if (!value) continue;
            if (value.length > (field.type === 'textarea' ? 65535 : 255)) errors.push(`${field.label} e troppo lungo.`);
            if (field.type === 'date' && !validDate(value)) errors.push(`${field.label} non e una data valida.`);
            if (field.type === 'number' && !/^\d{1,9}$/.test(value)) errors.push(`${field.label} non e valido.`);
            if (field.type === 'category' && !(value in categories)) errors.push('Categoria non valida.');
            if (field.type === 'option' && !(await database.all('SELECT id FROM opzioni WHERE categoria = ? AND valore = ?', [field.category!, value])).length) errors.push(`${field.label} non e valido.`);
            if (field.type === 'property' || field.type === 'client') {
                const foreignId = parseId(value);
                const table = field.type === 'property' ? 'immobili' : 'clienti';
                if (!foreignId || !(await database.all(`SELECT id FROM ${table} WHERE id = ?`, [foreignId])).length) errors.push(`${field.label} non esiste.`);
                else data[field.name] = foreignId;
            }
        }
        if (section === 'opzioni' && data.categoria && data.valore && (await database.all('SELECT id FROM opzioni WHERE categoria = ? AND valore = ? AND id <> ?', [data.categoria, data.valore, id ?? 0])).length) errors.push('Questo valore esiste gia per la categoria selezionata.');
        if (errors.length) { response.status(400); await form(response, { ...data, id }, errors); return; }
        const names = config.fields.map(field => field.name);
        if (id) await database.run(`UPDATE ${section} SET ${names.map(name => `${name} = ?`).join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [...names.map(name => data[name] ?? null), id]);
        else await database.run(`INSERT INTO ${section} (${names.join(', ')}) VALUES (${names.map(() => '?').join(', ')})`, names.map(name => data[name] ?? null));
        response.redirect(section === 'attivita' ? '/attivita?vista=lista' : `/${section}`);
    });
    router.post('/:id/delete', async (request, response) => {
        const id = parseId(request.params.id);
        if (!id || !(await database.all(`SELECT id FROM ${section} WHERE id = ?`, [id])).length) { response.status(404).send('Elemento non trovato.'); return; }
        await database.run(`DELETE FROM ${section} WHERE id = ?`, [id]);
        response.redirect(section === 'attivita' ? '/attivita?vista=lista' : `/${section}`);
    });
    return router;
}
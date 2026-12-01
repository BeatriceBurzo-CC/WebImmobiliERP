import { Router } from 'express';
import type { Response } from 'express';
import type { Database, SqlRow, SqlValue } from './database.ts';
import { deleteProperty } from './media.ts';
import { queryLink, resolveSort } from './sorting.ts';

const fields = ['stato', 'contratto', 'tipologia', 'titolo', 'indirizzo', 'zona_comune', 'prezzo_richiesto', 'prezzo_pubblicato', 'superficie_mq', 'locali', 'camere', 'bagni', 'cliente_id', 'proprietario', 'telefono', 'email', 'referente_nota', 'box_posto_auto', 'piano', 'ascensore', 'classe_energetica', 'data_acquisizione', 'scadenza_incarico', 'pubblicato_portali', 'link_annuncio', 'note'] as const;
const optionFields: Record<string, string> = { stato: 'STATO', contratto: 'CONTRATTO', tipologia: 'TIPOLOGIA', box_posto_auto: 'BOX_POSTO_AUTO', ascensore: 'ASCENSORE', classe_energetica: 'CLASSE_ENERGETICA' };
const numericFields: Record<string, number> = { prezzo_richiesto: 9999999999.99, prezzo_pubblicato: 9999999999.99, superficie_mq: 999999.99, locali: 4294967295, camere: 4294967295, bagni: 4294967295 };
const documentFields = ['ape', 'planimetria', 'atto_provenienza', 'incarico_firmato', 'visura_catastale', 'conformita_urbanistica', 'stato_documenti'];

class PropertyCodeConflict extends Error {}

function parseId(value: unknown): number | null {
    return typeof value === 'string' && /^[1-9]\d{0,8}$/.test(value) ? Number(value) : null;
}
function validDate(value: string): boolean {
    return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
}
async function findProperty(database: Database, id: number | null): Promise<SqlRow | undefined> {
    return id ? (await database.all('SELECT * FROM immobili WHERE id = ?', [id]))[0] : undefined;
}
async function syncDeadline(database: Database, id: number, date: SqlValue): Promise<void> {
    const open = (await database.all('SELECT id, data FROM scadenze WHERE immobile_id = ? AND tipo_scadenza = ? AND completata = 0 ORDER BY id LIMIT 1', [id, 'Scadenza incarico']))[0];
    if (!date && open) await database.run('DELETE FROM scadenze WHERE id = ?', [Number(open.id)]);
    else if (date && open) await database.run('UPDATE scadenze SET data = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [date, Number(open.id)]);
    else if (date && !(await database.all('SELECT id FROM scadenze WHERE immobile_id = ? AND tipo_scadenza = ? AND data = ?', [id, 'Scadenza incarico', date])).length) {
        await database.run('INSERT INTO scadenze (immobile_id, tipo_scadenza, data) VALUES (?, ?, ?)', [id, 'Scadenza incarico', date]);
    }
}

export function immobiliRouter(database: Database) {
    const router = Router();
    async function form(response: Response, property: SqlRow, errors: string[] = []) {
        const clients = await database.all('SELECT id, tipo_cliente, nome, cognome, ragione_sociale, telefono, email FROM clienti ORDER BY cognome, nome, ragione_sociale');
        const options = await database.all('SELECT categoria, valore FROM opzioni ORDER BY ordine, valore');
        response.render('layout', { title: property.id ? 'Modifica immobile' : 'Nuovo immobile', page: 'immobili/form', property, clients, options, optionFields, errors });
    }
    router.get('/', async (request, response) => {
        const query = typeof request.query.q === 'string' ? request.query.q.trim().slice(0, 255) : '';
        const filters: SqlValue[] = [];
        const where: string[] = [];
        if (query) { where.push('(i.codice LIKE ? OR i.titolo LIKE ? OR i.zona_comune LIKE ? OR c.nome LIKE ? OR c.cognome LIKE ? OR c.ragione_sociale LIKE ?)'); filters.push(...Array(6).fill(`%${query}%`)); }
        for (const field of ['stato', 'tipologia', 'contratto']) {
            if (typeof request.query[field] === 'string' && request.query[field]) { where.push(`i.${field} = ?`); filters.push(String(request.query[field])); }
        }
        const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
        const page = Math.max(1, Math.min(100000, Math.floor(Number(request.query.page) || 1)));
        const total = Number((await database.all(`SELECT COUNT(*) AS totale FROM immobili i LEFT JOIN clienti c ON c.id = i.cliente_id ${clause}`, filters))[0]?.totale ?? 0);
        const currentPage = Math.min(page, Math.max(1, Math.ceil(total / 25)));
        const sort = resolveSort(request.query, { prezzo_richiesto: 'i.prezzo_richiesto', superficie_mq: 'i.superficie_mq', scadenza_incarico: 'i.scadenza_incarico', updated_at: 'i.updated_at' }, 'updated_at', 'desc');
        const properties = await database.all(`SELECT i.*, c.tipo_cliente, c.nome, c.cognome, c.ragione_sociale, (SELECT f.id FROM foto f WHERE f.immobile_id = i.id ORDER BY f.ordine, f.id LIMIT 1) AS foto_id FROM immobili i LEFT JOIN clienti c ON c.id = i.cliente_id ${clause} ORDER BY ${sort.order}, i.id DESC LIMIT 25 OFFSET ${25 * (currentPage - 1)}`, filters);
        const options = await database.all('SELECT categoria, valore FROM opzioni ORDER BY ordine, valore');
        response.render('layout', { title: 'Immobili', page: 'immobili/index', properties, options, query, filters: request.query, currentPage, pages: Math.ceil(total / 25), sort, queryLink });
    });
    router.get('/new', async (_request, response) => form(response, {}));
    router.get('/:id/edit', async (request, response) => {
        const property = await findProperty(database, parseId(request.params.id));
        if (!property) { response.status(404).send('Immobile non trovato.'); return; }
        await form(response, property);
    });
    router.get('/:id/cartellone', async (request, response) => {
        const id = parseId(request.params.id);
        const property = await findProperty(database, id);
        if (!property || !id) { response.status(404).send('Immobile non trovato.'); return; }
        const photos = await database.all('SELECT id FROM foto WHERE immobile_id = ? ORDER BY ordine, id LIMIT 3', [id]);
        const plans = await database.all('SELECT id, percorso_file FROM documenti WHERE immobile_id = ? AND categoria = ? ORDER BY id', [id, 'PLANIMETRIE']);
        const plan = plans.find(item => /\.(jpg|jpeg|png)$/i.test(String(item.percorso_file)));
        const images = photos.slice(0, plan ? 2 : 3).map(item => `/foto/${item.id}`);
        if (plan) images.push(`/documenti/${plan.id}`);
        response.render('immobili/cartellone', { property, images });
    });
    router.get('/:id', async (request, response) => {
        const id = parseId(request.params.id);
        const property = await findProperty(database, id);
        if (!property || !id) { response.status(404).send('Immobile non trovato.'); return; }
        const client = property.cliente_id ? (await database.all('SELECT * FROM clienti WHERE id = ?', [Number(property.cliente_id)]))[0] : undefined;
        const deadlines = await database.all('SELECT * FROM scadenze WHERE immobile_id = ? ORDER BY completata, data', [id]);
        const activities = await database.all('SELECT * FROM attivita WHERE immobile_id = ? ORDER BY data DESC, id DESC', [id]);
        const documents = await database.all('SELECT * FROM documenti WHERE immobile_id = ? ORDER BY id DESC', [id]);
        const photos = await database.all('SELECT * FROM foto WHERE immobile_id = ? ORDER BY ordine, id', [id]);
        let listingUrl: string | null = null;
        if (typeof property.link_annuncio === 'string') {
            try {
                const url = new URL(property.link_annuncio);
                if (['http:', 'https:'].includes(url.protocol)) listingUrl = url.href;
            } catch { listingUrl = null; }
        }
        response.render('layout', { title: String(property.titolo), page: 'immobili/view', property, client, deadlines, activities, documents, photos, listingUrl });
    });
    router.post('/save', async (request, response) => {
        const id = request.body.id ? parseId(request.body.id) : null;
        if (request.body.id && !id) { response.status(400).send('Identificativo non valido.'); return; }
        const existing = id ? await findProperty(database, id) : undefined;
        if (id && !existing) { response.status(404).send('Immobile non trovato.'); return; }
        const data = Object.fromEntries(fields.map(field => [field, typeof request.body[field] === 'string' ? request.body[field].trim() || null : null])) as Record<string, SqlValue>;
        const errors: string[] = [];
        if (!data.titolo) errors.push('Il nome immobile e obbligatorio.');
        for (const field of fields) {
            const value = data[field];
            if (typeof value !== 'string') continue;
            if (value.length > (field === 'note' ? 65535 : 255)) errors.push(`Il campo ${field} e troppo lungo.`);
            if (field in numericFields) {
                const normalized = value.replace(',', '.');
                const isInteger = ['locali', 'camere', 'bagni'].includes(field);
                if (!/^(?:\d+)(?:\.\d+)?$/.test(normalized) || Number(normalized) > numericFields[field]! || (isInteger && !/^\d+$/.test(normalized))) errors.push(`Il campo ${field} non e valido.`);
                else data[field] = normalized;
            }
            if (['data_acquisizione', 'scadenza_incarico'].includes(field) && !validDate(value)) errors.push(`Il campo ${field} non e una data valida.`);
            if (field === 'email' && (!value.includes('@') || /\s/.test(value))) errors.push('Email non valida.');
            if (field === 'link_annuncio') {
                try { if (!['http:', 'https:'].includes(new URL(value).protocol)) throw new Error(); } catch { errors.push('Il link deve essere un URL HTTP o HTTPS.'); }
            }
            if (field === 'pubblicato_portali' && !['Sì', 'No'].includes(value)) errors.push('Valore pubblicazione non valido.');
            if (field in optionFields && value !== existing?.[field]) {
                if (!(await database.all('SELECT id FROM opzioni WHERE categoria = ? AND valore = ?', [optionFields[field]!, value])).length) errors.push(`Il valore ${field} non e valido.`);
            }
        }
        if (data.cliente_id !== null) {
            const clientId = parseId(data.cliente_id);
            if (!clientId || !(await database.all('SELECT id FROM clienti WHERE id = ?', [clientId])).length) errors.push('Il cliente selezionato non esiste.');
            else data.cliente_id = clientId;
        } else if (!existing && data.proprietario && !['Persona', 'Azienda'].includes(request.body.tipo_cliente_nuovo)) {
            errors.push('Seleziona il tipo del nuovo cliente.');
        }
        if (errors.length) { response.status(400); await form(response, { ...data, id, tipo_cliente_nuovo: request.body.tipo_cliente_nuovo }, errors); return; }
        const save = async (): Promise<number> => database.transaction(async transaction => {
            const attemptData = { ...data };
            if (!existing && !attemptData.cliente_id && attemptData.proprietario) {
                const conditions: string[] = [];
                const params: SqlValue[] = [];
                if (attemptData.email) { conditions.push('email = ?'); params.push(attemptData.email); }
                if (attemptData.telefono) { conditions.push('(telefono = ? OR telefono_secondario = ?)'); params.push(attemptData.telefono, attemptData.telefono); }
                const found = conditions.length ? (await transaction.all(`SELECT id FROM clienti WHERE ${conditions.join(' OR ')} ORDER BY id LIMIT 1`, params))[0] : undefined;
                if (found) attemptData.cliente_id = Number(found.id);
                else {
                    const owner = String(attemptData.proprietario);
                    const [nome, ...cognome] = owner.split(/\s+/);
                    const company = request.body.tipo_cliente_nuovo === 'Azienda';
                    attemptData.cliente_id = (await transaction.run('INSERT INTO clienti (tipo_cliente, nome, cognome, ragione_sociale, telefono, email) VALUES (?, ?, ?, ?, ?, ?)', [company ? 'Azienda' : 'Persona', company ? null : nome!, company ? null : cognome.join(' ') || null, company ? owner : null, attemptData.telefono ?? null, attemptData.email ?? null])).insertId;
                }
            }
            let resultId = id;
            if (resultId) await transaction.run(`UPDATE immobili SET ${fields.map(field => `${field} = ?`).join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [...fields.map(field => attemptData[field] ?? null), resultId]);
            else {
                const year = new Intl.DateTimeFormat('en', { year: 'numeric', timeZone: 'Europe/Rome' }).format(new Date());
                const codes = await transaction.all('SELECT codice FROM immobili WHERE codice LIKE ?', [`WEB-${year}-%`]);
                let next = 1;
                for (const row of codes) if (typeof row.codice === 'string') next = Math.max(next, (Number(row.codice.split('-').pop()) || 0) + 1);
                const code = `WEB-${year}-${String(next).padStart(3, '0')}`;
                try {
                    resultId = (await transaction.run(`INSERT INTO immobili (codice, ${fields.join(', ')}, ${documentFields.join(', ')}) VALUES (${[...fields, ...documentFields, 'codice'].map(() => '?').join(', ')})`, [code, ...fields.map(field => attemptData[field] ?? null), ...documentFields.map(() => 'Mancanti')])).insertId;
                } catch (error) {
                    if (database.kind === 'mysql' && error instanceof Error && 'code' in error && error.code === 'ER_DUP_ENTRY') throw new PropertyCodeConflict('Codice immobile gia assegnato.', { cause: error });
                    throw error;
                }
            }
            await syncDeadline(transaction, resultId, attemptData.scadenza_incarico ?? null);
            return resultId;
        });
        let savedId: number | undefined;
        for (let attempt = 0; attempt < 3; attempt++) {
            try { savedId = await save(); break; }
            catch (error) {
                const deadlock = error instanceof Error && 'code' in error && error.code === 'ER_LOCK_DEADLOCK';
                if (database.kind !== 'mysql' || attempt === 2 || !(error instanceof PropertyCodeConflict || deadlock)) throw error;
            }
        }
        response.redirect(`/immobili/${savedId}`);
    });
    router.post('/:id/delete', async (request, response) => {
        const id = parseId(request.params.id);
        if (!await findProperty(database, id) || !id) { response.status(404).send('Immobile non trovato.'); return; }
        await deleteProperty(database, id);
        response.redirect('/immobili');
    });
    return router;
}
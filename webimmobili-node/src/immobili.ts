import { Router } from 'express';
import type { Request, Response } from 'express';
import type { Database, SqlRow, SqlValue } from './database.ts';
import { TIPI_CLIENTE } from './constants.ts';
import { CSRF_MESSAGE, csrfValid } from './csrf.ts';
import { clientiOptions, clientiRubrica, nominativoSql, opzioni, opzioniConValore, paginate } from './lookups.ts';
import { deleteProperty, discardUploads, parsePropertyForm, storeMedia, validateMedia } from './media.ts';
import type { FormFiles } from './media.ts';
import { resolveSort } from './sorting.ts';
import { collectInput, isValidDate, postParam } from './validation.ts';
import type { Rule } from './validation.ts';
import { ACTIVE_PROPERTY, PROPERTY_CHECKS } from './controlli.ts';
import { flash, nominativo, options, renderError, today } from './view-helpers.ts';

const documentFields = ['ape', 'planimetria', 'atto_provenienza', 'incarico_firmato', 'visura_catastale', 'conformita_urbanistica', 'stato_documenti'];

class PropertyCodeConflict extends Error {}

function parseId(value: unknown): number | null {
    return typeof value === 'string' && /^[1-9]\d{0,8}$/.test(value) ? Number(value) : null;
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

async function propertyRules(database: Database, existing?: SqlRow): Promise<Record<string, Rule>> {
    const money = 9999999999.99, area = 999999.99;
    return {
        stato: { label: 'Stato', options: await opzioni(database, 'STATO') },
        contratto: { label: 'Contratto', options: await opzioni(database, 'CONTRATTO') },
        tipologia: { label: 'Tipologia', options: await opzioni(database, 'TIPOLOGIA') },
        titolo: { label: 'Nome immobile', required: true },
        indirizzo: { label: 'Indirizzo' },
        comune: { label: 'Comune' },
        prezzo_richiesto: { label: 'Prezzo richiesto', type: 'decimal', max: money },
        prezzo_pubblicato: { label: 'Prezzo pubblicato', type: 'decimal', max: money },
        superficie_mq: { label: 'Superficie mq', type: 'decimal', max: area },
        superficie_calpestabile_mq: { label: 'Superficie calpestabile mq', type: 'decimal', max: area },
        locali: { label: 'Locali', type: 'int' },
        camere: { label: 'Camere', type: 'int' },
        bagni: { label: 'Bagni', type: 'int' },
        cliente_id: { label: 'Cliente', type: 'int' },
        proprietario: { label: 'Proprietario' },
        telefono: { label: 'Telefono' },
        email: { label: 'Email', type: 'email' },
        referente_nota: { label: 'Referente / Nota chiave' },
        box_posto_auto: { label: 'Box / Posto auto', options: await opzioniConValore(database, 'BOX_POSTO_AUTO', existing?.box_posto_auto) },
        piano: { label: 'Piano' },
        ascensore: { label: 'Ascensore', options: await opzioniConValore(database, 'ASCENSORE', existing?.ascensore) },
        classe_energetica: { label: 'Classe energetica', options: await opzioniConValore(database, 'CLASSE_ENERGETICA', existing?.classe_energetica) },
        data_acquisizione: { label: 'Data acquisizione', type: 'date' },
        scadenza_incarico: { label: 'Scadenza incarico', type: 'date' },
        pubblicato_portali: { label: 'Pubblicato sui portali', options: ['Sì', 'No'] },
        link_annuncio: { label: 'Link annuncio', type: 'url' },
        note: { label: 'Note', type: 'text' },
    };
}

async function related(database: Database, id: number) {
    return {
        scadenze: await database.all('SELECT * FROM scadenze WHERE immobile_id = ? ORDER BY completata, data', [id]),
        attivita: await database.all('SELECT * FROM attivita WHERE immobile_id = ? ORDER BY data DESC, id DESC', [id]),
        documenti: await database.all('SELECT d.*, u.name AS caricato_da FROM documenti d LEFT JOIN users u ON u.id = d.caricato_da_id WHERE d.immobile_id = ? ORDER BY d.created_at DESC, d.id DESC', [id]),
    };
}

export function immobiliRouter(database: Database) {
    const router = Router();
    const photos = (id: number) => database.all('SELECT * FROM foto WHERE immobile_id = ? ORDER BY ordine, id', [id]);

    async function form(response: Response, property: SqlRow, errors: Record<string, string> = {}) {
        const id = property.id ? Number(property.id) : null;
        const lists = {
            stato: options(await opzioni(database, 'STATO')), contratto: options(await opzioni(database, 'CONTRATTO')), tipologia: options(await opzioni(database, 'TIPOLOGIA')),
            ascensore: options(await opzioniConValore(database, 'ASCENSORE', property.ascensore)), box_posto_auto: options(await opzioniConValore(database, 'BOX_POSTO_AUTO', property.box_posto_auto)),
            classe_energetica: options(await opzioniConValore(database, 'CLASSE_ENERGETICA', property.classe_energetica)),
        };
        response.render('layout', {
            title: id ? `Modifica immobile ${property.codice}` : 'Nuovo immobile', page: 'immobili/form', property, isEdit: id !== null, errors, lists,
            clienti: await clientiOptions(database), rubrica: await clientiRubrica(database), foto: id ? await photos(id) : [],
            ...(id ? await related(database, id) : { scadenze: [], attivita: [], documenti: [] }),
        });
    }

    router.get('/', async (request, response) => {
        const query = typeof request.query.q === 'string' ? request.query.q.trim().slice(0, 255) : '';
        const params: SqlValue[] = [];
        const where = ['1 = 1'];
        if (query) { where.push(`(i.codice LIKE ? OR i.titolo LIKE ? OR i.tipologia LIKE ? OR i.comune LIKE ? OR ${nominativoSql('c')} LIKE ?)`); params.push(...Array.from({ length: 5 }, () => `%${query}%`)); }
        const current: Record<string, string> = {};
        for (const field of ['stato', 'tipologia', 'contratto', 'stato_documenti']) {
            const value = request.query[field];
            if (typeof value === 'string' && value.trim()) { current[field] = value.trim(); where.push(`i.${field} = ?`); params.push(value.trim()); }
        }
        const filters: Record<string, string> = {};
        if (request.query.attivi === '1') { filters.attivi = '1'; where.push(ACTIVE_PROPERTY); }
        const incaricoFino = request.query.incarico_fino;
        if (typeof incaricoFino === 'string' && isValidDate(incaricoFino)) { filters.incarico_fino = incaricoFino; where.push('i.scadenza_incarico IS NOT NULL AND i.scadenza_incarico <= ?'); params.push(incaricoFino); }
        const check = typeof request.query.controllo === 'string' && Object.hasOwn(PROPERTY_CHECKS, request.query.controllo) ? request.query.controllo : '';
        if (check) { const { sql, params: checkParams } = PROPERTY_CHECKS[check]!(today()); filters.controllo = check; where.push(ACTIVE_PROPERTY, sql); params.push(...checkParams); }
        const sort = resolveSort(request.query, { prezzo_richiesto: 'i.prezzo_richiesto', superficie_mq: 'i.superficie_mq', scadenza_incarico: 'i.scadenza_incarico', updated_at: 'i.updated_at' }, 'updated_at', 'desc');
        const result = await paginate(database, `FROM immobili i LEFT JOIN clienti c ON c.id = i.cliente_id WHERE ${where.join(' AND ')}`, params,
            'i.*, c.tipo_cliente, c.nome, c.cognome, c.ragione_sociale, (SELECT f.id FROM foto f WHERE f.immobile_id = i.id ORDER BY f.ordine, f.id LIMIT 1) AS foto_id', `${sort.order}, i.id DESC`, request.query.page);
        response.render('layout', {
            title: 'Immobili', page: 'immobili/index', result, sort, query: request.query, q: query, current, filters,
            stati: options(await opzioni(database, 'STATO')), tipologie: options(await opzioni(database, 'TIPOLOGIA')), contratti: options(await opzioni(database, 'CONTRATTO')),
        });
    });
    router.get('/new', async (_request, response) => form(response, {}));
    router.get('/:id/edit', async (request, response) => {
        const property = await findProperty(database, parseId(request.params.id));
        if (!property) { renderError(response, 404, 'Immobile non trovato.'); return; }
        await form(response, property);
    });
    router.get('/:id/cartellone', async (request, response) => {
        const id = parseId(request.params.id);
        const property = await findProperty(database, id);
        if (!property || !id) { renderError(response, 404, 'Immobile non trovato.'); return; }
        const pictures = await database.all('SELECT id FROM foto WHERE immobile_id = ? ORDER BY ordine, id LIMIT 3', [id]);
        const plans = await database.all('SELECT id, percorso_file FROM documenti WHERE immobile_id = ? AND categoria = ? ORDER BY id', [id, 'PLANIMETRIE']);
        const plan = plans.find(item => /\.(jpg|jpeg|png)$/i.test(String(item.percorso_file)));
        const images = pictures.slice(0, plan ? 2 : 3).map(item => `/foto/${item.id}`);
        if (plan) images.push(`/documenti/${plan.id}`);
        response.render('layout_print', { title: `Cartellone ${property.codice}`, page: 'immobili/cartellone', property, images });
    });
    router.get('/:id', async (request, response) => {
        const id = parseId(request.params.id);
        const property = id ? (await database.all('SELECT i.*, c.tipo_cliente, c.nome, c.cognome, c.ragione_sociale FROM immobili i LEFT JOIN clienti c ON c.id = i.cliente_id WHERE i.id = ?', [id]))[0] : undefined;
        if (!property || !id) { renderError(response, 404, 'Immobile non trovato.'); return; }
        response.render('layout', { title: String(property.titolo), page: 'immobili/view', property, foto: await photos(id), ...(await related(database, id)) });
    });

    router.post('/save', async (request: Request, response: Response) => {
        let files: FormFiles = { documenti: [], foto: [] };
        let uploadError: string | null = null;
        if (request.is('multipart/form-data')) {
            ({ files, error: uploadError } = await parsePropertyForm(request, response));
            if (!csrfValid(request)) { await discardUploads([...files.documenti, ...files.foto]); renderError(response, 403, CSRF_MESSAGE); return; }
        }
        try { await saveProperty(request, response, files, uploadError); }
        finally { await discardUploads([...files.documenti, ...files.foto]); }
    });

    async function saveProperty(request: Request, response: Response, files: FormFiles, uploadError: string | null): Promise<void> {
        const rawId = postParam(request.body, 'id');
        const id = rawId ? parseId(rawId) : null;
        if (rawId && !id) { renderError(response, 400, 'Identificativo non valido.'); return; }
        const existing = id ? await findProperty(database, id) : undefined;
        if (id && !existing) { renderError(response, 404, 'Immobile non trovato.'); return; }
        const { data, errors } = collectInput(request.body, await propertyRules(database, existing));
        const newClientType = postParam(request.body, 'tipo_cliente_nuovo');
        if (!existing && data.cliente_id === null && data.proprietario !== null && !TIPI_CLIENTE.includes(newClientType ?? '')) errors.tipo_cliente_nuovo = 'Seleziona il tipo del nuovo cliente.';
        if (data.cliente_id !== null && !errors.cliente_id && !(await database.all('SELECT id FROM clienti WHERE id = ?', [data.cliente_id ?? null])).length) errors.cliente_id = 'Il cliente selezionato non esiste.';
        const documentErrors = files.documenti.length ? await validateMedia('documenti', files.documenti) : [];
        const photoErrors = files.foto.length ? await validateMedia('foto', files.foto) : [];
        if (uploadError) documentErrors.push(uploadError);
        if (documentErrors.length) errors.documenti = documentErrors.join(' ');
        if (photoErrors.length) errors.foto = photoErrors.join(' ');
        if (Object.keys(errors).length) {
            flash(request, 'error', 'Correggi gli errori evidenziati.');
            response.status(400);
            await form(response, { ...existing, ...data, id, tipo_cliente_nuovo: newClientType }, errors);
            return;
        }

        const columns = Object.keys(data);
        let linkedClient: { name: string; created: boolean } | null = null;
        const save = async (): Promise<number> => database.transaction(async transaction => {
            const attemptData = { ...data };
            linkedClient = null;
            if (!existing && !attemptData.cliente_id && attemptData.proprietario) {
                const conditions: string[] = [];
                const params: SqlValue[] = [];
                if (attemptData.email) { conditions.push('email = ?'); params.push(attemptData.email); }
                if (attemptData.telefono) { conditions.push('(telefono = ? OR telefono_secondario = ?)'); params.push(attemptData.telefono, attemptData.telefono); }
                const found = conditions.length ? (await transaction.all(`SELECT * FROM clienti WHERE ${conditions.join(' OR ')} ORDER BY id LIMIT 1`, params))[0] : undefined;
                if (found) { attemptData.cliente_id = Number(found.id); linkedClient = { name: nominativo(found), created: false }; }
                else {
                    const owner = String(attemptData.proprietario);
                    const [nome = '', ...cognome] = owner.split(/\s+/);
                    const company = newClientType === 'Azienda';
                    attemptData.cliente_id = (await transaction.run('INSERT INTO clienti (tipo_cliente, nome, cognome, ragione_sociale, telefono, email) VALUES (?, ?, ?, ?, ?, ?)', [company ? 'Azienda' : 'Persona', company ? null : nome, company ? null : cognome.join(' ') || null, company ? owner : null, attemptData.telefono ?? null, attemptData.email ?? null])).insertId;
                    linkedClient = { name: company ? owner : nominativo({ tipo_cliente: 'Persona', nome, cognome: cognome.join(' ') }), created: true };
                }
            }
            let resultId = id;
            if (resultId) await transaction.run(`UPDATE immobili SET ${columns.map(field => `${field} = ?`).join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [...columns.map(field => attemptData[field] ?? null), resultId]);
            else {
                const year = new Intl.DateTimeFormat('en', { year: 'numeric', timeZone: 'Europe/Rome' }).format(new Date());
                const codes = await transaction.all('SELECT codice FROM immobili WHERE codice LIKE ?', [`WEB-${year}-%`]);
                let next = 1;
                for (const row of codes) if (typeof row.codice === 'string') next = Math.max(next, (Number(row.codice.split('-').pop()) || 0) + 1);
                const code = `WEB-${year}-${String(next).padStart(3, '0')}`;
                try {
                    resultId = (await transaction.run(`INSERT INTO immobili (codice, ${columns.join(', ')}, ${documentFields.join(', ')}) VALUES (${['codice', ...columns, ...documentFields].map(() => '?').join(', ')})`, [code, ...columns.map(field => attemptData[field] ?? null), ...documentFields.map(() => 'Mancanti')])).insertId;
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
        const userId = Number(response.locals.user.id);
        if (files.documenti.length) await storeMedia(database, 'documenti', savedId!, files.documenti, userId);
        if (files.foto.length) await storeMedia(database, 'foto', savedId!, files.foto, userId);
        if (existing) {
            flash(request, 'success', 'Immobile salvato.');
            response.redirect(`/immobili/${savedId}`);
            return;
        }
        flash(request, 'success', 'Immobile creato.');
        const client = linkedClient as { name: string; created: boolean } | null;
        if (client) flash(request, 'success', client.created ? `Creata anche la scheda cliente «${client.name}».` : `Immobile collegato al cliente già schedato «${client.name}».`);
        response.redirect('/immobili');
    }

    router.post('/:id/delete', async (request, response) => {
        const id = parseId(request.params.id);
        if (!await findProperty(database, id) || !id) { renderError(response, 404, 'Immobile non trovato.'); return; }
        await deleteProperty(database, id);
        flash(request, 'success', 'Immobile eliminato.');
        response.redirect('/immobili');
    });
    return router;
}

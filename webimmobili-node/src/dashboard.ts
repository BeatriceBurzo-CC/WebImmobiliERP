import type { Request, Response } from 'express';
import type { Database, SqlRow } from './database.ts';
import { COLORI_STATO_IMMOBILE } from './constants.ts';
import { ACTIVE_PROPERTY, clientsWithoutContact, PROPERTY_CHECKS, STALE_CLIENT_DAYS, STALE_PROPERTY_DAYS } from './controlli.ts';
import { addDays, fmtMoney, fmtNumber, nominativo, plural, today } from './view-helpers.ts';

const URGENT_DAYS = 7, UPCOMING_DAYS = 30, LIST_LIMIT = 8;

export function dashboardHandler(database: Database) {
    return async (_request: Request, response: Response) => {
        const now = today(), plus7 = addDays(now, URGENT_DAYS), plus30 = addDays(now, UPCOMING_DAYS), minus30 = addDays(now, -UPCOMING_DAYS);
        const active = "stato NOT IN ('Venduto', 'Ritirato')";
        const openRecall = "prossimo_richiamo IS NOT NULL AND (esito IS NULL OR esito <> 'Fatto')";
        const countRows = async (from: string, params: string[]) => Number((await database.all(`SELECT COUNT(*) AS n FROM ${from}`, params))[0]?.n ?? 0);
        const [propertyRows, recallRows, deadlineRows, documentRows, checkCounts] = await Promise.all([
            database.all(`SELECT COUNT(*) AS portfolio, COALESCE(SUM(prezzo_richiesto), 0) AS value,
                SUM(CASE WHEN data_acquisizione >= ? THEN 1 ELSE 0 END) AS acquired,
                AVG(CASE WHEN prezzo_richiesto > 0 THEN prezzo_richiesto END) AS average,
                SUM(CASE WHEN scadenza_incarico < ? THEN 1 ELSE 0 END) AS expired,
                SUM(CASE WHEN scadenza_incarico BETWEEN ? AND ? THEN 1 ELSE 0 END) AS expiring
                FROM immobili WHERE ${active}`, [minus30, now, now, plus30]),
            database.all(`SELECT COUNT(*) AS total, SUM(CASE WHEN prossimo_richiamo < ? THEN 1 ELSE 0 END) AS late, SUM(CASE WHEN prossimo_richiamo = ? THEN 1 ELSE 0 END) AS today
                FROM attivita WHERE ${openRecall} AND prossimo_richiamo <= ?`, [now, now, plus7]),
            database.all(`SELECT COUNT(*) AS total, SUM(CASE WHEN data <= ? THEN 1 ELSE 0 END) AS urgent, SUM(CASE WHEN data <= ? THEN 1 ELSE 0 END) AS today
                FROM scadenze WHERE completata = 0 AND data <= ?`, [plus7, now, plus30]),
            database.all(`SELECT stato_documenti, COUNT(*) AS n FROM immobili WHERE ${active} GROUP BY stato_documenti`),
            Promise.all([
                ...Object.values(PROPERTY_CHECKS).map(build => build(now)).map(check => countRows(`immobili i WHERE ${ACTIVE_PROPERTY} AND ${check.sql}`, check.params)),
                countRows(`clienti c WHERE ${clientsWithoutContact(now).sql}`, clientsWithoutContact(now).params),
            ]),
        ]);
        const [noPhotos, noPrice, stalled, noContact] = checkCounts;
        const num = (row: SqlRow | undefined, key: string) => Number(row?.[key] ?? 0);
        const portfolio = num(propertyRows[0], 'portfolio'), value = num(propertyRows[0], 'value'), acquired = num(propertyRows[0], 'acquired');
        const averageRow = propertyRows[0]?.average ?? null;
        const expiredMandates = num(propertyRows[0], 'expired'), expiringMandates = num(propertyRows[0], 'expiring');
        const lateRecalls = num(recallRows[0], 'late'), todayRecalls = num(recallRows[0], 'today'), totalRecalls = num(recallRows[0], 'total');
        const urgentDeadlines = num(deadlineRows[0], 'urgent'), todayDeadlines = num(deadlineRows[0], 'today'), totalDeadlines = num(deadlineRows[0], 'total');

        const yesterday = addDays(now, -1);
        const mandateHref = `/immobili?attivi=1&incarico_fino=${plus30}&sort=scadenza_incarico`;
        const recallHref = (until: string) => `/attivita?vista=lista&richiamo_fino=${until}`;
        const kpis = [
            { label: 'Portafoglio attivo', value: fmtNumber(portfolio), color: 'primary', href: '/immobili?attivi=1', desc: acquired > 0 ? `+${acquired} acquisiti negli ultimi 30 giorni` : 'Nessuna nuova acquisizione negli ultimi 30 giorni' },
            { label: 'Valore richiesto', value: fmtMoney(value, 0), color: 'success', href: '/immobili?attivi=1', desc: averageRow !== null && averageRow !== undefined ? `Prezzo medio ${fmtMoney(averageRow, 0)}` : null },
            { label: 'Incarichi da rinnovare', value: fmtNumber(expiredMandates + expiringMandates), color: expiredMandates > 0 ? 'danger' : 'warning', href: mandateHref, desc: `${expiredMandates} scaduti, ${expiringMandates} entro 30 giorni` },
            { label: 'Richiami da fare', value: fmtNumber(lateRecalls + todayRecalls), color: lateRecalls > 0 ? 'danger' : 'warning', href: recallHref(now), desc: `${lateRecalls} in ritardo, ${todayRecalls} per oggi` },
        ];

        const documentCount = (name: string) => Number(documentRows.find(row => row.stato_documenti === name)?.n ?? 0);
        const documenti = { totale: portfolio, completi: documentCount('Completi'), da_verificare: documentCount('Da verificare'), mancanti: documentCount('Mancanti'), non_indicato: 0 };
        documenti.non_indicato = documenti.totale - documenti.completi - documenti.da_verificare - documenti.mancanti;

        const alert = [
            { n: lateRecalls, one: 'richiamo in ritardo', many: 'richiami in ritardo', href: recallHref(yesterday) },
            { n: urgentDeadlines, one: `scadenza entro ${URGENT_DAYS} giorni`, many: `scadenze entro ${URGENT_DAYS} giorni`, href: `/scadenze?completata=0&fino=${plus7}` },
            { n: expiredMandates, one: 'incarico scaduto', many: 'incarichi scaduti', href: `/immobili?attivi=1&incarico_fino=${yesterday}&sort=scadenza_incarico` },
            { n: documenti.mancanti, one: 'immobile con documenti mancanti', many: 'immobili con documenti mancanti', href: '/immobili?attivi=1&stato_documenti=Mancanti' },
        ];

        const controlli = [
            { n: noPhotos, one: 'immobile attivo senza foto', many: 'immobili attivi senza foto', href: '/immobili?controllo=senza_foto' },
            { n: noPrice, one: 'immobile attivo senza prezzo', many: 'immobili attivi senza prezzo', href: '/immobili?controllo=senza_prezzo' },
            { n: stalled, one: `immobile fermo da oltre ${STALE_PROPERTY_DAYS} giorni`, many: `immobili fermi da oltre ${STALE_PROPERTY_DAYS} giorni`, href: '/immobili?controllo=fermi' },
            { n: noContact, one: `proprietario non contattato da ${STALE_CLIENT_DAYS} giorni`, many: `proprietari non contattati da ${STALE_CLIENT_DAYS} giorni`, href: '/clienti?controllo=senza_contatto' },
        ];

        const [perState, stateOptions, perZone, upcoming, reminders, recent] = await Promise.all([
            database.all('SELECT stato, COUNT(*) AS n FROM immobili GROUP BY stato'),
            database.all("SELECT valore FROM opzioni WHERE categoria = 'STATO' ORDER BY ordine, valore"),
            database.all(`SELECT comune AS label, COUNT(*) AS n FROM immobili WHERE ${active} AND comune IS NOT NULL AND comune <> '' GROUP BY comune ORDER BY n DESC, comune LIMIT 5`),
            database.all(`SELECT s.*, i.codice, i.titolo FROM scadenze s JOIN immobili i ON i.id = s.immobile_id WHERE s.completata = 0 AND s.data <= ? ORDER BY s.data LIMIT ${LIST_LIMIT}`, [plus30]),
            database.all(`SELECT a.id, a.data, a.tipo_attivita, a.prossimo_richiamo, a.cliente_id, a.cliente_contatto, a.telefono, a.immobile_id, i.titolo AS immobile_titolo, c.tipo_cliente, c.nome, c.cognome, c.ragione_sociale FROM attivita a LEFT JOIN immobili i ON i.id = a.immobile_id LEFT JOIN clienti c ON c.id = a.cliente_id WHERE a.prossimo_richiamo IS NOT NULL AND a.prossimo_richiamo <= ? AND (a.esito IS NULL OR a.esito <> 'Fatto') ORDER BY a.prossimo_richiamo LIMIT ${LIST_LIMIT}`, [plus7]),
            database.all('SELECT a.id, a.data, a.tipo_attivita, a.esito, a.cliente_id, a.cliente_contatto, a.immobile_id, i.titolo AS immobile_titolo, c.tipo_cliente, c.nome, c.cognome, c.ragione_sociale FROM attivita a LEFT JOIN immobili i ON i.id = a.immobile_id LEFT JOIN clienti c ON c.id = a.cliente_id ORDER BY a.data DESC, a.id DESC LIMIT 6'),
        ]);
        const totalProperties = perState.reduce((sum, row) => sum + Number(row.n), 0);
        const states: Array<{ label: string; n: number; color: string }> = [];
        for (const option of stateOptions) {
            const found = perState.find(row => row.stato === option.valore);
            if (found && Number(found.n)) states.push({ label: String(option.valore), n: Number(found.n), color: COLORI_STATO_IMMOBILE[String(option.valore)] ?? 'gray' });
        }
        const counted = states.reduce((sum, row) => sum + row.n, 0);
        if (counted < totalProperties) states.push({ label: 'Non indicato', n: totalProperties - counted, color: 'gray' });

        const pending = lateRecalls + todayRecalls + todayDeadlines;
        const saluto = pending > 0 ? `Hai ${plural(lateRecalls + todayRecalls, 'richiamo', 'richiami')} e ${plural(todayDeadlines, 'scadenza', 'scadenze')} da gestire.` : 'Nessuna urgenza per oggi.';
        const clientName = (row: SqlRow) => row.cliente_id ? nominativo(row) : String(row.cliente_contatto || '—');
        response.render('layout', { title: 'Dashboard', page: 'dashboard', saluto, alert, controlli, kpis, linkScadenze: `/scadenze?completata=0&fino=${plus30}`, linkRichiami: recallHref(plus7), prossimeScadenze: upcoming, scadenzeAltre: Math.max(0, totalDeadlines - upcoming.length), richiami: reminders, richiamiAltri: Math.max(0, totalRecalls - reminders.length), ultimeAttivita: recent, stati: states, totaleImmobili: totalProperties, perZona: perZone, documenti, clientName });
    };
}

export function searchHandler(database: Database) {
    return async (request: Request, response: Response) => {
        const query = typeof request.query.q === 'string' ? request.query.q.trim().slice(0, 255) : '';
        const like = `%${query}%`;
        const [properties, clients] = query ? await Promise.all([
            database.all('SELECT id, codice, titolo, indirizzo, comune, stato FROM immobili WHERE codice LIKE ? OR titolo LIKE ? OR indirizzo LIKE ? OR comune LIKE ? ORDER BY codice LIMIT 50', [like, like, like, like]),
            database.all('SELECT id, tipo_cliente, nome, cognome, ragione_sociale, email, telefono FROM clienti WHERE nome LIKE ? OR cognome LIKE ? OR ragione_sociale LIKE ? OR email LIKE ? OR telefono LIKE ? LIMIT 50', [like, like, like, like, like]),
        ]) : [[], []];
        response.render('layout', { title: 'Ricerca', page: 'search', query, properties, clients });
    };
}

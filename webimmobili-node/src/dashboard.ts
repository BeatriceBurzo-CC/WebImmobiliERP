import type { Request, Response } from 'express';
import type { Database, SqlRow } from './database.ts';
import { COLORI_STATO_IMMOBILE } from './constants.ts';
import { addDays, fmtMoney, fmtNumber, nominativo, plural, today } from './view-helpers.ts';

export function dashboardHandler(database: Database) {
    return async (_request: Request, response: Response) => {
        const now = today(), plus7 = addDays(now, 7), plus30 = addDays(now, 30), minus30 = addDays(now, -30);
        const active = "stato NOT IN ('Venduto', 'Ritirato')";
        const openRecall = "prossimo_richiamo IS NOT NULL AND (esito IS NULL OR esito <> 'Fatto')";
        const count = async (sql: string, params: string[] = []) => Number((await database.all(sql, params))[0]?.n ?? 0);
        const portfolio = await count(`SELECT COUNT(*) AS n FROM immobili WHERE ${active}`);
        const value = Number((await database.all(`SELECT COALESCE(SUM(prezzo_richiesto), 0) AS n FROM immobili WHERE ${active}`))[0]?.n ?? 0);
        const acquired = await count(`SELECT COUNT(*) AS n FROM immobili WHERE ${active} AND data_acquisizione >= ?`, [minus30]);
        const averageRow = (await database.all(`SELECT AVG(prezzo_richiesto) AS n FROM immobili WHERE ${active} AND prezzo_richiesto > 0`))[0]?.n;
        const expiredMandates = await count(`SELECT COUNT(*) AS n FROM immobili WHERE ${active} AND scadenza_incarico < ?`, [now]);
        const expiringMandates = await count(`SELECT COUNT(*) AS n FROM immobili WHERE ${active} AND scadenza_incarico BETWEEN ? AND ?`, [now, plus30]);
        const lateRecalls = await count(`SELECT COUNT(*) AS n FROM attivita WHERE ${openRecall} AND prossimo_richiamo < ?`, [now]);
        const todayRecalls = await count(`SELECT COUNT(*) AS n FROM attivita WHERE ${openRecall} AND prossimo_richiamo = ?`, [now]);
        const urgentDeadlines = await count('SELECT COUNT(*) AS n FROM scadenze WHERE completata = 0 AND data <= ?', [plus7]);
        const todayDeadlines = await count('SELECT COUNT(*) AS n FROM scadenze WHERE completata = 0 AND data <= ?', [now]);

        const kpis = [
            { label: 'Portafoglio attivo', value: fmtNumber(portfolio), color: 'primary', href: '/immobili', desc: acquired > 0 ? `+${acquired} acquisiti negli ultimi 30 giorni` : 'Nessuna nuova acquisizione negli ultimi 30 giorni' },
            { label: 'Valore richiesto', value: fmtMoney(value, 0), color: 'success', href: '/immobili', desc: averageRow !== null && averageRow !== undefined ? `Prezzo medio ${fmtMoney(averageRow, 0)}` : null },
            { label: 'Incarichi da rinnovare', value: fmtNumber(expiredMandates + expiringMandates), color: expiredMandates > 0 ? 'danger' : 'warning', href: '#scadenze', desc: `${expiredMandates} scaduti, ${expiringMandates} entro 30 giorni` },
            { label: 'Richiami da fare', value: fmtNumber(lateRecalls + todayRecalls), color: lateRecalls > 0 ? 'danger' : 'warning', href: '#richiami', desc: `${lateRecalls} in ritardo, ${todayRecalls} per oggi` },
        ];

        const documentRows = await database.all(`SELECT stato_documenti, COUNT(*) AS n FROM immobili WHERE ${active} GROUP BY stato_documenti`);
        const documentCount = (name: string) => Number(documentRows.find(row => row.stato_documenti === name)?.n ?? 0);
        const documenti = { totale: portfolio, completi: documentCount('Completi'), da_verificare: documentCount('Da verificare'), mancanti: documentCount('Mancanti') };

        const alert = [
            { n: lateRecalls, one: 'richiamo in ritardo', many: 'richiami in ritardo', href: '#richiami' },
            { n: urgentDeadlines, one: 'scadenza entro 7 giorni', many: 'scadenze entro 7 giorni', href: '#scadenze' },
            { n: expiredMandates, one: 'incarico scaduto', many: 'incarichi scaduti', href: '#scadenze' },
            { n: documenti.mancanti, one: 'immobile con documenti mancanti', many: 'immobili con documenti mancanti', href: '#documenti' },
        ];

        const perState = await database.all('SELECT stato, COUNT(*) AS n FROM immobili GROUP BY stato');
        const totalProperties = perState.reduce((sum, row) => sum + Number(row.n), 0);
        const stateOptions = await database.all("SELECT valore FROM opzioni WHERE categoria = 'STATO' ORDER BY ordine, valore");
        const states: Array<{ label: string; n: number; color: string }> = [];
        for (const option of stateOptions) {
            const found = perState.find(row => row.stato === option.valore);
            if (found && Number(found.n)) states.push({ label: String(option.valore), n: Number(found.n), color: COLORI_STATO_IMMOBILE[String(option.valore)] ?? 'gray' });
        }
        const counted = states.reduce((sum, row) => sum + row.n, 0);
        if (counted < totalProperties) states.push({ label: 'Non indicato', n: totalProperties - counted, color: 'gray' });

        const perZone = await database.all(`SELECT comune AS label, COUNT(*) AS n FROM immobili WHERE ${active} AND comune IS NOT NULL AND comune <> '' GROUP BY comune ORDER BY n DESC, comune LIMIT 5`);
        const upcoming = await database.all('SELECT s.*, i.codice, i.titolo FROM scadenze s JOIN immobili i ON i.id = s.immobile_id WHERE s.completata = 0 AND s.data <= ? ORDER BY s.data LIMIT 8', [plus30]);
        const reminders = await database.all("SELECT a.id, a.data, a.tipo_attivita, a.prossimo_richiamo, a.cliente_id, a.cliente_contatto, a.telefono, a.immobile_id, i.titolo AS immobile_titolo, c.tipo_cliente, c.nome, c.cognome, c.ragione_sociale FROM attivita a LEFT JOIN immobili i ON i.id = a.immobile_id LEFT JOIN clienti c ON c.id = a.cliente_id WHERE a.prossimo_richiamo IS NOT NULL AND a.prossimo_richiamo <= ? AND (a.esito IS NULL OR a.esito <> 'Fatto') ORDER BY a.prossimo_richiamo LIMIT 8", [plus7]);
        const recent = await database.all('SELECT a.id, a.data, a.tipo_attivita, a.esito, a.cliente_id, a.cliente_contatto, a.immobile_id, i.titolo AS immobile_titolo, c.tipo_cliente, c.nome, c.cognome, c.ragione_sociale FROM attivita a LEFT JOIN immobili i ON i.id = a.immobile_id LEFT JOIN clienti c ON c.id = a.cliente_id ORDER BY a.data DESC, a.id DESC LIMIT 6');

        const pending = lateRecalls + todayRecalls + todayDeadlines;
        const saluto = pending > 0 ? `Hai ${plural(lateRecalls + todayRecalls, 'richiamo', 'richiami')} e ${plural(todayDeadlines, 'scadenza', 'scadenze')} da gestire.` : 'Nessuna urgenza per oggi.';
        const clientName = (row: SqlRow) => row.cliente_id ? nominativo(row) : String(row.cliente_contatto || '—');
        response.render('layout', { title: 'Dashboard', page: 'dashboard', saluto, alert, kpis, prossimeScadenze: upcoming, richiami: reminders, ultimeAttivita: recent, stati: states, totaleImmobili: totalProperties, perZona: perZone, documenti, clientName });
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

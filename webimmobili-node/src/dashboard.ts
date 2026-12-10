import type { Request, Response } from 'express';
import type { Database } from './database.ts';

function dateOffset(days: number): string {
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    const date = new Date(`${today}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
}
export function dashboardHandler(database: Database) {
    return async (_request: Request, response: Response) => {
        const today = dateOffset(0), plus7 = dateOffset(7), plus30 = dateOffset(30), minus30 = dateOffset(-30);
        const active = "stato NOT IN ('Venduto', 'Ritirato')";
        const recalls = "prossimo_richiamo IS NOT NULL AND (esito IS NULL OR esito <> 'Fatto')";
        const [summary, renewal, recallCounts, upcoming, reminders, recent, states, zones, docs] = await Promise.all([
            database.all(`SELECT COUNT(*) AS totale, COALESCE(SUM(prezzo_richiesto),0) AS valore, AVG(CASE WHEN prezzo_richiesto > 0 THEN prezzo_richiesto ELSE NULL END) AS media, SUM(CASE WHEN data_acquisizione >= ? THEN 1 ELSE 0 END) AS acquisiti FROM immobili WHERE ${active}`, [minus30]),
            database.all(`SELECT SUM(CASE WHEN scadenza_incarico < ? THEN 1 ELSE 0 END) AS scaduti, SUM(CASE WHEN scadenza_incarico BETWEEN ? AND ? THEN 1 ELSE 0 END) AS imminenti FROM immobili WHERE ${active}`, [today, today, plus30]),
            database.all(`SELECT SUM(CASE WHEN prossimo_richiamo < ? THEN 1 ELSE 0 END) AS ritardo, SUM(CASE WHEN prossimo_richiamo = ? THEN 1 ELSE 0 END) AS oggi FROM attivita WHERE ${recalls}`, [today, today]),
            database.all('SELECT s.*, i.codice, i.titolo FROM scadenze s JOIN immobili i ON i.id = s.immobile_id WHERE s.completata = 0 AND s.data <= ? ORDER BY s.data LIMIT 8', [plus30]),
            database.all(`SELECT a.*, i.titolo AS immobile_titolo, c.nome, c.cognome, c.ragione_sociale, c.tipo_cliente FROM attivita a LEFT JOIN immobili i ON i.id = a.immobile_id LEFT JOIN clienti c ON c.id = a.cliente_id WHERE a.prossimo_richiamo <= ? AND (a.esito IS NULL OR a.esito <> 'Fatto') ORDER BY a.prossimo_richiamo LIMIT 8`, [plus7]),
            database.all('SELECT a.*, i.titolo AS immobile_titolo FROM attivita a LEFT JOIN immobili i ON i.id = a.immobile_id ORDER BY a.data DESC, a.id DESC LIMIT 6'),
            database.all('SELECT stato, COUNT(*) AS totale FROM immobili GROUP BY stato ORDER BY stato'),
            database.all(`SELECT zona_comune AS zona, COUNT(*) AS totale FROM immobili WHERE ${active} AND zona_comune IS NOT NULL AND zona_comune <> '' GROUP BY zona_comune ORDER BY totale DESC, zona_comune LIMIT 5`),
            database.all(`SELECT stato_documenti, COUNT(*) AS totale FROM immobili WHERE ${active} GROUP BY stato_documenti`),
        ]);
        response.render('layout', { title: 'Dashboard', page: 'dashboard', summary: summary[0], renewal: renewal[0], recallCounts: recallCounts[0], upcoming, reminders, recent, states, zones, docs });
    };
}
export function searchHandler(database: Database) {
    return async (request: Request, response: Response) => {
        const query = typeof request.query.q === 'string' ? request.query.q.trim().slice(0, 255) : '';
        const like = `%${query}%`;
        const [properties, clients] = query ? await Promise.all([
            database.all('SELECT id, codice, titolo, indirizzo, zona_comune, stato FROM immobili WHERE codice LIKE ? OR titolo LIKE ? OR indirizzo LIKE ? OR zona_comune LIKE ? ORDER BY codice LIMIT 50', [like, like, like, like]),
            database.all('SELECT id, tipo_cliente, nome, cognome, ragione_sociale, email, telefono FROM clienti WHERE nome LIKE ? OR cognome LIKE ? OR ragione_sociale LIKE ? OR email LIKE ? OR telefono LIKE ? LIMIT 50', [like, like, like, like, like]),
        ]) : [[], []];
        response.render('layout', { title: 'Ricerca', page: 'search', query, properties, clients });
    };
}
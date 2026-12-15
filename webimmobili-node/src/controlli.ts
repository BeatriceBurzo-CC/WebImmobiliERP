import { addDays } from './view-helpers.ts';

export const STALE_PROPERTY_DAYS = 60;
export const STALE_CLIENT_DAYS = 90;
export const ACTIVE_PROPERTY = "i.stato NOT IN ('Venduto', 'Ritirato')";
export const OPEN_RECALL = "a.prossimo_richiamo IS NOT NULL AND (a.esito IS NULL OR a.esito <> 'Fatto')";

type Check = { sql: string; params: string[] };

// Condizioni sugli immobili (alias `i`), condivise tra dashboard ed elenco immobili.
export const PROPERTY_CHECKS: Record<string, (now: string) => Check> = {
    senza_foto: () => ({ sql: 'NOT EXISTS (SELECT 1 FROM foto f WHERE f.immobile_id = i.id)', params: [] }),
    senza_prezzo: () => ({ sql: '(i.prezzo_richiesto IS NULL OR i.prezzo_richiesto = 0)', params: [] }),
    fermi: now => ({ sql: 'NOT EXISTS (SELECT 1 FROM attivita a WHERE a.immobile_id = i.id AND a.data >= ?)', params: [addDays(now, -STALE_PROPERTY_DAYS)] }),
};

// Proprietari di immobili attivi (alias `c`) senza attività recenti.
export function clientsWithoutContact(now: string): Check {
    return {
        sql: `EXISTS (SELECT 1 FROM immobili i WHERE i.cliente_id = c.id AND ${ACTIVE_PROPERTY}) AND NOT EXISTS (SELECT 1 FROM attivita a WHERE a.cliente_id = c.id AND a.data >= ?)`,
        params: [addDays(now, -STALE_CLIENT_DAYS)],
    };
}

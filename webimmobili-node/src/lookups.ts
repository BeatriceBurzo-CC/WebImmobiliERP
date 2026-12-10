import type { Database, SqlRow } from './database.ts';
import { nominativo } from './view-helpers.ts';
import type { Option } from './view-helpers.ts';

// Equivalenti di opzioni(), clienti_options() e simili in models.php.
export async function opzioni(database: Database, categoria: string): Promise<string[]> {
    return (await database.all('SELECT valore FROM opzioni WHERE categoria = ? ORDER BY ordine, valore', [categoria])).map(row => String(row.valore));
}

// Include il valore gia salvato anche se non e piu in lista.
export async function opzioniConValore(database: Database, categoria: string, corrente: unknown): Promise<string[]> {
    const list = await opzioni(database, categoria);
    return typeof corrente === 'string' && corrente !== '' && !list.includes(corrente) ? [corrente, ...list] : list;
}

const collator = new Intl.Collator('it', { numeric: true, sensitivity: 'base' });

export async function clientiOptions(database: Database): Promise<Option[]> {
    const rows = await database.all('SELECT id, tipo_cliente, nome, cognome, ragione_sociale FROM clienti ORDER BY cognome, nome, ragione_sociale');
    return rows.map((row): Option => [Number(row.id), nominativo(row)]).sort((a, b) => collator.compare(a[1], b[1]));
}

export async function clientiRubrica(database: Database): Promise<Record<number, { nome: string; telefono: string; email: string }>> {
    const rubrica: Record<number, { nome: string; telefono: string; email: string }> = {};
    for (const row of await database.all('SELECT id, tipo_cliente, nome, cognome, ragione_sociale, telefono, email FROM clienti')) {
        rubrica[Number(row.id)] = { nome: nominativo(row), telefono: String(row.telefono ?? ''), email: String(row.email ?? '') };
    }
    return rubrica;
}

export async function immobiliOptions(database: Database): Promise<Option[]> {
    return (await database.all('SELECT id, codice, titolo FROM immobili ORDER BY codice')).map((row: SqlRow): Option => [Number(row.id), `${row.codice} — ${row.titolo}`]);
}

// Espressione SQL equivalente a nominativo(), per ricerca e ordinamento (valida per SQLite e MySQL).
export function nominativoSql(alias = 'c'): string {
    return `CASE WHEN ${alias}.tipo_cliente = 'Azienda' THEN COALESCE(${alias}.ragione_sociale, '') ELSE TRIM(CONCAT(COALESCE(${alias}.nome, ''), ' ', COALESCE(${alias}.cognome, ''))) END`;
}

export type PagedRows = { rows: SqlRow[]; total: number; page: number; pages: number };

export const PER_PAGE = 25;

export async function paginate(database: Database, fromWhere: string, params: Array<string | number | null>, select: string, orderBy: string, requestedPage: unknown): Promise<PagedRows> {
    const total = Number((await database.all(`SELECT COUNT(*) AS n ${fromWhere}`, params))[0]?.n ?? 0);
    const pages = Math.max(1, Math.ceil(total / PER_PAGE));
    const parsed = typeof requestedPage === 'string' && /^\d{1,6}$/.test(requestedPage) ? Number(requestedPage) : 1;
    const page = Math.min(Math.max(1, parsed), pages);
    const rows = await database.all(`SELECT ${select} ${fromWhere} ORDER BY ${orderBy} LIMIT ${PER_PAGE} OFFSET ${(page - 1) * PER_PAGE}`, params);
    return { rows, total, page, pages };
}

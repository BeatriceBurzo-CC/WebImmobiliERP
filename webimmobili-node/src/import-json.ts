import type { Database, SqlRow } from './database.ts';
import { importMysql, importTables } from './import-mysql.ts';

export async function importPhpMyAdmin(data: unknown, target: Database): Promise<Record<string, number>> {
    if (!Array.isArray(data)) throw new Error('Il file deve essere un’esportazione JSON di phpMyAdmin.');
    const tables = new Map<string, SqlRow[]>();
    const databases = new Set<string>();
    for (const item of data) {
        if (!item || typeof item !== 'object' || item.type !== 'table') continue;
        if (typeof item.name !== 'string' || typeof item.database !== 'string' || !Array.isArray(item.data)) throw new Error('Tabella JSON non valida.');
        if (!importTables.includes(item.name as (typeof importTables)[number])) throw new Error(`Tabella non supportata: ${item.name}.`);
        if (tables.has(item.name)) throw new Error(`Tabella duplicata nel file: ${item.name}.`);
        if (item.data.some((row: unknown) => !row || typeof row !== 'object' || Array.isArray(row))) throw new Error(`Riga non valida nella tabella ${item.name}.`);
        const rows: SqlRow[] = item.data;
        for (const row of rows) {
            const id = typeof row.id === 'number' || typeof row.id === 'string' ? Number(row.id) : NaN;
            if (!Number.isSafeInteger(id) || id < 1) throw new Error(`Identificativo non valido nella tabella ${item.name}.`);
        }
        rows.sort((left, right) => Number(left.id) - Number(right.id));
        if (rows.some((row, index) => index > 0 && Number(row.id) === Number(rows[index - 1]!.id))) throw new Error(`Identificativo duplicato nella tabella ${item.name}.`);
        tables.set(item.name, rows);
        databases.add(item.database);
    }
    if (databases.size !== 1 || importTables.some(table => !tables.has(table))) throw new Error('L’esportazione deve contenere tutte le tabelle di un solo database.');
    const columns = new Map<string, SqlRow[]>();
    for (const table of importTables) {
        const info = await target.all(`PRAGMA table_info(${table})`);
        const names = new Set(info.map(column => column.name));
        if ((tables.get(table) ?? []).some(row => Object.keys(row).some(name => !names.has(name)))) throw new Error(`La tabella ${table} contiene campi non supportati.`);
        columns.set(table, info);
    }
    const source: Database = {
        ...target,
        kind: 'mysql',
        transaction: async work => work({
            ...target,
            all: async (sql, params = []) => {
                const metadata = /^SHOW COLUMNS FROM `([a-z_]+)`$/.exec(sql);
                if (metadata) return (columns.get(metadata[1]!) ?? []).map(column => ({ Field: column.name }));
                const query = /^SELECT .+ FROM `([a-z_]+)` WHERE id > \? ORDER BY id LIMIT 250$/.exec(sql);
                if (!query) throw new Error('Query di importazione JSON non prevista.');
                const rows = tables.get(query[1]!) ?? [];
                let low = 0;
                let high = rows.length;
                while (low < high) {
                    const middle = Math.floor((low + high) / 2);
                    if (Number(rows[middle]!.id) <= Number(params[0])) low = middle + 1;
                    else high = middle;
                }
                return rows.slice(low, low + 250);
            },
        }),
    };
    return importMysql(source, target);
}
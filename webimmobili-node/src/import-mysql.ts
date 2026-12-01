import type { Database, SqlValue } from './database.ts';

export const importTables = ['users', 'clienti', 'immobili', 'scadenze', 'attivita', 'documenti', 'foto', 'opzioni'] as const;
const dateColumns = new Set(['data', 'prossimo_richiamo', 'data_acquisizione', 'scadenza_incarico', 'created_at', 'updated_at']);

function valueFor(value: unknown, column: string, type: string, table: string): SqlValue {
    if (value === null || typeof value === 'string' || typeof value === 'number') {
        if (value !== null && type.toUpperCase() === 'INTEGER') {
            const number = Number(value);
            if (!Number.isSafeInteger(number)) throw new Error(`Valore intero non supportato: ${table}.${column}.`);
            return number;
        }
        if (typeof value === 'string' && dateColumns.has(column) && value.startsWith('0000-00-00')) throw new Error(`Data non valida: ${table}.${column}.`);
        return value;
    }
    throw new Error(`Tipo non supportato: ${table}.${column}.`);
}

export async function importMysql(source: Database, target: Database): Promise<Record<string, number>> {
    if (target.kind !== 'sqlite') throw new Error('Il database di destinazione deve essere SQLite.');
    return source.transaction(async sourceTransaction => target.transaction(async targetTransaction => {
        for (const table of importTables.filter(name => name !== 'opzioni')) {
            const row = (await targetTransaction.all(`SELECT COUNT(*) AS totale FROM ${table}`))[0];
            if (Number(row?.totale) !== 0) throw new Error('Il database SQLite di destinazione non e vuoto.');
        }
        await targetTransaction.run('DELETE FROM opzioni');
        const counts: Record<string, number> = {};
        for (const table of importTables) {
            const targetColumns = await targetTransaction.all(`PRAGMA table_info(${table})`);
            const sourceColumns = await sourceTransaction.all(`SHOW COLUMNS FROM \`${table}\``);
            const available = new Set(sourceColumns.map(column => column.Field));
            const columns = targetColumns.map(column => ({ name: String(column.name), type: String(column.type) }));
            if (!columns.length || columns.some(column => !available.has(column.name))) throw new Error(`Lo schema sorgente non contiene tutti i campi richiesti per ${table}.`);
            const names = columns.map(column => column.name);
            if (sourceColumns.some(column => typeof column.Field !== 'string' || !names.includes(column.Field))) throw new Error(`Lo schema sorgente contiene campi non supportati per ${table}.`);
            const select = `SELECT ${names.map(name => `\`${name}\``).join(', ')} FROM \`${table}\` WHERE id > ? ORDER BY id LIMIT 250`;
            const insert = `INSERT INTO ${table} (${names.map(name => `\`${name}\``).join(', ')}) VALUES (${names.map(() => '?').join(', ')})`;
            let lastId = 0;
            let count = 0;
            for (;;) {
                const rows = await sourceTransaction.all(select, [lastId]);
                if (!rows.length) break;
                for (const row of rows) {
                    if (table === 'users' && (typeof row.password !== 'string' || !/^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(row.password))) throw new Error('Un utente utilizza un hash password non supportato.');
                    const values = columns.map(column => valueFor(row[column.name], column.name, column.type, table));
                    lastId = Number(row.id);
                    if (!Number.isSafeInteger(lastId) || lastId < 1) throw new Error(`Identificativo non supportato nella tabella ${table}.`);
                    await targetTransaction.run(insert, values);
                    count++;
                }
            }
            counts[table] = count;
        }
        if ((await targetTransaction.all('PRAGMA foreign_key_check')).length) throw new Error('La sorgente contiene riferimenti non validi.');
        return counts;
    }), { readOnlySnapshot: true });
}
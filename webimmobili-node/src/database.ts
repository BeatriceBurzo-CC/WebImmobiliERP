import { lstat, mkdir, readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { createPool } from 'mysql2/promise';
import type { Pool, PoolConnection, RowDataPacket, ResultSetHeader } from 'mysql2/promise';
import type { DatabaseSync, SQLInputValue } from 'node:sqlite';
import { databaseBackend, databaseConfig, sqlitePath } from './config.ts';

export type User = { id: number; name: string; email: string; password: string };
export type SqlValue = string | number | null;
export type SqlRow = Record<string, unknown>;

export interface Database {
    readonly kind: 'sqlite' | 'mysql';
    all(sql: string, params?: SqlValue[]): Promise<SqlRow[]>;
    run(sql: string, params?: SqlValue[]): Promise<{ changes: number; insertId: number }>;
    transaction<T>(work: (database: Database) => Promise<T>, options?: { readOnlySnapshot?: boolean }): Promise<T>;
    findUserByEmail(email: string): Promise<User | undefined>;
    findUserById(id: number): Promise<User | undefined>;
    createUser(name: string, email: string, password: string): Promise<void>;
    updatePassword(id: number, password: string): Promise<void>;
    check(): Promise<void>;
    close(): Promise<void>;
}

export async function openDatabase(env: NodeJS.ProcessEnv = process.env): Promise<Database> {
    if (databaseBackend(env) === 'mysql') {
        return mysqlDatabase(createPool(databaseConfig(env)));
    }

    const path = sqlitePath(env);
    const production = env.NODE_ENV === 'production';
    if (production) {
        if (path === ':memory:' || !(await lstat(path)).isFile()) throw new Error('Il database SQLite di produzione deve essere un file esistente.');
    } else if (path !== ':memory:') {
        await mkdir(dirname(resolve(path)), { recursive: true });
    }
    const { DatabaseSync } = await import('node:sqlite');
    const sqlite = new DatabaseSync(path, { timeout: 5000 });
    sqlite.exec('PRAGMA foreign_keys = ON');
    let version = sqlite.prepare('PRAGMA user_version').get()?.user_version;
    if (production && version !== 2 && version !== 3) {
        sqlite.close();
        throw new Error('Il database SQLite di produzione non e inizializzato o non e aggiornato.');
    }
    if (version === 0) {
        try {
            const schema = await readFile(new URL('../database/schema.sqlite.sql', import.meta.url), 'utf8');
            sqlite.exec(`BEGIN;\n${schema}\nPRAGMA user_version = 1;\nCOMMIT;`);
            version = 1;
        } catch (error) {
            sqlite.close();
            throw error;
        }
    }
    if (version === 1) {
        sqlite.exec(`BEGIN;
            CREATE TABLE IF NOT EXISTS node_sessions (sid TEXT PRIMARY KEY, expires_at INTEGER NOT NULL, data TEXT NOT NULL);
            CREATE INDEX IF NOT EXISTS node_sessions_expiry_idx ON node_sessions(expires_at);
            CREATE TABLE IF NOT EXISTS node_rate_limits (client_key TEXT PRIMARY KEY, expires_at INTEGER NOT NULL, hits INTEGER NOT NULL);
            CREATE INDEX IF NOT EXISTS node_rate_limits_expiry_idx ON node_rate_limits(expires_at);
            PRAGMA user_version = 2;
            COMMIT;`);
        version = 2;
    }
    if (version === 2) {
        // Allinea lo schema alla versione PHP: zona_comune diventa comune e si aggiunge la superficie calpestabile.
        sqlite.exec(`BEGIN;
            ALTER TABLE immobili RENAME COLUMN zona_comune TO comune;
            ALTER TABLE immobili ADD COLUMN superficie_calpestabile_mq NUMERIC;
            INSERT OR IGNORE INTO opzioni (categoria, valore, ordine) VALUES ('BOX_POSTO_AUTO', 'Due box', 5);
            PRAGMA user_version = 3;
            COMMIT;`);
        version = 3;
    }
    if (version !== 3) {
        sqlite.close();
        throw new Error('Versione del database SQLite non supportata');
    }
    if (production) sqlite.exec('PRAGMA journal_mode = WAL');
    const raw = sqliteDatabase(sqlite);
    let tail: Promise<unknown> = Promise.resolve();
    const exclusive = <T>(work: () => Promise<T>): Promise<T> => {
        const result = tail.then(work);
        tail = result.then(() => undefined, () => undefined);
        return result;
    };
    return {
        kind: 'sqlite',
        all: (sql, params) => exclusive(() => raw.all(sql, params)),
        run: (sql, params) => exclusive(() => raw.run(sql, params)),
        findUserByEmail: email => exclusive(() => raw.findUserByEmail(email)),
        findUserById: id => exclusive(() => raw.findUserById(id)),
        createUser: (name, email, password) => exclusive(() => raw.createUser(name, email, password)),
        updatePassword: (id, password) => exclusive(() => raw.updatePassword(id, password)),
        check: () => exclusive(() => raw.check()),
        close: () => exclusive(() => raw.close()),
        transaction: work => exclusive(async () => {
            sqlite.exec('BEGIN IMMEDIATE');
            try {
                const result = await work(raw);
                sqlite.exec('COMMIT');
                return result;
            } catch (error) {
                sqlite.exec('ROLLBACK');
                throw error;
            }
        }),
    };
}

function sqliteDatabase(sqlite: DatabaseSync): Database {
    const getUser = (sql: string, value: SQLInputValue) =>
        sqlite.prepare(sql).get(value) as User | undefined;
    return {
        kind: 'sqlite',
        async transaction() { throw new Error('Transazioni annidate non supportate'); },
        async all(sql, params = []) { return sqlite.prepare(sql).all(...params) as SqlRow[]; },
        async run(sql, params = []) {
            const result = sqlite.prepare(sql).run(...params);
            return { changes: Number(result.changes), insertId: Number(result.lastInsertRowid) };
        },
        async findUserByEmail(email) { return getUser('SELECT * FROM users WHERE email = ?', email); },
        async findUserById(id) { return getUser('SELECT * FROM users WHERE id = ?', id); },
        async createUser(name, email, password) {
            sqlite.prepare('INSERT INTO users (name, email, password) VALUES (?, ?, ?)').run(name, email, password);
        },
        async updatePassword(id, password) {
            sqlite.prepare('UPDATE users SET password = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(password, id);
        },
        async check() { sqlite.prepare('SELECT 1').get(); },
        async close() { sqlite.close(); },
    };
}

function mysqlDatabase(pool: Pool | PoolConnection): Database {
    const getUser = async (sql: string, value: string | number): Promise<User | undefined> => {
        const [rows] = await pool.execute<(User & RowDataPacket)[]>(sql, [value]);
        return rows[0];
    };
    return {
        kind: 'mysql',
        async transaction(work, options) {
            if (!('getConnection' in pool)) throw new Error('Transazioni annidate non supportate');
            const connection = await pool.getConnection();
            try {
                if (options?.readOnlySnapshot) {
                    await connection.query('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
                    await connection.query('START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY');
                } else await connection.beginTransaction();
                const result = await work(mysqlDatabase(connection));
                await connection.commit();
                return result;
            } catch (error) {
                await connection.rollback();
                throw error;
            } finally {
                connection.release();
            }
        },
        async all(sql, params = []) {
            const [rows] = await pool.execute<RowDataPacket[]>(sql, params);
            return rows;
        },
        async run(sql, params = []) {
            const [result] = await pool.execute<ResultSetHeader>(sql, params);
            return { changes: result.affectedRows, insertId: result.insertId };
        },
        async findUserByEmail(email) { return getUser('SELECT id, name, email, password FROM users WHERE email = ?', email); },
        async findUserById(id) { return getUser('SELECT id, name, email, password FROM users WHERE id = ?', id); },
        async createUser(name, email, password) {
            await pool.execute<ResultSetHeader>('INSERT INTO users (name, email, password) VALUES (?, ?, ?)', [name, email, password]);
        },
        async updatePassword(id, password) {
            await pool.execute<ResultSetHeader>('UPDATE users SET password = ? WHERE id = ?', [password, id]);
        },
        async check() { await pool.execute('SELECT 1'); },
        async close() { if ('getConnection' in pool) await pool.end(); },
    };
}
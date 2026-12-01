import session from 'express-session';
import type { ClientRateLimitInfo, Store } from 'express-rate-limit';
import type { Database } from './database.ts';

function callbackError(error: unknown): Error { return error instanceof Error ? error : new Error('Errore database'); }

export class DatabaseSessionStore extends session.Store {
    constructor(privateDatabase: Database) {
        super();
        this.database = privateDatabase;
    }
    private database: Database;
    override get(sid: string, callback: (error: unknown, session?: session.SessionData | null) => void): void {
        this.database.all('SELECT data FROM node_sessions WHERE sid = ? AND expires_at > ?', [sid, Date.now()]).then(rows => {
            const data = rows[0]?.data;
            callback(null, typeof data === 'string' ? JSON.parse(data) as session.SessionData : null);
        }).catch(error => callback(callbackError(error)));
    }
    override set(sid: string, data: session.SessionData, callback?: (error?: unknown) => void): void {
        const expiry = data.cookie.expires ? new Date(data.cookie.expires).getTime() : Date.now() + 8 * 60 * 60 * 1000;
        const values = [sid, expiry, JSON.stringify(data)];
        const sql = this.database.kind === 'mysql'
            ? 'INSERT INTO node_sessions (sid, expires_at, data) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE expires_at = VALUES(expires_at), data = VALUES(data)'
            : 'INSERT INTO node_sessions (sid, expires_at, data) VALUES (?, ?, ?) ON CONFLICT(sid) DO UPDATE SET expires_at = excluded.expires_at, data = excluded.data';
        this.database.run(sql, values).then(() => callback?.()).catch(error => callback?.(callbackError(error)));
    }
    override destroy(sid: string, callback?: (error?: unknown) => void): void {
        this.database.run('DELETE FROM node_sessions WHERE sid = ?', [sid]).then(() => callback?.()).catch(error => callback?.(callbackError(error)));
    }
    override touch(sid: string, data: session.SessionData, callback?: (error?: unknown) => void): void {
        const expiry = data.cookie.expires ? new Date(data.cookie.expires).getTime() : Date.now() + 8 * 60 * 60 * 1000;
        this.database.run('UPDATE node_sessions SET expires_at = ? WHERE sid = ?', [expiry, sid]).then(() => callback?.()).catch(error => callback?.(callbackError(error)));
    }
}

export class DatabaseRateLimitStore implements Store {
    readonly localKeys = false;
    constructor(privateDatabase: Database, windowMs: number) {
        this.database = privateDatabase;
        this.windowMs = windowMs;
    }
    private database: Database;
    private windowMs: number;
    async get(key: string): Promise<ClientRateLimitInfo | undefined> {
        const row = (await this.database.all('SELECT hits, expires_at FROM node_rate_limits WHERE client_key = ? AND expires_at > ?', [key, Date.now()]))[0];
        return row ? { totalHits: Number(row.hits), resetTime: new Date(Number(row.expires_at)) } : undefined;
    }
    async increment(key: string): Promise<ClientRateLimitInfo> {
        const now = Date.now();
        const sql = this.database.kind === 'mysql'
            ? 'INSERT INTO node_rate_limits (client_key, expires_at, hits) VALUES (?, ?, 1) ON DUPLICATE KEY UPDATE hits = CASE WHEN expires_at <= ? THEN 1 ELSE hits + 1 END, expires_at = CASE WHEN expires_at <= ? THEN VALUES(expires_at) ELSE expires_at END'
            : 'INSERT INTO node_rate_limits (client_key, expires_at, hits) VALUES (?, ?, 1) ON CONFLICT(client_key) DO UPDATE SET hits = CASE WHEN expires_at <= ? THEN 1 ELSE hits + 1 END, expires_at = CASE WHEN expires_at <= ? THEN excluded.expires_at ELSE expires_at END';
        await this.database.run(sql, [key, now + this.windowMs, now, now]);
        const result = await this.get(key);
        if (!result) throw new Error('Contatore non disponibile');
        return result;
    }
    async decrement(key: string): Promise<void> { await this.database.run('UPDATE node_rate_limits SET hits = CASE WHEN hits > 0 THEN hits - 1 ELSE 0 END WHERE client_key = ?', [key]); }
    async resetKey(key: string): Promise<void> { await this.database.run('DELETE FROM node_rate_limits WHERE client_key = ?', [key]); }
}

export async function cleanExpired(database: Database): Promise<void> {
    await database.run('DELETE FROM node_sessions WHERE expires_at <= ?', [Date.now()]);
    await database.run('DELETE FROM node_rate_limits WHERE expires_at <= ?', [Date.now()]);
}
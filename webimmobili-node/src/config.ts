import { readFileSync } from 'node:fs';
import { isIP } from 'node:net';
import { isAbsolute } from 'node:path';
import type { ConnectionOptions } from 'mysql2/promise';

function port(value: string | undefined, fallback: number, name: string): number {
    const parsed = value === undefined ? fallback : Number(value);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65535) {
        throw new Error(`${name} deve essere una porta valida`);
    }
    return parsed;
}

export function serverConfig(env: NodeJS.ProcessEnv = process.env) {
    return {
        host: env.HOST || '127.0.0.1',
        port: port(env.PORT, 3000, 'PORT'),
    };
}

export function databaseBackend(env: NodeJS.ProcessEnv = process.env): 'sqlite' | 'mysql' {
    const backend = env.DB_DRIVER || 'sqlite';
    if (backend !== 'sqlite' && backend !== 'mysql') {
        throw new Error('DB_DRIVER deve essere sqlite oppure mysql');
    }
    return backend;
}

export function sqlitePath(env: NodeJS.ProcessEnv = process.env): string {
    return env.SQLITE_PATH || './storage/webimmobili.sqlite';
}

function readAbsoluteFile(path: string | undefined, name: string): Buffer | undefined {
    if (!path) return undefined;
    if (!isAbsolute(path)) throw new Error(`${name} deve essere un percorso assoluto`);
    return readFileSync(path);
}

export function databaseConfig(env: NodeJS.ProcessEnv = process.env): ConnectionOptions {
    const tlsMode = env.DB_TLS || 'off';
    if (tlsMode !== 'off' && tlsMode !== 'verify') throw new Error('DB_TLS deve essere off oppure verify');
    if (tlsMode === 'off' && env.DB_TLS_CA_PATH) throw new Error('DB_TLS_CA_PATH richiede DB_TLS=verify');
    if (env.DB_SOCKET_PATH && !isAbsolute(env.DB_SOCKET_PATH)) throw new Error('DB_SOCKET_PATH deve essere un percorso assoluto');
    if (env.DB_SOCKET_PATH && tlsMode === 'verify') throw new Error('Scegli un socket locale oppure TLS');
    const host = env.DB_HOST || '127.0.0.1';
    if (tlsMode === 'verify' && isIP(host)) throw new Error('DB_TLS=verify richiede un hostname presente nel certificato MySQL');
    const ca = readAbsoluteFile(env.DB_TLS_CA_PATH, 'DB_TLS_CA_PATH');
    const publicKey = readAbsoluteFile(env.DB_SERVER_PUBLIC_KEY_PATH, 'DB_SERVER_PUBLIC_KEY_PATH');
    return {
        host,
        port: port(env.DB_PORT, 3306, 'DB_PORT'),
        database: env.DB_NAME || 'webimmobili',
        user: env.DB_USER || 'root',
        password: env.DB_PASSWORD ?? '',
        charset: 'utf8mb4',
        dateStrings: true,
        supportBigNumbers: true,
        bigNumberStrings: true,
        ...(env.DB_SOCKET_PATH ? { socketPath: env.DB_SOCKET_PATH } : {}),
        ...(tlsMode === 'verify' ? { ssl: { rejectUnauthorized: true, verifyIdentity: true, ...(ca ? { ca } : {}) } } : {}),
        ...(publicKey ? { serverPublicKey: publicKey } : {}),
    };
}
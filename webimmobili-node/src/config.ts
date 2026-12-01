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

export function databaseConfig(env: NodeJS.ProcessEnv = process.env): ConnectionOptions {
    return {
        host: env.DB_HOST || '127.0.0.1',
        port: port(env.DB_PORT, 3306, 'DB_PORT'),
        database: env.DB_NAME || 'webimmobili',
        user: env.DB_USER || 'root',
        password: env.DB_PASSWORD ?? '',
        charset: 'utf8mb4',
        dateStrings: true,
        supportBigNumbers: true,
        bigNumberStrings: true,
    };
}
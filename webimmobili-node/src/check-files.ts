import { lstat, stat } from 'node:fs/promises';
import { basename, resolve } from 'node:path';
import type { Database } from './database.ts';

type MissingFile = { section: 'documenti' | 'foto'; id: number };

export async function checkFiles(database: Database, documentDir: string, photoDir: string): Promise<MissingFile[]> {
    const missing: MissingFile[] = [];
    for (const [section, directory] of [['documenti', documentDir], ['foto', photoDir]] as const) {
        if (!(await stat(directory)).isDirectory()) throw new Error(`La cartella ${section} non e valida.`);
        const rows = await database.all(`SELECT id, percorso_file FROM ${section} ORDER BY id`);
        for (const row of rows) {
            const name = typeof row.percorso_file === 'string' ? basename(row.percorso_file.replaceAll('\\', '/')) : '';
            if (!name || name === '.' || name === '..') { missing.push({ section, id: Number(row.id) }); continue; }
            try {
                if (!(await lstat(resolve(directory, name))).isFile()) missing.push({ section, id: Number(row.id) });
            } catch (error) {
                if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error;
                missing.push({ section, id: Number(row.id) });
            }
        }
    }
    return missing;
}
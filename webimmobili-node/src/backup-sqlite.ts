import { constants } from 'node:fs';
import { chmod, copyFile, lstat, mkdir, realpath, unlink, writeFile } from 'node:fs/promises';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { backup, DatabaseSync } from 'node:sqlite';
import { validateSqlitePath, validateStoragePaths } from './storage-config.ts';

type BackupOptions = { databasePath: string; documentDir: string; photoDir: string; destination: string };

function includesPath(parent: string, child: string): boolean {
    const path = relative(parent, child);
    return path === '' || (path !== '..' && !path.startsWith(`..${sep}`) && !isAbsolute(path));
}

export async function backupSqlite(options: BackupOptions): Promise<{ documenti: number; foto: number }> {
    const { databasePath, documentDir, photoDir, destination } = options;
    if (![databasePath, documentDir, photoDir, destination].every(isAbsolute)) throw new Error('Tutti i percorsi del backup devono essere assoluti.');
    const publicPaths = [fileURLToPath(new URL('../public/', import.meta.url)), fileURLToPath(new URL('../../webimmobili/public/', import.meta.url))];
    await validateSqlitePath(databasePath, publicPaths);
    await validateStoragePaths([documentDir, photoDir, dirname(destination)], publicPaths);
    const destinationParent = await realpath(dirname(destination));
    const target = join(destinationParent, basename(destination));
    const sources = await Promise.all([realpath(dirname(databasePath)), realpath(documentDir), realpath(photoDir)]);
    if (sources.some(source => includesPath(source, target))) throw new Error('La cartella di backup deve essere separata dalle cartelle sorgenti.');
    await mkdir(target, { mode: 0o700 });
    const marker = join(target, '.incomplete');
    await writeFile(marker, 'Backup incompleto. Non usare per il ripristino.\n', { flag: 'wx', mode: 0o600 });
    const snapshotPath = join(target, 'database.sqlite');
    const source = new DatabaseSync(databasePath, { readOnly: true, timeout: 5000 });
    try { await backup(source, snapshotPath); }
    finally { source.close(); }
    await chmod(snapshotPath, 0o600);
    const snapshot = new DatabaseSync(snapshotPath, { timeout: 5000 });
    const referenced: Record<'documenti' | 'foto', string[]> = { documenti: [], foto: [] };
    try {
        if (snapshot.prepare('PRAGMA user_version').get()?.user_version !== 2) throw new Error('Versione SQLite non supportata.');
        if (snapshot.prepare('PRAGMA integrity_check').get()?.integrity_check !== 'ok') throw new Error('Integrita SQLite non valida.');
        if (snapshot.prepare('PRAGMA foreign_key_check').all().length) throw new Error('Il database contiene relazioni non valide.');
        for (const section of ['documenti', 'foto'] as const) {
            const rows = snapshot.prepare(`SELECT percorso_file FROM ${section}`).all();
            for (const row of rows) {
                if (typeof row.percorso_file !== 'string') throw new Error('Percorso allegato non valido.');
                const name = basename(row.percorso_file.replaceAll('\\', '/'));
                if (!name || name === '.' || name === '..') throw new Error('Percorso allegato non valido.');
                referenced[section].push(name);
            }
        }
        snapshot.exec('DELETE FROM node_sessions; DELETE FROM node_rate_limits;');
    } finally { snapshot.close(); }
    const counts = { documenti: 0, foto: 0 };
    for (const [section, sourceDir] of [['documenti', documentDir], ['foto', photoDir]] as const) {
        const output = join(target, section);
        await mkdir(output, { mode: 0o700 });
        for (const name of new Set(referenced[section])) {
            const sourcePath = resolve(sourceDir, name);
            if (!(await lstat(sourcePath)).isFile()) throw new Error(`Allegato ${section} non disponibile o non regolare.`);
            const targetPath = join(output, name);
            await copyFile(sourcePath, targetPath, constants.COPYFILE_EXCL);
            await chmod(targetPath, 0o600);
            counts[section]++;
        }
    }
    await unlink(marker);
    return counts;
}
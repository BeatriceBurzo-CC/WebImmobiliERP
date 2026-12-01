import { access, lstat, realpath, stat } from 'node:fs/promises';
import { constants } from 'node:fs';
import { dirname, isAbsolute, relative, resolve } from 'node:path';

function overlaps(first: string, second: string): boolean {
    const within = (parent: string, child: string) => {
        const path = relative(parent, child);
        return path === '' || (path !== '..' && !path.startsWith(`..${process.platform === 'win32' ? '\\' : '/'}`) && !isAbsolute(path));
    };
    return within(first, second) || within(second, first);
}

export async function validateStoragePaths(paths: string[], publicPaths: string[]): Promise<void> {
    const publicRoots = await Promise.all(publicPaths.map(path => realpath(path)));
    for (const path of paths) {
        if (!isAbsolute(path)) throw new Error('Le cartelle di produzione devono usare percorsi assoluti.');
        const directory = await realpath(resolve(path));
        if (!(await stat(directory)).isDirectory()) throw new Error('La cartella di storage non e una directory.');
        await access(directory, constants.R_OK | constants.W_OK);
        if (publicRoots.some(publicRoot => overlaps(publicRoot, directory))) throw new Error('Le cartelle di storage non devono sovrapporsi a cartelle pubbliche.');
    }
}

export async function validateSqlitePath(path: string, publicPaths: string[]): Promise<void> {
    if (!isAbsolute(path)) throw new Error('SQLITE_PATH deve essere un percorso assoluto.');
    if (!(await lstat(path)).isFile()) throw new Error('Il database SQLite deve essere un file regolare esistente.');
    const databasePath = await realpath(path);
    await access(databasePath, constants.R_OK | constants.W_OK);
    await validateStoragePaths([dirname(databasePath)], publicPaths);
}
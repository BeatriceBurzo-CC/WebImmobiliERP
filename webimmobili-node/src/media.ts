import { randomBytes } from 'node:crypto';
import { constants } from 'node:fs';
import { chmod, copyFile, lstat, mkdir, open, rename, unlink } from 'node:fs/promises';
import { basename, extname, resolve } from 'node:path';
import { Router } from 'express';
import type { ErrorRequestHandler, Request, Response } from 'express';
import multer from 'multer';
import type { Database, SqlRow } from './database.ts';
import { flash } from './view-helpers.ts';

type Section = 'documenti' | 'foto';
const categories: Record<string, string> = { APE: 'APE', PLANIMETRIA: 'PLANIMETRIE', ATTO_PROVENIENZA: 'DOCUMENTI PROPRIETA', INCARICO_FIRMATO: 'INCARICO', VISURA_CATASTALE: 'VISURE E CATASTO', CONFORMITA_URBANISTICA: 'CONFORMITA URBANISTICA' };
const statuses: Record<string, string> = { ape: 'APE', planimetria: 'PLANIMETRIE', atto_provenienza: 'DOCUMENTI PROPRIETA', incarico_firmato: 'INCARICO', visura_catastale: 'VISURE E CATASTO', conformita_urbanistica: 'CONFORMITA URBANISTICA' };
const mimeTypes: Record<string, string> = { '.pdf': 'application/pdf', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
function parseId(value: unknown): number | null { return typeof value === 'string' && /^[1-9]\d{0,8}$/.test(value) ? Number(value) : null; }
function root(section: Section): string { return resolve(section === 'foto' ? process.env.PHOTO_DIR || './storage/foto' : process.env.DOCUMENT_DIR || './storage/documenti'); }
function pathFor(section: Section, value: unknown): string | null {
    if (typeof value !== 'string') return null;
    const name = basename(value.replaceAll('\\', '/'));
    if (!name || name === '.' || name === '..') return null;
    return resolve(root(section), name);
}
function mime(buffer: Buffer): string | null {
    if (buffer.subarray(0, 4).equals(Buffer.from('%PDF'))) return 'application/pdf';
    if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
    if (buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'image/jpeg';
    if (buffer.subarray(0, 4).equals(Buffer.from('RIFF')) && buffer.subarray(8, 12).equals(Buffer.from('WEBP'))) return 'image/webp';
    return null;
}
async function fileMime(path: string): Promise<string | null> {
    const file = await open(path, 'r');
    try {
        const head = Buffer.alloc(12);
        const { bytesRead } = await file.read(head, 0, head.length, 0);
        return mime(head.subarray(0, bytesRead));
    } finally { await file.close(); }
}
function category(name: string): string | undefined {
    const stem = basename(name, extname(name)).toUpperCase();
    return Object.entries(categories).find(([suffix]) => stem.endsWith(`_${suffix}`))?.[1];
}
async function syncStatuses(database: Database, id: number): Promise<void> {
    const uploaded = new Set((await database.all('SELECT DISTINCT categoria FROM documenti WHERE immobile_id = ?', [id])).map(row => row.categoria));
    const values = Object.entries(statuses).map(([, categoryName]) => uploaded.has(categoryName) ? 'Completi' : 'Mancanti');
    await database.run(`UPDATE immobili SET ${Object.keys(statuses).map(field => `${field} = ?`).join(', ')}, stato_documenti = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`, [...values, values.includes('Mancanti') ? 'Mancanti' : 'Completi', id]);
}
async function findMedia(database: Database, section: Section, id: number | null): Promise<SqlRow | undefined> {
    return id ? (await database.all(`SELECT * FROM ${section} WHERE id = ?`, [id]))[0] : undefined;
}

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const incomingStorage = multer.diskStorage({
    destination: (_request, file, callback) => {
        const directory = resolve(root(file.fieldname.startsWith('foto') ? 'foto' : 'documenti'), '.incoming');
        mkdir(directory, { recursive: true, mode: 0o700 }).then(() => callback(null, directory)).catch(error => callback(error, directory));
    },
    filename: (_request, _file, callback) => callback(null, randomBytes(24).toString('hex')),
});
const propertyFormParser = multer({ storage: incomingStorage, defParamCharset: 'utf8', limits: { fileSize: MAX_UPLOAD_BYTES, files: 120, fields: 80, fieldSize: 70 * 1024 } })
    .fields([{ name: 'documenti[]', maxCount: 20 }, { name: 'foto[]', maxCount: 100 }]);

export type FormFiles = { documenti: Express.Multer.File[]; foto: Express.Multer.File[] };

// Legge il form immobile (testo e allegati); un errore di caricamento diventa un messaggio per il campo allegati.
export function parsePropertyForm(request: Request, response: Response): Promise<{ files: FormFiles; error: string | null }> {
    return new Promise((resolvePromise, reject) => {
        propertyFormParser(request, response, error => {
            const grouped = (request.files ?? {}) as Record<string, Express.Multer.File[]>;
            const files = { documenti: grouped['documenti[]'] ?? [], foto: grouped['foto[]'] ?? [] };
            if (error instanceof multer.MulterError) resolvePromise({ files, error: error.code === 'LIMIT_FILE_SIZE' ? 'Un file supera la dimensione massima di 10 MB.' : 'Caricamento non valido: troppi file o campi.' });
            else if (error) reject(error);
            else resolvePromise({ files, error: null });
        });
    });
}

export async function discardUploads(files: Express.Multer.File[]): Promise<void> {
    await Promise.allSettled(files.map(file => unlink(file.path)));
}

export async function validateMedia(section: Section, files: Express.Multer.File[]): Promise<string[]> {
    const errors: string[] = [];
    for (const file of files) {
        const name = basename(file.originalname.replaceAll('\\', '/'));
        const extension = extname(name).toLowerCase();
        if (file.size > MAX_UPLOAD_BYTES) { errors.push(`«${name}»: supera la dimensione massima di 10 MB.`); continue; }
        const detected = await fileMime(file.path);
        const valid = Boolean(mimeTypes[extension] && mimeTypes[extension] === detected && (section === 'foto' ? detected !== 'application/pdf' : detected !== 'image/webp'));
        if (!valid) errors.push(section === 'foto' ? `«${name}»: sono ammesse solo immagini JPG, PNG o WEBP.` : `«${name}»: sono ammessi solo file PDF, JPG o PNG.`);
        else if (section === 'documenti' && !category(name)) errors.push(`«${name}»: il nome deve terminare con un suffisso valido (_APE, _PLANIMETRIA, _ATTO_PROVENIENZA, _INCARICO_FIRMATO, _VISURA_CATASTALE, _CONFORMITA_URBANISTICA).`);
    }
    return errors;
}

// Salva file gia validati; in caso di errore rimuove quanto scritto e propaga l'eccezione.
export async function storeMedia(database: Database, section: Section, id: number, files: Express.Multer.File[], userId: number): Promise<number> {
    const written: string[] = [];
    try {
        await database.transaction(async transaction => {
            const current = section === 'foto' ? (await transaction.all('SELECT MAX(ordine) AS massimo FROM foto WHERE immobile_id = ?', [id]))[0] : undefined;
            let order = Number(current?.massimo ?? -1);
            for (const file of files) {
                const extension = extname(file.originalname).toLowerCase();
                const stored = `${randomBytes(16).toString('hex')}${extension}`;
                const path = resolve(root(section), stored);
                await copyFile(file.path, path, constants.COPYFILE_EXCL);
                written.push(path);
                await chmod(path, 0o600);
                const original = basename(file.originalname.replaceAll('\\', '/')).slice(0, 255);
                if (section === 'foto') await transaction.run('INSERT INTO foto (immobile_id, percorso_file, nome_originale, ordine, caricato_da_id) VALUES (?, ?, ?, ?, ?)', [id, stored, original, ++order, userId]);
                else await transaction.run('INSERT INTO documenti (immobile_id, categoria, percorso_file, nome_originale, caricato_da_id) VALUES (?, ?, ?, ?, ?)', [id, category(original)!, stored, original, userId]);
            }
            if (section === 'documenti') await syncStatuses(transaction, id);
        });
    } catch (error) {
        await Promise.allSettled(written.map(path => unlink(path)));
        throw error;
    }
    return files.length;
}

export async function deleteProperty(database: Database, id: number): Promise<void> {
    const staged: { original: string; temporary: string }[] = [];
    try {
        await database.transaction(async transaction => {
            const lock = transaction.kind === 'mysql' ? ' FOR UPDATE' : '';
            const property = await transaction.all(`SELECT id FROM immobili WHERE id = ?${lock}`, [id]);
            if (!property.length) throw new Error('Immobile non trovato.');
            const documents = await transaction.all('SELECT percorso_file FROM documenti WHERE immobile_id = ?', [id]);
            const photos = await transaction.all('SELECT percorso_file FROM foto WHERE immobile_id = ?', [id]);
            for (const [section, items] of [['documenti', documents], ['foto', photos]] as const) {
                for (const item of items) {
                    const original = pathFor(section, item.percorso_file);
                    if (!original || staged.some(entry => entry.original === original)) continue;
                    const temporary = `${original}.deleting-${randomBytes(16).toString('hex')}`;
                    try {
                        if (!(await lstat(original)).isFile()) throw new Error('File non regolare.');
                        await rename(original, temporary);
                        staged.push({ original, temporary });
                    } catch (error) {
                        if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error;
                    }
                }
            }
            await transaction.run('DELETE FROM immobili WHERE id = ?', [id]);
        });
    } catch (error) {
        const restored = await Promise.allSettled(staged.map(item => rename(item.temporary, item.original)));
        if (restored.some(result => result.status === 'rejected')) console.error('Ripristino di alcuni allegati non riuscito: controllare i file .deleting nella cartella privata.');
        throw error;
    }
    const deleted = await Promise.allSettled(staged.map(item => unlink(item.temporary)));
    if (deleted.some(result => result.status === 'rejected')) console.error('Rimozione di alcuni file temporanei non riuscita: controllare i file .deleting nella cartella privata.');
}

export function mediaRouter(database: Database, section: Section) {
    const router = Router();
    const storage = multer.diskStorage({
        destination: (_request, _file, callback) => {
            const directory = resolve(root(section), '.incoming');
            mkdir(directory, { recursive: true, mode: 0o700 }).then(() => callback(null, directory)).catch(error => callback(error, directory));
        },
        filename: (_request, _file, callback) => callback(null, randomBytes(24).toString('hex')),
    });
    const upload = multer({ storage, defParamCharset: 'utf8', limits: { fileSize: 10 * 1024 * 1024, files: 6, fields: 4, fieldSize: 1024 } });
    router.get('/:id', async (request, response) => {
        const item = await findMedia(database, section, parseId(request.params.id));
        const path = item && pathFor(section, item.percorso_file);
        if (!item || !path || !mimeTypes[extname(path).toLowerCase()]) { response.status(404).send('File non trovato.'); return; }
        try {
            if (!(await lstat(path)).isFile()) throw new Error('not a file');
        } catch { response.status(404).send('File non trovato.'); return; }
        if (request.query.download !== undefined) response.attachment(String(item.nome_originale || basename(path)));
        else response.set('Content-Disposition', 'inline');
        response.type(mimeTypes[extname(path).toLowerCase()]!).sendFile(path);
    });
    router.post('/upload/:propertyId', upload.array('files', 6), async (request, response) => {
        const files = request.files as Express.Multer.File[];
        try {
            const id = parseId(request.params.propertyId);
            if (!id || !(await database.all('SELECT id FROM immobili WHERE id = ?', [id])).length) { response.status(404).send('Immobile non trovato.'); return; }
            if (!files?.length) { response.status(400).send('Seleziona almeno un file.'); return; }
            const errors = await validateMedia(section, files);
            if (errors.length) { response.status(400).send(errors.join(' ')); return; }
            await storeMedia(database, section, id, files, Number(response.locals.user.id));
        } finally {
            await discardUploads(files ?? []);
        }
        response.sendStatus(204);
    });
    router.post('/:id/cover', async (request, response) => {
        if (section !== 'foto') { response.status(404).send('Non trovato.'); return; }
        const item = await findMedia(database, section, parseId(request.params.id));
        if (!item) { response.status(404).send('Foto non trovata.'); return; }
        const minimum = (await database.all('SELECT MIN(ordine) AS minimo FROM foto WHERE immobile_id = ?', [Number(item.immobile_id)]))[0];
        await database.run('UPDATE foto SET ordine = ? WHERE id = ?', [Number(minimum?.minimo ?? 0) - 1, Number(item.id)]);
        flash(request, 'success', 'Foto di copertina aggiornata.');
        response.redirect(`/immobili/${item.immobile_id}/edit`);
    });
    router.post('/:id/delete', async (request, response) => {
        const item = await findMedia(database, section, parseId(request.params.id));
        if (!item) { response.status(404).send('File non trovato.'); return; }
        await database.transaction(async transaction => {
            await transaction.run(`DELETE FROM ${section} WHERE id = ?`, [Number(item.id)]);
            if (section === 'documenti') await syncStatuses(transaction, Number(item.immobile_id));
        });
        const path = pathFor(section, item.percorso_file);
        if (path) {
            try { await unlink(path); } catch (error) { if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error; }
        }
        flash(request, 'success', section === 'foto' ? 'Foto eliminata.' : 'Documento eliminato.');
        response.redirect(`/immobili/${item.immobile_id}/edit`);
    });
    const uploadError: ErrorRequestHandler = (error, _request, response, next) => {
        if (error instanceof multer.MulterError) { response.status(400).send('Caricamento non valido: massimo 6 file da 10 MB ciascuno.'); return; }
        next(error);
    };
    router.use(uploadError);
    return router;
}
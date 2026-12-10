import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import express from 'express';
import rateLimit from 'express-rate-limit';
import type { Store as RateLimitStore } from 'express-rate-limit';
import session from 'express-session';
import type { Request, Response, NextFunction } from 'express';
import type { Database } from './database.ts';
import { clientiRouter } from './clienti.ts';
import { csrfToken, verifyCsrf } from './csrf.ts';
import { immobiliRouter } from './immobili.ts';
import { attivitaRouter } from './attivita.ts';
import { opzioniRouter } from './opzioni.ts';
import { scadenzeRouter } from './scadenze.ts';
import { mediaRouter } from './media.ts';
import { dashboardHandler, searchHandler } from './dashboard.ts';
import { legacyRedirect } from './legacy.ts';
import { addDays, flash, renderError, takeFlashes, today, viewHelpers } from './view-helpers.ts';

declare module 'express-session' {
    interface SessionData {
        userId?: number;
        csrf?: string;
        flash?: Array<[string, string]>;
    }
}

async function passwordMatches(password: string, hash: string): Promise<boolean> {
    if (!/^\$2[aby]\$\d{2}\$/.test(hash)) return false;
    return bcrypt.compare(password, hash.replace(/^\$2y\$/, () => '$2b$'));
}

function regenerate(request: Request): Promise<void> {
    return new Promise((resolve, reject) => request.session.regenerate(error => error ? reject(error) : resolve()));
}

type AppOptions = { production?: boolean; sessionStore?: session.Store; limiterStore?: RateLimitStore; trustProxy?: boolean };

export function createApp(database: Database, secret: string, options: AppOptions = {}) {
    if (options.production && (!options.sessionStore || !options.limiterStore || Buffer.byteLength(secret) < 32)) {
        throw new Error('Configurazione di sicurezza produzione incompleta.');
    }
    const app = express();
    if (options.trustProxy) app.set('trust proxy', 1);
    app.disable('x-powered-by');
    app.set('view engine', 'ejs');
    app.set('views', fileURLToPath(new URL('../views/', import.meta.url)));
    Object.assign(app.locals, viewHelpers);
    app.use((_request, response, next) => {
        response.set({ 'X-Frame-Options': 'SAMEORIGIN', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'Cache-Control': 'no-store' });
        next();
    });
    app.use('/assets', express.static(fileURLToPath(new URL('../../webimmobili/public/assets/', import.meta.url))));
    app.use('/images', express.static(fileURLToPath(new URL('../../webimmobili/public/images/', import.meta.url))));
    // Stesso script del progetto PHP: cambia solo il percorso degli import perche gli stili sono gia collegati dal layout.
    const sharedScript = readFileSync(fileURLToPath(new URL('../../webimmobili/public/assets/app.js', import.meta.url)), 'utf8').replace(/^import '\.\/style\.css';\r?\n/m, '').replace("'./qr.js'", "'/assets/qr.js'");
    app.get('/node-assets/app.js', (_request, response) => { response.type('text/javascript').send(sharedScript); });
    app.use(express.urlencoded({ extended: false, limit: '16kb' }));
    app.use(session({ name: 'webimmobili_node_session', secret, resave: false, saveUninitialized: false, ...(options.sessionStore ? { store: options.sessionStore } : {}), cookie: { httpOnly: true, sameSite: 'lax', secure: Boolean(options.production), maxAge: 8 * 60 * 60 * 1000 } }));
    app.use((request, response, next) => {
        // Il token si crea solo quando una pagina lo usa davvero (anche per le pagine di errore).
        Object.defineProperty(response.locals, 'csrf', { get: () => csrfToken(request), set: () => undefined, configurable: true, enumerable: true });
        Object.assign(response.locals, { takeFlashes: () => takeFlashes(request), title: '', section: request.path.split('/')[1] || 'dashboard', searchQuery: typeof request.query.q === 'string' ? request.query.q.trim() : '', navBadges: { scadenze: 0, attivita: 0 } });
        next();
    });
    app.get('/index.php', legacyRedirect);

    const limiter = rateLimit({ windowMs: 5 * 60 * 1000, limit: 5, standardHeaders: 'draft-7', legacyHeaders: false, message: 'Troppi tentativi. Riprova tra qualche minuto.', ...(options.limiterStore ? { store: options.limiterStore } : {}) });
    const requireLogin = async (request: Request, response: Response, next: NextFunction) => {
        const user = request.session.userId ? await database.findUserById(request.session.userId) : undefined;
        if (!user) { response.redirect('/login'); return; }
        response.locals.user = user;
        next();
    };
    const requirePage = async (request: Request, response: Response, next: NextFunction) => {
        await requireLogin(request, response, async (error?: unknown) => {
            if (error || !response.locals.user) { next(error); return; }
            const [deadlines, calls] = await Promise.all([
                database.all('SELECT COUNT(*) AS n FROM scadenze WHERE completata = 0 AND data <= ?', [addDays(today(), 30)]),
                database.all('SELECT COUNT(*) AS n FROM attivita WHERE prossimo_richiamo IS NOT NULL AND prossimo_richiamo <= ?', [today()]),
            ]);
            response.locals.navBadges = { scadenze: Number(deadlines[0]?.n ?? 0), attivita: Number(calls[0]?.n ?? 0) };
            next();
        });
    };

    app.get('/login', (request, response) => {
        if (request.session.userId) { response.redirect('/'); return; }
        response.render('layout_guest', { page: 'login', csrf: csrfToken(request), error: null, email: '' });
    });
    app.post('/login', limiter, verifyCsrf, async (request, response) => {
        const email = typeof request.body.email === 'string' ? request.body.email.trim() : '';
        const password = typeof request.body.password === 'string' ? request.body.password : '';
        const user = await database.findUserByEmail(email);
        if (!user || !await passwordMatches(password, user.password)) {
            response.status(401).render('layout_guest', { page: 'login', csrf: csrfToken(request), error: 'Credenziali non valide.', email });
            return;
        }
        await regenerate(request);
        request.session.userId = user.id;
        response.redirect('/');
    });
    app.get('/', requirePage, (request, response, next) => { response.locals.csrf = csrfToken(request); next(); }, dashboardHandler(database));
    app.get('/search', requirePage, (request, response, next) => { response.locals.csrf = csrfToken(request); next(); }, searchHandler(database));
    app.get('/password', requirePage, (request, response) => response.render('layout', { title: 'Cambia password', page: 'password', csrf: csrfToken(request), errors: {} }));
    app.post('/password', requirePage, limiter, verifyCsrf, async (request, response) => {
        const current = typeof request.body.password_attuale === 'string' ? request.body.password_attuale : '';
        const password = typeof request.body.password_nuova === 'string' ? request.body.password_nuova : '';
        const confirmation = typeof request.body.password_conferma === 'string' ? request.body.password_conferma : '';
        const errors: Record<string, string> = {};
        if (!await passwordMatches(current, response.locals.user.password)) errors.password_attuale = 'La password attuale non è corretta.';
        if ([...password].length < 8) errors.password_nuova = 'La nuova password deve contenere almeno 8 caratteri.';
        else if (bcrypt.truncates(password) || password.includes('\0')) errors.password_nuova = 'La nuova password non può superare 72 byte.';
        else if (password !== confirmation) errors.password_conferma = 'Le password non coincidono.';
        if (Object.keys(errors).length) {
            response.status(400).render('layout', { title: 'Cambia password', page: 'password', csrf: csrfToken(request), errors });
            return;
        }
        const hash = (await bcrypt.hash(password, 12)).replace(/^\$2[ab]\$/, () => '$2y$');
        await database.updatePassword(response.locals.user.id, hash);
        await regenerate(request);
        request.session.userId = response.locals.user.id;
        flash(request, 'success', 'Password aggiornata.');
        response.redirect('/');
    });
    app.post('/logout', requireLogin, verifyCsrf, (request, response, next) => {
        request.session.destroy(error => {
            if (error) { next(error); return; }
            response.clearCookie('webimmobili_node_session');
            response.redirect('/login');
        });
    });
    app.use('/clienti', requirePage, (request, response, next) => {
        response.locals.csrf = csrfToken(request);
        if (request.method === 'POST') verifyCsrf(request, response, next);
        else next();
    }, clientiRouter(database));
    app.use('/immobili', requirePage, (request, response, next) => {
        response.locals.csrf = csrfToken(request);
        // Il form immobile e multipart: il token si controlla dopo aver letto il corpo.
        if (request.method === 'POST' && !(request.path === '/save' && request.is('multipart/form-data'))) verifyCsrf(request, response, next);
        else next();
    }, immobiliRouter(database));
    const sections = { scadenze: scadenzeRouter(database), attivita: attivitaRouter(database), opzioni: opzioniRouter(database) };
    for (const [section, router] of Object.entries(sections)) {
        app.use(`/${section}`, requirePage, (request, response, next) => {
            response.locals.csrf = csrfToken(request);
            if (request.method === 'POST') verifyCsrf(request, response, next);
            else next();
        }, router);
    }
    for (const section of ['documenti', 'foto'] as const) {
        app.use(`/${section}`, requireLogin, (request, response, next) => {
            response.locals.csrf = csrfToken(request);
            if (request.method === 'POST') verifyCsrf(request, response, next);
            else next();
        }, mediaRouter(database, section));
    }
    app.use((request, response, next) => (request.session.userId ? requirePage(request, response, next) : next()), (request, response) => {
        response.locals.csrf = csrfToken(request);
        renderError(response, 404, 'Pagina non trovata.', Boolean(response.locals.user));
    });
    app.use((error: unknown, request: Request, response: Response, _next: NextFunction) => {
        const code = error instanceof Error && 'code' in error && typeof error.code === 'string'
            && /^(?:ER_|SQLITE_|ECONN|ETIMEDOUT)[A-Z0-9_]{0,60}$/.test(error.code) ? error.code : 'INTERNAL_ERROR';
        const route = request.path === '/login' ? '/login' : 'altra rotta';
        console.error(`Errore ${request.method} ${route}: ${code}`);
        if (response.headersSent) { response.destroy(); return; }
        response.status(500).send('Errore interno.');
    });
    return app;
}
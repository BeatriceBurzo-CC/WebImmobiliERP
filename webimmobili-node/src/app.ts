import { randomBytes, timingSafeEqual } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import express from 'express';
import rateLimit from 'express-rate-limit';
import type { Store as RateLimitStore } from 'express-rate-limit';
import session from 'express-session';
import type { Request, Response, NextFunction } from 'express';
import type { Database } from './database.ts';
import { clientiRouter } from './clienti.ts';
import { immobiliRouter } from './immobili.ts';
import { gestionaleRouter } from './gestionale.ts';
import { mediaRouter } from './media.ts';
import { dashboardHandler, searchHandler } from './dashboard.ts';
import { legacyRedirect } from './legacy.ts';

declare module 'express-session' {
    interface SessionData {
        userId?: number;
        csrf?: string;
    }
}

function csrfToken(request: Request): string {
    request.session.csrf ??= randomBytes(32).toString('hex');
    return request.session.csrf;
}

function verifyCsrf(request: Request, response: Response, next: NextFunction): void {
    const expected = request.session.csrf;
    const supplied: unknown = request.body?._csrf ?? request.get('x-csrf-token');
    if (!expected || typeof supplied !== 'string') {
        response.status(403).send('Sessione scaduta: ricarica la pagina e riprova.');
        return;
    }
    const left = Buffer.from(expected);
    const right = Buffer.from(supplied);
    if (left.length !== right.length || !timingSafeEqual(left, right)) {
        response.status(403).send('Sessione scaduta: ricarica la pagina e riprova.');
        return;
    }
    next();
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
    app.use((_request, response, next) => {
        response.set({ 'X-Frame-Options': 'SAMEORIGIN', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'Cache-Control': 'no-store' });
        next();
    });
    app.use('/assets', express.static(fileURLToPath(new URL('../../webimmobili/public/assets/', import.meta.url))));
    app.use('/images', express.static(fileURLToPath(new URL('../../webimmobili/public/images/', import.meta.url))));
    app.use('/node-assets', express.static(fileURLToPath(new URL('../public/', import.meta.url))));
    app.use(express.urlencoded({ extended: false, limit: '16kb' }));
    app.use(session({ name: 'webimmobili_node_session', secret, resave: false, saveUninitialized: false, ...(options.sessionStore ? { store: options.sessionStore } : {}), cookie: { httpOnly: true, sameSite: 'lax', secure: Boolean(options.production), maxAge: 8 * 60 * 60 * 1000 } }));
    app.get('/index.php', legacyRedirect);

    const limiter = rateLimit({ windowMs: 5 * 60 * 1000, limit: 5, standardHeaders: 'draft-7', legacyHeaders: false, message: 'Troppi tentativi. Riprova tra qualche minuto.', ...(options.limiterStore ? { store: options.limiterStore } : {}) });
    const requireLogin = async (request: Request, response: Response, next: NextFunction) => {
        const user = request.session.userId ? await database.findUserById(request.session.userId) : undefined;
        if (!user) { response.redirect('/login'); return; }
        response.locals.user = user;
        next();
    };

    app.get('/login', (request, response) => {
        if (request.session.userId) { response.redirect('/'); return; }
        response.render('login', { csrf: csrfToken(request), error: null, email: '' });
    });
    app.post('/login', limiter, verifyCsrf, async (request, response) => {
        const email = typeof request.body.email === 'string' ? request.body.email.trim() : '';
        const password = typeof request.body.password === 'string' ? request.body.password : '';
        const user = await database.findUserByEmail(email);
        if (!user || !await passwordMatches(password, user.password)) {
            response.status(401).render('login', { csrf: csrfToken(request), error: 'Credenziali non valide.', email });
            return;
        }
        await regenerate(request);
        request.session.userId = user.id;
        response.redirect('/');
    });
    app.get('/', requireLogin, (request, response, next) => { response.locals.csrf = csrfToken(request); next(); }, dashboardHandler(database));
    app.get('/search', requireLogin, (request, response, next) => { response.locals.csrf = csrfToken(request); next(); }, searchHandler(database));
    app.get('/password', requireLogin, (request, response) => response.render('password', { csrf: csrfToken(request), error: null }));
    app.post('/password', requireLogin, limiter, verifyCsrf, async (request, response) => {
        const current = typeof request.body.password_attuale === 'string' ? request.body.password_attuale : '';
        const password = typeof request.body.password_nuova === 'string' ? request.body.password_nuova : '';
        const confirmation = typeof request.body.password_conferma === 'string' ? request.body.password_conferma : '';
        let error: string | null = null;
        if (!await passwordMatches(current, response.locals.user.password)) error = 'La password attuale non e corretta.';
        else if ([...password].length < 8 || bcrypt.truncates(password) || password.includes('\0')) error = 'La nuova password deve avere almeno 8 caratteri e non superare 72 byte.';
        else if (password !== confirmation) error = 'Le password non coincidono.';
        if (error) { response.status(400).render('password', { csrf: csrfToken(request), error }); return; }
        const hash = (await bcrypt.hash(password, 12)).replace(/^\$2[ab]\$/, () => '$2y$');
        await database.updatePassword(response.locals.user.id, hash);
        await regenerate(request);
        request.session.userId = response.locals.user.id;
        response.redirect('/');
    });
    app.post('/logout', requireLogin, verifyCsrf, (request, response, next) => {
        request.session.destroy(error => {
            if (error) { next(error); return; }
            response.clearCookie('webimmobili_node_session');
            response.redirect('/login');
        });
    });
    app.use('/clienti', requireLogin, (request, response, next) => {
        response.locals.csrf = csrfToken(request);
        if (request.method === 'POST') verifyCsrf(request, response, next);
        else next();
    }, clientiRouter(database));
    app.use('/immobili', requireLogin, (request, response, next) => {
        response.locals.csrf = csrfToken(request);
        if (request.method === 'POST') verifyCsrf(request, response, next);
        else next();
    }, immobiliRouter(database));
    for (const section of ['scadenze', 'attivita', 'opzioni'] as const) {
        app.use(`/${section}`, requireLogin, (request, response, next) => {
            response.locals.csrf = csrfToken(request);
            if (request.method === 'POST') verifyCsrf(request, response, next);
            else next();
        }, gestionaleRouter(database, section));
    }
    for (const section of ['documenti', 'foto'] as const) {
        app.use(`/${section}`, requireLogin, (request, response, next) => {
            response.locals.csrf = csrfToken(request);
            if (request.method === 'POST') verifyCsrf(request, response, next);
            else next();
        }, mediaRouter(database, section));
    }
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
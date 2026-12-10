import { randomBytes, timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { renderError } from './view-helpers.ts';

export function csrfToken(request: Request): string {
    request.session.csrf ??= randomBytes(32).toString('hex');
    return request.session.csrf;
}

export function csrfValid(request: Request): boolean {
    const expected = request.session.csrf;
    const supplied: unknown = request.body?._csrf ?? request.get('x-csrf-token');
    if (!expected || typeof supplied !== 'string') return false;
    const left = Buffer.from(expected);
    const right = Buffer.from(supplied);
    return left.length === right.length && timingSafeEqual(left, right);
}

export const CSRF_MESSAGE = 'Sessione scaduta: ricarica la pagina e riprova.';

export function verifyCsrf(request: Request, response: Response, next: NextFunction): void {
    if (!csrfValid(request)) { renderError(response, 403, CSRF_MESSAGE, Boolean(response.locals.user)); return; }
    next();
}

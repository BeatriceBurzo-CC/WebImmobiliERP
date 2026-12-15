import type { Request, Response } from 'express';
import { constants } from './constants.ts';

// Helper di presentazione equivalenti a quelli PHP (helpers.php): stessi nomi logici e stesso HTML.
export type Option = [string | number, string];
export type Errors = Record<string, string>;
type Row = Record<string, unknown>;

export const APP_NAME = 'WEB IMMOBILI';

export function e(value: unknown): string {
    return String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#039;');
}

export function options(values: Iterable<string>): Option[] {
    return [...values].map(value => [value, value]);
}

function numberFormat(value: number, decimals: number): string {
    const [integer = '0', fraction] = Math.abs(value).toFixed(decimals).split('.');
    const grouped = integer.replaceAll(/\B(?=(\d{3})+(?!\d))/g, '.');
    const negative = value < 0 && Number(`${integer}.${fraction ?? '0'}`) !== 0;
    return `${negative ? '-' : ''}${grouped}${fraction ? `,${fraction}` : ''}`;
}

export function fmtDate(date: unknown): string {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(date ?? ''));
    return match ? `${match[3]}/${match[2]}/${match[1]}` : '—';
}

export function fmtDatetime(date: unknown): string {
    const match = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/.exec(String(date ?? ''));
    return match ? `${match[3]}/${match[2]}/${match[1]} ${match[4] ?? '00'}:${match[5] ?? '00'}` : '—';
}

export function fmtMoney(value: unknown, decimals = 2): string {
    return value === null || value === undefined || value === '' ? '—' : `€ ${numberFormat(Number(value), decimals)}`;
}

export function fmtNumber(value: unknown, decimals = 0): string {
    return value === null || value === undefined || value === '' ? '—' : numberFormat(Number(value), decimals);
}

export function badge(value: unknown, color = 'gray'): string {
    return value === null || value === undefined || value === '' ? '—' : `<span class="badge badge-${e(color)}">${e(value)}</span>`;
}

export function selectOptions(list: Option[], selected: unknown, placeholder: string | null = '— Seleziona —'): string {
    let html = placeholder === null ? '' : `<option value="">${e(placeholder)}</option>`;
    const current = (Array.isArray(selected) ? selected : [selected]).map(item => String(item ?? ''));
    for (const [value, label] of list) html += `<option value="${e(value)}"${current.includes(String(value)) && String(value) !== '' ? ' selected' : ''}>${e(label)}</option>`;
    return html;
}

export function fieldHint(hint: string): string {
    return hint ? `<small class="help">${e(hint)}</small>` : '';
}

export function fieldError(errors: Errors, field: string): string {
    return errors[field] ? `<p class="field-error">${e(errors[field])}</p>` : '';
}

export function inputField(record: Row, errors: Errors, name: string, label: string, type = 'text', attributes = '', hint = '', prefix = '', suffix = ''): string {
    const value = record[name] ?? '';
    const required = attributes.includes('required') ? ' <span class="req">obbligatorio</span>' : '';
    let control = type === 'textarea'
        ? `<textarea name="${e(name)}" rows="6" ${attributes}>${e(value)}</textarea>`
        : `<input type="${e(type)}" name="${e(name)}" value="${e(value)}" ${attributes}>`;
    if (prefix || suffix) control = `<div class="input-affix">${prefix ? `<span class="affix">${e(prefix)}</span>` : ''}${control}${suffix ? `<span class="affix">${e(suffix)}</span>` : ''}</div>`;
    return `<label class="field${errors[name] ? ' has-error' : ''}"><span>${e(label)}${required}</span>${control}${fieldHint(hint)}${fieldError(errors, name)}</label>`;
}

export function selectField(record: Row, errors: Errors, name: string, label: string, list: Option[], attributes = '', hint = '', placeholder: string | null = '— Seleziona —'): string {
    const required = attributes.includes('required') ? ' <span class="req">obbligatorio</span>' : '';
    return `<label class="field${errors[name] ? ' has-error' : ''}"><span>${e(label)}${required}</span><select name="${e(name)}" ${attributes}>${selectOptions(list, record[name], placeholder)}</select>${fieldHint(hint)}${fieldError(errors, name)}</label>`;
}

export function infoList(rows: Array<[string, string | null | undefined]>): string {
    const html = rows.filter(([, value]) => value !== null && value !== undefined && value !== '').map(([label, value]) => `<div><dt>${e(label)}</dt><dd>${value}</dd></div>`).join('');
    return html ? `<dl class="info">${html}</dl>` : '<p class="empty">Nessun dato inserito.</p>';
}

export function deleteButton(csrf: string, action: string, back: string | null = null, label = 'Elimina'): string {
    return `<form method="post" action="${e(action)}" class="inline" data-confirm="Confermi l'eliminazione? L'operazione non è reversibile."><input type="hidden" name="_csrf" value="${e(csrf)}">${back === null ? '' : `<input type="hidden" name="back" value="${e(back)}">`}<button type="submit" class="btn btn-danger-link">${e(label)}</button></form>`;
}

export function completeButton(csrf: string, action: string, back: string, label: string): string {
    return `<form method="post" action="${e(action)}" class="inline"><input type="hidden" name="_csrf" value="${e(csrf)}"><input type="hidden" name="back" value="${e(back)}"><button type="submit" class="link-button link-done">${e(label)}</button></form>`;
}

export function viewerAttrs(group: string, href: string, file: Row): string {
    const type = /\.pdf$/i.test(String(file.percorso_file ?? '')) ? 'pdf' : 'image';
    return `data-viewer="${e(group)}" data-type="${type}" data-name="${e(file.nome_originale ?? '')}" data-download="${e(`${href}?download=1`)}"`;
}

export function nominativo(client: Row): string {
    if (client.tipo_cliente === 'Azienda') return String(client.ragione_sociale || 'Azienda senza nome');
    return `${client.nome ?? ''} ${client.cognome ?? ''}`.trim() || 'Cliente senza nome';
}

export function today(): string {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

export function addDays(date: string, days: number): string {
    const value = new Date(`${date.slice(0, 10)}T00:00:00Z`);
    value.setUTCDate(value.getUTCDate() + days);
    return value.toISOString().slice(0, 10);
}

export function daysUntil(date: string): number {
    return Math.round((Date.parse(`${date.slice(0, 10)}T00:00:00Z`) - Date.parse(`${today()}T00:00:00Z`)) / 86400000);
}

export function daysLabel(days: number): string {
    if (days < -1) return `scaduta da ${Math.abs(days)} giorni`;
    if (days === -1) return 'scaduta ieri';
    if (days === 0) return 'oggi';
    if (days === 1) return 'domani';
    return `tra ${days} giorni`;
}

export function plural(n: number, one: string, many: string): string {
    return `${n} ${n === 1 ? one : many}`;
}

export function queryString(query: Record<string, unknown>, updates: Record<string, string | number | null> = {}): string {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) if (typeof value === 'string') params.set(key, value);
    for (const [key, value] of Object.entries(updates)) {
        if (value === null) params.delete(key);
        else params.set(key, String(value));
    }
    return `?${params.toString()}`;
}

export function sortHeader(label: string, key: string, sort: { key: string; direction: string }, query: Record<string, unknown>): string {
    const nextDirection = key === sort.key && sort.direction === 'asc' ? 'desc' : 'asc';
    const arrow = key === sort.key ? (sort.direction === 'asc' ? ' ▲' : ' ▼') : '';
    return `<a class="sort" href="${e(queryString(query, { sort: key, dir: nextDirection, page: null }))}">${e(label)}${arrow}</a>`;
}

export type Paged = { rows: Row[]; total: number; page: number; pages: number };

export function paginationLinks(result: Paged, query: Record<string, unknown>): string {
    if (result.pages <= 1) return `<div class="pagination"><span>${result.total} risultati</span></div>`;
    let html = `<div class="pagination"><span>${result.total} risultati</span><div>`;
    for (const [label, target] of [['« Precedente', result.page - 1], ['Successiva »', result.page + 1]] as const) {
        html += target < 1 || target > result.pages
            ? `<span class="btn btn-light disabled">${e(label)}</span>`
            : `<a class="btn btn-light" href="${e(queryString(query, { page: target }))}">${e(label)}</a>`;
    }
    return `${html}<span class="muted">Pagina ${result.page} di ${result.pages}</span></div></div>`;
}

// Accetta solo percorsi interni dell'applicazione come destinazione di ritorno.
export function backParam(value: unknown): string | null {
    return typeof value === 'string' && /^\/(?![/\\])[^\r\n\\]*$/.test(value) ? value : null;
}

export function flash(request: Request, type: 'success' | 'error', message: string): void {
    (request.session.flash ??= []).push([type, message]);
}

export function takeFlashes(request: Request): Array<[string, string]> {
    const messages = request.session.flash ?? [];
    delete request.session.flash;
    return messages;
}

export function renderError(response: Response, code: number, message: string, authenticated = true): void {
    response.status(code).render(authenticated ? 'layout' : 'layout_guest', { title: '', page: 'errore', code, message });
}

export const viewHelpers = {
    ...constants,
    APP_NAME, e, options, fmtDate, fmtDatetime, fmtMoney, fmtNumber, badge, selectOptions, fieldHint, fieldError, inputField, selectField, infoList,
    deleteButton, completeButton, viewerAttrs, nominativo, daysUntil, daysLabel, plural, sortHeader, paginationLinks, queryString,
};

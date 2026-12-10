import type { SqlValue } from './database.ts';
import { fmtNumber } from './view-helpers.ts';
import type { Errors } from './view-helpers.ts';

// Equivalente di collect_input() in helpers.php: stessi tipi, stessi messaggi.
export type Rule = {
    label: string;
    type?: 'string' | 'int' | 'decimal' | 'date' | 'email' | 'url' | 'text' | 'bool';
    required?: boolean;
    options?: string[];
    max?: number;
};

export function isValidDate(value: string): boolean {
    return /^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
}

export function postParam(body: Record<string, unknown>, key: string): string | null {
    const value = body[key];
    if (typeof value !== 'string') return null;
    return value.trim() || null;
}

function validUrl(value: string): boolean {
    try { return ['http:', 'https:'].includes(new URL(value).protocol); } catch { return false; }
}

export function collectInput(body: Record<string, unknown>, rules: Record<string, Rule>): { data: Record<string, SqlValue>; errors: Errors } {
    const data: Record<string, SqlValue> = {};
    const errors: Errors = {};
    for (const [field, rule] of Object.entries(rules)) {
        const type = rule.type ?? 'string';
        if (type === 'bool') { data[field] = body[field] === undefined ? 0 : 1; continue; }
        const value = postParam(body, field);
        data[field] = value;
        if (value === null) {
            if (rule.required) errors[field] = `Il campo «${rule.label}» è obbligatorio.`;
            continue;
        }
        const decimal = value.replace(',', '.');
        const length = [...value].length;
        let error: string | null = null;
        if (type === 'int') error = /^\d+$/.test(value) && value.length < 10 ? null : 'deve essere un numero intero positivo.';
        else if (type === 'decimal') error = /^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(decimal) ? null : 'deve essere un numero valido.';
        else if (type === 'date') error = isValidDate(value) ? null : 'non è una data valida.';
        else if (type === 'email') error = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? null : 'non è un indirizzo email valido.';
        else if (type === 'url') error = validUrl(value) ? null : 'deve essere un URL valido (http/https).';
        else if (type === 'text') error = length <= 65535 ? null : 'è troppo lungo.';
        else error = length <= 255 ? null : 'non può superare 255 caratteri.';
        if (error === null && (type === 'email' || type === 'url') && length > 255) error = 'non può superare 255 caratteri.';
        if (error === null && rule.max !== undefined && Number(decimal) > rule.max) error = `non può superare ${fmtNumber(rule.max, 2)}.`;
        if (error === null && rule.options && !rule.options.includes(value)) error = 'contiene un valore non valido.';
        if (error !== null) { errors[field] = `Il campo «${rule.label}» ${error}`; continue; }
        data[field] = type === 'int' ? Number(value) : type === 'decimal' ? decimal : value;
    }
    return { data, errors };
}

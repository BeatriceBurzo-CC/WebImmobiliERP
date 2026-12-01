export function resolveSort(query: Record<string, unknown>, columns: Record<string, string>, fallback: string, defaultDirection: 'asc' | 'desc') {
    const key = typeof query.sort === 'string' && Object.hasOwn(columns, query.sort) ? query.sort : fallback;
    const direction = key === fallback && query.sort !== fallback ? defaultDirection : query.dir === 'desc' ? 'desc' : 'asc';
    return { key, direction, order: `${columns[key]} ${direction.toUpperCase()}` };
}

export function queryLink(query: Record<string, unknown>, updates: Record<string, string | number | null>): string {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) if (typeof value === 'string') params.set(key, value);
    for (const [key, value] of Object.entries(updates)) {
        if (value === null) params.delete(key);
        else params.set(key, String(value));
    }
    return `?${params.toString()}`;
}
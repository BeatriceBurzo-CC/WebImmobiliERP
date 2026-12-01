import type { Request, Response } from 'express';

const routes: Record<string, (id: string | null) => string | null> = {
    login: () => '/login', password: () => '/password', dashboard: () => '/', search: () => '/search',
    clienti: () => '/clienti', 'clienti.form': id => id ? `/clienti/${id}/edit` : '/clienti/new', 'clienti.view': id => id ? `/clienti/${id}` : null,
    immobili: () => '/immobili', 'immobili.form': id => id ? `/immobili/${id}/edit` : '/immobili/new', 'immobili.view': id => id ? `/immobili/${id}` : null,
    'immobili.cartellone': id => id ? `/immobili/${id}/cartellone` : null,
    scadenze: () => '/scadenze', 'scadenze.form': id => id ? `/scadenze/${id}/edit` : '/scadenze/new',
    attivita: () => '/attivita', 'attivita.form': id => id ? `/attivita/${id}/edit` : '/attivita/new',
    opzioni: () => '/opzioni', 'opzioni.form': id => id ? `/opzioni/${id}/edit` : '/opzioni/new',
    'documenti.download': id => id ? `/documenti/${id}` : null, 'foto.view': id => id ? `/foto/${id}` : null,
};
export function legacyRedirect(request: Request, response: Response): void {
    const route = typeof request.query.r === 'string' ? request.query.r : 'dashboard';
    const rawId = request.query.id;
    const id = typeof rawId === 'string' && /^[1-9]\d{0,8}$/.test(rawId) ? rawId : null;
    if (!Object.hasOwn(routes, route)) { response.status(404).send('Pagina non trovata.'); return; }
    const path = routes[route]!(id);
    if (!path) { response.status(404).send('Pagina non trovata.'); return; }
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(request.query)) if (key !== 'r' && key !== 'id' && typeof value === 'string') params.set(key, value);
    const query = params.toString();
    response.redirect(302, path + (query ? `?${query}` : ''));
}
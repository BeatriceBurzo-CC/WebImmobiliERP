<?php

declare(strict_types=1);

function dashboard_index(): void
{
    $attivi = "stato NOT IN ('Venduto', 'Ritirato')";
    $oggi = today();
    $tra30 = date('Y-m-d', strtotime('+30 days'));

    $stats = [
        ['Portafoglio attivo', fetch_value("SELECT COUNT(*) FROM immobili WHERE {$attivi}"), 'primary', 'In vendita, in trattativa o in acquisizione'],
        ['In vendita', fetch_value("SELECT COUNT(*) FROM immobili WHERE stato = 'In vendita'"), 'success', null],
        ['In trattativa', fetch_value("SELECT COUNT(*) FROM immobili WHERE stato = 'In trattativa'"), 'warning', null],
        ['Venduti', fetch_value("SELECT COUNT(*) FROM immobili WHERE stato = 'Venduto'"), 'gray', null],
        ['Valore richiesto attivo', fmt_money(fetch_value("SELECT COALESCE(SUM(prezzo_richiesto), 0) FROM immobili WHERE {$attivi}"), 0), 'primary', null],
        ['Documenti mancanti', fetch_value("SELECT COUNT(*) FROM immobili WHERE stato_documenti = 'Mancanti'"), 'danger', null],
        ['Incarichi scaduti', fetch_value("SELECT COUNT(*) FROM immobili WHERE stato <> 'Venduto' AND scadenza_incarico IS NOT NULL AND scadenza_incarico < ?", [$oggi]), 'danger', null],
        ['Incarichi entro 30 giorni', fetch_value("SELECT COUNT(*) FROM immobili WHERE stato <> 'Venduto' AND scadenza_incarico BETWEEN ? AND ?", [$oggi, $tra30]), 'warning', null],
        ['Richiami clienti scaduti', fetch_value("SELECT COUNT(*) FROM attivita WHERE prossimo_richiamo IS NOT NULL AND prossimo_richiamo < ? AND (esito IS NULL OR esito <> 'Fatto')", [$oggi]), 'danger', null],
    ];

    $prossimeScadenze = fetch_all(
        'SELECT s.*, i.codice, i.titolo FROM scadenze s JOIN immobili i ON i.id = s.immobile_id
         WHERE s.completata = 0 AND s.data <= ? ORDER BY s.data LIMIT 10',
        [$tra30]
    );

    render('dashboard', ['title' => 'Dashboard', 'stats' => $stats, 'prossimeScadenze' => $prossimeScadenze]);
}

function search_index(): void
{
    $q = get_param('q');
    $immobili = [];
    $clienti = [];

    if ($q !== null) {
        $like = '%'.$q.'%';
        $immobili = fetch_all(
            'SELECT id, codice, titolo, indirizzo, zona_comune, stato FROM immobili
             WHERE codice LIKE ? OR titolo LIKE ? OR indirizzo LIKE ? OR zona_comune LIKE ? ORDER BY codice LIMIT 50',
            [$like, $like, $like, $like]
        );
        $clienti = fetch_all(
            'SELECT id, tipo_cliente, nome, cognome, ragione_sociale, email, telefono FROM clienti
             WHERE nome LIKE ? OR cognome LIKE ? OR ragione_sociale LIKE ? OR email LIKE ? OR telefono LIKE ? LIMIT 50',
            [$like, $like, $like, $like, $like]
        );
    }

    render('search', ['title' => 'Ricerca', 'q' => $q, 'immobili' => $immobili, 'clienti' => $clienti]);
}

/**
 * @return array{scadenze: int, attivita: int}
 */
function navigation_badges(): array
{
    return [
        'scadenze' => (int) fetch_value('SELECT COUNT(*) FROM scadenze WHERE completata = 0 AND data <= ?', [date('Y-m-d', strtotime('+30 days'))]),
        'attivita' => (int) fetch_value('SELECT COUNT(*) FROM attivita WHERE prossimo_richiamo IS NOT NULL AND prossimo_richiamo <= ?', [today()]),
    ];
}

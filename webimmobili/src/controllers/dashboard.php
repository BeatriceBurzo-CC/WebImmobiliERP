<?php

declare(strict_types=1);

function dashboard_index(): void
{
    $attivi = "stato NOT IN ('Venduto', 'Ritirato')";
    $oggi = today();
    $tra30 = date('Y-m-d', strtotime('+30 days'));

    $tra7 = date('Y-m-d', strtotime('+7 days'));
    $da30 = date('Y-m-d', strtotime('-30 days'));
    $richiamoAperto = "prossimo_richiamo IS NOT NULL AND (esito IS NULL OR esito <> 'Fatto')";

    $portafoglio = (int) fetch_value("SELECT COUNT(*) FROM immobili WHERE {$attivi}");
    $valore = (float) fetch_value("SELECT COALESCE(SUM(prezzo_richiesto), 0) FROM immobili WHERE {$attivi}");
    $acquisiti = (int) fetch_value("SELECT COUNT(*) FROM immobili WHERE {$attivi} AND data_acquisizione >= ?", [$da30]);
    $prezzoMedio = fetch_value("SELECT AVG(prezzo_richiesto) FROM immobili WHERE {$attivi} AND prezzo_richiesto > 0");
    $incarichiScaduti = (int) fetch_value("SELECT COUNT(*) FROM immobili WHERE {$attivi} AND scadenza_incarico < ?", [$oggi]);
    $incarichiInScadenza = (int) fetch_value("SELECT COUNT(*) FROM immobili WHERE {$attivi} AND scadenza_incarico BETWEEN ? AND ?", [$oggi, $tra30]);
    $richiamiRitardo = (int) fetch_value("SELECT COUNT(*) FROM attivita WHERE {$richiamoAperto} AND prossimo_richiamo < ?", [$oggi]);
    $richiamiOggi = (int) fetch_value("SELECT COUNT(*) FROM attivita WHERE {$richiamoAperto} AND prossimo_richiamo = ?", [$oggi]);
    $scadenzeUrgenti = (int) fetch_value('SELECT COUNT(*) FROM scadenze WHERE completata = 0 AND data <= ?', [$tra7]);
    $scadenzeOggi = (int) fetch_value('SELECT COUNT(*) FROM scadenze WHERE completata = 0 AND data <= ?', [$oggi]);

    $kpis = [
        [
            'label' => 'Portafoglio attivo', 'value' => fmt_number($portafoglio), 'color' => 'primary', 'href' => url('immobili'),
            'desc' => $acquisiti > 0 ? '+'.$acquisiti.' acquisiti negli ultimi 30 giorni' : 'Nessuna nuova acquisizione negli ultimi 30 giorni',
        ],
        [
            'label' => 'Valore richiesto', 'value' => fmt_money($valore, 0), 'color' => 'success', 'href' => url('immobili'),
            'desc' => $prezzoMedio !== null ? 'Prezzo medio '.fmt_money($prezzoMedio, 0) : null,
        ],
        [
            'label' => 'Incarichi da rinnovare', 'value' => fmt_number($incarichiScaduti + $incarichiInScadenza), 'color' => $incarichiScaduti > 0 ? 'danger' : 'warning', 'href' => '#incarichi',
            'desc' => $incarichiScaduti.' scaduti, '.$incarichiInScadenza.' entro 30 giorni',
        ],
        [
            'label' => 'Richiami da fare', 'value' => fmt_number($richiamiRitardo + $richiamiOggi), 'color' => $richiamiRitardo > 0 ? 'danger' : 'warning', 'href' => '#richiami',
            'desc' => $richiamiRitardo.' in ritardo, '.$richiamiOggi.' per oggi',
        ],
    ];

    $statoDocumenti = array_column(fetch_all("SELECT stato_documenti, COUNT(*) AS n FROM immobili WHERE {$attivi} GROUP BY stato_documenti"), 'n', 'stato_documenti');
    $documenti = [
        'totale' => $portafoglio,
        'completi' => (int) ($statoDocumenti['Completi'] ?? 0),
        'da_verificare' => (int) ($statoDocumenti['Da verificare'] ?? 0),
        'mancanti' => (int) ($statoDocumenti['Mancanti'] ?? 0),
    ];

    $alert = [
        ['n' => $richiamiRitardo, 'one' => 'richiamo in ritardo', 'many' => 'richiami in ritardo', 'href' => '#richiami'],
        ['n' => $scadenzeUrgenti, 'one' => 'scadenza entro 7 giorni', 'many' => 'scadenze entro 7 giorni', 'href' => '#scadenze'],
        ['n' => $incarichiScaduti, 'one' => 'incarico scaduto', 'many' => 'incarichi scaduti', 'href' => '#incarichi'],
        ['n' => $documenti['mancanti'], 'one' => 'immobile con documenti mancanti', 'many' => 'immobili con documenti mancanti', 'href' => '#documenti'],
    ];

    $perStato = array_column(fetch_all('SELECT stato, COUNT(*) AS n FROM immobili GROUP BY stato'), 'n', 'stato');
    $totaleImmobili = array_sum($perStato);
    $stati = [];
    foreach (array_keys(opzioni('STATO')) as $stato) {
        if (! empty($perStato[$stato])) {
            $stati[] = ['label' => $stato, 'n' => (int) $perStato[$stato], 'color' => COLORI_STATO_IMMOBILE[$stato] ?? 'gray'];
        }
    }
    if (array_sum(array_column($stati, 'n')) < $totaleImmobili) {
        $stati[] = ['label' => 'Non indicato', 'n' => (int) $totaleImmobili - array_sum(array_column($stati, 'n')), 'color' => 'gray'];
    }

    $perZona = fetch_all(
        "SELECT zona_comune AS label, COUNT(*) AS n FROM immobili
         WHERE {$attivi} AND zona_comune IS NOT NULL AND zona_comune <> ''
         GROUP BY zona_comune ORDER BY n DESC, zona_comune LIMIT 5"
    );

    $prossimeScadenze = fetch_all(
        'SELECT s.*, i.codice, i.titolo FROM scadenze s JOIN immobili i ON i.id = s.immobile_id
         WHERE s.completata = 0 AND s.data <= ? ORDER BY s.data LIMIT 8',
        [$tra30]
    );

    $richiami = fetch_all(
        'SELECT a.id, a.data, a.tipo_attivita, a.prossimo_richiamo, a.cliente_id, a.cliente_contatto, a.telefono,
                a.immobile_id, i.codice, c.tipo_cliente, c.nome, c.cognome, c.ragione_sociale
         FROM attivita a
         LEFT JOIN immobili i ON i.id = a.immobile_id
         LEFT JOIN clienti c ON c.id = a.cliente_id
         WHERE a.prossimo_richiamo IS NOT NULL AND a.prossimo_richiamo <= ? AND (a.esito IS NULL OR a.esito <> \'Fatto\')
         ORDER BY a.prossimo_richiamo LIMIT 8',
        [$tra7]
    );

    $incarichi = fetch_all(
        "SELECT id, codice, titolo, scadenza_incarico FROM immobili
         WHERE {$attivi} AND scadenza_incarico IS NOT NULL AND scadenza_incarico <= ?
         ORDER BY scadenza_incarico LIMIT 6",
        [$tra30]
    );

    $ultimeAttivita = fetch_all(
        'SELECT a.id, a.data, a.tipo_attivita, a.esito, a.cliente_id, a.cliente_contatto, a.immobile_id, i.codice,
                c.tipo_cliente, c.nome, c.cognome, c.ragione_sociale
         FROM attivita a
         LEFT JOIN immobili i ON i.id = a.immobile_id
         LEFT JOIN clienti c ON c.id = a.cliente_id
         ORDER BY a.data DESC, a.id DESC LIMIT 6'
    );

    $inSospeso = $richiamiRitardo + $richiamiOggi + $scadenzeOggi;
    $saluto = $inSospeso > 0
        ? 'Hai '.plural($richiamiRitardo + $richiamiOggi, 'richiamo', 'richiami').' e '.plural($scadenzeOggi, 'scadenza', 'scadenze').' da gestire.'
        : 'Nessuna urgenza per oggi.';

    render('dashboard', [
        'title' => 'Dashboard',
        'saluto' => $saluto,
        'alert' => $alert,
        'kpis' => $kpis,
        'prossimeScadenze' => $prossimeScadenze,
        'richiami' => $richiami,
        'incarichi' => $incarichi,
        'ultimeAttivita' => $ultimeAttivita,
        'stati' => $stati,
        'totaleImmobili' => (int) $totaleImmobili,
        'perZona' => $perZona,
        'documenti' => $documenti,
    ]);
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

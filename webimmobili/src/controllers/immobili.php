<?php

declare(strict_types=1);

function immobile_rules(?array $existing = null): array
{
    return [
        'stato' => ['label' => 'Stato', 'options' => array_values(opzioni('STATO'))],
        'contratto' => ['label' => 'Contratto', 'options' => array_values(opzioni('CONTRATTO'))],
        'tipologia' => ['label' => 'Tipologia', 'options' => array_values(opzioni('TIPOLOGIA'))],
        'titolo' => ['label' => 'Nome immobile', 'required' => true],
        'indirizzo' => ['label' => 'Indirizzo'],
        'comune' => ['label' => 'Comune'],
        'prezzo_richiesto' => ['label' => 'Prezzo richiesto', 'type' => 'decimal', 'max' => 9999999999.99],
        'prezzo_pubblicato' => ['label' => 'Prezzo pubblicato', 'type' => 'decimal', 'max' => 9999999999.99],
        'superficie_mq' => ['label' => 'Superficie mq', 'type' => 'decimal', 'max' => 999999.99],
        'superficie_calpestabile_mq' => ['label' => 'Superficie calpestabile mq', 'type' => 'decimal', 'max' => 999999.99],
        'locali' => ['label' => 'Locali', 'type' => 'int'],
        'camere' => ['label' => 'Camere', 'type' => 'int'],
        'bagni' => ['label' => 'Bagni', 'type' => 'int'],
        'cliente_id' => ['label' => 'Cliente', 'type' => 'int'],
        'proprietario' => ['label' => 'Proprietario'],
        'telefono' => ['label' => 'Telefono'],
        'email' => ['label' => 'Email', 'type' => 'email'],
        'referente_nota' => ['label' => 'Referente / Nota chiave'],
        'box_posto_auto' => ['label' => 'Box / Posto auto', 'options' => array_values(opzioni_con_valore('BOX_POSTO_AUTO', $existing['box_posto_auto'] ?? null))],
        'piano' => ['label' => 'Piano'],
        'ascensore' => ['label' => 'Ascensore', 'options' => array_values(opzioni_con_valore('ASCENSORE', $existing['ascensore'] ?? null))],
        'classe_energetica' => ['label' => 'Classe energetica', 'options' => array_values(opzioni_con_valore('CLASSE_ENERGETICA', $existing['classe_energetica'] ?? null))],
        'data_acquisizione' => ['label' => 'Data acquisizione', 'type' => 'date'],
        'scadenza_incarico' => ['label' => 'Scadenza incarico', 'type' => 'date'],
        'pubblicato_portali' => ['label' => 'Pubblicato sui portali', 'options' => ['Sì', 'No']],
        'link_annuncio' => ['label' => 'Link annuncio', 'type' => 'url'],
        'note' => ['label' => 'Note', 'type' => 'text'],
    ];
}

function find_immobile(?int $id): array
{
    $immobile = $id !== null ? fetch_one('SELECT * FROM immobili WHERE id = ?', [$id]) : null;

    return $immobile ?? abort(404, 'Immobile non trovato.');
}

function immobili_index(): void
{
    $where = ['1 = 1'];
    $params = [];

    if ($q = get_param('q')) {
        $where[] = '(i.codice LIKE ? OR i.titolo LIKE ? OR i.tipologia LIKE ? OR i.comune LIKE ? OR '.nominativo_sql('c').' LIKE ?)';
        array_push($params, ...array_fill(0, 5, '%'.$q.'%'));
    }
    foreach (['stato', 'tipologia', 'contratto'] as $filter) {
        if ($value = get_param($filter)) {
            $where[] = "i.{$filter} = ?";
            $params[] = $value;
        }
    }

    [$sortKey, $sortDir, $orderBy] = resolve_sort([
        'prezzo_richiesto' => 'i.prezzo_richiesto',
        'superficie_mq' => 'i.superficie_mq',
        'scadenza_incarico' => 'i.scadenza_incarico',
        'updated_at' => 'i.updated_at',
    ], 'updated_at', 'desc');

    $result = paginate(
        'FROM immobili i LEFT JOIN clienti c ON c.id = i.cliente_id WHERE '.implode(' AND ', $where),
        $params,
        'i.*, c.tipo_cliente, c.nome, c.cognome, c.ragione_sociale, (SELECT f.id FROM foto f WHERE f.immobile_id = i.id ORDER BY f.ordine, f.id LIMIT 1) AS foto_id',
        $orderBy.', i.id DESC'
    );

    render('immobili/index', ['title' => 'Immobili', 'result' => $result, 'sortKey' => $sortKey, 'sortDir' => $sortDir]);
}

/**
 * @return array{scadenze: array, attivita: array, documenti: array}
 */
function immobile_related(int $id): array
{
    return [
        'scadenze' => fetch_all('SELECT * FROM scadenze WHERE immobile_id = ? ORDER BY completata, data', [$id]),
        'attivita' => fetch_all('SELECT * FROM attivita WHERE immobile_id = ? ORDER BY data DESC, id DESC', [$id]),
        'documenti' => fetch_all(
            'SELECT d.*, u.name AS caricato_da FROM documenti d LEFT JOIN users u ON u.id = d.caricato_da_id
             WHERE d.immobile_id = ? ORDER BY d.created_at DESC, d.id DESC',
            [$id]
        ),
    ];
}

function immobili_view(): void
{
    $id = get_id();
    $immobile = $id !== null
        ? fetch_one(
            'SELECT i.*, c.tipo_cliente, c.nome, c.cognome, c.ragione_sociale FROM immobili i
             LEFT JOIN clienti c ON c.id = i.cliente_id WHERE i.id = ?',
            [$id]
        )
        : null;
    if ($immobile === null) {
        abort(404, 'Immobile non trovato.');
    }

    render('immobili/view', ['title' => $immobile['titolo'], 'immobile' => $immobile, 'foto' => immobile_foto($id)] + immobile_related($id));
}

function immobili_cartellone(): void
{
    $immobile = find_immobile(get_id());
    $id = (int) $immobile['id'];

    $planimetrie = array_values(array_filter(
        fetch_all('SELECT * FROM documenti WHERE immobile_id = ? AND categoria = ? ORDER BY id', [$id, DOCUMENT_STATUS_FIELDS['planimetria']]),
        fn (array $d): bool => in_array(strtolower(pathinfo((string) $d['percorso_file'], PATHINFO_EXTENSION)), ['jpg', 'jpeg', 'png'], true)
    ));

    // Prima la planimetria nel terzo riquadro, altrimenti la terza foto.
    $immagini = array_map(fn (array $f): string => url('foto.view', ['id' => $f['id']]), array_slice(immobile_foto($id), 0, 3));
    if ($planimetrie !== []) {
        $immagini = array_slice($immagini, 0, 2);
        $immagini[] = url('documenti.download', ['id' => $planimetrie[0]['id']]);
    }

    render('immobili/cartellone', ['title' => 'Cartellone '.$immobile['codice'], 'immobile' => $immobile, 'immagini' => $immagini], 'layout_print');
}

function immobili_form(?array $immobile = null, array $errors = []): void
{
    $id = $immobile['id'] ?? get_id();
    $isEdit = $id !== null;

    if ($immobile === null) {
        $immobile = $isEdit ? find_immobile($id) : [];
    }

    $related = $isEdit ? immobile_related($id) : ['scadenze' => [], 'attivita' => [], 'documenti' => []];

    render('immobili/form', [
        'title' => $isEdit ? 'Modifica immobile '.$immobile['codice'] : 'Nuovo immobile',
        'immobile' => $immobile,
        'isEdit' => $isEdit,
        'errors' => $errors,
        'clienti' => clienti_options(),
        'rubrica' => clienti_rubrica(),
        'foto' => $isEdit ? immobile_foto($id) : [],
    ] + $related);
}

function immobili_save(): void
{
    require_post();
    $user = require_login();
    $id = ctype_digit((string) post_param('id')) ? (int) post_param('id') : null;
    $existing = $id !== null ? find_immobile($id) : null;

    [$data, $errors] = collect_input(immobile_rules($existing));

    $tipoClienteNuovo = post_param('tipo_cliente_nuovo');
    if ($existing === null && $data['cliente_id'] === null && $data['proprietario'] !== null && ! in_array($tipoClienteNuovo, TIPI_CLIENTE, true)) {
        $errors['tipo_cliente_nuovo'] = 'Seleziona il tipo del nuovo cliente.';
    }

    if ($data['cliente_id'] !== null && ! fetch_value('SELECT COUNT(*) FROM clienti WHERE id = ?', [$data['cliente_id']])) {
        $errors['cliente_id'] = 'Il cliente selezionato non esiste.';
    }

    $files = uploaded_files('documenti');
    $uploadErrors = $files !== [] ? validate_uploads($files) : [];
    if ($uploadErrors !== []) {
        $errors['documenti'] = implode(' ', $uploadErrors);
    }

    $foto = uploaded_files('foto');
    $fotoErrors = $foto !== [] ? validate_foto($foto) : [];
    if ($fotoErrors !== []) {
        $errors['foto'] = implode(' ', $fotoErrors);
    }

    if ($errors !== []) {
        flash('error', 'Correggi gli errori evidenziati.');
        immobili_form(array_merge($existing ?? [], $data, ['id' => $id, 'tipo_cliente_nuovo' => $tipoClienteNuovo]), $errors);

        return;
    }

    if ($existing !== null) {
        db_update('immobili', $id, $data);
        scadenza_incarico_sync($id, $data['scadenza_incarico']);
        if ($files !== []) {
            store_documents($id, $files, (int) $user['id']);
        }
        if ($foto !== []) {
            store_foto($id, $foto, (int) $user['id']);
        }
        flash('success', 'Immobile salvato.');
        redirect('immobili.view', ['id' => $id]);
    }

    $statiIniziali = array_fill_keys(array_keys(DOCUMENT_STATUS_FIELDS), 'Mancanti') + ['stato_documenti' => 'Mancanti'];
    $clienteCreato = false;

    db()->beginTransaction();
    try {
        if ($data['cliente_id'] === null && $data['proprietario'] !== null) {
            [$data['cliente_id'], $clienteCreato] = cliente_collega_o_crea($data['proprietario'], $data['telefono'], $data['email'], $tipoClienteNuovo);
            $clienteCollegato = nominativo(find_cliente($data['cliente_id']));
        }
        $newId = db_insert('immobili', ['codice' => immobile_next_codice()] + $data + $statiIniziali);
        scadenza_incarico_sync($newId, $data['scadenza_incarico']);
        db()->commit();
    } catch (Throwable $e) {
        db()->rollBack();
        throw $e;
    }

    if ($files !== []) {
        store_documents($newId, $files, (int) $user['id']);
    }
    if ($foto !== []) {
        store_foto($newId, $foto, (int) $user['id']);
    }

    flash('success', 'Immobile creato.');
    if (isset($clienteCollegato)) {
        flash('success', $clienteCreato ? "Creata anche la scheda cliente «{$clienteCollegato}»." : "Immobile collegato al cliente già schedato «{$clienteCollegato}».");
    }
    redirect('immobili');
}

function immobili_delete(): void
{
    require_post();
    $immobile = find_immobile(ctype_digit((string) post_param('id')) ? (int) post_param('id') : null);

    foreach (fetch_all('SELECT * FROM documenti WHERE immobile_id = ?', [$immobile['id']]) as $documento) {
        delete_document_file($documento);
    }
    foreach (immobile_foto((int) $immobile['id']) as $foto) {
        delete_foto_file($foto);
    }
    db_delete('immobili', (int) $immobile['id']);

    flash('success', 'Immobile eliminato.');
    redirect('immobili');
}

/* ---------- Documenti (gestiti dalla scheda immobile) ---------- */

function documenti_upload(): void
{
    require_post();
    $user = require_login();
    $immobile = find_immobile(ctype_digit((string) post_param('immobile_id')) ? (int) post_param('immobile_id') : null);
    $files = uploaded_files('documenti');

    if ($files === []) {
        flash('error', 'Seleziona almeno un file da caricare.');
    } elseif ($errors = validate_uploads($files)) {
        foreach ($errors as $error) {
            flash('error', $error);
        }
    } else {
        $saved = store_documents((int) $immobile['id'], $files, (int) $user['id']);
        flash('success', $saved === 1 ? 'Documento caricato.' : "{$saved} documenti caricati.");
    }

    redirect('immobili.form', ['id' => $immobile['id']]);
}

function documenti_delete(): void
{
    require_post();
    $documento = fetch_one('SELECT * FROM documenti WHERE id = ?', [(int) post_param('id')]) ?? abort(404, 'Documento non trovato.');

    delete_document_file($documento);
    db_delete('documenti', (int) $documento['id']);
    immobile_sync_document_statuses((int) $documento['immobile_id']);

    flash('success', 'Documento eliminato.');
    redirect('immobili.form', ['id' => $documento['immobile_id']]);
}

function documenti_download(): void
{
    $documento = fetch_one('SELECT * FROM documenti WHERE id = ?', [get_id() ?? 0]) ?? abort(404, 'Documento non trovato.');
    $path = document_path($documento);

    if (! is_file($path)) {
        abort(404, 'File non presente sul server.');
    }

    $extension = strtolower(pathinfo($path, PATHINFO_EXTENSION));
    $nome = $documento['nome_originale'] ?: basename($path);

    send_stored_file($path, ESTENSIONI_CONSENTITE[$extension] ?? 'application/octet-stream', $nome, get_param('download') !== null);
}

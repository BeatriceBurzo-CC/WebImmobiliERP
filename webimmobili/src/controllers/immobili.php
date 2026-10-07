<?php

declare(strict_types=1);

function immobile_rules(): array
{
    return [
        'codice' => ['label' => 'Codice', 'required' => true],
        'stato' => ['label' => 'Stato', 'options' => array_values(opzioni('STATO'))],
        'contratto' => ['label' => 'Contratto', 'options' => array_values(opzioni('CONTRATTO'))],
        'tipologia' => ['label' => 'Tipologia', 'options' => array_values(opzioni('TIPOLOGIA'))],
        'titolo' => ['label' => 'Nome immobile', 'required' => true],
        'indirizzo' => ['label' => 'Indirizzo'],
        'zona_comune' => ['label' => 'Zona / Comune'],
        'prezzo_richiesto' => ['label' => 'Prezzo richiesto', 'type' => 'decimal', 'max' => 9999999999.99],
        'prezzo_pubblicato' => ['label' => 'Prezzo pubblicato', 'type' => 'decimal', 'max' => 9999999999.99],
        'superficie_mq' => ['label' => 'Superficie mq', 'type' => 'decimal', 'max' => 999999.99],
        'locali' => ['label' => 'Locali', 'type' => 'int'],
        'camere' => ['label' => 'Camere', 'type' => 'int'],
        'bagni' => ['label' => 'Bagni', 'type' => 'int'],
        'cliente_id' => ['label' => 'Cliente', 'type' => 'int'],
        'proprietario' => ['label' => 'Proprietario'],
        'telefono' => ['label' => 'Telefono'],
        'email' => ['label' => 'Email', 'type' => 'email'],
        'referente_nota' => ['label' => 'Referente / Nota chiave'],
        'box_posto_auto' => ['label' => 'Box / Posto auto'],
        'piano' => ['label' => 'Piano'],
        'ascensore' => ['label' => 'Ascensore'],
        'classe_energetica' => ['label' => 'Classe energetica'],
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
        $where[] = '(i.codice LIKE ? OR i.titolo LIKE ? OR i.tipologia LIKE ? OR i.zona_comune LIKE ? OR '.nominativo_sql('c').' LIKE ?)';
        array_push($params, ...array_fill(0, 5, '%'.$q.'%'));
    }
    foreach (['stato', 'tipologia', 'contratto'] as $filter) {
        if ($value = get_param($filter)) {
            $where[] = "i.{$filter} = ?";
            $params[] = $value;
        }
    }

    [$sortKey, $sortDir, $orderBy] = resolve_sort([
        'codice' => 'i.codice',
        'prezzo_richiesto' => 'i.prezzo_richiesto',
        'superficie_mq' => 'i.superficie_mq',
        'scadenza_incarico' => 'i.scadenza_incarico',
        'updated_at' => 'i.updated_at',
    ], 'updated_at', 'desc');

    $result = paginate(
        'FROM immobili i LEFT JOIN clienti c ON c.id = i.cliente_id WHERE '.implode(' AND ', $where),
        $params,
        'i.*, c.tipo_cliente, c.nome, c.cognome, c.ragione_sociale',
        $orderBy.', i.id DESC'
    );

    render('immobili/index', ['title' => 'Immobili', 'result' => $result, 'sortKey' => $sortKey, 'sortDir' => $sortDir]);
}

function immobili_form(?array $immobile = null, array $errors = []): void
{
    $id = $immobile['id'] ?? get_id();
    $isEdit = $id !== null;

    if ($immobile === null) {
        $immobile = $isEdit ? find_immobile($id) : ['codice' => immobile_next_codice()];
    }

    $related = ['scadenze' => [], 'attivita' => [], 'documenti' => []];
    if ($isEdit) {
        $related['scadenze'] = fetch_all('SELECT * FROM scadenze WHERE immobile_id = ? ORDER BY data', [$id]);
        $related['attivita'] = fetch_all('SELECT * FROM attivita WHERE immobile_id = ? ORDER BY data DESC, id DESC', [$id]);
        $related['documenti'] = fetch_all(
            'SELECT d.*, u.name AS caricato_da FROM documenti d LEFT JOIN users u ON u.id = d.caricato_da_id
             WHERE d.immobile_id = ? ORDER BY d.created_at DESC, d.id DESC',
            [$id]
        );
    }

    render('immobili/form', [
        'title' => $isEdit ? 'Modifica immobile '.$immobile['codice'] : 'Nuovo immobile',
        'immobile' => $immobile,
        'isEdit' => $isEdit,
        'errors' => $errors,
        'clienti' => clienti_options(),
    ] + $related);
}

function immobili_save(): void
{
    require_post();
    $user = require_login();
    $id = ctype_digit((string) post_param('id')) ? (int) post_param('id') : null;
    $existing = $id !== null ? find_immobile($id) : null;

    [$data, $errors] = collect_input(immobile_rules());

    if (! isset($errors['codice']) && fetch_value('SELECT COUNT(*) FROM immobili WHERE codice = ? AND id <> ?', [$data['codice'], $id ?? 0])) {
        $errors['codice'] = 'Il codice è già utilizzato da un altro immobile.';
    }
    if ($data['cliente_id'] !== null && ! fetch_value('SELECT COUNT(*) FROM clienti WHERE id = ?', [$data['cliente_id']])) {
        $errors['cliente_id'] = 'Il cliente selezionato non esiste.';
    }

    $files = $existing === null ? uploaded_files('documenti') : [];
    $uploadErrors = $files !== [] ? validate_uploads($files) : [];
    if ($uploadErrors !== []) {
        $errors['documenti'] = implode(' ', $uploadErrors);
    }

    if ($errors !== []) {
        flash('error', 'Correggi gli errori evidenziati.');
        immobili_form(array_merge($existing ?? [], $data, ['id' => $id]), $errors);

        return;
    }

    if ($existing !== null) {
        db_update('immobili', $id, $data);
        flash('success', 'Immobile salvato.');
        redirect('immobili.form', ['id' => $id]);
    }

    $statiIniziali = array_fill_keys(array_keys(DOCUMENT_STATUS_FIELDS), 'Mancanti') + ['stato_documenti' => 'Mancanti'];
    $newId = db_insert('immobili', $data + $statiIniziali);

    if ($files !== []) {
        store_documents($newId, $files, (int) $user['id']);
    }

    flash('success', 'Immobile creato.');
    redirect('immobili.form', ['id' => $newId]);
}

function immobili_delete(): void
{
    require_post();
    $immobile = find_immobile(ctype_digit((string) post_param('id')) ? (int) post_param('id') : null);

    foreach (fetch_all('SELECT * FROM documenti WHERE immobile_id = ?', [$immobile['id']]) as $documento) {
        delete_document_file($documento);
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
    $fallback = preg_replace('/[^A-Za-z0-9._-]/', '_', $nome);

    header('Content-Type: '.(ESTENSIONI_CONSENTITE[$extension] ?? 'application/octet-stream'));
    header('Content-Length: '.filesize($path));
    header('Content-Disposition: inline; filename="'.$fallback.'"; filename*=UTF-8\'\''.rawurlencode($nome));
    header('Cache-Control: private, max-age=0');
    readfile($path);
    exit;
}

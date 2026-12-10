<?php

declare(strict_types=1);

const TIPI_CLIENTE = ['Persona', 'Azienda'];

function cliente_rules(): array
{
    return [
        'tipo_cliente' => ['label' => 'Tipo cliente', 'required' => true, 'options' => TIPI_CLIENTE],
        'nome' => ['label' => 'Nome'],
        'cognome' => ['label' => 'Cognome'],
        'ragione_sociale' => ['label' => 'Ragione sociale'],
        'codice_fiscale' => ['label' => 'Codice fiscale'],
        'partita_iva' => ['label' => 'Partita IVA'],
        'email' => ['label' => 'Email', 'type' => 'email'],
        'telefono' => ['label' => 'Telefono'],
        'telefono_secondario' => ['label' => 'Telefono secondario'],
        'indirizzo' => ['label' => 'Indirizzo'],
        'citta' => ['label' => 'Città'],
        'cap' => ['label' => 'CAP'],
        'note' => ['label' => 'Note', 'type' => 'text'],
    ];
}

function find_cliente(?int $id): array
{
    $cliente = $id !== null ? fetch_one('SELECT * FROM clienti WHERE id = ?', [$id]) : null;

    return $cliente ?? abort(404, 'Cliente non trovato.');
}

function clienti_index(): void
{
    $where = ['1 = 1'];
    $params = [];

    if ($q = get_param('q')) {
        $where[] = '(c.nome LIKE ? OR c.cognome LIKE ? OR c.ragione_sociale LIKE ? OR c.telefono LIKE ? OR c.email LIKE ?)';
        array_push($params, ...array_fill(0, 5, '%'.$q.'%'));
    }
    if (($tipo = get_param('tipo_cliente')) && in_array($tipo, TIPI_CLIENTE, true)) {
        $where[] = 'c.tipo_cliente = ?';
        $params[] = $tipo;
    }

    [$sortKey, $sortDir, $orderBy] = resolve_sort([
        'nominativo' => nominativo_sql('c'),
        'updated_at' => 'c.updated_at',
    ], 'updated_at', 'desc');

    $result = paginate(
        'FROM clienti c WHERE '.implode(' AND ', $where),
        $params,
        'c.*, (SELECT COUNT(*) FROM immobili i WHERE i.cliente_id = c.id) AS immobili_count,
         (SELECT COUNT(*) FROM attivita a WHERE a.cliente_id = c.id) AS attivita_count',
        $orderBy.', c.id DESC'
    );

    render('clienti/index', ['title' => 'Clienti', 'result' => $result, 'sortKey' => $sortKey, 'sortDir' => $sortDir]);
}

function clienti_view(): void
{
    $cliente = find_cliente(get_id());
    $id = (int) $cliente['id'];

    render('clienti/view', [
        'title' => nominativo($cliente),
        'cliente' => $cliente,
        'immobiliCollegati' => fetch_all('SELECT * FROM immobili WHERE cliente_id = ? ORDER BY codice', [$id]),
        'attivitaCollegate' => fetch_all(
            'SELECT a.*, i.codice, i.titolo AS immobile_titolo FROM attivita a LEFT JOIN immobili i ON i.id = a.immobile_id
             WHERE a.cliente_id = ? ORDER BY a.data DESC, a.id DESC',
            [$id]
        ),
    ]);
}

function clienti_form(?array $cliente = null, array $errors = [], ?array $immobiliIds = null): void
{
    $id = $cliente['id'] ?? get_id();
    $isEdit = $id !== null;

    if ($cliente === null) {
        $cliente = $isEdit ? find_cliente($id) : ['tipo_cliente' => 'Persona'];
    }

    $immobiliIds ??= $isEdit ? array_map('intval', db_query('SELECT id FROM immobili WHERE cliente_id = ?', [$id])->fetchAll(PDO::FETCH_COLUMN)) : [];

    $immobiliCollegati = [];
    $attivitaCollegate = [];
    if ($isEdit) {
        $immobiliCollegati = fetch_all('SELECT * FROM immobili WHERE cliente_id = ? ORDER BY codice', [$id]);
        $attivitaCollegate = fetch_all(
            'SELECT a.*, i.codice FROM attivita a LEFT JOIN immobili i ON i.id = a.immobile_id
             WHERE a.cliente_id = ? ORDER BY a.data DESC, a.id DESC',
            [$id]
        );
    }

    render('clienti/form', [
        'title' => $isEdit ? 'Modifica cliente: '.nominativo($cliente) : 'Nuovo cliente',
        'cliente' => $cliente,
        'isEdit' => $isEdit,
        'errors' => $errors,
        'immobiliIds' => $immobiliIds,
        'immobiliOptions' => immobili_options(),
        'immobiliCollegati' => $immobiliCollegati,
        'attivitaCollegate' => $attivitaCollegate,
    ]);
}

function clienti_save(): void
{
    require_post();
    $id = ctype_digit((string) post_param('id')) ? (int) post_param('id') : null;
    $existing = $id !== null ? find_cliente($id) : null;

    [$data, $errors] = collect_input(cliente_rules());
    $immobiliIds = post_ids('immobili_ids');

    if ($data['tipo_cliente'] === 'Azienda') {
        $data['nome'] = $data['cognome'] = null;
    } else {
        $data['ragione_sociale'] = $data['partita_iva'] = null;
    }

    if ($immobiliIds !== []) {
        $placeholders = implode(', ', array_fill(0, count($immobiliIds), '?'));
        if ((int) fetch_value("SELECT COUNT(*) FROM immobili WHERE id IN ({$placeholders})", $immobiliIds) !== count($immobiliIds)) {
            $errors['immobili_ids'] = 'Uno o più immobili selezionati non esistono.';
        }
    }

    if ($errors !== []) {
        flash('error', 'Correggi gli errori evidenziati.');
        clienti_form(array_merge($existing ?? [], $data, ['id' => $id]), $errors, $immobiliIds);

        return;
    }

    if ($existing !== null) {
        db_update('clienti', $id, $data);
    } else {
        $id = db_insert('clienti', $data);
    }
    cliente_sync_immobili($id, $immobiliIds);

    flash('success', $existing !== null ? 'Cliente salvato.' : 'Cliente creato.');
    redirect('clienti.view', ['id' => $id]);
}

function clienti_delete(): void
{
    require_post();
    $cliente = find_cliente(ctype_digit((string) post_param('id')) ? (int) post_param('id') : null);
    db_delete('clienti', (int) $cliente['id']);

    flash('success', 'Cliente eliminato.');
    redirect('clienti');
}

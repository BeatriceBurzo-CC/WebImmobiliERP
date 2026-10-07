<?php

declare(strict_types=1);

function attivita_rules(): array
{
    return [
        'immobile_id' => ['label' => 'Immobile', 'type' => 'int'],
        'cliente_id' => ['label' => 'Cliente', 'type' => 'int'],
        'data' => ['label' => 'Data', 'type' => 'date', 'required' => true],
        'tipo_attivita' => ['label' => 'Tipo attività', 'required' => true, 'options' => array_values(opzioni('TIPO_ATTIVITA'))],
        'cliente_contatto' => ['label' => 'Cliente / contatto'],
        'telefono' => ['label' => 'Telefono'],
        'esito' => ['label' => 'Esito', 'options' => array_values(opzioni('ESITO'))],
        'prossimo_richiamo' => ['label' => 'Prossimo richiamo', 'type' => 'date'],
        'note' => ['label' => 'Note', 'type' => 'text'],
    ];
}

function find_attivita(?int $id): array
{
    $attivita = $id !== null ? fetch_one('SELECT * FROM attivita WHERE id = ?', [$id]) : null;

    return $attivita ?? abort(404, 'Attività non trovata.');
}

function attivita_index(): void
{
    $where = ['1 = 1'];
    $params = [];

    if ($q = get_param('q')) {
        $where[] = '(i.codice LIKE ? OR a.tipo_attivita LIKE ? OR a.cliente_contatto LIKE ? OR a.telefono LIKE ? OR '.nominativo_sql('c').' LIKE ?)';
        array_push($params, ...array_fill(0, 5, '%'.$q.'%'));
    }
    foreach (['tipo_attivita', 'esito'] as $filter) {
        if ($value = get_param($filter)) {
            $where[] = "a.{$filter} = ?";
            $params[] = $value;
        }
    }

    [$sortKey, $sortDir, $orderBy] = resolve_sort([
        'data' => 'a.data',
        'immobile' => 'i.codice',
        'prossimo_richiamo' => 'a.prossimo_richiamo',
    ], 'data', 'desc');

    $result = paginate(
        'FROM attivita a LEFT JOIN immobili i ON i.id = a.immobile_id LEFT JOIN clienti c ON c.id = a.cliente_id WHERE '.implode(' AND ', $where),
        $params,
        'a.*, i.codice, c.tipo_cliente, c.nome, c.cognome, c.ragione_sociale',
        $orderBy.', a.id DESC'
    );

    render('attivita/index', ['title' => 'Attività', 'result' => $result, 'sortKey' => $sortKey, 'sortDir' => $sortDir]);
}

function attivita_form(?array $attivita = null, array $errors = []): void
{
    $id = $attivita['id'] ?? get_id();
    $isEdit = $id !== null;

    if ($attivita === null) {
        $attivita = $isEdit ? find_attivita($id) : [
            'immobile_id' => get_id('immobile_id'),
            'cliente_id' => get_id('cliente_id'),
            'data' => today(),
        ];
    }

    render('attivita/form', [
        'title' => $isEdit ? 'Modifica attività' : 'Nuova attività',
        'attivita' => $attivita,
        'isEdit' => $isEdit,
        'errors' => $errors,
        'immobiliOptions' => immobili_options(),
        'clientiOptions' => clienti_options(),
    ]);
}

function attivita_save(): void
{
    require_post();
    $id = ctype_digit((string) post_param('id')) ? (int) post_param('id') : null;
    $existing = $id !== null ? find_attivita($id) : null;

    [$data, $errors] = collect_input(attivita_rules());

    if ($data['immobile_id'] !== null && ! isset($errors['immobile_id']) && ! fetch_value('SELECT COUNT(*) FROM immobili WHERE id = ?', [$data['immobile_id']])) {
        $errors['immobile_id'] = "L'immobile selezionato non esiste.";
    }
    if ($data['cliente_id'] !== null && ! isset($errors['cliente_id']) && ! fetch_value('SELECT COUNT(*) FROM clienti WHERE id = ?', [$data['cliente_id']])) {
        $errors['cliente_id'] = 'Il cliente selezionato non esiste.';
    }

    if ($errors !== []) {
        flash('error', 'Correggi gli errori evidenziati.');
        attivita_form(array_merge($existing ?? [], $data, ['id' => $id]), $errors);

        return;
    }

    if ($existing !== null) {
        db_update('attivita', $id, $data);
    } else {
        db_insert('attivita', $data);
    }

    flash('success', 'Attività salvata.');
    redirect_back_or('attivita');
}

function attivita_delete(): void
{
    require_post();
    $attivita = find_attivita(ctype_digit((string) post_param('id')) ? (int) post_param('id') : null);
    db_delete('attivita', (int) $attivita['id']);

    flash('success', 'Attività eliminata.');
    redirect_back_or('attivita');
}

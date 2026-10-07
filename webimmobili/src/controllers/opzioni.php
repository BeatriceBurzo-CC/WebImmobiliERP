<?php

declare(strict_types=1);

function find_opzione(?int $id): array
{
    $opzione = $id !== null ? fetch_one('SELECT * FROM opzioni WHERE id = ?', [$id]) : null;

    return $opzione ?? abort(404, 'Opzione non trovata.');
}

function opzioni_index(): void
{
    $where = ['1 = 1'];
    $params = [];

    if ($q = get_param('q')) {
        $where[] = '(categoria LIKE ? OR valore LIKE ?)';
        array_push($params, '%'.$q.'%', '%'.$q.'%');
    }
    if (($categoria = get_param('categoria')) && isset(CATEGORIE_OPZIONI[$categoria])) {
        $where[] = 'categoria = ?';
        $params[] = $categoria;
    }

    [$sortKey, $sortDir, $orderBy] = resolve_sort([
        'categoria' => 'categoria',
        'ordine' => 'ordine',
    ], 'categoria', 'asc');

    $result = paginate('FROM opzioni WHERE '.implode(' AND ', $where), $params, '*', $orderBy.', ordine, valore');

    render('opzioni/index', ['title' => 'Liste (Impostazioni)', 'result' => $result, 'sortKey' => $sortKey, 'sortDir' => $sortDir]);
}

function opzioni_form(?array $opzione = null, array $errors = []): void
{
    $id = $opzione['id'] ?? get_id();
    $isEdit = $id !== null;

    if ($opzione === null) {
        $opzione = $isEdit ? find_opzione($id) : ['categoria' => get_param('categoria'), 'ordine' => 0];
    }

    render('opzioni/form', [
        'title' => $isEdit ? 'Modifica opzione' : 'Nuova opzione',
        'opzione' => $opzione,
        'isEdit' => $isEdit,
        'errors' => $errors,
    ]);
}

function opzioni_save(): void
{
    require_post();
    $id = ctype_digit((string) post_param('id')) ? (int) post_param('id') : null;
    $existing = $id !== null ? find_opzione($id) : null;

    [$data, $errors] = collect_input([
        'categoria' => ['label' => 'Categoria', 'required' => true, 'options' => array_keys(CATEGORIE_OPZIONI)],
        'valore' => ['label' => 'Valore', 'required' => true],
        'ordine' => ['label' => 'Ordine', 'type' => 'int', 'required' => true],
    ]);

    if ($errors === [] && fetch_value('SELECT COUNT(*) FROM opzioni WHERE categoria = ? AND valore = ? AND id <> ?', [$data['categoria'], $data['valore'], $id ?? 0])) {
        $errors['valore'] = 'Questo valore esiste già per la categoria selezionata.';
    }

    if ($errors !== []) {
        flash('error', 'Correggi gli errori evidenziati.');
        opzioni_form(array_merge($existing ?? [], $data, ['id' => $id]), $errors);

        return;
    }

    if ($existing !== null) {
        db_update('opzioni', $id, $data);
    } else {
        db_insert('opzioni', $data);
    }

    flash('success', 'Opzione salvata.');
    redirect('opzioni');
}

function opzioni_delete(): void
{
    require_post();
    $opzione = find_opzione(ctype_digit((string) post_param('id')) ? (int) post_param('id') : null);
    db_delete('opzioni', (int) $opzione['id']);

    flash('success', 'Opzione eliminata.');
    redirect('opzioni');
}

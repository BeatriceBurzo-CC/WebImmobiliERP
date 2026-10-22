<?php

declare(strict_types=1);

function scadenza_rules(): array
{
    return [
        'immobile_id' => ['label' => 'Immobile', 'type' => 'int', 'required' => true],
        'tipo_scadenza' => ['label' => 'Tipo scadenza', 'required' => true, 'options' => array_values(opzioni('TIPO_SCADENZA'))],
        'data' => ['label' => 'Data', 'type' => 'date', 'required' => true],
        'priorita' => ['label' => 'Priorità', 'options' => array_values(opzioni('PRIORITA'))],
        'completata' => ['label' => 'Completata', 'type' => 'bool'],
        'responsabile' => ['label' => 'Responsabile / riferimento'],
        'note' => ['label' => 'Note', 'type' => 'text'],
    ];
}

const TIPO_SCADENZA_INCARICO = 'Scadenza incarico';

/** Allinea la scadenza «Scadenza incarico» aperta con la data dell'incarico dell'immobile. */
function scadenza_incarico_sync(int $immobileId, ?string $data): void
{
    $aperta = fetch_one(
        'SELECT id, data FROM scadenze WHERE immobile_id = ? AND tipo_scadenza = ? AND completata = 0 ORDER BY id LIMIT 1',
        [$immobileId, TIPO_SCADENZA_INCARICO]
    );

    if ($data === null) {
        if ($aperta !== null) {
            db_delete('scadenze', (int) $aperta['id']);
        }
    } elseif ($aperta !== null) {
        if ($aperta['data'] !== $data) {
            db_update('scadenze', (int) $aperta['id'], ['data' => $data]);
        }
    } elseif (! fetch_value('SELECT COUNT(*) FROM scadenze WHERE immobile_id = ? AND tipo_scadenza = ? AND data = ?', [$immobileId, TIPO_SCADENZA_INCARICO, $data])) {
        db_insert('scadenze', ['immobile_id' => $immobileId, 'tipo_scadenza' => TIPO_SCADENZA_INCARICO, 'data' => $data]);
    }
}

function find_scadenza(?int $id): array
{
    $scadenza = $id !== null ? fetch_one('SELECT * FROM scadenze WHERE id = ?', [$id]) : null;

    return $scadenza ?? abort(404, 'Scadenza non trovata.');
}

function scadenze_index(): void
{
    $where = ['1 = 1'];
    $params = [];

    if ($q = get_param('q')) {
        $where[] = '(i.codice LIKE ? OR i.titolo LIKE ? OR s.tipo_scadenza LIKE ? OR s.responsabile LIKE ?)';
        array_push($params, ...array_fill(0, 4, '%'.$q.'%'));
    }
    if (in_array(get_param('completata'), ['0', '1'], true)) {
        $where[] = 's.completata = ?';
        $params[] = (int) get_param('completata');
    }
    foreach (['tipo_scadenza', 'priorita'] as $filter) {
        if ($value = get_param($filter)) {
            $where[] = "s.{$filter} = ?";
            $params[] = $value;
        }
    }

    [$sortKey, $sortDir, $orderBy] = resolve_sort([
        'immobile' => 'i.codice',
        'data' => 's.data',
    ], 'data', 'asc');

    $result = paginate(
        'FROM scadenze s JOIN immobili i ON i.id = s.immobile_id WHERE '.implode(' AND ', $where),
        $params,
        's.*, i.codice, i.titolo',
        $orderBy.', s.id'
    );

    render('scadenze/index', ['title' => 'Scadenze', 'result' => $result, 'sortKey' => $sortKey, 'sortDir' => $sortDir]);
}

function scadenze_form(?array $scadenza = null, array $errors = []): void
{
    $id = $scadenza['id'] ?? get_id();
    $isEdit = $id !== null;

    if ($scadenza === null) {
        $scadenza = $isEdit ? find_scadenza($id) : ['immobile_id' => get_id('immobile_id'), 'completata' => 0];
    }

    render('scadenze/form', [
        'title' => $isEdit ? 'Modifica scadenza' : 'Nuova scadenza',
        'scadenza' => $scadenza,
        'isEdit' => $isEdit,
        'errors' => $errors,
        'immobiliOptions' => immobili_options(),
    ]);
}

function scadenze_save(): void
{
    require_post();
    $id = ctype_digit((string) post_param('id')) ? (int) post_param('id') : null;
    $existing = $id !== null ? find_scadenza($id) : null;

    [$data, $errors] = collect_input(scadenza_rules());

    if (! isset($errors['immobile_id']) && ! fetch_value('SELECT COUNT(*) FROM immobili WHERE id = ?', [$data['immobile_id']])) {
        $errors['immobile_id'] = "L'immobile selezionato non esiste.";
    }

    if ($errors !== []) {
        flash('error', 'Correggi gli errori evidenziati.');
        scadenze_form(array_merge($existing ?? [], $data, ['id' => $id]), $errors);

        return;
    }

    if ($existing !== null) {
        db_update('scadenze', $id, $data);
    } else {
        db_insert('scadenze', $data);
    }

    flash('success', 'Scadenza salvata.');
    redirect_back_or('scadenze');
}

function scadenze_delete(): void
{
    require_post();
    $scadenza = find_scadenza(ctype_digit((string) post_param('id')) ? (int) post_param('id') : null);
    db_delete('scadenze', (int) $scadenza['id']);

    flash('success', 'Scadenza eliminata.');
    redirect_back_or('scadenze');
}

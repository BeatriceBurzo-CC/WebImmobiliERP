<?php

declare(strict_types=1);

function find_foto(mixed $id): array
{
    return fetch_one('SELECT * FROM foto WHERE id = ?', [(int) $id]) ?? abort(404, 'Foto non trovata.');
}

function foto_view(): void
{
    $foto = find_foto(get_id());
    $path = foto_path($foto);

    if (! is_file($path)) {
        abort(404, 'File non presente sul server.');
    }

    $extension = strtolower(pathinfo($path, PATHINFO_EXTENSION));

    send_stored_file($path, ESTENSIONI_FOTO[$extension] ?? 'application/octet-stream', $foto['nome_originale'] ?: basename($path), get_param('download') !== null);
}

function foto_upload(): void
{
    require_post();
    $user = require_login();
    $immobile = find_immobile(ctype_digit((string) post_param('immobile_id')) ? (int) post_param('immobile_id') : null);
    $files = uploaded_files('foto');

    if ($files === []) {
        flash('error', 'Seleziona almeno una foto da caricare.');
    } elseif ($errors = validate_foto($files)) {
        foreach ($errors as $error) {
            flash('error', $error);
        }
    } else {
        $saved = store_foto((int) $immobile['id'], $files, (int) $user['id']);
        if ($saved > 0) {
            flash('success', $saved === 1 ? 'Foto caricata.' : "{$saved} foto caricate.");
        }
    }

    redirect('immobili.form', ['id' => $immobile['id']]);
}

function foto_delete(): void
{
    require_post();
    $foto = find_foto(post_param('id'));

    delete_foto_file($foto);
    db_delete('foto', (int) $foto['id']);

    flash('success', 'Foto eliminata.');
    redirect('immobili.form', ['id' => $foto['immobile_id']]);
}

function foto_cover(): void
{
    require_post();
    $foto = find_foto(post_param('id'));
    $primo = (int) fetch_value('SELECT MIN(ordine) FROM foto WHERE immobile_id = ?', [$foto['immobile_id']]);

    db_update('foto', (int) $foto['id'], ['ordine' => $primo - 1]);

    flash('success', 'Foto di copertina aggiornata.');
    redirect('immobili.form', ['id' => $foto['immobile_id']]);
}

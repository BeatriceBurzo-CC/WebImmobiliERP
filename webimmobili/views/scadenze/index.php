<div class="page-header">
    <h1>Scadenze</h1>
    <a class="btn btn-primary" href="<?= e(url('scadenze.form')) ?>">Nuova scadenza</a>
</div>

<form method="get" action="index.php" class="filters">
    <input type="hidden" name="r" value="scadenze">
    <input type="search" name="q" placeholder="Cerca immobile, tipo, responsabile…" value="<?= e(get_param('q')) ?>">
    <select name="completata"><?= select_options(['1' => 'Completate', '0' => 'Da completare'], get_param('completata'), 'Tutte') ?></select>
    <select name="tipo_scadenza"><?= select_options(opzioni('TIPO_SCADENZA'), get_param('tipo_scadenza'), 'Tutti i tipi') ?></select>
    <select name="priorita"><?= select_options(opzioni('PRIORITA'), get_param('priorita'), 'Tutte le priorità') ?></select>
    <button type="submit" class="btn btn-light">Filtra</button>
    <a href="<?= e(url('scadenze')) ?>" class="btn btn-link">Azzera</a>
</form>

<div class="card">
    <?php if ($result['rows'] === []): ?>
        <p class="empty">Non sono presenti scadenze.</p>
    <?php else: ?>
        <div class="table-wrap">
            <table class="table">
                <thead>
                <tr>
                    <th><?= sort_header('Immobile', 'immobile', $sortKey, $sortDir) ?></th>
                    <th>Tipo scadenza</th>
                    <th><?= sort_header('Data', 'data', $sortKey, $sortDir) ?></th>
                    <th class="num">Giorni mancanti</th>
                    <th>Priorità</th>
                    <th>Completata</th>
                    <th>Responsabile</th>
                    <th></th>
                </tr>
                </thead>
                <tbody>
                <?php foreach ($result['rows'] as $s): $giorni = $s['completata'] ? null : days_until($s['data']); ?>
                    <tr>
                        <td><a href="<?= e(url('immobili.view', ['id' => $s['immobile_id']])) ?>"><strong><?= e($s['codice']) ?></strong></a><div class="muted small"><?= e($s['titolo']) ?></div></td>
                        <td><?= e($s['tipo_scadenza']) ?></td>
                        <td><?= fmt_date($s['data']) ?></td>
                        <td class="num <?= $giorni !== null && $giorni < 0 ? 'text-danger' : '' ?>"><?= $giorni ?? '—' ?></td>
                        <td><?= badge($s['priorita'], COLORI_PRIORITA[$s['priorita']] ?? 'gray') ?></td>
                        <td><?= $s['completata'] ? '<span class="icon-yes">✔</span>' : '<span class="icon-no">✘</span>' ?></td>
                        <td><?= e($s['responsabile'] ?? '—') ?></td>
                        <td class="actions">
                            <a href="<?= e(url('scadenze.form', ['id' => $s['id'], 'back' => current_url()])) ?>">Modifica</a>
                            <?= delete_button('scadenze.delete', (int) $s['id'], current_url()) ?>
                        </td>
                    </tr>
                <?php endforeach ?>
                </tbody>
            </table>
        </div>
    <?php endif ?>
    <?= pagination_links($result) ?>
</div>

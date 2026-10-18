<div class="page-header">
    <h1>Attività</h1>
    <a class="btn btn-primary" href="<?= e(url('attivita.form')) ?>">Nuova attività</a>
</div>

<form method="get" action="index.php" class="filters">
    <input type="hidden" name="r" value="attivita">
    <input type="search" name="q" placeholder="Cerca immobile, cliente, telefono…" value="<?= e(get_param('q')) ?>">
    <select name="tipo_attivita"><?= select_options(opzioni('TIPO_ATTIVITA'), get_param('tipo_attivita'), 'Tutti i tipi') ?></select>
    <select name="esito"><?= select_options(opzioni('ESITO'), get_param('esito'), 'Tutti gli esiti') ?></select>
    <button type="submit" class="btn btn-light">Filtra</button>
    <a href="<?= e(url('attivita')) ?>" class="btn btn-link">Azzera</a>
</form>

<div class="card">
    <?php if ($result['rows'] === []): ?>
        <p class="empty">Non sono presenti attività.</p>
    <?php else: ?>
        <div class="table-wrap">
            <table class="table">
                <thead>
                <tr>
                    <th><?= sort_header('Data', 'data', $sortKey, $sortDir) ?></th>
                    <th><?= sort_header('Immobile', 'immobile', $sortKey, $sortDir) ?></th>
                    <th>Tipo attività</th>
                    <th>Cliente</th>
                    <th>Contatto</th>
                    <th>Telefono</th>
                    <th>Esito</th>
                    <th><?= sort_header('Prossimo richiamo', 'prossimo_richiamo', $sortKey, $sortDir) ?></th>
                    <th></th>
                </tr>
                </thead>
                <tbody>
                <?php foreach ($result['rows'] as $a): ?>
                    <tr>
                        <td><?= fmt_date($a['data']) ?></td>
                        <td><?= $a['immobile_id'] ? '<a href="'.e(url('immobili.view', ['id' => $a['immobile_id']])).'">'.e($a['codice']).'</a>' : '—' ?></td>
                        <td><?= e($a['tipo_attivita']) ?></td>
                        <td><?= $a['cliente_id'] ? '<a href="'.e(url('clienti.view', ['id' => $a['cliente_id']])).'">'.e(nominativo($a)).'</a>' : '—' ?></td>
                        <td><?= e($a['cliente_contatto'] ?? '—') ?></td>
                        <td><?= e($a['telefono'] ?? '—') ?></td>
                        <td><?= badge($a['esito'], COLORI_ESITO[$a['esito']] ?? 'gray') ?></td>
                        <td class="<?= $a['prossimo_richiamo'] && $a['prossimo_richiamo'] < today() ? 'text-danger' : '' ?>"><?= fmt_date($a['prossimo_richiamo']) ?></td>
                        <td class="actions">
                            <a href="<?= e(url('attivita.form', ['id' => $a['id'], 'back' => current_url()])) ?>">Modifica</a>
                            <?= delete_button('attivita.delete', (int) $a['id'], current_url()) ?>
                        </td>
                    </tr>
                <?php endforeach ?>
                </tbody>
            </table>
        </div>
    <?php endif ?>
    <?= pagination_links($result) ?>
</div>

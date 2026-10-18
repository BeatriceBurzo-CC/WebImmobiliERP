<div class="page-header">
    <h1>Clienti</h1>
    <a class="btn btn-primary" href="<?= e(url('clienti.form')) ?>">Nuovo cliente</a>
</div>

<form method="get" action="index.php" class="filters">
    <input type="hidden" name="r" value="clienti">
    <input type="search" name="q" placeholder="Cerca nome, ragione sociale, telefono, email…" value="<?= e(get_param('q')) ?>">
    <select name="tipo_cliente"><?= select_options(array_combine(TIPI_CLIENTE, TIPI_CLIENTE), get_param('tipo_cliente'), 'Tutti i tipi') ?></select>
    <button type="submit" class="btn btn-light">Filtra</button>
    <a href="<?= e(url('clienti')) ?>" class="btn btn-link">Azzera</a>
</form>

<div class="card">
    <?php if ($result['rows'] === []): ?>
        <p class="empty">Non ci sono clienti al momento.</p>
    <?php else: ?>
        <div class="table-wrap">
            <table class="table">
                <thead>
                <tr>
                    <th><?= sort_header('Cliente', 'nominativo', $sortKey, $sortDir) ?></th>
                    <th>Tipo</th>
                    <th>Telefono</th>
                    <th>Email</th>
                    <th class="num">Immobili</th>
                    <th class="num">Attività</th>
                    <th><?= sort_header('Aggiornato', 'updated_at', $sortKey, $sortDir) ?></th>
                    <th></th>
                </tr>
                </thead>
                <tbody>
                <?php foreach ($result['rows'] as $c): ?>
                    <tr>
                        <td><a href="<?= e(url('clienti.view', ['id' => $c['id']])) ?>"><strong><?= e(nominativo($c)) ?></strong></a></td>
                        <td><?= badge($c['tipo_cliente'], $c['tipo_cliente'] === 'Azienda' ? 'primary' : 'gray') ?></td>
                        <td><?= e($c['telefono'] ?? '—') ?></td>
                        <td><?= e($c['email'] ?? '—') ?></td>
                        <td class="num"><?= (int) $c['immobili_count'] ?></td>
                        <td class="num"><?= (int) $c['attivita_count'] ?></td>
                        <td class="muted small"><?= fmt_datetime($c['updated_at']) ?></td>
                        <td class="actions"><a href="<?= e(url('clienti.form', ['id' => $c['id']])) ?>">Modifica</a></td>
                    </tr>
                <?php endforeach ?>
                </tbody>
            </table>
        </div>
    <?php endif ?>
    <?= pagination_links($result) ?>
</div>

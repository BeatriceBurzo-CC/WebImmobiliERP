<div class="page-header">
    <h1>Liste (Impostazioni)</h1>
    <a class="btn btn-primary" href="<?= e(url('opzioni.form', ['categoria' => get_param('categoria')])) ?>">Nuova opzione</a>
</div>

<form method="get" action="index.php" class="filters">
    <input type="hidden" name="r" value="opzioni">
    <input type="search" name="q" placeholder="Cerca…" value="<?= e(get_param('q')) ?>">
    <select name="categoria"><?= select_options(CATEGORIE_OPZIONI, get_param('categoria'), 'Tutte le categorie') ?></select>
    <button type="submit" class="btn btn-light">Filtra</button>
    <a href="<?= e(url('opzioni')) ?>" class="btn btn-link">Azzera</a>
</form>

<div class="card">
    <?php if ($result['rows'] === []): ?>
        <p class="empty">Nessuna opzione presente.</p>
    <?php else: ?>
        <table class="table">
            <thead>
            <tr>
                <th><?= sort_header('Categoria', 'categoria', $sortKey, $sortDir) ?></th>
                <th>Valore</th>
                <th class="num"><?= sort_header('Ordine', 'ordine', $sortKey, $sortDir) ?></th>
                <th></th>
            </tr>
            </thead>
            <tbody>
            <?php foreach ($result['rows'] as $o): ?>
                <tr>
                    <td><?= badge($o['categoria'], 'primary') ?></td>
                    <td><?= e($o['valore']) ?></td>
                    <td class="num"><?= (int) $o['ordine'] ?></td>
                    <td class="actions">
                        <a href="<?= e(url('opzioni.form', ['id' => $o['id']])) ?>">Modifica</a>
                        <?= delete_button('opzioni.delete', (int) $o['id']) ?>
                    </td>
                </tr>
            <?php endforeach ?>
            </tbody>
        </table>
    <?php endif ?>
    <?= pagination_links($result) ?>
</div>

<div class="page-header">
    <h1>Dashboard</h1>
    <p class="muted">Benvenuto, <?= e(current_user()['name'] ?? '') ?>.</p>
</div>

<div class="stats">
    <?php foreach ($stats as [$label, $value, $color, $description]): ?>
        <div class="stat stat-<?= e($color) ?>">
            <span class="stat-label"><?= e($label) ?></span>
            <span class="stat-value"><?= e(is_numeric($value) ? fmt_number($value) : $value) ?></span>
            <?php if ($description): ?><span class="stat-desc"><?= e($description) ?></span><?php endif ?>
        </div>
    <?php endforeach ?>
</div>

<div class="card">
    <div class="card-header">
        <h2>Scadenze entro 30 giorni</h2>
        <a href="<?= e(url('scadenze', ['completata' => '0'])) ?>">Vedi tutte</a>
    </div>
    <?php if ($prossimeScadenze === []): ?>
        <p class="empty">Nessuna scadenza imminente.</p>
    <?php else: ?>
        <table class="table">
            <thead><tr><th>Immobile</th><th>Tipo</th><th>Data</th><th>Giorni</th><th>Priorità</th></tr></thead>
            <tbody>
            <?php foreach ($prossimeScadenze as $s): $giorni = days_until($s['data']); ?>
                <tr>
                    <td><a href="<?= e(url('immobili.form', ['id' => $s['immobile_id']])) ?>"><?= e($s['codice']) ?></a><div class="muted small"><?= e($s['titolo']) ?></div></td>
                    <td><?= e($s['tipo_scadenza']) ?></td>
                    <td><?= fmt_date($s['data']) ?></td>
                    <td class="<?= $giorni < 0 ? 'text-danger' : '' ?>"><?= $giorni ?></td>
                    <td><?= badge($s['priorita'], COLORI_PRIORITA[$s['priorita']] ?? 'gray') ?></td>
                </tr>
            <?php endforeach ?>
            </tbody>
        </table>
    <?php endif ?>
</div>

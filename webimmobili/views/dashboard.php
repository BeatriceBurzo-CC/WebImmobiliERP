<?php
$urgenza = fn (int $giorni): string => $giorni < 0 ? 'danger' : ($giorni <= 7 ? 'warning' : 'gray');
$nomeCliente = fn (array $r): string => $r['cliente_id'] ? nominativo($r) : ($r['cliente_contatto'] ?: '—');
$alertAttivi = array_values(array_filter($alert, fn (array $a): bool => $a['n'] > 0));
$maxZona = max(array_column($perZona, 'n') ?: [1]);
$pctDoc = $documenti['totale'] > 0 ? (int) round($documenti['completi'] / $documenti['totale'] * 100) : 0;
?>
<div class="page-header">
    <div>
        <h1>Ciao, <?= e(current_user()['name'] ?? '') ?></h1>
        <p class="muted"><?= e($saluto) ?></p>
    </div>
    <div class="quick-actions">
        <a class="btn btn-primary" href="<?= e(url('immobili.form')) ?>">+ Immobile</a>
        <a class="btn btn-light" href="<?= e(url('clienti.form')) ?>">+ Cliente</a>
        <a class="btn btn-light" href="<?= e(url('attivita.form')) ?>">+ Attività</a>
    </div>
</div>

<?php if ($alertAttivi !== []): ?>
    <div class="alert-strip">
        <strong>Da fare oggi</strong>
        <?php foreach ($alertAttivi as $a): ?>
            <a class="chip" href="<?= e($a['href']) ?>"><b><?= (int) $a['n'] ?></b> <?= e($a['n'] === 1 ? $a['one'] : $a['many']) ?></a>
        <?php endforeach ?>
    </div>
<?php endif ?>

<div class="stats">
    <?php foreach ($kpis as $k): ?>
        <a class="stat stat-<?= e($k['color']) ?>" href="<?= e($k['href']) ?>">
            <span class="stat-label"><?= e($k['label']) ?></span>
            <span class="stat-value"><?= e($k['value']) ?></span>
            <?php if ($k['desc']): ?><span class="stat-desc"><?= e($k['desc']) ?></span><?php endif ?>
        </a>
    <?php endforeach ?>
</div>

<div class="dash-grid">
    <div class="dash-main">
        <div class="card" id="scadenze">
            <div class="card-header">
                <h2>Scadenze entro 30 giorni</h2>
                <a href="<?= e(url('scadenze', ['completata' => '0'])) ?>">Vedi tutte</a>
            </div>
            <?php if ($prossimeScadenze === []): ?>
                <p class="empty">Nessuna scadenza imminente.</p>
            <?php else: ?>
                <div class="table-wrap">
                    <table class="table">
                        <thead><tr><th>Immobile</th><th>Tipo</th><th>Quando</th><th>Priorità</th></tr></thead>
                        <tbody>
                        <?php foreach ($prossimeScadenze as $s): $giorni = days_until($s['data']); ?>
                            <tr class="row-<?= e($urgenza($giorni)) ?>">
                                <td><a href="<?= e(url('immobili.view', ['id' => $s['immobile_id']])) ?>"><?= e($s['codice']) ?></a><div class="muted small"><?= e($s['titolo']) ?></div></td>
                                <td><?= e($s['tipo_scadenza']) ?></td>
                                <td><?= badge(days_label($giorni), $urgenza($giorni)) ?><div class="muted small"><?= fmt_date($s['data']) ?></div></td>
                                <td><?= badge($s['priorita'], COLORI_PRIORITA[$s['priorita']] ?? 'gray') ?></td>
                            </tr>
                        <?php endforeach ?>
                        </tbody>
                    </table>
                </div>
            <?php endif ?>
        </div>

        <div class="card" id="richiami">
            <div class="card-header">
                <h2>Richiami clienti</h2>
                <a href="<?= e(url('attivita', ['esito' => 'Da fare'])) ?>">Vedi tutte</a>
            </div>
            <?php if ($richiami === []): ?>
                <p class="empty">Nessun richiamo da fare nei prossimi 7 giorni.</p>
            <?php else: ?>
                <div class="table-wrap">
                    <table class="table">
                        <thead><tr><th>Cliente</th><th>Immobile</th><th>Ultimo contatto</th><th>Richiamo</th></tr></thead>
                        <tbody>
                        <?php foreach ($richiami as $r): $giorni = days_until($r['prossimo_richiamo']); ?>
                            <tr class="row-<?= e($urgenza($giorni)) ?>">
                                <td>
                                    <?= $r['cliente_id'] ? '<a href="'.e(url('clienti.view', ['id' => $r['cliente_id']])).'">'.e($nomeCliente($r)).'</a>' : e($nomeCliente($r)) ?>
                                    <div class="muted small"><?= e($r['telefono'] ?? '') ?></div>
                                </td>
                                <td><?= $r['immobile_id'] ? '<a href="'.e(url('immobili.view', ['id' => $r['immobile_id']])).'">'.e($r['codice']).'</a>' : '—' ?></td>
                                <td><?= fmt_date($r['data']) ?><div class="muted small"><?= e($r['tipo_attivita']) ?></div></td>
                                <td><?= badge(days_label($giorni), $urgenza($giorni)) ?></td>
                            </tr>
                        <?php endforeach ?>
                        </tbody>
                    </table>
                </div>
            <?php endif ?>
        </div>

        <div class="card" id="incarichi">
            <div class="card-header">
                <h2>Incarichi in scadenza</h2>
                <a href="<?= e(url('immobili')) ?>">Vedi immobili</a>
            </div>
            <?php if ($incarichi === []): ?>
                <p class="empty">Nessun incarico in scadenza nei prossimi 30 giorni.</p>
            <?php else: ?>
                <div class="table-wrap">
                    <table class="table">
                        <thead><tr><th>Immobile</th><th>Scadenza incarico</th></tr></thead>
                        <tbody>
                        <?php foreach ($incarichi as $i): $giorni = days_until($i['scadenza_incarico']); ?>
                            <tr class="row-<?= e($urgenza($giorni)) ?>">
                                <td><a href="<?= e(url('immobili.view', ['id' => $i['id']])) ?>"><?= e($i['codice']) ?></a><div class="muted small"><?= e($i['titolo']) ?></div></td>
                                <td><?= badge(days_label($giorni), $urgenza($giorni)) ?><div class="muted small"><?= fmt_date($i['scadenza_incarico']) ?></div></td>
                            </tr>
                        <?php endforeach ?>
                        </tbody>
                    </table>
                </div>
            <?php endif ?>
        </div>
    </div>

    <div class="dash-side">
        <div class="card">
            <h2>Immobili per stato</h2>
            <?php if ($totaleImmobili === 0): ?>
                <p class="empty">Nessun immobile inserito.</p>
            <?php else: ?>
                <div class="segbar" role="img" aria-label="Distribuzione degli immobili per stato">
                    <?php foreach ($stati as $s): ?>
                        <span class="seg seg-<?= e($s['color']) ?>" style="width: <?= round($s['n'] / $totaleImmobili * 100, 2) ?>%" title="<?= e($s['label'].': '.$s['n']) ?>"></span>
                    <?php endforeach ?>
                </div>
                <ul class="legend">
                    <?php foreach ($stati as $s): ?>
                        <li>
                            <a href="<?= e(url('immobili', ['stato' => $s['label']])) ?>"><span class="dot seg-<?= e($s['color']) ?>"></span><?= e($s['label']) ?></a>
                            <b><?= fmt_number($s['n']) ?></b>
                        </li>
                    <?php endforeach ?>
                </ul>
            <?php endif ?>
        </div>

        <div class="card" id="documenti">
            <h2>Documenti</h2>
            <?php if ($documenti['totale'] === 0): ?>
                <p class="empty">Nessun immobile attivo.</p>
            <?php else: ?>
                <p class="progress-label"><b><?= $documenti['completi'] ?></b> su <?= $documenti['totale'] ?> immobili attivi con documenti completi</p>
                <div class="progress"><span style="width: <?= $pctDoc ?>%"></span></div>
                <ul class="legend">
                    <li><span><span class="dot seg-success"></span>Completi</span><b><?= $documenti['completi'] ?></b></li>
                    <li><span><span class="dot seg-warning"></span>Da verificare</span><b><?= $documenti['da_verificare'] ?></b></li>
                    <li><span><span class="dot seg-danger"></span>Mancanti</span><b><?= $documenti['mancanti'] ?></b></li>
                </ul>
            <?php endif ?>
        </div>

        <div class="card">
            <h2>Zone con più immobili</h2>
            <?php if ($perZona === []): ?>
                <p class="empty">Nessun dato sulla zona.</p>
            <?php else: ?>
                <ul class="bars">
                    <?php foreach ($perZona as $z): ?>
                        <li>
                            <span class="bar-label"><?= e($z['label']) ?></span>
                            <span class="bar"><span style="width: <?= round($z['n'] / $maxZona * 100) ?>%"></span></span>
                            <b><?= (int) $z['n'] ?></b>
                        </li>
                    <?php endforeach ?>
                </ul>
            <?php endif ?>
        </div>

        <div class="card">
            <div class="card-header">
                <h2>Ultime attività</h2>
                <a href="<?= e(url('attivita')) ?>">Vedi tutte</a>
            </div>
            <?php if ($ultimeAttivita === []): ?>
                <p class="empty">Nessuna attività registrata.</p>
            <?php else: ?>
                <ul class="timeline">
                    <?php foreach ($ultimeAttivita as $a): ?>
                        <li>
                            <div><b><?= e($a['tipo_attivita']) ?></b> <?= badge($a['esito'], COLORI_ESITO[$a['esito']] ?? 'gray') ?></div>
                            <div class="muted small">
                                <?= fmt_date($a['data']) ?> · <?= e($nomeCliente($a)) ?><?= $a['codice'] ? ' · '.e($a['codice']) : '' ?>
                            </div>
                        </li>
                    <?php endforeach ?>
                </ul>
            <?php endif ?>
        </div>
    </div>
</div>

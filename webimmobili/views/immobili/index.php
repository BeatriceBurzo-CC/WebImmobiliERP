<div class="page-header">
    <h1>Immobili</h1>
    <a class="btn btn-primary" href="<?= e(url('immobili.form')) ?>">Nuovo immobile</a>
</div>

<form method="get" action="index.php" class="filters">
    <input type="hidden" name="r" value="immobili">
    <input type="search" name="q" placeholder="Cerca codice, nome, cliente, zona…" value="<?= e(get_param('q')) ?>">
    <select name="stato"><?= select_options(opzioni('STATO'), get_param('stato'), 'Tutti gli stati') ?></select>
    <select name="tipologia"><?= select_options(opzioni('TIPOLOGIA'), get_param('tipologia'), 'Tutte le tipologie') ?></select>
    <select name="contratto"><?= select_options(opzioni('CONTRATTO'), get_param('contratto'), 'Tutti i contratti') ?></select>
    <button type="submit" class="btn btn-light">Filtra</button>
    <a href="<?= e(url('immobili')) ?>" class="btn btn-link">Azzera</a>
</form>

<div class="card">
    <?php if ($result['rows'] === []): ?>
        <p class="empty">Non ci sono immobili al momento.</p>
    <?php else: ?>
        <div class="table-wrap">
            <table class="table">
                <thead>
                <tr>
                    <th>Nome immobile</th>
                    <th>Cliente</th>
                    <th>Stato</th>
                    <th>Tipologia</th>
                    <th>Zona / Comune</th>
                    <th class="num"><?= sort_header('Prezzo richiesto', 'prezzo_richiesto', $sortKey, $sortDir) ?></th>
                    <th class="num"><?= sort_header('Mq', 'superficie_mq', $sortKey, $sortDir) ?></th>
                    <th><?= sort_header('Scad. incarico', 'scadenza_incarico', $sortKey, $sortDir) ?></th>
                    <th><?= sort_header('Aggiornato', 'updated_at', $sortKey, $sortDir) ?></th>
                    <th></th>
                </tr>
                </thead>
                <tbody>
                <?php foreach ($result['rows'] as $i): ?>
                    <tr>
                        <td title="<?= e($i['titolo']) ?>">
                            <a class="row-photo" href="<?= e(url('immobili.view', ['id' => $i['id']])) ?>">
                                <?php if ($i['foto_id']): ?>
                                    <img class="thumb" src="<?= e(url('foto.view', ['id' => $i['foto_id']])) ?>" alt="" loading="lazy">
                                <?php else: ?>
                                    <span class="thumb thumb-empty" aria-hidden="true"></span>
                                <?php endif ?>
                                <strong><?= e(mb_strimwidth($i['titolo'], 0, 30, '…')) ?></strong>
                            </a>
                        </td>
                        <td><?= $i['cliente_id'] ? '<a href="'.e(url('clienti.view', ['id' => $i['cliente_id']])).'">'.e(nominativo($i)).'</a>' : '—' ?></td>
                        <td><?= badge($i['stato'], COLORI_STATO_IMMOBILE[$i['stato']] ?? 'gray') ?></td>
                        <td><?= e($i['tipologia'] ?? '—') ?></td>
                        <td><?= e($i['zona_comune'] ?? '—') ?></td>
                        <td class="num"><?= fmt_money($i['prezzo_richiesto']) ?></td>
                        <td class="num"><?= fmt_number($i['superficie_mq'], 2) ?></td>
                        <td><?= fmt_date($i['scadenza_incarico']) ?></td>
                        <td class="muted small"><?= fmt_datetime($i['updated_at']) ?></td>
                        <td class="actions"><a href="<?= e(url('immobili.form', ['id' => $i['id']])) ?>">Modifica</a></td>
                    </tr>
                <?php endforeach ?>
                </tbody>
            </table>
        </div>
    <?php endif ?>
    <?= pagination_links($result) ?>
</div>

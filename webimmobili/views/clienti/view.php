<?php
$r = $cliente;
$back = url('clienti.view', ['id' => $r['id']]);
$isAzienda = $r['tipo_cliente'] === 'Azienda';
$testo = fn (mixed $v): ?string => $v === null || $v === '' ? null : e($v);
$telefono = fn (?string $t): ?string => $t !== null && $t !== '' ? '<a href="tel:'.e(preg_replace('/[^\d+]/', '', $t)).'">'.e($t).'</a>' : null;
$mail = $r['email'] !== null && $r['email'] !== '' ? '<a href="mailto:'.e($r['email']).'">'.e($r['email']).'</a>' : null;
$indirizzo = implode(', ', array_filter([$r['indirizzo'], trim(($r['cap'] ?? '').' '.($r['citta'] ?? ''))], fn ($v): bool => $v !== null && $v !== ''));
$attivitaRecenti = array_slice($attivitaCollegate, 0, 10);
?>
<div class="page-header view-head">
    <div class="view-title">
        <p class="view-eyebrow">Cliente</p>
        <h1><?= e(nominativo($r)) ?></h1>
        <?php if ($indirizzo !== ''): ?><p class="view-address"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg><?= e($indirizzo) ?></p><?php endif ?>
        <dl class="view-tags" aria-label="Dettagli cliente">
            <div><dt>Tipo</dt><dd><?= badge($r['tipo_cliente'], $isAzienda ? 'primary' : 'gray') ?></dd></div>
            <div><dt>Immobili</dt><dd><strong><?= count($immobiliCollegati) ?></strong></dd></div>
            <div><dt>Attività</dt><dd><strong><?= count($attivitaCollegate) ?></strong></dd></div>
        </dl>
    </div>
    <div class="quick-actions">
        <a class="btn btn-light" href="<?= e(url('clienti')) ?>">← Elenco clienti</a>
        <a class="btn btn-primary" href="<?= e(url('clienti.form', ['id' => $r['id']])) ?>">Modifica</a>
    </div>
</div>

<div class="dash-grid">
    <div class="dash-main">
        <div class="card">
            <div class="card-header">
                <h2>Immobili collegati</h2>
            </div>
            <?php if ($immobiliCollegati === []): ?>
                <p class="empty">Nessun immobile collegato.</p>
            <?php else: ?>
                <div class="table-wrap">
                    <table class="table">
                        <thead><tr><th>Nome immobile</th><th>Stato</th><th>Comune</th><th class="num">Prezzo richiesto</th></tr></thead>
                        <tbody>
                        <?php foreach ($immobiliCollegati as $i): ?>
                            <tr>
                                <td><a href="<?= e(url('immobili.view', ['id' => $i['id']])) ?>"><strong><?= e($i['titolo']) ?></strong></a></td>
                                <td><?= badge($i['stato'], COLORI_STATO_IMMOBILE[$i['stato']] ?? 'gray') ?></td>
                                <td><?= e($i['comune'] ?? '—') ?></td>
                                <td class="num"><?= fmt_money($i['prezzo_richiesto']) ?></td>
                            </tr>
                        <?php endforeach ?>
                        </tbody>
                    </table>
                </div>
            <?php endif ?>
        </div>

        <div class="card">
            <div class="card-header">
                <h2>Ultime attività</h2>
                <a href="<?= e(url('attivita.form', ['cliente_id' => $r['id'], 'back' => $back])) ?>">Nuova attività</a>
            </div>
            <?php if ($attivitaCollegate === []): ?>
                <p class="empty">Nessuna attività collegata.</p>
            <?php else: ?>
                <div class="table-wrap">
                    <table class="table">
                        <thead><tr><th>Data</th><th>Tipo</th><th>Immobile</th><th>Esito</th><th>Prossimo richiamo</th></tr></thead>
                        <tbody>
                        <?php foreach ($attivitaRecenti as $a): ?>
                            <tr>
                                <td><?= fmt_date($a['data']) ?></td>
                                <td><?= e($a['tipo_attivita']) ?></td>
                                <td><?= $a['immobile_id'] ? '<a href="'.e(url('immobili.view', ['id' => $a['immobile_id']])).'">'.e($a['immobile_titolo']).'</a>' : '—' ?></td>
                                <td><?= badge($a['esito'], COLORI_ESITO[$a['esito']] ?? 'gray') ?></td>
                                <td><?= fmt_date($a['prossimo_richiamo']) ?></td>
                            </tr>
                        <?php endforeach ?>
                        </tbody>
                    </table>
                </div>
                <?php if (count($attivitaCollegate) > count($attivitaRecenti)): ?>
                    <p class="muted small">e altre <?= count($attivitaCollegate) - count($attivitaRecenti) ?> attività meno recenti.</p>
                <?php endif ?>
            <?php endif ?>
        </div>

        <?php if ($r['note']): ?>
            <div class="card">
                <h2>Note</h2>
                <p class="note-text"><?= nl2br(e($r['note'])) ?></p>
            </div>
        <?php endif ?>
    </div>

    <div class="dash-side">
        <div class="card">
            <h2>Contatti</h2>
            <?= info_list([
                'Telefono' => $telefono($r['telefono']),
                'Telefono secondario' => $telefono($r['telefono_secondario']),
                'Email' => $mail,
            ]) ?>
        </div>

        <div class="card">
            <h2>Anagrafica</h2>
            <?= info_list([
                'Nome' => $testo($r['nome']),
                'Cognome' => $testo($r['cognome']),
                'Ragione sociale' => $testo($r['ragione_sociale']),
                'Codice fiscale' => $testo($r['codice_fiscale']),
                'Partita IVA' => $testo($r['partita_iva']),
                'Indirizzo' => $testo($r['indirizzo']),
                'Città' => $testo(trim(($r['cap'] ?? '').' '.($r['citta'] ?? ''))),
            ]) ?>
        </div>
    </div>
</div>

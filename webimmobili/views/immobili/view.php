<?php
$r = $immobile;
$testo = fn (mixed $v): ?string => $v === null || $v === '' ? null : e($v);
$urgenza = fn (int $giorni): string => $giorni < 0 ? 'danger' : ($giorni <= 7 ? 'warning' : 'gray');

$giorniIncarico = $r['scadenza_incarico'] ? days_until($r['scadenza_incarico']) : null;
$formatMq = fn (mixed $v): ?string => $v !== null ? rtrim(rtrim(number_format((float) $v, 2, ',', '.'), '0'), ',') : null;
$mq = $formatMq($r['superficie_mq']);
$mqCalpestabili = $formatMq($r['superficie_calpestabile_mq']);
$superficie = match (true) {
    $mq !== null && $mqCalpestabili !== null => e($mq).' m² (di cui calpestabile '.e($mqCalpestabili).' m²)',
    $mq !== null => e($mq).' m²',
    $mqCalpestabili !== null => 'calpestabile '.e($mqCalpestabili).' m²',
    default => null,
};

$docCompleti = 0;
foreach (array_keys(DOCUMENT_STATUS_LABELS) as $campo) {
    $docCompleti += ($r[$campo] ?? '') === 'Completi' ? 1 : 0;
}
$docTotali = count(DOCUMENT_STATUS_LABELS);

$indirizzo = implode(', ', array_filter([$r['indirizzo'], $r['comune']], fn ($v): bool => $v !== null && $v !== ''));
$telefono = $r['telefono'] !== null ? '<a href="tel:'.e(preg_replace('/[^\d+]/', '', $r['telefono'])).'">'.e($r['telefono']).'</a>' : null;
$mail = $r['email'] !== null ? '<a href="mailto:'.e($r['email']).'">'.e($r['email']).'</a>' : null;
$cliente = $r['cliente_id'] ? '<a href="'.e(url('clienti.view', ['id' => $r['cliente_id']])).'">'.e(nominativo($r)).'</a>' : null;
$annuncio = $r['link_annuncio'] !== null ? '<a href="'.e($r['link_annuncio']).'" target="_blank" rel="noopener">Apri annuncio</a>' : null;
$attivitaRecenti = array_slice($attivita, 0, 5);

$icons = [
    'euro' => '<path d="M18 6.5A7 7 0 1 0 18 17.5"/><path d="M4 10h10M4 14h10"/>',
    'area' => '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>',
    'locali' => '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/>',
    'camere' => '<path d="M3 18v-8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v8M3 14h18M3 18v2M21 18v2"/><path d="M7 11h4"/>',
    'bagni' => '<path d="M4 12h16v3a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z"/><path d="M6 12V6a2 2 0 0 1 3.5-1.3M7 19l-1 2M17 19l1 2"/>',
    'piano' => '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
    'box' => '<path d="M3 13l2-5a2 2 0 0 1 2-1.5h10a2 2 0 0 1 2 1.5l2 5v4H3z"/><circle cx="7.5" cy="17" r="1.5"/><circle cx="16.5" cy="17" r="1.5"/>',
    'energia' => '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
    'ascensore' => '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 10l3-3 3 3M9 14l3 3 3-3"/>',
    'incarico' => '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
];
$ico = fn (string $nome, int $size = 20): string => '<svg viewBox="0 0 24 24" width="'.$size.'" height="'.$size.'" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'.$icons[$nome].'</svg>';
$classeEnergetica = preg_match('/^[A-G]/i', (string) $r['classe_energetica'], $m) ? strtolower($m[0]) : 'x';

$riga = fn (string $icona, string $etichetta, ?string $valore): string => $valore === null || $valore === ''
    ? ''
    : '<div><dt>'.$ico($icona, 16).e($etichetta).'</dt><dd>'.$valore.'</dd></div>';
$numero = fn (mixed $v): ?string => $v === null ? null : e((string) (int) $v);

$colonne = [
    'Dimensioni' => $riga('area', 'Superficie', $superficie)
        .$riga('locali', 'Locali', $numero($r['locali']))
        .$riga('camere', 'Camere da letto', $numero($r['camere']))
        .$riga('bagni', 'Bagni', $numero($r['bagni'])),
    'Dotazioni' => $riga('piano', 'Piano', $testo($r['piano']))
        .$riga('ascensore', 'Ascensore', $testo($r['ascensore']))
        .$riga('box', 'Box / Posto auto', $testo($r['box_posto_auto']))
        .$riga('energia', 'Classe energetica', $r['classe_energetica'] ? '<span class="energy energy-'.e($classeEnergetica).'">'.e($r['classe_energetica']).'</span>' : null),
    'Incarico' => $riga('incarico', 'Scadenza', $giorniIncarico !== null ? e(fmt_date($r['scadenza_incarico'])).' '.badge(ucfirst(days_label($giorniIncarico)), $urgenza($giorniIncarico)) : null)
        .$riga('incarico', 'Acquisito il', $r['data_acquisizione'] ? e(fmt_date($r['data_acquisizione'])) : null),
];
$colonne = array_filter($colonne, fn (string $html): bool => $html !== '');
?>
<div class="page-header view-head">
    <div class="view-title">
        <p class="view-eyebrow">Immobile</p>
        <h1><?= e($r['titolo']) ?></h1>
        <?php if ($indirizzo !== ''): ?><p class="view-address"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg><?= e($indirizzo) ?></p><?php endif ?>
        <dl class="view-tags" aria-label="Dettagli immobile">
            <div><dt>Stato</dt><dd><?= badge($r['stato'], COLORI_STATO_IMMOBILE[$r['stato']] ?? 'gray') ?></dd></div>
            <?php if ($r['contratto']): ?><div><dt>Contratto</dt><dd><?= badge($r['contratto'], 'gray') ?></dd></div><?php endif ?>
            <?php if ($r['tipologia']): ?><div><dt>Tipologia</dt><dd><?= badge($r['tipologia'], 'gray') ?></dd></div><?php endif ?>
        </dl>
    </div>
    <div class="quick-actions">
        <a class="btn btn-light" href="<?= e(url('immobili')) ?>">← Elenco immobili</a>
        <a class="btn btn-light" href="<?= e(url('immobili.cartellone', ['id' => $r['id']])) ?>" target="_blank" rel="noopener">Cartellone</a>
        <a class="btn btn-primary" href="<?= e(url('immobili.form', ['id' => $r['id']])) ?>">Modifica</a>
    </div>
</div>

<?php if ($r['prezzo_richiesto'] !== null || $colonne !== []): ?>
    <div class="summary">
        <?php if ($r['prezzo_richiesto'] !== null): ?>
            <section class="summary-col">
                <h2 class="summary-title">Prezzo</h2>
                <p class="price"><?= e(fmt_money($r['prezzo_richiesto'], 0)) ?></p>
                <?php if ($r['prezzo_pubblicato'] !== null): ?><p class="muted small">Pubblicato a <?= e(fmt_money($r['prezzo_pubblicato'], 0)) ?></p><?php endif ?>
            </section>
        <?php endif ?>
        <?php foreach ($colonne as $titolo => $righe): ?>
            <section class="summary-col">
                <h2 class="summary-title"><?= e($titolo) ?></h2>
                <dl class="summary-list"><?= $righe ?></dl>
            </section>
        <?php endforeach ?>
    </div>
<?php endif ?>

<div class="dash-grid">
    <div class="dash-main">
        <div class="card">
            <h2>Proprietario e contatti</h2>
            <?= info_list([
                'Proprietario' => $testo($r['proprietario']),
                'Cliente' => $cliente,
                'Telefono' => $telefono,
                'Email' => $mail,
                'Referente / nota' => $testo($r['referente_nota']),
            ]) ?>
        </div>

        <?php if ($r['note']): ?>
            <div class="card">
                <h2>Note</h2>
                <p class="note-text"><?= nl2br(e($r['note'])) ?></p>
            </div>
        <?php endif ?>

        <div class="card">
            <div class="card-header">
                <h2>Scadenze</h2>
                <a href="<?= e(url('immobili.form', ['id' => $r['id']]).'#scadenze') ?>">Gestisci</a>
            </div>
            <?php if ($scadenze === []): ?>
                <p class="empty">Nessuna scadenza.</p>
            <?php else: ?>
                <div class="table-wrap">
                    <table class="table">
                        <thead><tr><th>Tipo</th><th>Quando</th><th>Priorità</th></tr></thead>
                        <tbody>
                        <?php foreach ($scadenze as $s): $giorni = days_until($s['data']); ?>
                            <tr class="<?= $s['completata'] ? '' : 'row-'.e($urgenza($giorni)) ?>">
                                <td><?= e($s['tipo_scadenza']) ?></td>
                                <td>
                                    <?= $s['completata'] ? badge('Completata', 'success') : badge(days_label($giorni), $urgenza($giorni)) ?>
                                    <div class="muted small"><?= fmt_date($s['data']) ?></div>
                                </td>
                                <td><?= badge($s['priorita'], COLORI_PRIORITA[$s['priorita']] ?? 'gray') ?></td>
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
                <a href="<?= e(url('immobili.form', ['id' => $r['id']]).'#attivita') ?>">Gestisci</a>
            </div>
            <?php if ($attivita === []): ?>
                <p class="empty">Nessuna attività.</p>
            <?php else: ?>
                <div class="table-wrap">
                    <table class="table">
                        <thead><tr><th>Data</th><th>Tipo</th><th>Esito</th><th>Prossimo richiamo</th></tr></thead>
                        <tbody>
                        <?php foreach ($attivitaRecenti as $a): ?>
                            <tr>
                                <td><?= fmt_date($a['data']) ?></td>
                                <td><?= e($a['tipo_attivita']) ?><div class="muted small"><?= e($a['cliente_contatto'] ?? '') ?></div></td>
                                <td><?= badge($a['esito'], COLORI_ESITO[$a['esito']] ?? 'gray') ?></td>
                                <td><?= fmt_date($a['prossimo_richiamo']) ?></td>
                            </tr>
                        <?php endforeach ?>
                        </tbody>
                    </table>
                </div>
                <?php if (count($attivita) > count($attivitaRecenti)): ?>
                    <p class="muted small">e altre <?= count($attivita) - count($attivitaRecenti) ?> attività meno recenti.</p>
                <?php endif ?>
            <?php endif ?>
        </div>
    </div>

    <div class="dash-side">
        <div class="card">
            <h2>Documenti</h2>
            <p class="progress-label"><b><?= $docCompleti ?> su <?= $docTotali ?></b> documenti completi</p>
            <div class="progress"><span style="width: <?= (int) round($docCompleti / $docTotali * 100) ?>%"></span></div>
            <ul class="checklist compact">
                <?php foreach (DOCUMENT_STATUS_LABELS as $field => $label):
                    $ok = ($r[$field] ?? '') === 'Completi';
                    $files = array_values(array_filter($documenti, fn ($d) => $d['categoria'] === DOCUMENT_STATUS_FIELDS[$field])); ?>
                    <li class="<?= $ok ? 'ok' : 'ko' ?>">
                        <span class="check-icon"><?= $ok ? '✔' : '✘' ?></span>
                        <span class="check-label"><?= e($label) ?></span>
                        <?php foreach ($files as $i => $d): ?>
                            <a href="<?= e(url('documenti.download', ['id' => $d['id']])) ?>" <?= viewer_attrs('documenti', 'documenti.download', $d) ?> title="<?= e($d['nome_originale'] ?? '') ?>">Apri<?= count($files) > 1 ? ' '.($i + 1) : '' ?></a>
                        <?php endforeach ?>
                    </li>
                <?php endforeach ?>
            </ul>
            <?php $altri = array_filter($documenti, fn ($d) => ! in_array($d['categoria'], DOCUMENT_STATUS_FIELDS, true)); ?>
            <?php if ($altri !== []): ?>
                <ul class="files">
                    <?php foreach ($altri as $d): ?>
                        <li>
                            <span class="badge badge-gray"><?= e($d['categoria']) ?></span>
                            <span class="file-name"><?= e($d['nome_originale'] ?? '—') ?></span>
                            <a href="<?= e(url('documenti.download', ['id' => $d['id']])) ?>" <?= viewer_attrs('documenti', 'documenti.download', $d) ?>>Apri</a>
                        </li>
                    <?php endforeach ?>
                </ul>
            <?php endif ?>
        </div>

        <div class="card">
            <h2>Pubblicazione</h2>
            <?= info_list([
                'Sui portali' => $r['pubblicato_portali'] ? badge($r['pubblicato_portali'], $r['pubblicato_portali'] === 'Sì' ? 'success' : 'gray') : null,
                'Annuncio' => $annuncio,
            ]) ?>
        </div>
    </div>
</div>

<div class="card">
    <div class="card-header">
        <h2>Foto</h2>
        <a href="<?= e(url('immobili.form', ['id' => $r['id']]).'#foto') ?>">Gestisci</a>
    </div>
    <?php if ($foto === []): ?>
        <p class="empty">Nessuna foto caricata.</p>
    <?php else: ?>
        <ul class="photo-grid">
            <?php foreach ($foto as $f): ?>
                <li>
                    <a href="<?= e(url('foto.view', ['id' => $f['id']])) ?>" <?= viewer_attrs('foto', 'foto.view', $f) ?>>
                        <img src="<?= e(url('foto.view', ['id' => $f['id']])) ?>" alt="<?= e($f['nome_originale'] ?? '') ?>" loading="lazy">
                    </a>
                </li>
            <?php endforeach ?>
        </ul>
    <?php endif ?>
</div>

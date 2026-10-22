<?php
require __DIR__.'/_testata.php';

$mesi = ['', 'Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];
$giorniSett = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];
$giorniEsteso = ['', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica'];
$maxPerCella = 3;
$oggi = today();
$back = current_url();

$navUrl = fn (array $extra): string => url('attivita', $filtri + $extra);
$prev = $first->modify('-1 month')->format('Y-m');
$next = $first->modify('+1 month')->format('Y-m');
$meseCorrente = $first->format('Y-m');

$sel = new DateTimeImmutable($giorno);
$selFatte = $days[$giorno]['fatte'] ?? [];
$selRichiami = $days[$giorno]['richiami'] ?? [];

$chip = function (array $a, bool $richiamo) use ($back): string {
    $colore = $richiamo ? 'warning' : (COLORI_ESITO[$a['esito']] ?? 'gray');
    $testo = ($richiamo ? '↻ ' : '').$a['tipo_attivita'].($a['codice'] ? ' · '.$a['codice'] : '');

    return '<a class="cal-chip cal-'.e($colore).($richiamo ? ' cal-richiamo' : '').'" title="'.e($testo).'" href="'.e(url('attivita.form', ['id' => $a['id'], 'back' => $back])).'">'.e($testo).'</a>';
};

$dettaglio = function (array $a, bool $richiamo) use ($back): string {
    ob_start(); ?>
    <li class="cal-item">
        <div class="cal-item-head">
            <strong><?= e($a['tipo_attivita']) ?></strong>
            <?= $richiamo ? badge('Richiamo', 'warning') : badge($a['esito'], COLORI_ESITO[$a['esito']] ?? 'gray') ?>
        </div>
        <div class="muted small">
            <?php if ($a['immobile_id']): ?>Immobile: <a href="<?= e(url('immobili.view', ['id' => $a['immobile_id']])) ?>"><?= e($a['codice']) ?></a><br><?php endif ?>
            <?php if ($a['cliente_id']): ?>Cliente: <a href="<?= e(url('clienti.view', ['id' => $a['cliente_id']])) ?>"><?= e(nominativo($a)) ?></a><br><?php endif ?>
            <?php if ($a['cliente_contatto'] || $a['telefono']): ?>Contatto: <?= e(trim(($a['cliente_contatto'] ?? '').' '.($a['telefono'] ?? ''))) ?><br><?php endif ?>
            <?php if ($richiamo): ?>Attività del <?= fmt_date($a['data']) ?><br><?php elseif ($a['prossimo_richiamo']): ?>Prossimo richiamo: <?= fmt_date($a['prossimo_richiamo']) ?><br><?php endif ?>
        </div>
        <?php if ($a['note']): ?><p class="cal-note"><?= nl2br(e($a['note'])) ?></p><?php endif ?>
        <div class="actions">
            <a href="<?= e(url('attivita.form', ['id' => $a['id'], 'back' => $back])) ?>">Modifica</a>
            <?= delete_button('attivita.delete', (int) $a['id'], $back) ?>
        </div>
    </li>
    <?php

    return (string) ob_get_clean();
};
?>
<div class="cal-layout">
    <div class="card cal-card">
        <div class="cal-nav">
            <a class="btn btn-light" href="<?= e($navUrl(['mese' => $prev])) ?>" aria-label="Mese precedente">‹</a>
            <h2><?= e($mesi[(int) $first->format('n')].' '.$first->format('Y')) ?></h2>
            <a class="btn btn-light" href="<?= e($navUrl(['mese' => $next])) ?>" aria-label="Mese successivo">›</a>
            <a class="btn btn-link" href="<?= e($navUrl([])) ?>">Oggi</a>
        </div>

        <div class="cal-legend small muted">
            <span><i class="cal-dot cal-success"></i> Fatto</span>
            <span><i class="cal-dot cal-warning"></i> Da fare</span>
            <span><i class="cal-dot cal-gray"></i> Annullato / senza esito</span>
            <span><i class="cal-dot cal-richiamo-dot"></i> ↻ Richiamo previsto</span>
        </div>

        <div class="cal-grid">
            <?php foreach ($giorniSett as $g): ?><div class="cal-dow"><?= e($g) ?></div><?php endforeach ?>
            <?php for ($d = $gridStart; $d <= $gridEnd; $d = $d->modify('+1 day')):
                $data = $d->format('Y-m-d');
                $fuori = $d->format('Y-m') !== $meseCorrente;
                $eventi = [];
                foreach ($days[$data]['fatte'] ?? [] as $a) { $eventi[] = [$a, false]; }
                foreach ($days[$data]['richiami'] ?? [] as $a) { $eventi[] = [$a, true]; }
                $classi = 'cal-day'.($fuori ? ' cal-out' : '').($data === $oggi ? ' cal-today' : '').($data === $giorno ? ' cal-selected' : '');
                ?>
                <div class="<?= e($classi) ?>">
                    <div class="cal-day-head">
                        <a class="cal-num" href="<?= e($navUrl(['mese' => $meseCorrente, 'giorno' => $data])) ?>"><?= $d->format('j') ?></a>
                        <a class="cal-add" href="<?= e(url('attivita.form', ['data' => $data, 'back' => $back])) ?>" title="Nuova attività il <?= e(fmt_date($data)) ?>">+</a>
                    </div>
                    <?php foreach (array_slice($eventi, 0, $maxPerCella) as [$a, $rich]): ?><?= $chip($a, $rich) ?><?php endforeach ?>
                    <?php if (count($eventi) > $maxPerCella): ?>
                        <a class="cal-more" href="<?= e($navUrl(['mese' => $meseCorrente, 'giorno' => $data])) ?>">+<?= count($eventi) - $maxPerCella ?> altre</a>
                    <?php endif ?>
                </div>
            <?php endfor ?>
        </div>
    </div>

    <aside class="card cal-side">
        <div class="card-header">
            <div>
                <h2><?= e($giorniEsteso[(int) $sel->format('N')].' '.$sel->format('j').' '.$mesi[(int) $sel->format('n')]) ?></h2>
                <?php if ($giorno === $oggi): ?><span class="muted small">Oggi</span><?php endif ?>
            </div>
            <a class="btn btn-light" href="<?= e(url('attivita.form', ['data' => $giorno, 'back' => $back])) ?>">Aggiungi</a>
        </div>

        <?php if ($selFatte === [] && $selRichiami === []): ?>
            <p class="empty">Nessuna attività in questo giorno.</p>
        <?php endif ?>

        <?php if ($selRichiami !== []): ?>
            <h3 class="cal-sub">Da fare / richiami</h3>
            <ul class="cal-list"><?php foreach ($selRichiami as $a) { echo $dettaglio($a, true); } ?></ul>
        <?php endif ?>

        <?php if ($selFatte !== []): ?>
            <h3 class="cal-sub">Attività del giorno</h3>
            <ul class="cal-list"><?php foreach ($selFatte as $a) { echo $dettaglio($a, false); } ?></ul>
        <?php endif ?>
    </aside>
</div>

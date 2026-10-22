<?php
$vista = get_param('vista') === 'lista' ? 'lista' : 'calendario';
$filtri = array_filter([
    'q' => get_param('q'),
    'tipo_attivita' => get_param('tipo_attivita'),
    'esito' => get_param('esito'),
]);
?>
<div class="page-header">
    <h1>Attività</h1>
    <div class="header-actions">
        <div class="segmented">
            <a href="<?= e(url('attivita', $filtri)) ?>" class="<?= $vista === 'calendario' ? 'active' : '' ?>">Calendario</a>
            <a href="<?= e(url('attivita', $filtri + ['vista' => 'lista'])) ?>" class="<?= $vista === 'lista' ? 'active' : '' ?>">Lista</a>
        </div>
        <a class="btn btn-primary" href="<?= e(url('attivita.form', ['back' => current_url()])) ?>">Nuova attività</a>
    </div>
</div>

<form method="get" action="index.php" class="filters">
    <input type="hidden" name="r" value="attivita">
    <?php if ($vista === 'lista'): ?><input type="hidden" name="vista" value="lista"><?php endif ?>
    <?php if ($vista === 'calendario' && get_param('mese') !== null): ?><input type="hidden" name="mese" value="<?= e(get_param('mese')) ?>"><?php endif ?>
    <input type="search" name="q" placeholder="Cerca immobile, cliente, telefono…" value="<?= e(get_param('q')) ?>">
    <select name="tipo_attivita"><?= select_options(opzioni('TIPO_ATTIVITA'), get_param('tipo_attivita'), 'Tutti i tipi') ?></select>
    <select name="esito"><?= select_options(opzioni('ESITO'), get_param('esito'), 'Tutti gli esiti') ?></select>
    <button type="submit" class="btn btn-light">Filtra</button>
    <a href="<?= e(url('attivita', $vista === 'lista' ? ['vista' => 'lista'] : [])) ?>" class="btn btn-link">Azzera</a>
</form>

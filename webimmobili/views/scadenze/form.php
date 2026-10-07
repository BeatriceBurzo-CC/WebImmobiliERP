<?php
$r = $scadenza;
$back = back_param();
?>
<div class="page-header">
    <div>
        <p class="breadcrumb"><a href="<?= e(url('scadenze')) ?>">Scadenze</a> / <?= $isEdit ? 'Modifica' : 'Nuova' ?></p>
        <h1><?= e($title) ?></h1>
    </div>
    <?php if ($isEdit): ?>
        <?= delete_button('scadenze.delete', (int) $r['id'], $back) ?>
    <?php endif ?>
</div>

<form method="post" action="<?= e(url('scadenze.save')) ?>" class="card">
    <?= csrf_field() ?>
    <?php if ($isEdit): ?><input type="hidden" name="id" value="<?= (int) $r['id'] ?>"><?php endif ?>
    <?php if ($back !== null): ?><input type="hidden" name="back" value="<?= e($back) ?>"><?php endif ?>

    <div class="grid-2">
        <?= select_field($r, $errors, 'immobile_id', 'Immobile', $immobiliOptions, 'required') ?>
        <?= select_field($r, $errors, 'tipo_scadenza', 'Tipo scadenza', opzioni('TIPO_SCADENZA'), 'required') ?>
        <?= input_field($r, $errors, 'data', 'Data', 'date', 'required') ?>
        <?= select_field($r, $errors, 'priorita', 'Priorità', opzioni('PRIORITA')) ?>
        <?= input_field($r, $errors, 'responsabile', 'Responsabile / riferimento', 'text', 'maxlength="255"') ?>
        <label class="field checkbox"><input type="checkbox" name="completata" value="1"<?= ! empty($r['completata']) ? ' checked' : '' ?>> <span>Completata</span></label>
        <div class="span-2"><?= input_field($r, $errors, 'note', 'Note', 'textarea') ?></div>
    </div>

    <div class="form-actions">
        <a href="<?= e($back ?? url('scadenze')) ?>" class="btn btn-light">Annulla</a>
        <button type="submit" class="btn btn-primary">Salva</button>
    </div>
</form>

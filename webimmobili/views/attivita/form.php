<?php
$r = $attivita;
$back = back_param();
?>
<div class="page-header">
    <div>
        <p class="breadcrumb"><a href="<?= e(url('attivita')) ?>">Attività</a> / <?= $isEdit ? 'Modifica' : 'Nuova' ?></p>
        <h1><?= e($title) ?></h1>
    </div>
    <?php if ($isEdit): ?>
        <?= delete_button('attivita.delete', (int) $r['id'], $back) ?>
    <?php endif ?>
</div>

<form method="post" action="<?= e(url('attivita.save')) ?>" class="card">
    <?= csrf_field() ?>
    <?php if ($isEdit): ?><input type="hidden" name="id" value="<?= (int) $r['id'] ?>"><?php endif ?>
    <?php if ($back !== null): ?><input type="hidden" name="back" value="<?= e($back) ?>"><?php endif ?>

    <div class="grid-2">
        <?= select_field($r, $errors, 'immobile_id', 'Immobile', $immobiliOptions) ?>
        <?= select_field($r, $errors, 'cliente_id', 'Cliente', $clientiOptions) ?>
        <?= input_field($r, $errors, 'data', 'Data', 'date', 'required') ?>
        <?= select_field($r, $errors, 'tipo_attivita', 'Tipo attività', opzioni('TIPO_ATTIVITA'), 'required') ?>
        <?= input_field($r, $errors, 'cliente_contatto', 'Cliente / contatto', 'text', 'maxlength="255"') ?>
        <?= input_field($r, $errors, 'telefono', 'Telefono', 'tel', 'maxlength="255"') ?>
        <?= select_field($r, $errors, 'esito', 'Esito', opzioni('ESITO')) ?>
        <?= input_field($r, $errors, 'prossimo_richiamo', 'Prossimo richiamo', 'date') ?>
        <div class="span-2"><?= input_field($r, $errors, 'note', 'Note', 'textarea') ?></div>
    </div>

    <div class="form-actions">
        <a href="<?= e($back ?? url('attivita')) ?>" class="btn btn-light">Annulla</a>
        <button type="submit" class="btn btn-primary">Salva</button>
    </div>
</form>

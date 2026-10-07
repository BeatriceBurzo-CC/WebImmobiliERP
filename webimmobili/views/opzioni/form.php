<?php $r = $opzione; ?>
<div class="page-header">
    <div>
        <p class="breadcrumb"><a href="<?= e(url('opzioni')) ?>">Liste (Impostazioni)</a> / <?= $isEdit ? 'Modifica' : 'Nuova' ?></p>
        <h1><?= e($title) ?></h1>
    </div>
    <?php if ($isEdit): ?>
        <?= delete_button('opzioni.delete', (int) $r['id']) ?>
    <?php endif ?>
</div>

<form method="post" action="<?= e(url('opzioni.save')) ?>" class="card narrow">
    <?= csrf_field() ?>
    <?php if ($isEdit): ?><input type="hidden" name="id" value="<?= (int) $r['id'] ?>"><?php endif ?>

    <div class="form-stack">
        <?= select_field($r, $errors, 'categoria', 'Categoria', CATEGORIE_OPZIONI, 'required') ?>
        <?= input_field($r, $errors, 'valore', 'Valore', 'text', 'required maxlength="255"') ?>
        <?= input_field($r, $errors, 'ordine', 'Ordine', 'number', 'required min="0" step="1"') ?>
    </div>

    <div class="form-actions">
        <a href="<?= e(url('opzioni')) ?>" class="btn btn-light">Annulla</a>
        <button type="submit" class="btn btn-primary">Salva</button>
    </div>
</form>

<?php
$r = $cliente;
$back = url('clienti.form', ['id' => $r['id'] ?? 0]);
$isAzienda = ($r['tipo_cliente'] ?? 'Persona') === 'Azienda';
?>
<div class="page-header">
    <div>
        <p class="breadcrumb"><a href="<?= e(url('clienti')) ?>">Clienti</a> / <?= $isEdit ? e(nominativo($r)) : 'Nuovo' ?></p>
        <h1><?= $isEdit ? e(nominativo($r)) : 'Nuovo cliente' ?></h1>
    </div>
    <?php if ($isEdit): ?>
        <?= delete_button('clienti.delete', (int) $r['id'], null, 'Elimina cliente') ?>
    <?php endif ?>
</div>

<form method="post" action="<?= e(url('clienti.save')) ?>" data-tipo-cliente-form>
    <?= csrf_field() ?>
    <?php if ($isEdit): ?><input type="hidden" name="id" value="<?= (int) $r['id'] ?>"><?php endif ?>

    <section class="card">
        <h2>Anagrafica</h2>
        <div class="grid-3">
            <?= select_field($r, $errors, 'tipo_cliente', 'Tipo cliente', array_combine(TIPI_CLIENTE, TIPI_CLIENTE), 'required data-tipo-cliente') ?>
            <div data-show-for="Persona"<?= $isAzienda ? ' hidden' : '' ?>><?= input_field($r, $errors, 'nome', 'Nome', 'text', 'maxlength="255"') ?></div>
            <div data-show-for="Persona"<?= $isAzienda ? ' hidden' : '' ?>><?= input_field($r, $errors, 'cognome', 'Cognome', 'text', 'maxlength="255"') ?></div>
            <div data-show-for="Azienda"<?= $isAzienda ? '' : ' hidden' ?>><?= input_field($r, $errors, 'ragione_sociale', 'Ragione sociale', 'text', 'maxlength="255"') ?></div>
            <?= input_field($r, $errors, 'codice_fiscale', 'Codice fiscale', 'text', 'maxlength="255"') ?>
            <div data-show-for="Azienda"<?= $isAzienda ? '' : ' hidden' ?>><?= input_field($r, $errors, 'partita_iva', 'Partita IVA', 'text', 'maxlength="255"') ?></div>
            <label class="field span-3<?= isset($errors['immobili_ids']) ? ' has-error' : '' ?>">
                <span>Immobili collegati</span>
                <select name="immobili_ids[]" multiple size="6"><?= select_options($immobiliOptions, $immobiliIds, null) ?></select>
                <?= field_error($errors, 'immobili_ids') ?>
                <small class="help">Puoi collegare uno o più immobili a questo cliente (Ctrl/Cmd + clic per selezioni multiple).</small>
            </label>
        </div>
    </section>

    <section class="card">
        <h2>Contatti</h2>
        <div class="grid-3">
            <?= input_field($r, $errors, 'email', 'Email', 'email', 'maxlength="255"') ?>
            <?= input_field($r, $errors, 'telefono', 'Telefono', 'tel', 'maxlength="255"') ?>
            <?= input_field($r, $errors, 'telefono_secondario', 'Telefono secondario', 'tel', 'maxlength="255"') ?>
            <?= input_field($r, $errors, 'indirizzo', 'Indirizzo', 'text', 'maxlength="255"') ?>
            <?= input_field($r, $errors, 'citta', 'Città', 'text', 'maxlength="255"') ?>
            <?= input_field($r, $errors, 'cap', 'CAP', 'text', 'maxlength="255"') ?>
        </div>
    </section>

    <section class="card">
        <h2>Note</h2>
        <?= input_field($r, $errors, 'note', 'Note', 'textarea') ?>
    </section>

    <div class="form-actions sticky">
        <a href="<?= e($isEdit ? url('clienti.view', ['id' => $r['id']]) : url('clienti')) ?>" class="btn btn-light">Annulla</a>
        <button type="submit" class="btn btn-primary"><?= $isEdit ? 'Salva modifiche' : 'Crea cliente' ?></button>
    </div>
</form>

<?php if ($isEdit): ?>
    <section class="card">
        <div class="card-header"><h2>Immobili collegati</h2></div>
        <?php if ($immobiliCollegati === []): ?>
            <p class="empty">Nessun immobile collegato.</p>
        <?php else: ?>
            <table class="table">
                <thead><tr><th>Codice</th><th>Nome immobile</th><th>Stato</th><th>Zona / Comune</th><th class="num">Prezzo richiesto</th><th></th></tr></thead>
                <tbody>
                <?php foreach ($immobiliCollegati as $i): ?>
                    <tr>
                        <td><?= e($i['codice']) ?></td>
                        <td><?= e($i['titolo']) ?></td>
                        <td><?= badge($i['stato'], COLORI_STATO_IMMOBILE[$i['stato']] ?? 'gray') ?></td>
                        <td><?= e($i['zona_comune'] ?? '—') ?></td>
                        <td class="num"><?= fmt_money($i['prezzo_richiesto']) ?></td>
                        <td class="actions"><a href="<?= e(url('immobili.form', ['id' => $i['id']])) ?>">Modifica</a></td>
                    </tr>
                <?php endforeach ?>
                </tbody>
            </table>
        <?php endif ?>
    </section>

    <section class="card">
        <div class="card-header">
            <h2>Attività collegate</h2>
            <a class="btn btn-light" href="<?= e(url('attivita.form', ['cliente_id' => $r['id'], 'back' => $back])) ?>">Nuova attività</a>
        </div>
        <?php if ($attivitaCollegate === []): ?>
            <p class="empty">Nessuna attività collegata.</p>
        <?php else: ?>
            <table class="table">
                <thead><tr><th>Data</th><th>Tipo attività</th><th>Immobile</th><th>Esito</th><th>Prossimo richiamo</th><th></th></tr></thead>
                <tbody>
                <?php foreach ($attivitaCollegate as $a): ?>
                    <tr>
                        <td><?= fmt_date($a['data']) ?></td>
                        <td><?= e($a['tipo_attivita']) ?></td>
                        <td><?= e($a['codice'] ?? '—') ?></td>
                        <td><?= badge($a['esito'], COLORI_ESITO[$a['esito']] ?? 'gray') ?></td>
                        <td><?= fmt_date($a['prossimo_richiamo']) ?></td>
                        <td class="actions"><a href="<?= e(url('attivita.form', ['id' => $a['id'], 'back' => $back])) ?>">Modifica</a></td>
                    </tr>
                <?php endforeach ?>
                </tbody>
            </table>
        <?php endif ?>
    </section>
<?php endif ?>

<?php
$r = $immobile;
$back = url('immobili.form', ['id' => $r['id'] ?? 0]);
?>
<div class="page-header">
    <div>
        <p class="breadcrumb"><a href="<?= e(url('immobili')) ?>">Immobili</a> / <?= $isEdit ? e($r['codice']) : 'Nuovo' ?></p>
        <h1><?= $isEdit ? e($r['codice'].' — '.$r['titolo']) : 'Nuovo immobile' ?></h1>
    </div>
    <?php if ($isEdit): ?>
        <?= delete_button('immobili.delete', (int) $r['id'], null, 'Elimina immobile') ?>
    <?php endif ?>
</div>

<form method="post" action="<?= e(url('immobili.save')) ?>" enctype="multipart/form-data">
    <?= csrf_field() ?>
    <?php if ($isEdit): ?><input type="hidden" name="id" value="<?= (int) $r['id'] ?>"><?php endif ?>

    <section class="card">
        <h2>Dati principali</h2>
        <div class="grid-3">
            <?= input_field($r, $errors, 'codice', 'Codice', 'text', 'required maxlength="255"') ?>
            <?= select_field($r, $errors, 'stato', 'Stato', opzioni('STATO')) ?>
            <?= select_field($r, $errors, 'contratto', 'Contratto', opzioni('CONTRATTO')) ?>
            <?= select_field($r, $errors, 'tipologia', 'Tipologia', opzioni('TIPOLOGIA')) ?>
            <div class="span-2"><?= input_field($r, $errors, 'titolo', 'Nome immobile', 'text', 'required maxlength="255"') ?></div>
            <?= input_field($r, $errors, 'indirizzo', 'Indirizzo', 'text', 'maxlength="255"') ?>
            <?= input_field($r, $errors, 'zona_comune', 'Zona / Comune', 'text', 'maxlength="255"') ?>
            <?= input_field($r, $errors, 'prezzo_richiesto', 'Prezzo richiesto (€)', 'number', 'step="0.01" min="0"') ?>
            <?= input_field($r, $errors, 'prezzo_pubblicato', 'Prezzo pubblicato (€)', 'number', 'step="0.01" min="0"') ?>
            <?= input_field($r, $errors, 'superficie_mq', 'Superficie mq', 'number', 'step="0.01" min="0"') ?>
            <?= input_field($r, $errors, 'locali', 'Locali', 'number', 'step="1" min="0"') ?>
            <?= input_field($r, $errors, 'camere', 'Camere', 'number', 'step="1" min="0"') ?>
            <?= input_field($r, $errors, 'bagni', 'Bagni', 'number', 'step="1" min="0"') ?>
        </div>
        <?php if (! $isEdit): ?><p class="help">Il codice viene proposto automaticamente nel formato WEB-AAAA-NNN.</p><?php endif ?>
    </section>

    <section class="card">
        <h2>Proprietario e contatti</h2>
        <div class="grid-3">
            <?= select_field($r, $errors, 'cliente_id', 'Cliente', $clienti) ?>
            <?= input_field($r, $errors, 'proprietario', 'Proprietario', 'text', 'maxlength="255"') ?>
            <?= input_field($r, $errors, 'telefono', 'Telefono', 'tel', 'maxlength="255"') ?>
            <?= input_field($r, $errors, 'email', 'Email', 'email', 'maxlength="255"') ?>
            <div class="span-2"><?= input_field($r, $errors, 'referente_nota', 'Referente / Nota chiave', 'text', 'maxlength="255"') ?></div>
        </div>
    </section>

    <section class="card">
        <h2>Caratteristiche</h2>
        <div class="grid-3">
            <?= input_field($r, $errors, 'box_posto_auto', 'Box / Posto auto', 'text', 'maxlength="255"') ?>
            <?= input_field($r, $errors, 'piano', 'Piano', 'text', 'maxlength="255"') ?>
            <?= input_field($r, $errors, 'ascensore', 'Ascensore', 'text', 'maxlength="255"') ?>
            <?= input_field($r, $errors, 'classe_energetica', 'Classe energetica', 'text', 'maxlength="255"') ?>
            <?= input_field($r, $errors, 'data_acquisizione', 'Data acquisizione', 'date') ?>
            <?= input_field($r, $errors, 'scadenza_incarico', 'Scadenza incarico', 'date') ?>
        </div>
    </section>

    <section class="card">
        <h2>Documentazione</h2>
        <div class="grid-3">
            <?php if (! $isEdit): ?>
                <label class="field span-3<?= isset($errors['documenti']) ? ' has-error' : '' ?>">
                    <span>Documenti</span>
                    <input type="file" name="documenti[]" multiple accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png">
                    <?= field_error($errors, 'documenti') ?>
                    <small class="help">PDF, JPG o PNG, max 10 MB ciascuno. Usa il suffisso dopo «_» per indicare il tipo: _APE, _PLANIMETRIA, _ATTO_PROVENIENZA, _INCARICO_FIRMATO, _VISURA_CATASTALE o _CONFORMITA_URBANISTICA (es. <em>via-roma_APE.pdf</em>).</small>
                </label>
            <?php else: ?>
                <div class="field"><span>Stato documenti</span><div class="readonly"><?= badge($r['stato_documenti'] ?? null, ($r['stato_documenti'] ?? '') === 'Completi' ? 'success' : 'danger') ?></div></div>
                <?php foreach (DOCUMENT_STATUS_LABELS as $field => $label): ?>
                    <div class="field"><span><?= e($label) ?></span><div class="readonly"><?= badge($r[$field] ?? null, ($r[$field] ?? '') === 'Completi' ? 'success' : 'danger') ?></div></div>
                <?php endforeach ?>
            <?php endif ?>
            <?= select_field($r, $errors, 'pubblicato_portali', 'Pubblicato sui portali', ['Sì' => 'Sì', 'No' => 'No']) ?>
            <div class="span-2"><?= input_field($r, $errors, 'link_annuncio', 'Link annuncio', 'url', 'maxlength="255" placeholder="https://"') ?></div>
        </div>
    </section>

    <section class="card">
        <h2>Note</h2>
        <?= input_field($r, $errors, 'note', 'Note', 'textarea') ?>
    </section>

    <div class="form-actions sticky">
        <a href="<?= e(url('immobili')) ?>" class="btn btn-light">Annulla</a>
        <button type="submit" class="btn btn-primary"><?= $isEdit ? 'Salva modifiche' : 'Crea immobile' ?></button>
    </div>
</form>

<?php if ($isEdit): ?>
    <section class="card" id="scadenze">
        <div class="card-header">
            <h2>Scadenze</h2>
            <a class="btn btn-light" href="<?= e(url('scadenze.form', ['immobile_id' => $r['id'], 'back' => $back])) ?>">Nuova scadenza</a>
        </div>
        <?php if ($scadenze === []): ?>
            <p class="empty">Nessuna scadenza.</p>
        <?php else: ?>
            <table class="table">
                <thead><tr><th>Tipo</th><th>Data</th><th>Priorità</th><th>Completata</th><th>Responsabile</th><th></th></tr></thead>
                <tbody>
                <?php foreach ($scadenze as $s): ?>
                    <tr>
                        <td><?= e($s['tipo_scadenza']) ?></td>
                        <td><?= fmt_date($s['data']) ?></td>
                        <td><?= badge($s['priorita'], COLORI_PRIORITA[$s['priorita']] ?? 'gray') ?></td>
                        <td><?= $s['completata'] ? '<span class="icon-yes">✔</span>' : '<span class="icon-no">✘</span>' ?></td>
                        <td><?= e($s['responsabile'] ?? '—') ?></td>
                        <td class="actions">
                            <a href="<?= e(url('scadenze.form', ['id' => $s['id'], 'back' => $back])) ?>">Modifica</a>
                            <?= delete_button('scadenze.delete', (int) $s['id'], $back) ?>
                        </td>
                    </tr>
                <?php endforeach ?>
                </tbody>
            </table>
        <?php endif ?>
    </section>

    <section class="card" id="attivita">
        <div class="card-header">
            <h2>Attività</h2>
            <a class="btn btn-light" href="<?= e(url('attivita.form', ['immobile_id' => $r['id'], 'back' => $back])) ?>">Nuova attività</a>
        </div>
        <?php if ($attivita === []): ?>
            <p class="empty">Nessuna attività.</p>
        <?php else: ?>
            <table class="table">
                <thead><tr><th>Data</th><th>Tipo attività</th><th>Cliente / contatto</th><th>Esito</th><th>Prossimo richiamo</th><th></th></tr></thead>
                <tbody>
                <?php foreach ($attivita as $a): ?>
                    <tr>
                        <td><?= fmt_date($a['data']) ?></td>
                        <td><?= e($a['tipo_attivita']) ?></td>
                        <td><?= e($a['cliente_contatto'] ?? '—') ?></td>
                        <td><?= badge($a['esito'], COLORI_ESITO[$a['esito']] ?? 'gray') ?></td>
                        <td><?= fmt_date($a['prossimo_richiamo']) ?></td>
                        <td class="actions">
                            <a href="<?= e(url('attivita.form', ['id' => $a['id'], 'back' => $back])) ?>">Modifica</a>
                            <?= delete_button('attivita.delete', (int) $a['id'], $back) ?>
                        </td>
                    </tr>
                <?php endforeach ?>
                </tbody>
            </table>
        <?php endif ?>
    </section>

    <section class="card" id="documenti">
        <div class="card-header"><h2>Documenti e foto</h2></div>
        <form method="post" action="<?= e(url('documenti.upload')) ?>" enctype="multipart/form-data" class="upload-form">
            <?= csrf_field() ?>
            <input type="hidden" name="immobile_id" value="<?= (int) $r['id'] ?>">
            <input type="file" name="documenti[]" multiple required accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png">
            <button type="submit" class="btn btn-primary">Carica</button>
            <small class="help">PDF, JPG o PNG, max 10 MB. Il nome deve terminare con _APE, _PLANIMETRIA, _ATTO_PROVENIENZA, _INCARICO_FIRMATO, _VISURA_CATASTALE o _CONFORMITA_URBANISTICA.</small>
        </form>
        <?php if ($documenti === []): ?>
            <p class="empty">Nessun documento caricato.</p>
        <?php else: ?>
            <table class="table">
                <thead><tr><th>Categoria</th><th>File</th><th>Caricato da</th><th>Data</th><th></th></tr></thead>
                <tbody>
                <?php foreach ($documenti as $d): ?>
                    <tr>
                        <td><?= badge($d['categoria'], 'primary') ?></td>
                        <td><?= e($d['nome_originale'] ?? '—') ?></td>
                        <td><?= e($d['caricato_da'] ?? '—') ?></td>
                        <td><?= fmt_datetime($d['created_at']) ?></td>
                        <td class="actions">
                            <a href="<?= e(url('documenti.download', ['id' => $d['id']])) ?>" target="_blank" rel="noopener">Apri</a>
                            <?= delete_button('documenti.delete', (int) $d['id']) ?>
                        </td>
                    </tr>
                <?php endforeach ?>
                </tbody>
            </table>
        <?php endif ?>
    </section>
<?php endif ?>

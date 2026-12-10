<?php
$r = $immobile;
$back = url('immobili.form', ['id' => $r['id'] ?? 0]);

$icons = [
    'home' => '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>',
    'user' => '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
    'layout' => '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/>',
    'file' => '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
    'note' => '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
];
$icon = fn (string $name): string => '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'.$icons[$name].'</svg>';

$docCompleti = 0;
if ($isEdit) {
    foreach (array_keys(DOCUMENT_STATUS_LABELS) as $campo) {
        $docCompleti += ($r[$campo] ?? '') === 'Completi' ? 1 : 0;
    }
}
$docTotali = count(DOCUMENT_STATUS_LABELS);
?>
<div class="page-header">
    <div class="title-box">
        <label class="title-field<?= isset($errors['titolo']) ? ' has-error' : '' ?>">
            <input type="text" name="titolo" form="immobile-form" value="<?= e($r['titolo'] ?? '') ?>" required maxlength="255" placeholder="Inserire nome dell’immobile" aria-label="Nome dell’immobile">
            <?= field_error($errors, 'titolo') ?>
        </label>
    </div>
    <div class="quick-actions">
        <a href="<?= e($isEdit ? url('immobili.view', ['id' => $r['id']]) : url('immobili')) ?>" class="btn btn-light">Annulla</a>
        <button type="submit" form="immobile-form" class="btn btn-primary"><?= $isEdit ? 'Salva modifiche' : 'Crea immobile' ?></button>
        <?php if ($isEdit): ?>
            <form method="post" action="<?= e(url('immobili.delete')) ?>" class="inline" data-confirm="Confermi l'eliminazione? L'operazione non è reversibile.">
                <?= csrf_field() ?>
                <input type="hidden" name="id" value="<?= (int) $r['id'] ?>">
                <button type="submit" class="btn btn-light btn-icon btn-icon-danger" title="Elimina immobile" aria-label="Elimina immobile">
                    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1L5 6M10 11v6M14 11v6"/></svg>
                </button>
            </form>
        <?php endif ?>
    </div>
</div>

<nav class="form-nav" aria-label="Sezioni del form">
    <a href="#sez-principali">Dati principali</a>
    <a href="#sez-caratteristiche">Caratteristiche</a>
    <a href="#sez-contatti">Proprietario e contatti</a>
    <a href="#sez-documentazione">Documentazione</a>
    <a href="#sez-note">Note</a>
</nav>

<form method="post" id="immobile-form" action="<?= e(url('immobili.save')) ?>" enctype="multipart/form-data">
    <?= csrf_field() ?>
    <?php if ($isEdit): ?><input type="hidden" name="id" value="<?= (int) $r['id'] ?>"><?php endif ?>

    <section class="card form-section" id="sez-principali">
        <header class="section-head">
            <span class="section-icon"><?= $icon('home') ?></span>
            <div><h2>Dati principali</h2><p>Che immobile è, dove si trova, quanto costa e quanto è grande.</p></div>
        </header>

        <div class="subgroup">
            <h3>Identificazione</h3>
            <div class="grid-3">
                <?= select_field($r, $errors, 'stato', 'Stato di vendita', opzioni('STATO'), '', 'In che fase commerciale si trova') ?>
                <?= select_field($r, $errors, 'contratto', 'Tipo di contratto', opzioni('CONTRATTO'), '', 'Vendita o locazione') ?>
                <?= select_field($r, $errors, 'tipologia', 'Tipologia', opzioni('TIPOLOGIA'), '', 'Appartamento, villa, box…') ?>
            </div>
        </div>

        <div class="subgroup">
            <h3>Dove si trova</h3>
            <div class="grid-3">
                <div class="span-2"><?= input_field($r, $errors, 'indirizzo', 'Indirizzo', 'text', 'maxlength="255" placeholder="Via, numero civico"') ?></div>
                <?= input_field($r, $errors, 'comune', 'Comune', 'text', 'maxlength="255"', 'Solo il nome del comune, senza zona o quartiere') ?>
            </div>
        </div>

        <div class="subgroup">
            <h3>Prezzo</h3>
            <div class="grid-3">
                <?= input_field($r, $errors, 'prezzo_richiesto', 'Prezzo richiesto', 'number', 'step="0.01" min="0"', 'Quanto chiede il proprietario', '€') ?>
                <?= input_field($r, $errors, 'prezzo_pubblicato', 'Prezzo pubblicato', 'number', 'step="0.01" min="0"', 'Quanto compare negli annunci', '€') ?>
            </div>
        </div>

        <div class="subgroup">
            <h3>Dimensioni e stanze</h3>
            <div class="grid-3">
                <?= input_field($r, $errors, 'superficie_mq', 'Superficie', 'number', 'step="0.01" min="0"', 'Metri quadri commerciali', '', 'm²') ?>
                <?= input_field($r, $errors, 'superficie_calpestabile_mq', 'Superficie calpestabile', 'number', 'step="0.01" min="0"', 'Facoltativa: compare tra parentesi nella scheda', '', 'm²') ?>
                <?= input_field($r, $errors, 'locali', 'Numero di locali', 'number', 'step="1" min="0"', 'Totale dei vani') ?>
                <?= input_field($r, $errors, 'camere', 'Numero di camere da letto', 'number', 'step="1" min="0"') ?>
                <?= input_field($r, $errors, 'bagni', 'Numero di bagni', 'number', 'step="1" min="0"') ?>
            </div>
        </div>
    </section>

    <section class="card form-section" id="sez-caratteristiche">
        <header class="section-head">
            <span class="section-icon"><?= $icon('layout') ?></span>
            <div><h2>Caratteristiche</h2><p>Dotazioni dell’immobile e date dell’incarico.</p></div>
        </header>

        <div class="subgroup">
            <h3>Struttura e dotazioni</h3>
            <div class="grid-3">
                <?= input_field($r, $errors, 'piano', 'Piano', 'text', 'maxlength="255" placeholder="es. 2°, terra, ultimo"') ?>
                <?= select_field($r, $errors, 'ascensore', 'Ascensore', opzioni_con_valore('ASCENSORE', $r['ascensore'] ?? null)) ?>
                <?= select_field($r, $errors, 'box_posto_auto', 'Box / Posto auto', opzioni_con_valore('BOX_POSTO_AUTO', $r['box_posto_auto'] ?? null)) ?>
                <?= select_field($r, $errors, 'classe_energetica', 'Classe energetica', opzioni_con_valore('CLASSE_ENERGETICA', $r['classe_energetica'] ?? null), '', 'Dall’APE: da A4 (migliore) a G') ?>
            </div>
        </div>

        <div class="subgroup">
            <h3>Date dell’incarico</h3>
            <div class="grid-3">
                <?= input_field($r, $errors, 'data_acquisizione', 'Data di acquisizione', 'date', '', 'Quando hai ricevuto l’incarico') ?>
                <?= input_field($r, $errors, 'scadenza_incarico', 'Scadenza dell’incarico', 'date', '', 'Entro quando va rinnovato') ?>
            </div>
        </div>
    </section>

    <section class="card form-section" id="sez-contatti">
        <header class="section-head">
            <span class="section-icon"><?= $icon('user') ?></span>
            <div><h2>Proprietario e contatti</h2><p>Chi è il proprietario e come raggiungerlo.</p></div>
        </header>

        <div class="subgroup">
            <h3>Chi è</h3>
            <div class="grid-3">
                <?= select_field($r, $errors, 'cliente_id', 'Cliente in anagrafica', $clienti, '', 'Già schedato? Sceglilo e i dati si compilano da soli', $isEdit ? '— Nessun cliente collegato —' : '— Nuovo cliente —') ?>
                <?php if (! $isEdit): ?>
                    <div data-cliente-nuovo><?= select_field($r, $errors, 'tipo_cliente_nuovo', 'Tipo del nuovo cliente', array_combine(TIPI_CLIENTE, TIPI_CLIENTE), '', 'Scegli prima il tipo: poi si abilitano i dati del proprietario') ?></div>
                <?php endif ?>
                <?= input_field($r, $errors, 'proprietario', 'Nome del proprietario', 'text', 'maxlength="255" list="clienti-nomi" autocomplete="off"') ?>
                <?= input_field($r, $errors, 'referente_nota', 'Referente / nota chiave', 'text', 'maxlength="255"', 'Chi contattare o cosa ricordare') ?>
            </div>
            <?php if (! $isEdit): ?>
                <p class="cliente-stato" data-cliente-stato hidden></p>
            <?php endif ?>
            <datalist id="clienti-nomi">
                <?php foreach ($rubrica as $c): ?><option value="<?= e($c['nome']) ?>"><?php endforeach ?>
            </datalist>
            <script type="application/json" id="clienti-data"><?= json_encode($rubrica, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_UNICODE) ?></script>
        </div>

        <div class="subgroup">
            <h3>Come contattarlo</h3>
            <div class="grid-3">
                <?= input_field($r, $errors, 'telefono', 'Telefono', 'tel', 'maxlength="255"') ?>
                <div class="span-2"><?= input_field($r, $errors, 'email', 'Email', 'email', 'maxlength="255"') ?></div>
            </div>
        </div>
    </section>

    <section class="card form-section" id="sez-documentazione">
        <header class="section-head">
            <span class="section-icon"><?= $icon('file') ?></span>
            <div><h2>Documentazione</h2><p>Documenti dell’immobile e pubblicazione sui portali.</p></div>
        </header>

        <div class="subgroup">
            <h3>Documenti</h3>
            <?php if ($isEdit): ?>
                <div class="doc-summary">
                    <div class="doc-summary-text">
                        <b><?= $docCompleti ?> su <?= $docTotali ?></b> documenti completi
                        <?= badge($r['stato_documenti'] ?? null, ($r['stato_documenti'] ?? '') === 'Completi' ? 'success' : 'danger') ?>
                    </div>
                    <div class="progress"><span style="width: <?= (int) round($docCompleti / $docTotali * 100) ?>%"></span></div>
                </div>
            <?php endif ?>
            <ul class="checklist" data-doc-checklist>
                <?php foreach (DOCUMENT_STATUS_LABELS as $field => $label): $ok = ($r[$field] ?? '') === 'Completi'; ?>
                    <li class="<?= $ok ? 'ok' : 'ko' ?>" data-suffix="<?= e((string) array_search(DOCUMENT_STATUS_FIELDS[$field], CATEGORIE_PER_SUFFIX, true)) ?>">
                        <span class="check-icon"><?= $ok ? '✔' : '✘' ?></span>
                        <span class="check-label"><?= e($label) ?></span>
                        <span class="check-state"><?= e($r[$field] ?? 'Mancanti') ?></span>
                    </li>
                <?php endforeach ?>
            </ul>
            <label class="field dropzone<?= isset($errors['documenti']) ? ' has-error' : '' ?>">
                <span><?= $isEdit ? 'Aggiungi altri documenti' : 'Allega i documenti' ?></span>
                <input type="file" name="documenti[]" multiple accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png">
                <?= field_error($errors, 'documenti') ?>
                <small class="help">PDF, JPG o PNG, max 10 MB ciascuno. Usa il suffisso dopo «_» per indicare il tipo: _APE, _PLANIMETRIA, _ATTO_PROVENIENZA, _INCARICO_FIRMATO, _VISURA_CATASTALE o _CONFORMITA_URBANISTICA (es. <em>via-roma_APE.pdf</em>).</small>
            </label>
        </div>

        <div class="subgroup">
            <h3>Foto</h3>
            <label class="field dropzone<?= isset($errors['foto']) ? ' has-error' : '' ?>">
                <span><?= $isEdit ? 'Aggiungi altre foto' : 'Allega le foto' ?></span>
                <input type="file" name="foto[]" multiple accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp">
                <?= field_error($errors, 'foto') ?>
                <small class="help">Le foto vengono salvate con l’immobile. La prima è la copertina.</small>
            </label>
        </div>

        <div class="subgroup">
            <h3>Pubblicazione</h3>
            <div class="grid-3">
                <?= select_field($r, $errors, 'pubblicato_portali', 'Pubblicato sui portali', ['Sì' => 'Sì', 'No' => 'No'], '', 'Annuncio online sì o no') ?>
                <div class="span-2"><?= input_field($r, $errors, 'link_annuncio', 'Link all’annuncio', 'url', 'maxlength="255" placeholder="https://"') ?></div>
            </div>
        </div>
    </section>

    <section class="card form-section" id="sez-note">
        <header class="section-head">
            <span class="section-icon"><?= $icon('note') ?></span>
            <div><h2>Note</h2><p>Appunti liberi su questo immobile.</p></div>
        </header>
        <?= input_field($r, $errors, 'note', 'Note', 'textarea') ?>
    </section>
</form>

<?php if ($isEdit): ?>
    <section class="card" id="foto">
        <div class="card-header"><h2>Foto</h2></div>
        <?php if ($foto === []): ?>
            <p class="empty">Nessuna foto caricata.</p>
        <?php else: ?>
            <ul class="photo-grid">
                <?php foreach ($foto as $n => $f): ?>
                    <li>
                        <a href="<?= e(url('foto.view', ['id' => $f['id']])) ?>" <?= viewer_attrs('foto', 'foto.view', $f) ?>>
                            <img src="<?= e(url('foto.view', ['id' => $f['id']])) ?>" alt="<?= e($f['nome_originale'] ?? '') ?>" loading="lazy">
                        </a>
                        <div class="photo-actions">
                            <?php if ($n === 0): ?>
                                <?= badge('Copertina', 'primary') ?>
                            <?php else: ?>
                                <form method="post" action="<?= e(url('foto.cover')) ?>" class="inline">
                                    <?= csrf_field() ?>
                                    <input type="hidden" name="id" value="<?= (int) $f['id'] ?>">
                                    <button type="submit" class="btn btn-light">Usa come copertina</button>
                                </form>
                            <?php endif ?>
                            <?= delete_button('foto.delete', (int) $f['id']) ?>
                        </div>
                    </li>
                <?php endforeach ?>
            </ul>
        <?php endif ?>
    </section>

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
                            <a href="<?= e(url('documenti.download', ['id' => $d['id']])) ?>" <?= viewer_attrs('documenti', 'documenti.download', $d) ?>>Apri</a>
                            <?= delete_button('documenti.delete', (int) $d['id']) ?>
                        </td>
                    </tr>
                <?php endforeach ?>
                </tbody>
            </table>
        <?php endif ?>
    </section>
<?php endif ?>

<div class="page-header"><h1>Risultati per «<?= e($q ?? '') ?>»</h1></div>

<div class="card">
    <div class="card-header"><h2>Immobili (<?= count($immobili) ?>)</h2></div>
    <?php if ($immobili === []): ?>
        <p class="empty">Nessun immobile trovato.</p>
    <?php else: ?>
        <table class="table">
            <thead><tr><th>Codice</th><th>Nome</th><th>Indirizzo</th><th>Zona / Comune</th><th>Stato</th></tr></thead>
            <tbody>
            <?php foreach ($immobili as $i): ?>
                <tr>
                    <td><a href="<?= e(url('immobili.form', ['id' => $i['id']])) ?>"><?= e($i['codice']) ?></a></td>
                    <td><?= e($i['titolo']) ?></td>
                    <td><?= e($i['indirizzo']) ?></td>
                    <td><?= e($i['zona_comune']) ?></td>
                    <td><?= badge($i['stato'], COLORI_STATO_IMMOBILE[$i['stato']] ?? 'gray') ?></td>
                </tr>
            <?php endforeach ?>
            </tbody>
        </table>
    <?php endif ?>
</div>

<div class="card">
    <div class="card-header"><h2>Clienti (<?= count($clienti) ?>)</h2></div>
    <?php if ($clienti === []): ?>
        <p class="empty">Nessun cliente trovato.</p>
    <?php else: ?>
        <table class="table">
            <thead><tr><th>Cliente</th><th>Tipo</th><th>Telefono</th><th>Email</th></tr></thead>
            <tbody>
            <?php foreach ($clienti as $c): ?>
                <tr>
                    <td><a href="<?= e(url('clienti.form', ['id' => $c['id']])) ?>"><?= e(nominativo($c)) ?></a></td>
                    <td><?= badge($c['tipo_cliente']) ?></td>
                    <td><?= e($c['telefono']) ?></td>
                    <td><?= e($c['email']) ?></td>
                </tr>
            <?php endforeach ?>
            </tbody>
        </table>
    <?php endif ?>
</div>

<div class="card error-page">
    <h1><?= (int) $codice ?></h1>
    <p><?= e($messaggio) ?></p>
    <a class="btn btn-primary" href="<?= e(url('dashboard')) ?>">Torna alla dashboard</a>
</div>

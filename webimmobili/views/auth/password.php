<div class="page-header"><h1>Cambia password</h1></div>

<form method="post" action="<?= e(url('password')) ?>" class="card form-stack narrow">
    <?= csrf_field() ?>
    <label>Password attuale
        <input type="password" name="password_attuale" required autocomplete="current-password">
        <?= field_error($errors, 'password_attuale') ?>
    </label>
    <label>Nuova password (min. 8 caratteri)
        <input type="password" name="password_nuova" required minlength="8" autocomplete="new-password">
        <?= field_error($errors, 'password_nuova') ?>
    </label>
    <label>Conferma nuova password
        <input type="password" name="password_conferma" required minlength="8" autocomplete="new-password">
        <?= field_error($errors, 'password_conferma') ?>
    </label>
    <div class="form-actions"><button type="submit" class="btn btn-primary">Salva</button></div>
</form>

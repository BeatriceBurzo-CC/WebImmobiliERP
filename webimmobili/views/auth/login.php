<form method="post" action="<?= e(url('login')) ?>" class="card form-stack">
    <?= csrf_field() ?>
    <?php if ($error): ?><div class="alert alert-error"><?= e($error) ?></div><?php endif ?>
    <label>Email
        <input type="email" name="email" value="<?= e($email) ?>" required autofocus autocomplete="username">
    </label>
    <label>Password
        <input type="password" name="password" required autocomplete="current-password">
    </label>
    <button type="submit" class="btn btn-primary btn-block">Accedi</button>
</form>

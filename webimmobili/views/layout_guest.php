<?php /** @var string $content */ ?>
<!DOCTYPE html>
<html lang="it">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title><?= e(config('app_name')) ?></title>
    <?= frontend_assets() ?>
</head>
<body class="guest">
    <div class="guest-box">
        <div class="guest-header"><img src="images/logo-primario.png" alt="<?= e(config('app_name')) ?>"></div>
        <?php foreach (take_flashes() as [$type, $message]): ?>
            <div class="alert alert-<?= e($type) ?>"><?= e($message) ?></div>
        <?php endforeach ?>
        <?= $content ?>
    </div>
</body>
</html>

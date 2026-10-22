<?php /** @var string $content */ ?>
<!DOCTYPE html>
<html lang="it">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title><?= e(($title ?? '') !== '' ? $title.' — ' : '') ?><?= e(config('app_name')) ?></title>
    <?= frontend_assets() ?>
</head>
<body class="poster-page">
<?= $content ?>
</body>
</html>

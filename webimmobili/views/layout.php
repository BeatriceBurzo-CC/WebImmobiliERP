<?php
/** @var string $content */
$user = current_user();
$route = is_string($_GET['r'] ?? null) ? $_GET['r'] : 'dashboard';
$section = explode('.', $route)[0];
$badges = navigation_badges();
$nav = [
    ['dashboard', 'Dashboard', null],
    ['immobili', 'Immobili', null],
    ['clienti', 'Clienti', null],
    ['scadenze', 'Scadenze', $badges['scadenze']],
    ['attivita', 'Attività', $badges['attivita']],
];
?>
<!DOCTYPE html>
<html lang="it">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title><?= e(($title ?? '') !== '' ? $title.' — ' : '') ?><?= e(config('app_name')) ?></title>
    <?= frontend_assets() ?>
</head>
<body>
<div class="app">
    <aside class="sidebar" id="sidebar">
        <a class="brand" href="<?= e(url('dashboard')) ?>"><img src="images/logo-primario.png" alt="<?= e(config('app_name')) ?>"></a>
        <nav>
            <?php foreach ($nav as [$navRoute, $label, $badge]): ?>
                <a href="<?= e(url($navRoute)) ?>" class="<?= $section === $navRoute ? 'active' : '' ?>">
                    <span><?= e($label) ?></span>
                    <?php if ($badge): ?><span class="nav-badge"><?= (int) $badge ?></span><?php endif ?>
                </a>
            <?php endforeach ?>
            <p class="nav-group">Impostazioni</p>
            <a href="<?= e(url('opzioni')) ?>" class="<?= $section === 'opzioni' ? 'active' : '' ?>"><span>Liste (Impostazioni)</span></a>
        </nav>
    </aside>

    <div class="main">
        <header class="topbar">
            <button type="button" class="menu-toggle" data-toggle-sidebar aria-label="Menu">☰</button>
            <form class="global-search" method="get" action="index.php">
                <input type="hidden" name="r" value="search">
                <input type="search" name="q" placeholder="Cerca immobili e clienti…" value="<?= e($route === 'search' ? get_param('q') : '') ?>">
            </form>
            <div class="user-menu">
                <span class="avatar"><?= e(mb_strtoupper(mb_substr($user['name'] ?? '?', 0, 1))) ?></span>
                <span class="user-name"><?= e($user['name'] ?? '') ?></span>
                <a href="<?= e(url('password')) ?>">Password</a>
                <form method="post" action="<?= e(url('logout')) ?>" class="inline">
                    <?= csrf_field() ?>
                    <button type="submit" class="link-button">Esci</button>
                </form>
            </div>
        </header>

        <main class="content">
            <?php foreach (take_flashes() as [$type, $message]): ?>
                <div class="alert alert-<?= e($type) ?>"><?= e($message) ?></div>
            <?php endforeach ?>
            <?= $content ?>
        </main>
    </div>
</div>
</body>
</html>

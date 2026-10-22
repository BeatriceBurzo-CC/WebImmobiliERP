<?php

declare(strict_types=1);

require dirname(__DIR__).'/src/bootstrap.php';

$routes = [
    'login' => 'auth_login',
    'logout' => 'auth_logout',
    'password' => 'auth_password',

    'dashboard' => 'dashboard_index',
    'search' => 'search_index',

    'immobili' => 'immobili_index',
    'immobili.form' => 'immobili_form',
    'immobili.view' => 'immobili_view',
    'immobili.cartellone' => 'immobili_cartellone',
    'immobili.save' => 'immobili_save',
    'immobili.delete' => 'immobili_delete',

    'documenti.upload' => 'documenti_upload',
    'documenti.delete' => 'documenti_delete',
    'documenti.download' => 'documenti_download',

    'foto.view' => 'foto_view',
    'foto.upload' => 'foto_upload',
    'foto.delete' => 'foto_delete',
    'foto.cover' => 'foto_cover',

    'clienti' => 'clienti_index',
    'clienti.form' => 'clienti_form',
    'clienti.view' => 'clienti_view',
    'clienti.save' => 'clienti_save',
    'clienti.delete' => 'clienti_delete',

    'scadenze' => 'scadenze_index',
    'scadenze.form' => 'scadenze_form',
    'scadenze.save' => 'scadenze_save',
    'scadenze.delete' => 'scadenze_delete',

    'attivita' => 'attivita_index',
    'attivita.form' => 'attivita_form',
    'attivita.save' => 'attivita_save',
    'attivita.delete' => 'attivita_delete',

    'opzioni' => 'opzioni_index',
    'opzioni.form' => 'opzioni_form',
    'opzioni.save' => 'opzioni_save',
    'opzioni.delete' => 'opzioni_delete',
];

$route = is_string($_GET['r'] ?? null) ? $_GET['r'] : 'dashboard';

if (! isset($routes[$route])) {
    abort(404);
}

if ($route !== 'login') {
    require_login();
}

$routes[$route]();

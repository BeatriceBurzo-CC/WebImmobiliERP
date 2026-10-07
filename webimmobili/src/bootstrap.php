<?php

declare(strict_types=1);

define('BASE_PATH', dirname(__DIR__));

error_reporting(E_ALL);
ini_set('log_errors', '1');
ini_set('error_log', BASE_PATH.'/storage/php-error.log');
ini_set('zend.exception_ignore_args', '1');

$GLOBALS['config'] = require BASE_PATH.'/config.php';

date_default_timezone_set($GLOBALS['config']['timezone'] ?? 'Europe/Rome');
ini_set('display_errors', ! empty($GLOBALS['config']['debug']) ? '1' : '0');

session_name('webimmobili_session');
session_set_cookie_params([
    'httponly' => true,
    'samesite' => 'Lax',
    'secure' => ! empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
]);
session_start();

header('X-Frame-Options: SAMEORIGIN');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: same-origin');

require __DIR__.'/helpers.php';
require __DIR__.'/models.php';

foreach (glob(__DIR__.'/controllers/*.php') as $controllerFile) {
    require $controllerFile;
}

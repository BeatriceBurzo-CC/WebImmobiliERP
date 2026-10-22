<?php

/*
 * Configurazione dell'applicazione: modificare i parametri del database prima dell'uso.
 */
return [
    'app_name' => 'WEB IMMOBILI',
    'debug' => false,
    'timezone' => 'Europe/Rome',

    'db' => [
        'host' => '127.0.0.1',
        'port' => 3306,
        'name' => 'webimmobili',
        'user' => 'root',
        'pass' => '',
        'charset' => 'utf8mb4',
    ],

    'upload_dir' => __DIR__.'/storage/documenti',
    'foto_dir' => __DIR__.'/storage/foto',
    'upload_max_bytes' => 10 * 1024 * 1024,
    'per_page' => 25,
];

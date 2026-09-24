<?php

return [

    'title' => 'Accesso',

    'heading' => 'Accedi',

    'actions' => [

        'register' => [
            'before' => 'oppure',
            'label' => 'crea un account',
        ],

        'request_password_reset' => [
            'label' => 'Password dimenticata?',
        ],

    ],

    'form' => [

        'email' => [
            'label' => 'Indirizzo email',
        ],

        'password' => [
            'label' => 'Password',
        ],

        'remember' => [
            'label' => 'Ricordami',
        ],

        'actions' => [

            'authenticate' => [
                'label' => 'Accedi',
            ],

        ],

    ],

    'messages' => [

        'failed' => 'Le credenziali non corrispondono ai nostri dati.',

    ],

    'notifications' => [

        'throttled' => [
            'title' => 'Troppi tentativi di accesso',
            'body' => 'Riprova tra :seconds secondi.',
        ],

    ],

];
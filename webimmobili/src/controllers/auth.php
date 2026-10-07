<?php

declare(strict_types=1);

const LOGIN_MAX_TENTATIVI = 5;
const LOGIN_BLOCCO_SECONDI = 300;

function auth_login(): void
{
    if (current_user()) {
        redirect('dashboard');
    }

    $error = null;
    $email = '';

    if (is_post()) {
        csrf_verify();
        $email = (string) post_param('email');
        $password = (string) ($_POST['password'] ?? '');
        $tentativi = $_SESSION['login_tentativi'] ?? ['n' => 0, 't' => time()];

        if (time() - $tentativi['t'] >= LOGIN_BLOCCO_SECONDI) {
            $tentativi = ['n' => 0, 't' => time()];
        }

        if ($tentativi['n'] >= LOGIN_MAX_TENTATIVI) {
            $error = 'Troppi tentativi. Riprova tra qualche minuto.';
        } else {
            $user = fetch_one('SELECT id, password FROM users WHERE email = ?', [$email]);

            if ($user && password_verify($password, $user['password'])) {
                if (password_needs_rehash($user['password'], PASSWORD_DEFAULT)) {
                    db_update('users', (int) $user['id'], ['password' => password_hash($password, PASSWORD_DEFAULT)]);
                }
                session_regenerate_id(true);
                unset($_SESSION['login_tentativi']);
                $_SESSION['user_id'] = (int) $user['id'];
                redirect('dashboard');
            }

            $tentativi['n']++;
            $error = 'Credenziali non valide.';
        }

        $_SESSION['login_tentativi'] = $tentativi;
    }

    render('auth/login', compact('error', 'email'), 'layout_guest');
}

function auth_logout(): void
{
    require_post();
    $_SESSION = [];
    session_regenerate_id(true);
    session_destroy();
    redirect('login');
}

function auth_password(): void
{
    $user = require_login();
    $errors = [];

    if (is_post()) {
        csrf_verify();
        $attuale = (string) ($_POST['password_attuale'] ?? '');
        $nuova = (string) ($_POST['password_nuova'] ?? '');
        $conferma = (string) ($_POST['password_conferma'] ?? '');
        $hash = (string) fetch_value('SELECT password FROM users WHERE id = ?', [$user['id']]);

        if (! password_verify($attuale, $hash)) {
            $errors['password_attuale'] = 'La password attuale non è corretta.';
        }
        if (mb_strlen($nuova) < 8) {
            $errors['password_nuova'] = 'La nuova password deve contenere almeno 8 caratteri.';
        } elseif ($nuova !== $conferma) {
            $errors['password_conferma'] = 'Le password non coincidono.';
        }

        if ($errors === []) {
            db_update('users', (int) $user['id'], ['password' => password_hash($nuova, PASSWORD_DEFAULT)]);
            flash('success', 'Password aggiornata.');
            redirect('dashboard');
        }
    }

    render('auth/password', ['title' => 'Cambia password', 'errors' => $errors]);
}

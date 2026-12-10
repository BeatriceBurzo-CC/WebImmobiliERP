<?php

declare(strict_types=1);

/* ---------- Configurazione e database ---------- */

function config(string $key, mixed $default = null): mixed
{
    $value = $GLOBALS['config'];

    foreach (explode('.', $key) as $segment) {
        if (! is_array($value) || ! array_key_exists($segment, $value)) {
            return $default;
        }
        $value = $value[$segment];
    }

    return $value;
}

function db(): PDO
{
    static $pdo = null;

    if ($pdo === null) {
        $c = config('db');
        $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=%s', $c['host'], $c['port'], $c['name'], $c['charset']);
        $pdo = new PDO($dsn, $c['user'], $c['pass'], [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
    }

    return $pdo;
}

function db_query(string $sql, array $params = []): PDOStatement
{
    $statement = db()->prepare($sql);
    $statement->execute($params);

    return $statement;
}

function fetch_all(string $sql, array $params = []): array
{
    return db_query($sql, $params)->fetchAll();
}

function fetch_one(string $sql, array $params = []): ?array
{
    $row = db_query($sql, $params)->fetch();

    return $row === false ? null : $row;
}

function fetch_value(string $sql, array $params = []): mixed
{
    $value = db_query($sql, $params)->fetchColumn();

    return $value === false ? null : $value;
}

/**
 * Le chiavi di $data provengono sempre da liste di campi definite nel codice, mai dall'utente.
 */
function db_insert(string $table, array $data): int
{
    $columns = array_keys($data);
    $sql = sprintf(
        'INSERT INTO `%s` (%s) VALUES (%s)',
        $table,
        implode(', ', array_map(fn (string $c): string => "`{$c}`", $columns)),
        implode(', ', array_fill(0, count($columns), '?'))
    );
    db_query($sql, array_values($data));

    return (int) db()->lastInsertId();
}

function db_update(string $table, int $id, array $data): void
{
    if ($data === []) {
        return;
    }

    $sets = implode(', ', array_map(fn (string $c): string => "`{$c}` = ?", array_keys($data)));
    db_query("UPDATE `{$table}` SET {$sets} WHERE id = ?", [...array_values($data), $id]);
}

function db_delete(string $table, int $id): void
{
    db_query("DELETE FROM `{$table}` WHERE id = ?", [$id]);
}

/* ---------- HTTP, routing e sessione ---------- */

function e(mixed $value): string
{
    return htmlspecialchars((string) ($value ?? ''), ENT_QUOTES, 'UTF-8');
}

function url(string $route = 'dashboard', array $params = []): string
{
    return 'index.php?'.http_build_query(['r' => $route] + $params);
}

function redirect(string $route, array $params = []): never
{
    header('Location: '.url($route, $params));
    exit;
}

/** Invia un file salvato: in linea per il visualizzatore, come allegato se richiesto il download. */
function send_stored_file(string $path, string $mime, string $nome, bool $download): never
{
    session_write_close();

    $fallback = preg_replace('/[^A-Za-z0-9._-]/', '_', $nome);
    $mtime = (int) filemtime($path);
    $etag = '"'.md5($path.$mtime.filesize($path)).'"';

    header('Cache-Control: private, max-age=86400');
    header('ETag: '.$etag);
    header('Last-Modified: '.gmdate('D, d M Y H:i:s', $mtime).' GMT');
    header_remove('Pragma');
    header_remove('Expires');

    if (($_SERVER['HTTP_IF_NONE_MATCH'] ?? '') === $etag) {
        http_response_code(304);
        exit;
    }

    header('Content-Type: '.$mime);
    header('Content-Length: '.filesize($path));
    header('Content-Disposition: '.($download ? 'attachment' : 'inline').'; filename="'.$fallback.'"; filename*=UTF-8\'\''.rawurlencode($nome));
    readfile($path);
    exit;
}

/** Attributi per aprire un file nel visualizzatore modale (con scorrimento tra i file dello stesso gruppo). */
function viewer_attrs(string $group, string $route, array $file): string
{
    $nome = (string) ($file['nome_originale'] ?? '');
    $tipo = strtolower(pathinfo((string) $file['percorso_file'], PATHINFO_EXTENSION)) === 'pdf' ? 'pdf' : 'image';

    return 'data-viewer="'.e($group).'" data-type="'.$tipo.'" data-name="'.e($nome).'" data-download="'.e(url($route, ['id' => $file['id'], 'download' => 1])).'"';
}

function abort(int $code, string $message = 'Pagina non trovata.'): never
{
    http_response_code($code);
    render('errore', ['codice' => $code, 'messaggio' => $message], current_user() ? 'layout' : 'layout_guest');
    exit;
}

function is_post(): bool
{
    return ($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST';
}

function require_post(): void
{
    if (! is_post()) {
        abort(405, 'Metodo non consentito.');
    }
    // Oltre post_max_size PHP svuota $_POST e $_FILES.
    if ($_POST === [] && (int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > 0) {
        abort(413, 'I file caricati superano il limite del server (post_max_size '.ini_get('post_max_size').').');
    }
    csrf_verify();
}

function csrf_token(): string
{
    return $_SESSION['_csrf'] ??= bin2hex(random_bytes(32));
}

function csrf_field(): string
{
    return '<input type="hidden" name="_csrf" value="'.e(csrf_token()).'">';
}

function csrf_verify(): void
{
    if (! hash_equals(csrf_token(), (string) ($_POST['_csrf'] ?? ''))) {
        abort(419, 'Sessione scaduta: ricarica la pagina e riprova.');
    }
}

function flash(string $type, string $message): void
{
    $_SESSION['_flash'][] = [$type, $message];
}

function take_flashes(): array
{
    $messages = $_SESSION['_flash'] ?? [];
    unset($_SESSION['_flash']);

    return $messages;
}

function current_user(): ?array
{
    static $user = false;

    if ($user === false) {
        $user = isset($_SESSION['user_id'])
            ? fetch_one('SELECT id, name, email FROM users WHERE id = ?', [$_SESSION['user_id']])
            : null;
    }

    return $user;
}

function require_login(): array
{
    return current_user() ?? redirect('login');
}

function get_param(string $key): ?string
{
    $value = $_GET[$key] ?? null;
    if (! is_string($value)) {
        return null;
    }
    $value = trim($value);

    return $value === '' ? null : $value;
}

function get_id(string $key = 'id'): ?int
{
    $value = get_param($key);

    return $value !== null && ctype_digit($value) ? (int) $value : null;
}

function post_param(string $key): ?string
{
    $value = $_POST[$key] ?? null;
    if (! is_string($value)) {
        return null;
    }
    $value = trim($value);

    return $value === '' ? null : $value;
}

function post_ids(string $key): array
{
    $values = $_POST[$key] ?? [];
    if (! is_array($values)) {
        return [];
    }

    return array_values(array_unique(array_map('intval', array_filter($values, fn ($v): bool => is_string($v) && ctype_digit($v)))));
}

/**
 * Ritorna all'URL interno indicato in "back" se presente, altrimenti alla rotta di default.
 */
function redirect_back_or(string $route, array $params = []): never
{
    $back = back_param();

    if ($back !== null) {
        header('Location: '.$back);
        exit;
    }

    redirect($route, $params);
}

function current_url(): string
{
    return 'index.php?'.http_build_query($_GET);
}

/* ---------- Viste ---------- */

function render(string $view, array $data = [], string $layout = 'layout'): void
{
    extract($data, EXTR_SKIP);
    ob_start();
    require BASE_PATH.'/views/'.$view.'.php';
    $content = ob_get_clean();
    require BASE_PATH.'/views/'.$layout.'.php';
}

function frontend_assets(): string
{
    $hotFile = BASE_PATH.'/public/hot';
    if (is_file($hotFile)) {
        $server = trim((string) file_get_contents($hotFile));
        $parts = parse_url($server);
        if (in_array($parts['host'] ?? '', ['localhost', '127.0.0.1'], true)) {
            $server = e(rtrim($server, '/'));

            // In dev il CSS arriva via JS: il link evita il flash senza stili (HMR sovrascrive).
            return '<link rel="stylesheet" href="assets/style.css">'
                .'<script type="module" src="'.$server.'/@vite/client"></script>'
                .'<script type="module" src="'.$server.'/public/assets/app.js"></script>';
        }
    }

    $manifestPath = BASE_PATH.'/public/dist/.vite/manifest.json';
    if (is_file($manifestPath)) {
        $manifest = json_decode((string) file_get_contents($manifestPath), true);
        if (is_array($manifest)) {
            $assets = '';
            foreach ($manifest['public/assets/app.js']['css'] ?? [] as $file) {
                $assets .= '<link rel="stylesheet" href="'.e('dist/'.$file).'">';
            }
            if (isset($manifest['public/assets/app.js']['file'])) {
                $assets .= '<script type="module" src="'.e('dist/'.$manifest['public/assets/app.js']['file']).'"></script>';
            }

            return $assets;
        }
    }

    return '<link rel="stylesheet" href="assets/style.css"><script type="module" src="assets/app.js"></script>';
}

function fmt_date(?string $date): string
{
    return $date ? date('d/m/Y', strtotime($date)) : '—';
}

function fmt_datetime(?string $date): string
{
    return $date ? date('d/m/Y H:i', strtotime($date)) : '—';
}

function fmt_money(mixed $value, int $decimals = 2): string
{
    return $value === null || $value === '' ? '—' : '€ '.number_format((float) $value, $decimals, ',', '.');
}

function fmt_number(mixed $value, int $decimals = 0): string
{
    return $value === null || $value === '' ? '—' : number_format((float) $value, $decimals, ',', '.');
}

function badge(?string $value, string $color = 'gray'): string
{
    return $value === null || $value === '' ? '—' : '<span class="badge badge-'.e($color).'">'.e($value).'</span>';
}

function select_options(array $options, mixed $selected, ?string $placeholder = '— Seleziona —'): string
{
    $html = $placeholder !== null ? '<option value="">'.e($placeholder).'</option>' : '';
    $selectedValues = array_map('strval', is_array($selected) ? $selected : [$selected]);

    foreach ($options as $value => $label) {
        $isSelected = in_array((string) $value, $selectedValues, true) ? ' selected' : '';
        $html .= '<option value="'.e($value).'"'.$isSelected.'>'.e($label).'</option>';
    }

    return $html;
}

function delete_button(string $route, int $id, ?string $back = null, string $label = 'Elimina'): string
{
    return '<form method="post" action="'.e(url($route)).'" class="inline" data-confirm="Confermi l\'eliminazione? L\'operazione non è reversibile.">'
        .csrf_field()
        .'<input type="hidden" name="id" value="'.$id.'">'
        .($back !== null ? '<input type="hidden" name="back" value="'.e($back).'">' : '')
        .'<button type="submit" class="btn btn-danger-link">'.e($label).'</button></form>';
}

function back_param(): ?string
{
    $back = post_param('back') ?? get_param('back');

    return $back !== null && preg_match('/^index\.php\?[^\r\n]*$/', $back) ? $back : null;
}

function input_field(array $record, array $errors, string $name, string $label, string $type = 'text', string $attributes = '', string $hint = '', string $prefix = '', string $suffix = ''): string
{
    $value = $record[$name] ?? '';
    $required = str_contains($attributes, 'required') ? ' <span class="req">obbligatorio</span>' : '';

    if ($type === 'textarea') {
        $control = '<textarea name="'.e($name).'" rows="6" '.$attributes.'>'.e($value).'</textarea>';
    } else {
        $control = '<input type="'.e($type).'" name="'.e($name).'" value="'.e($value).'" '.$attributes.'>';
    }

    if ($prefix !== '' || $suffix !== '') {
        $control = '<div class="input-affix">'
            .($prefix !== '' ? '<span class="affix">'.e($prefix).'</span>' : '')
            .$control
            .($suffix !== '' ? '<span class="affix">'.e($suffix).'</span>' : '')
            .'</div>';
    }

    return '<label class="field'.(isset($errors[$name]) ? ' has-error' : '').'"><span>'.e($label).$required.'</span>'.$control.field_hint($hint).field_error($errors, $name).'</label>';
}

function select_field(array $record, array $errors, string $name, string $label, array $options, string $attributes = '', string $hint = '', ?string $placeholder = '— Seleziona —'): string
{
    $required = str_contains($attributes, 'required') ? ' <span class="req">obbligatorio</span>' : '';

    return '<label class="field'.(isset($errors[$name]) ? ' has-error' : '').'"><span>'.e($label).$required.'</span>'
        .'<select name="'.e($name).'" '.$attributes.'>'.select_options($options, $record[$name] ?? null, $placeholder).'</select>'
        .field_hint($hint).field_error($errors, $name).'</label>';
}

function field_hint(string $hint): string
{
    return $hint !== '' ? '<small class="help">'.e($hint).'</small>' : '';
}

/**
 * @param  array<string, ?string>  $rows  etichetta => HTML già sanificato; le righe vuote vengono omesse
 */
function info_list(array $rows): string
{
    $html = '';
    foreach ($rows as $label => $value) {
        if ($value !== null && $value !== '') {
            $html .= '<div><dt>'.e($label).'</dt><dd>'.$value.'</dd></div>';
        }
    }

    return $html === '' ? '<p class="empty">Nessun dato inserito.</p>' : '<dl class="info">'.$html.'</dl>';
}

function field_error(array $errors, string $field): string
{
    return isset($errors[$field]) ? '<p class="field-error">'.e($errors[$field]).'</p>' : '';
}

function today(): string
{
    return date('Y-m-d');
}

function days_until(string $date): int
{
    return (int) (new DateTimeImmutable('today'))->diff(new DateTimeImmutable($date))->format('%r%a');
}

function days_label(int $days): string
{
    return match (true) {
        $days < -1 => 'scaduta da '.abs($days).' giorni',
        $days === -1 => 'scaduta ieri',
        $days === 0 => 'oggi',
        $days === 1 => 'domani',
        default => "tra {$days} giorni",
    };
}

function plural(int $n, string $one, string $many): string
{
    return $n.' '.($n === 1 ? $one : $many);
}

/* ---------- Validazione ---------- */

/**
 * Legge e valida i campi POST secondo le regole indicate.
 *
 * @param  array<string, array{type?: string, required?: bool, label?: string, options?: array<int, string>, max?: float}>  $rules
 * @return array{0: array<string, mixed>, 1: array<string, string>}
 */
function collect_input(array $rules): array
{
    $data = [];
    $errors = [];

    foreach ($rules as $field => $rule) {
        $type = $rule['type'] ?? 'string';
        $label = $rule['label'] ?? $field;

        if ($type === 'bool') {
            $data[$field] = isset($_POST[$field]) ? 1 : 0;

            continue;
        }

        $value = post_param($field);
        $data[$field] = $value;

        if ($value === null) {
            if (! empty($rule['required'])) {
                $errors[$field] = "Il campo «{$label}» è obbligatorio.";
            }

            continue;
        }

        $error = match ($type) {
            'int' => ctype_digit($value) && strlen($value) < 10 ? null : 'deve essere un numero intero positivo.',
            'decimal' => is_numeric(str_replace(',', '.', $value)) && (float) str_replace(',', '.', $value) >= 0 ? null : 'deve essere un numero valido.',
            'date' => is_valid_date($value) ? null : 'non è una data valida.',
            'email' => filter_var($value, FILTER_VALIDATE_EMAIL) !== false ? null : 'non è un indirizzo email valido.',
            'url' => filter_var($value, FILTER_VALIDATE_URL) !== false && preg_match('#^https?://#i', $value) ? null : 'deve essere un URL valido (http/https).',
            'text' => mb_strlen($value) <= 65535 ? null : 'è troppo lungo.',
            default => mb_strlen($value) <= 255 ? null : 'non può superare 255 caratteri.',
        };

        if ($error === null && in_array($type, ['email', 'url'], true) && mb_strlen($value) > 255) {
            $error = 'non può superare 255 caratteri.';
        }

        if ($error === null && isset($rule['max']) && (float) str_replace(',', '.', $value) > $rule['max']) {
            $error = 'non può superare '.fmt_number($rule['max'], 2).'.';
        }

        if ($error === null && isset($rule['options']) && ! in_array($value, $rule['options'], true)) {
            $error = 'contiene un valore non valido.';
        }

        if ($error !== null) {
            $errors[$field] = "Il campo «{$label}» {$error}";

            continue;
        }

        $data[$field] = match ($type) {
            'int' => (int) $value,
            'decimal' => str_replace(',', '.', $value),
            default => $value,
        };
    }

    return [$data, $errors];
}

function is_valid_date(string $value): bool
{
    $date = DateTimeImmutable::createFromFormat('!Y-m-d', $value);

    return $date !== false && $date->format('Y-m-d') === $value;
}

/* ---------- Liste, ordinamento e paginazione ---------- */

/**
 * @param  array<string, string>  $sortable  chiave GET => espressione SQL
 * @return array{0: string, 1: string, 2: string}
 */
function resolve_sort(array $sortable, string $defaultKey, string $defaultDir): array
{
    $key = get_param('sort');
    $dir = strtolower(get_param('dir') ?? '');

    if ($key === null || ! isset($sortable[$key])) {
        $key = $defaultKey;
        $dir = $defaultDir;
    }
    $dir = $dir === 'desc' ? 'desc' : 'asc';

    return [$key, $dir, $sortable[$key].' '.strtoupper($dir)];
}

function sort_header(string $label, string $key, string $currentKey, string $currentDir): string
{
    $nextDir = $key === $currentKey && $currentDir === 'asc' ? 'desc' : 'asc';
    $arrow = $key === $currentKey ? ($currentDir === 'asc' ? ' ▲' : ' ▼') : '';
    $params = array_merge($_GET, ['sort' => $key, 'dir' => $nextDir]);
    unset($params['p']);

    return '<a class="sort" href="index.php?'.e(http_build_query($params)).'">'.e($label).$arrow.'</a>';
}

/**
 * @return array{rows: array<int, array>, total: int, page: int, pages: int}
 */
function paginate(string $fromWhere, array $params, string $select, string $orderBy): array
{
    $perPage = (int) config('per_page', 25);
    $total = (int) fetch_value("SELECT COUNT(*) {$fromWhere}", $params);
    $pages = max(1, (int) ceil($total / $perPage));
    $page = min(max(1, get_id('p') ?? 1), $pages);
    $offset = ($page - 1) * $perPage;

    $rows = fetch_all("SELECT {$select} {$fromWhere} ORDER BY {$orderBy} LIMIT {$perPage} OFFSET {$offset}", $params);

    return ['rows' => $rows, 'total' => $total, 'page' => $page, 'pages' => $pages];
}

function pagination_links(array $result): string
{
    if ($result['pages'] <= 1) {
        return '<div class="pagination"><span>'.$result['total'].' risultati</span></div>';
    }

    $html = '<div class="pagination"><span>'.$result['total'].' risultati</span><div>';
    foreach ([['« Precedente', $result['page'] - 1], ['Successiva »', $result['page'] + 1]] as [$label, $target]) {
        if ($target < 1 || $target > $result['pages']) {
            $html .= '<span class="btn btn-light disabled">'.e($label).'</span>';

            continue;
        }
        $html .= '<a class="btn btn-light" href="index.php?'.e(http_build_query(array_merge($_GET, ['p' => $target]))).'">'.e($label).'</a>';
    }

    return $html.'<span class="muted">Pagina '.$result['page'].' di '.$result['pages'].'</span></div></div>';
}

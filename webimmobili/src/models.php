<?php

declare(strict_types=1);

const CATEGORIE_OPZIONI = [
    'STATO' => 'Stato',
    'TIPOLOGIA' => 'Tipologia',
    'CONTRATTO' => 'Contratto',
    'DOCUMENTI' => 'Documenti',
    'PRIORITA' => 'Priorità',
    'TIPO_SCADENZA' => 'Tipo scadenza',
    'TIPO_ATTIVITA' => 'Tipo attività',
    'ESITO' => 'Esito',
    'ASCENSORE' => 'Ascensore',
    'BOX_POSTO_AUTO' => 'Box / Posto auto',
    'CLASSE_ENERGETICA' => 'Classe energetica',
];

/** Campo stato documento dell'immobile => categoria documento che lo completa. */
const DOCUMENT_STATUS_FIELDS = [
    'ape' => 'APE',
    'planimetria' => 'PLANIMETRIE',
    'atto_provenienza' => 'DOCUMENTI PROPRIETA',
    'incarico_firmato' => 'INCARICO',
    'visura_catastale' => 'VISURE E CATASTO',
    'conformita_urbanistica' => 'CONFORMITA URBANISTICA',
];

const DOCUMENT_STATUS_LABELS = [
    'ape' => 'APE',
    'planimetria' => 'Planimetria',
    'atto_provenienza' => 'Atto di provenienza',
    'incarico_firmato' => 'Incarico firmato',
    'visura_catastale' => 'Visura catastale',
    'conformita_urbanistica' => 'Conformità urbanistica',
];

/** Suffisso nel nome file => categoria documento. */
const CATEGORIE_PER_SUFFIX = [
    'APE' => 'APE',
    'PLANIMETRIA' => 'PLANIMETRIE',
    'ATTO_PROVENIENZA' => 'DOCUMENTI PROPRIETA',
    'INCARICO_FIRMATO' => 'INCARICO',
    'VISURA_CATASTALE' => 'VISURE E CATASTO',
    'CONFORMITA_URBANISTICA' => 'CONFORMITA URBANISTICA',
];

const ESTENSIONI_CONSENTITE = [
    'pdf' => 'application/pdf',
    'jpg' => 'image/jpeg',
    'jpeg' => 'image/jpeg',
    'png' => 'image/png',
];

const ESTENSIONI_FOTO = [
    'jpg' => 'image/jpeg',
    'jpeg' => 'image/jpeg',
    'png' => 'image/png',
    'webp' => 'image/webp',
];

const COLORI_STATO_IMMOBILE = [
    'In vendita' => 'success',
    'In trattativa' => 'warning',
    'In acquisizione' => 'gray',
    'Sospeso' => 'danger',
    'Venduto' => 'primary',
    'Ritirato' => 'gray',
];

const COLORI_PRIORITA = ['Alta' => 'danger', 'Media' => 'warning', 'Bassa' => 'gray'];

const COLORI_ESITO = ['Fatto' => 'success', 'Da fare' => 'warning', 'Annullato' => 'gray'];

/* ---------- Opzioni ---------- */

/**
 * @return array<string, string> valore => valore, ordinati per "ordine"
 */
function opzioni(string $categoria): array
{
    static $cache = [];

    if (! isset($cache[$categoria])) {
        $valori = db_query('SELECT valore FROM opzioni WHERE categoria = ? ORDER BY ordine, valore', [$categoria])->fetchAll(PDO::FETCH_COLUMN);
        $cache[$categoria] = array_combine($valori, $valori);
    }

    return $cache[$categoria];
}

/**
 * Come opzioni(), ma include il valore già salvato anche se non più presente in lista.
 *
 * @return array<string, string>
 */
function opzioni_con_valore(string $categoria, ?string $corrente): array
{
    $lista = opzioni($categoria);

    return $corrente !== null && $corrente !== '' && ! isset($lista[$corrente]) ? [$corrente => $corrente] + $lista : $lista;
}

/* ---------- Clienti ---------- */

function nominativo(array $cliente): string
{
    if (($cliente['tipo_cliente'] ?? null) === 'Azienda') {
        return ($cliente['ragione_sociale'] ?? '') ?: 'Azienda senza nome';
    }

    return trim(($cliente['nome'] ?? '').' '.($cliente['cognome'] ?? '')) ?: 'Cliente senza nome';
}

/** Espressione SQL equivalente a nominativo() per ricerca e ordinamento. */
function nominativo_sql(string $alias = 'c'): string
{
    return "CASE WHEN {$alias}.tipo_cliente = 'Azienda' THEN COALESCE({$alias}.ragione_sociale, '') ELSE TRIM(CONCAT(COALESCE({$alias}.nome, ''), ' ', COALESCE({$alias}.cognome, ''))) END";
}

/**
 * @return array<int, string> id => nominativo
 */
function clienti_options(): array
{
    $options = [];
    foreach (fetch_all('SELECT id, tipo_cliente, nome, cognome, ragione_sociale FROM clienti ORDER BY cognome, nome, ragione_sociale') as $cliente) {
        $options[$cliente['id']] = nominativo($cliente);
    }
    asort($options, SORT_NATURAL | SORT_FLAG_CASE);

    return $options;
}

/**
 * Dati di contatto dei clienti, usati dalla scheda immobile per compilare i campi in automatico.
 *
 * @return array<int, array{nome: string, telefono: string, email: string}>
 */
function clienti_rubrica(): array
{
    $rubrica = [];
    foreach (fetch_all('SELECT id, tipo_cliente, nome, cognome, ragione_sociale, telefono, email FROM clienti') as $cliente) {
        $rubrica[(int) $cliente['id']] = [
            'nome' => nominativo($cliente),
            'telefono' => (string) ($cliente['telefono'] ?? ''),
            'email' => (string) ($cliente['email'] ?? ''),
        ];
    }

    return $rubrica;
}

/**
 * Collega il proprietario a un cliente già schedato (stessa email o telefono) oppure ne crea uno nuovo.
 *
 * @return array{0: int, 1: bool} id del cliente e se è stato appena creato
 */
function cliente_collega_o_crea(string $proprietario, ?string $telefono, ?string $email, string $tipo = 'Persona'): array
{
    $condizioni = [];
    $params = [];
    if ($email !== null) {
        $condizioni[] = 'email = ?';
        $params[] = $email;
    }
    if ($telefono !== null) {
        $condizioni[] = 'telefono = ? OR telefono_secondario = ?';
        array_push($params, $telefono, $telefono);
    }

    if ($condizioni !== []) {
        $id = fetch_value('SELECT id FROM clienti WHERE '.implode(' OR ', $condizioni).' ORDER BY id LIMIT 1', $params);
        if ($id !== null) {
            return [(int) $id, false];
        }
    }

    $dati = ['telefono' => $telefono, 'email' => $email];
    if ($tipo === 'Azienda') {
        $dati += ['tipo_cliente' => 'Azienda', 'ragione_sociale' => $proprietario];
    } else {
        $parti = preg_split('/\s+/', $proprietario, 2);
        $dati += ['tipo_cliente' => 'Persona', 'nome' => $parti[0], 'cognome' => $parti[1] ?? null];
    }

    return [db_insert('clienti', $dati), true];
}

function cliente_sync_immobili(int $clienteId, array $immobileIds): void
{
    db_query('UPDATE immobili SET cliente_id = NULL WHERE cliente_id = ?', [$clienteId]);

    if ($immobileIds === []) {
        return;
    }

    $placeholders = implode(', ', array_fill(0, count($immobileIds), '?'));
    db_query("UPDATE immobili SET cliente_id = ? WHERE id IN ({$placeholders})", [$clienteId, ...$immobileIds]);
}

/* ---------- Immobili ---------- */

/**
 * @return array<int, string> id => "codice — titolo"
 */
function immobili_options(): array
{
    $options = [];
    foreach (fetch_all('SELECT id, codice, titolo FROM immobili ORDER BY codice') as $immobile) {
        $options[$immobile['id']] = $immobile['codice'].' — '.$immobile['titolo'];
    }

    return $options;
}

function immobile_next_codice(): string
{
    $year = (int) date('Y');
    $codici = db_query('SELECT codice FROM immobili WHERE codice LIKE ?', ["WEB-{$year}-%"])->fetchAll(PDO::FETCH_COLUMN);
    $last = 0;

    foreach ($codici as $codice) {
        $last = max($last, (int) substr((string) strrchr($codice, '-'), 1));
    }

    return sprintf('WEB-%d-%03d', $year, $last + 1);
}

function immobile_sync_document_statuses(int $immobileId): void
{
    $caricate = array_flip(db_query('SELECT DISTINCT categoria FROM documenti WHERE immobile_id = ?', [$immobileId])->fetchAll(PDO::FETCH_COLUMN));
    $statuses = [];

    foreach (DOCUMENT_STATUS_FIELDS as $field => $categoria) {
        $statuses[$field] = isset($caricate[$categoria]) ? 'Completi' : 'Mancanti';
    }
    $statuses['stato_documenti'] = in_array('Mancanti', $statuses, true) ? 'Mancanti' : 'Completi';

    db_update('immobili', $immobileId, $statuses);
}

/* ---------- Documenti ---------- */

function documento_categoria_da_nome_file(string $nomeFile): ?string
{
    $nome = pathinfo($nomeFile, PATHINFO_FILENAME);

    if (! str_contains($nome, '_')) {
        return null;
    }

    $nome = mb_strtoupper($nome);

    foreach (CATEGORIE_PER_SUFFIX as $suffix => $categoria) {
        if (str_ends_with($nome, "_{$suffix}")) {
            return $categoria;
        }
    }

    return null;
}

/**
 * Converte $_FILES[campo] (multiplo) in una lista di file, ignorando gli slot vuoti.
 *
 * @return array<int, array{name: string, tmp_name: string, size: int, error: int}>
 */
function uploaded_files(string $field): array
{
    $raw = $_FILES[$field] ?? null;
    if (! is_array($raw) || ! is_array($raw['name'] ?? null)) {
        return [];
    }

    $files = [];
    foreach ($raw['name'] as $i => $name) {
        if (($raw['error'][$i] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_NO_FILE) {
            continue;
        }
        $files[] = [
            'name' => basename((string) $name),
            'tmp_name' => (string) $raw['tmp_name'][$i],
            'size' => (int) $raw['size'][$i],
            'error' => (int) $raw['error'][$i],
        ];
    }

    return $files;
}

/**
 * Verifica tipo reale (magic bytes) del file caricato.
 */
function detect_mime(string $path): ?string
{
    $handle = @fopen($path, 'rb');
    if ($handle === false) {
        return null;
    }
    $head = (string) fread($handle, 12);
    fclose($handle);

    return match (true) {
        str_starts_with($head, '%PDF') => 'application/pdf',
        str_starts_with($head, 'RIFF') && substr($head, 8, 4) === 'WEBP' => 'image/webp',
        str_starts_with($head, "\x89PNG\r\n\x1a\n") => 'image/png',
        str_starts_with($head, "\xFF\xD8\xFF") => 'image/jpeg',
        default => null,
    };
}

/**
 * @return array<int, string> errori di validazione (vuoto se tutti i file sono validi)
 */
function validate_uploads(array $files): array
{
    $errors = [];
    $maxBytes = (int) config('upload_max_bytes');

    foreach ($files as $file) {
        $name = $file['name'];

        if ($file['error'] !== UPLOAD_ERR_OK || ! is_uploaded_file($file['tmp_name'])) {
            $errors[] = "«{$name}»: caricamento non riuscito (file troppo grande o errore di rete).";

            continue;
        }
        if ($file['size'] > $maxBytes) {
            $errors[] = "«{$name}»: supera la dimensione massima di ".round($maxBytes / 1048576).' MB.';

            continue;
        }

        $extension = strtolower(pathinfo($name, PATHINFO_EXTENSION));
        if (! isset(ESTENSIONI_CONSENTITE[$extension]) || detect_mime($file['tmp_name']) !== ESTENSIONI_CONSENTITE[$extension]) {
            $errors[] = "«{$name}»: sono ammessi solo file PDF, JPG o PNG.";

            continue;
        }

        if (documento_categoria_da_nome_file($name) === null) {
            $errors[] = "«{$name}»: il nome deve terminare con un suffisso valido (_APE, _PLANIMETRIA, _ATTO_PROVENIENZA, _INCARICO_FIRMATO, _VISURA_CATASTALE, _CONFORMITA_URBANISTICA).";
        }
    }

    return $errors;
}

/**
 * Salva file già validati e aggiorna gli stati documento dell'immobile.
 */
function store_documents(int $immobileId, array $files, int $userId): int
{
    $dir = rtrim((string) config('upload_dir'), '/\\');
    if (! is_dir($dir) && ! mkdir($dir, 0775, true) && ! is_dir($dir)) {
        throw new RuntimeException('Impossibile creare la cartella dei documenti.');
    }

    $saved = 0;
    foreach ($files as $file) {
        $extension = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
        $storedName = bin2hex(random_bytes(16)).'.'.$extension;

        if (! move_uploaded_file($file['tmp_name'], $dir.DIRECTORY_SEPARATOR.$storedName)) {
            continue;
        }

        db_insert('documenti', [
            'immobile_id' => $immobileId,
            'categoria' => documento_categoria_da_nome_file($file['name']),
            'percorso_file' => $storedName,
            'nome_originale' => mb_substr($file['name'], 0, 255),
            'caricato_da_id' => $userId,
        ]);
        $saved++;
    }

    immobile_sync_document_statuses($immobileId);

    return $saved;
}

function document_path(array $documento): string
{
    return rtrim((string) config('upload_dir'), '/\\').DIRECTORY_SEPARATOR.basename($documento['percorso_file']);
}

function delete_document_file(array $documento): void
{
    $path = document_path($documento);
    if (is_file($path)) {
        @unlink($path);
    }
}

/* ---------- Foto ---------- */

/**
 * @return array<int, array> foto dell'immobile, la copertina per prima
 */
function immobile_foto(int $immobileId): array
{
    return fetch_all('SELECT * FROM foto WHERE immobile_id = ? ORDER BY ordine, id', [$immobileId]);
}

/**
 * @return array<int, string> errori di validazione (vuoto se tutti i file sono validi)
 */
function validate_foto(array $files): array
{
    $errors = [];
    $maxBytes = (int) config('upload_max_bytes');

    foreach ($files as $file) {
        $name = $file['name'];

        if ($file['error'] !== UPLOAD_ERR_OK || ! is_uploaded_file($file['tmp_name'])) {
            $errors[] = "«{$name}»: caricamento non riuscito (file troppo grande o errore di rete).";
        } elseif ($file['size'] > $maxBytes) {
            $errors[] = "«{$name}»: supera la dimensione massima di ".round($maxBytes / 1048576).' MB.';
        } else {
            $extension = strtolower(pathinfo($name, PATHINFO_EXTENSION));
            if (! isset(ESTENSIONI_FOTO[$extension]) || detect_mime($file['tmp_name']) !== ESTENSIONI_FOTO[$extension]) {
                $errors[] = "«{$name}»: sono ammesse solo immagini JPG, PNG o WEBP.";
            }
        }
    }

    return $errors;
}

function store_foto(int $immobileId, array $files, int $userId): int
{
    $dir = rtrim((string) config('foto_dir'), '/\\');
    if ($dir === '' || (! is_dir($dir) && ! @mkdir($dir, 0775, true) && ! is_dir($dir))) {
        flash('error', 'Foto non caricate: la cartella delle foto non risulta disponibile. Contatta l\'amministratore per verificare configurazione e permessi.');

        return 0;
    }

    $ordine = (int) fetch_value('SELECT COALESCE(MAX(ordine), -1) FROM foto WHERE immobile_id = ?', [$immobileId]);
    $saved = 0;
    foreach ($files as $file) {
        $storedName = bin2hex(random_bytes(16)).'.'.strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));

        if (! @move_uploaded_file($file['tmp_name'], $dir.DIRECTORY_SEPARATOR.$storedName)) {
            flash('error', 'Foto "'.$file['name'].'" non caricata: impossibile salvare il file sul server. Riprova o contatta l\'amministratore.');

            continue;
        }

        db_insert('foto', [
            'immobile_id' => $immobileId,
            'percorso_file' => $storedName,
            'nome_originale' => mb_substr($file['name'], 0, 255),
            'ordine' => ++$ordine,
            'caricato_da_id' => $userId,
        ]);
        $saved++;
    }

    return $saved;
}

function foto_path(array $foto): string
{
    return rtrim((string) config('foto_dir'), '/\\').DIRECTORY_SEPARATOR.basename($foto['percorso_file']);
}

function delete_foto_file(array $foto): void
{
    $path = foto_path($foto);
    if (is_file($path)) {
        @unlink($path);
    }
}

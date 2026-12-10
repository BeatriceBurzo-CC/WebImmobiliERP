-- =====================================================================
--  WEB IMMOBILI - Schema database MySQL / MariaDB
--  Da importare con phpMyAdmin (scheda "Importa" o "SQL").
--
--  1. Crea/seleziona il database (es. "webimmobili") con collation utf8mb4_unicode_ci.
--     In alternativa decommenta le due righe seguenti.
--  2. Esegui lo script: è idempotente (non cancella dati esistenti).
--  3. Accedi con  admin@webimmobili.it / admin123  e cambia subito la password.
-- =====================================================================

-- CREATE DATABASE IF NOT EXISTS `webimmobili` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
-- USE `webimmobili`;

SET NAMES utf8mb4;
SET time_zone = '+00:00';

-- ---------------------------------------------------------------------
-- Utenti
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `users` (
    `id`         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `name`       VARCHAR(255) NOT NULL,
    `email`      VARCHAR(255) NOT NULL,
    `password`   VARCHAR(255) NOT NULL,
    `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `users_email_unique` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Clienti
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `clienti` (
    `id`                  BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `tipo_cliente`        VARCHAR(255) NOT NULL DEFAULT 'Persona',
    `nome`                VARCHAR(255) NULL,
    `cognome`             VARCHAR(255) NULL,
    `ragione_sociale`     VARCHAR(255) NULL,
    `codice_fiscale`      VARCHAR(255) NULL,
    `partita_iva`         VARCHAR(255) NULL,
    `email`               VARCHAR(255) NULL,
    `telefono`            VARCHAR(255) NULL,
    `telefono_secondario` VARCHAR(255) NULL,
    `indirizzo`           VARCHAR(255) NULL,
    `citta`               VARCHAR(255) NULL,
    `cap`                 VARCHAR(255) NULL,
    `note`                TEXT NULL,
    `created_at`          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at`          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `clienti_updated_at_index` (`updated_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Immobili
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `immobili` (
    `id`                     BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `codice`                 VARCHAR(255) NOT NULL,
    `stato`                  VARCHAR(255) NULL,
    `contratto`              VARCHAR(255) NULL,
    `tipologia`              VARCHAR(255) NULL,
    `titolo`                 VARCHAR(255) NOT NULL,
    `indirizzo`              VARCHAR(255) NULL,
    `comune`                 VARCHAR(255) NULL,
    `proprietario`           VARCHAR(255) NULL,
    `cliente_id`             BIGINT UNSIGNED NULL,
    `telefono`               VARCHAR(255) NULL,
    `email`                  VARCHAR(255) NULL,
    `prezzo_richiesto`       DECIMAL(12,2) NULL,
    `prezzo_pubblicato`      DECIMAL(12,2) NULL,
    `superficie_mq`          DECIMAL(8,2) NULL,
    `superficie_calpestabile_mq` DECIMAL(8,2) NULL,
    `locali`                 INT UNSIGNED NULL,
    `camere`                 INT UNSIGNED NULL,
    `bagni`                  INT UNSIGNED NULL,
    `box_posto_auto`         VARCHAR(255) NULL,
    `piano`                  VARCHAR(255) NULL,
    `ascensore`              VARCHAR(255) NULL,
    `classe_energetica`      VARCHAR(255) NULL,
    `data_acquisizione`      DATE NULL,
    `scadenza_incarico`      DATE NULL,
    `stato_documenti`        VARCHAR(255) NULL,
    `ape`                    VARCHAR(255) NULL,
    `planimetria`            VARCHAR(255) NULL,
    `atto_provenienza`       VARCHAR(255) NULL,
    `incarico_firmato`       VARCHAR(255) NULL,
    `visura_catastale`       VARCHAR(255) NULL,
    `conformita_urbanistica` VARCHAR(255) NULL,
    `pubblicato_portali`     VARCHAR(255) NULL,
    `link_annuncio`          VARCHAR(255) NULL,
    `referente_nota`         VARCHAR(255) NULL,
    `note`                   TEXT NULL,
    `created_at`             DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at`             DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `immobili_codice_unique` (`codice`),
    KEY `immobili_stato_index` (`stato`),
    KEY `immobili_scadenza_incarico_index` (`scadenza_incarico`),
    KEY `immobili_updated_at_index` (`updated_at`),
    CONSTRAINT `immobili_cliente_id_foreign` FOREIGN KEY (`cliente_id`) REFERENCES `clienti` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Scadenze
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `scadenze` (
    `id`            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `immobile_id`   BIGINT UNSIGNED NOT NULL,
    `tipo_scadenza` VARCHAR(255) NOT NULL,
    `data`          DATE NOT NULL,
    `priorita`      VARCHAR(255) NULL,
    `completata`    TINYINT(1) NOT NULL DEFAULT 0,
    `responsabile`  VARCHAR(255) NULL,
    `note`          TEXT NULL,
    `created_at`    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at`    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `scadenze_data_index` (`data`),
    CONSTRAINT `scadenze_immobile_id_foreign` FOREIGN KEY (`immobile_id`) REFERENCES `immobili` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Attività
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `attivita` (
    `id`                BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `immobile_id`       BIGINT UNSIGNED NULL,
    `cliente_id`        BIGINT UNSIGNED NULL,
    `data`              DATE NOT NULL,
    `tipo_attivita`     VARCHAR(255) NOT NULL,
    `cliente_contatto`  VARCHAR(255) NULL,
    `telefono`          VARCHAR(255) NULL,
    `esito`             VARCHAR(255) NULL,
    `prossimo_richiamo` DATE NULL,
    `note`              TEXT NULL,
    `created_at`        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at`        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `attivita_data_index` (`data`),
    KEY `attivita_prossimo_richiamo_index` (`prossimo_richiamo`),
    CONSTRAINT `attivita_immobile_id_foreign` FOREIGN KEY (`immobile_id`) REFERENCES `immobili` (`id`) ON DELETE SET NULL,
    CONSTRAINT `attivita_cliente_id_foreign` FOREIGN KEY (`cliente_id`) REFERENCES `clienti` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Documenti
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `documenti` (
    `id`             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `immobile_id`    BIGINT UNSIGNED NOT NULL,
    `categoria`      VARCHAR(255) NOT NULL,
    `percorso_file`  VARCHAR(255) NOT NULL,
    `nome_originale` VARCHAR(255) NULL,
    `caricato_da_id` BIGINT UNSIGNED NULL,
    `created_at`     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at`     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    CONSTRAINT `documenti_immobile_id_foreign` FOREIGN KEY (`immobile_id`) REFERENCES `immobili` (`id`) ON DELETE CASCADE,
    CONSTRAINT `documenti_caricato_da_id_foreign` FOREIGN KEY (`caricato_da_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Foto degli immobili (la copertina è quella con "ordine" più basso)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `foto` (
    `id`             BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `immobile_id`    BIGINT UNSIGNED NOT NULL,
    `percorso_file`  VARCHAR(255) NOT NULL,
    `nome_originale` VARCHAR(255) NULL,
    `ordine`         INT NOT NULL DEFAULT 0,
    `caricato_da_id` BIGINT UNSIGNED NULL,
    `created_at`     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at`     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    KEY `foto_immobile_ordine_index` (`immobile_id`, `ordine`),
    CONSTRAINT `foto_immobile_id_foreign` FOREIGN KEY (`immobile_id`) REFERENCES `immobili` (`id`) ON DELETE CASCADE,
    CONSTRAINT `foto_caricato_da_id_foreign` FOREIGN KEY (`caricato_da_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Opzioni (liste configurabili)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `opzioni` (
    `id`         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `categoria`  VARCHAR(100) NOT NULL,
    `valore`     VARCHAR(255) NOT NULL,
    `ordine`     INT UNSIGNED NOT NULL DEFAULT 0,
    `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (`id`),
    UNIQUE KEY `opzioni_categoria_valore_unique` (`categoria`, `valore`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Dati iniziali: liste
-- ---------------------------------------------------------------------
INSERT IGNORE INTO `opzioni` (`categoria`, `valore`, `ordine`) VALUES
    ('STATO', 'In acquisizione', 0),
    ('STATO', 'In vendita', 1),
    ('STATO', 'In trattativa', 2),
    ('STATO', 'Sospeso', 3),
    ('STATO', 'Venduto', 4),
    ('STATO', 'Ritirato', 5),

    ('TIPOLOGIA', 'Appartamento', 0),
    ('TIPOLOGIA', 'Villa', 1),
    ('TIPOLOGIA', 'Casa indipendente', 2),
    ('TIPOLOGIA', 'Locale commerciale', 3),
    ('TIPOLOGIA', 'Ufficio', 4),
    ('TIPOLOGIA', 'Box', 5),
    ('TIPOLOGIA', 'Terreno', 6),
    ('TIPOLOGIA', 'Altro', 7),

    ('CONTRATTO', 'Vendita', 0),
    ('CONTRATTO', 'Locazione', 1),
    ('CONTRATTO', 'Vendita/Locazione', 2),

    ('DOCUMENTI', 'Completi', 0),
    ('DOCUMENTI', 'Da verificare', 1),
    ('DOCUMENTI', 'Mancanti', 2),

    ('PRIORITA', 'Alta', 0),
    ('PRIORITA', 'Media', 1),
    ('PRIORITA', 'Bassa', 2),

    ('TIPO_SCADENZA', 'Scadenza incarico', 0),
    ('TIPO_SCADENZA', 'APE', 1),
    ('TIPO_SCADENZA', 'Proposta', 2),
    ('TIPO_SCADENZA', 'Compromesso', 3),
    ('TIPO_SCADENZA', 'Rogito', 4),

    ('TIPO_ATTIVITA', 'Telefonata', 0),
    ('TIPO_ATTIVITA', 'Email', 1),
    ('TIPO_ATTIVITA', 'WhatsApp', 2),
    ('TIPO_ATTIVITA', 'Visita', 3),
    ('TIPO_ATTIVITA', 'Acquisizione', 4),
    ('TIPO_ATTIVITA', 'Valutazione', 5),
    ('TIPO_ATTIVITA', 'Nota interna', 6),

    ('ESITO', 'Da fare', 0),
    ('ESITO', 'Fatto', 1),
    ('ESITO', 'Annullato', 2),

    ('ASCENSORE', 'Sì', 0),
    ('ASCENSORE', 'No', 1),

    ('BOX_POSTO_AUTO', 'Nessuno', 0),
    ('BOX_POSTO_AUTO', 'Posto auto scoperto', 1),
    ('BOX_POSTO_AUTO', 'Posto auto coperto', 2),
    ('BOX_POSTO_AUTO', 'Box singolo', 3),
    ('BOX_POSTO_AUTO', 'Box doppio', 4),
    ('BOX_POSTO_AUTO', 'Due box', 5),

    ('CLASSE_ENERGETICA', 'A4', 0),
    ('CLASSE_ENERGETICA', 'A3', 1),
    ('CLASSE_ENERGETICA', 'A2', 2),
    ('CLASSE_ENERGETICA', 'A1', 3),
    ('CLASSE_ENERGETICA', 'A', 4),
    ('CLASSE_ENERGETICA', 'B', 5),
    ('CLASSE_ENERGETICA', 'C', 6),
    ('CLASSE_ENERGETICA', 'D', 7),
    ('CLASSE_ENERGETICA', 'E', 8),
    ('CLASSE_ENERGETICA', 'F', 9),
    ('CLASSE_ENERGETICA', 'G', 10);

-- ---------------------------------------------------------------------
-- Utente amministratore iniziale (password: admin123 - da cambiare al primo accesso)
-- ---------------------------------------------------------------------
INSERT IGNORE INTO `users` (`name`, `email`, `password`) VALUES
    ('Amministratore', 'admin@webimmobili.it', '$2y$12$LsNi9EytJ.V5nQoYHNDns.2FCSfX3tG80G88qyuAlwDY3fd6FMxMG');

-- Aggiornamento una tantum di un database MySQL/MariaDB creato con lo schema precedente.
-- Eseguire in phpMyAdmin PRIMA di avviare questa versione di WEB IMMOBILI Node.
-- Non cancella dati: rinomina zona_comune in comune, aggiunge la superficie calpestabile
-- e la voce "Due box". Un database creato con webimmobili/database/schema.sql aggiornato non ne ha bisogno.

ALTER TABLE `immobili` CHANGE COLUMN `zona_comune` `comune` VARCHAR(255) NULL;
ALTER TABLE `immobili` ADD COLUMN `superficie_calpestabile_mq` DECIMAL(8,2) NULL AFTER `superficie_mq`;

INSERT IGNORE INTO `opzioni` (`categoria`, `valore`, `ordine`) VALUES ('BOX_POSTO_AUTO', 'Due box', 5);

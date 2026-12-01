CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, email TEXT NOT NULL COLLATE NOCASE UNIQUE,
    password TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS clienti (
    id INTEGER PRIMARY KEY AUTOINCREMENT, tipo_cliente TEXT NOT NULL DEFAULT 'Persona', nome TEXT, cognome TEXT,
    ragione_sociale TEXT, codice_fiscale TEXT, partita_iva TEXT, email TEXT, telefono TEXT, telefono_secondario TEXT,
    indirizzo TEXT, citta TEXT, cap TEXT, note TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS immobili (
    id INTEGER PRIMARY KEY AUTOINCREMENT, codice TEXT NOT NULL UNIQUE, stato TEXT, contratto TEXT, tipologia TEXT,
    titolo TEXT NOT NULL, indirizzo TEXT, zona_comune TEXT, proprietario TEXT, cliente_id INTEGER REFERENCES clienti(id) ON DELETE SET NULL,
    telefono TEXT, email TEXT, prezzo_richiesto NUMERIC, prezzo_pubblicato NUMERIC, superficie_mq NUMERIC,
    locali INTEGER, camere INTEGER, bagni INTEGER, box_posto_auto TEXT, piano TEXT, ascensore TEXT, classe_energetica TEXT,
    data_acquisizione TEXT, scadenza_incarico TEXT, stato_documenti TEXT, ape TEXT, planimetria TEXT, atto_provenienza TEXT,
    incarico_firmato TEXT, visura_catastale TEXT, conformita_urbanistica TEXT, pubblicato_portali TEXT, link_annuncio TEXT,
    referente_nota TEXT, note TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS scadenze (
    id INTEGER PRIMARY KEY AUTOINCREMENT, immobile_id INTEGER NOT NULL REFERENCES immobili(id) ON DELETE CASCADE,
    tipo_scadenza TEXT NOT NULL, data TEXT NOT NULL, priorita TEXT, completata INTEGER NOT NULL DEFAULT 0,
    responsabile TEXT, note TEXT, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS attivita (
    id INTEGER PRIMARY KEY AUTOINCREMENT, immobile_id INTEGER REFERENCES immobili(id) ON DELETE SET NULL,
    cliente_id INTEGER REFERENCES clienti(id) ON DELETE SET NULL, data TEXT NOT NULL, tipo_attivita TEXT NOT NULL,
    cliente_contatto TEXT, telefono TEXT, esito TEXT, prossimo_richiamo TEXT, note TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS documenti (
    id INTEGER PRIMARY KEY AUTOINCREMENT, immobile_id INTEGER NOT NULL REFERENCES immobili(id) ON DELETE CASCADE,
    categoria TEXT NOT NULL, percorso_file TEXT NOT NULL, nome_originale TEXT, caricato_da_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS foto (
    id INTEGER PRIMARY KEY AUTOINCREMENT, immobile_id INTEGER NOT NULL REFERENCES immobili(id) ON DELETE CASCADE,
    percorso_file TEXT NOT NULL, nome_originale TEXT, ordine INTEGER NOT NULL DEFAULT 0, caricato_da_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS opzioni (
    id INTEGER PRIMARY KEY AUTOINCREMENT, categoria TEXT NOT NULL, valore TEXT NOT NULL, ordine INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(categoria, valore)
);
CREATE INDEX IF NOT EXISTS immobili_cliente_idx ON immobili(cliente_id);
CREATE INDEX IF NOT EXISTS scadenze_immobile_idx ON scadenze(immobile_id);
CREATE INDEX IF NOT EXISTS attivita_cliente_idx ON attivita(cliente_id);
CREATE INDEX IF NOT EXISTS attivita_immobile_idx ON attivita(immobile_id);
CREATE INDEX IF NOT EXISTS foto_immobile_idx ON foto(immobile_id, ordine);
INSERT OR IGNORE INTO opzioni(categoria, valore, ordine) VALUES
 ('STATO','In acquisizione',0),('STATO','In vendita',1),('STATO','In trattativa',2),('STATO','Sospeso',3),('STATO','Venduto',4),('STATO','Ritirato',5),
 ('TIPOLOGIA','Appartamento',0),('TIPOLOGIA','Villa',1),('TIPOLOGIA','Casa indipendente',2),('TIPOLOGIA','Locale commerciale',3),('TIPOLOGIA','Ufficio',4),('TIPOLOGIA','Box',5),('TIPOLOGIA','Terreno',6),('TIPOLOGIA','Altro',7),
 ('CONTRATTO','Vendita',0),('CONTRATTO','Locazione',1),('CONTRATTO','Vendita/Locazione',2),
 ('DOCUMENTI','Completi',0),('DOCUMENTI','Da verificare',1),('DOCUMENTI','Mancanti',2),
 ('PRIORITA','Alta',0),('PRIORITA','Media',1),('PRIORITA','Bassa',2),
 ('TIPO_SCADENZA','Scadenza incarico',0),('TIPO_SCADENZA','APE',1),('TIPO_SCADENZA','Proposta',2),('TIPO_SCADENZA','Compromesso',3),('TIPO_SCADENZA','Rogito',4),
 ('TIPO_ATTIVITA','Telefonata',0),('TIPO_ATTIVITA','Email',1),('TIPO_ATTIVITA','WhatsApp',2),('TIPO_ATTIVITA','Visita',3),('TIPO_ATTIVITA','Acquisizione',4),('TIPO_ATTIVITA','Valutazione',5),('TIPO_ATTIVITA','Nota interna',6),
 ('ESITO','Da fare',0),('ESITO','Fatto',1),('ESITO','Annullato',2),('ASCENSORE','Sì',0),('ASCENSORE','No',1),
 ('BOX_POSTO_AUTO','Nessuno',0),('BOX_POSTO_AUTO','Posto auto scoperto',1),('BOX_POSTO_AUTO','Posto auto coperto',2),('BOX_POSTO_AUTO','Box singolo',3),('BOX_POSTO_AUTO','Box doppio',4),
 ('CLASSE_ENERGETICA','A4',0),('CLASSE_ENERGETICA','A3',1),('CLASSE_ENERGETICA','A2',2),('CLASSE_ENERGETICA','A1',3),('CLASSE_ENERGETICA','A',4),('CLASSE_ENERGETICA','B',5),('CLASSE_ENERGETICA','C',6),('CLASSE_ENERGETICA','D',7),('CLASSE_ENERGETICA','E',8),('CLASSE_ENERGETICA','F',9),('CLASSE_ENERGETICA','G',10);
// Costanti di dominio condivise con la versione PHP (models.php, clienti.php).
export const CATEGORIE_OPZIONI: Record<string, string> = {
    STATO: 'Stato', TIPOLOGIA: 'Tipologia', CONTRATTO: 'Contratto', DOCUMENTI: 'Documenti', PRIORITA: 'Priorità',
    TIPO_SCADENZA: 'Tipo scadenza', TIPO_ATTIVITA: 'Tipo attività', ESITO: 'Esito', ASCENSORE: 'Ascensore',
    BOX_POSTO_AUTO: 'Box / Posto auto', CLASSE_ENERGETICA: 'Classe energetica',
};

// Campo stato documento dell'immobile => categoria documento che lo completa.
export const DOCUMENT_STATUS_FIELDS: Record<string, string> = {
    ape: 'APE', planimetria: 'PLANIMETRIE', atto_provenienza: 'DOCUMENTI PROPRIETA', incarico_firmato: 'INCARICO',
    visura_catastale: 'VISURE E CATASTO', conformita_urbanistica: 'CONFORMITA URBANISTICA',
};

export const DOCUMENT_STATUS_LABELS: Record<string, string> = {
    ape: 'APE', planimetria: 'Planimetria', atto_provenienza: 'Atto di provenienza', incarico_firmato: 'Incarico firmato',
    visura_catastale: 'Visura catastale', conformita_urbanistica: 'Conformità urbanistica',
};

// Suffisso nel nome file => categoria documento.
export const CATEGORIE_PER_SUFFIX: Record<string, string> = {
    APE: 'APE', PLANIMETRIA: 'PLANIMETRIE', ATTO_PROVENIENZA: 'DOCUMENTI PROPRIETA', INCARICO_FIRMATO: 'INCARICO',
    VISURA_CATASTALE: 'VISURE E CATASTO', CONFORMITA_URBANISTICA: 'CONFORMITA URBANISTICA',
};

export const COLORI_STATO_IMMOBILE: Record<string, string> = {
    'In vendita': 'success', 'In trattativa': 'warning', 'In acquisizione': 'gray', Sospeso: 'danger', Venduto: 'primary', Ritirato: 'gray',
};
export const COLORI_PRIORITA: Record<string, string> = { Alta: 'danger', Media: 'warning', Bassa: 'gray' };
export const COLORI_ESITO: Record<string, string> = { Fatto: 'success', 'Da fare': 'warning', Annullato: 'gray' };
export const TIPI_CLIENTE = ['Persona', 'Azienda'];

export const constants = {
    CATEGORIE_OPZIONI, DOCUMENT_STATUS_FIELDS, DOCUMENT_STATUS_LABELS, CATEGORIE_PER_SUFFIX, COLORI_STATO_IMMOBILE, COLORI_PRIORITA, COLORI_ESITO, TIPI_CLIENTE,
};

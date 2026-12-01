export function mysqlTestConfig(env) {
    if (env.MYSQL_TEST_CONFIRM !== 'EMPTY_DISPOSABLE_DATABASE') throw new Error('Imposta MYSQL_TEST_CONFIRM=EMPTY_DISPOSABLE_DATABASE solo per un database di test vuoto e sacrificabile.');
    if (env.NODE_ENV === 'production') throw new Error('Il collaudo MySQL non puo essere eseguito in produzione.');
    const database = env.MYSQL_TEST_DB;
    if (!database || !/^[a-zA-Z0-9_]{1,64}$/.test(database)) throw new Error('MYSQL_TEST_DB non valido.');
    if (env.MYSQL_TEST_EXPECTED_DB !== database) throw new Error('MYSQL_TEST_EXPECTED_DB deve confermare esattamente il nome del database di test.');
    if (database === env.DB_NAME) throw new Error('Il database di test deve essere diverso da DB_NAME.');
    if (!env.MYSQL_TEST_HOST || !env.MYSQL_TEST_USER || env.MYSQL_TEST_PASSWORD === undefined) throw new Error('Configura MYSQL_TEST_HOST, MYSQL_TEST_USER e MYSQL_TEST_PASSWORD.');
    const port = Number(env.MYSQL_TEST_PORT || 3306);
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('MYSQL_TEST_PORT non valida.');
    return { host: env.MYSQL_TEST_HOST, port, user: env.MYSQL_TEST_USER, password: env.MYSQL_TEST_PASSWORD, database };
}

export async function requireEmptyDatabase(connection, database) {
    const [selected] = await connection.query('SELECT DATABASE() AS db');
    if (selected[0]?.db !== database) throw new Error('Database selezionato diverso da MYSQL_TEST_DB.');
    const [objects] = await connection.query('SHOW FULL TABLES');
    if (objects.length) throw new Error('Il database di test non e vuoto: nessuna modifica eseguita.');
}
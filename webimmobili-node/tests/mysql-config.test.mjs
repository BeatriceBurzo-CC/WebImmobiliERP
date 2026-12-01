import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mysqlTestConfig, requireEmptyDatabase } from './mysql-fixture.mjs';

test('il collaudo MySQL richiede conferma esplicita e un database vuoto dedicato', async () => {
    const valid = { MYSQL_TEST_CONFIRM: 'EMPTY_DISPOSABLE_DATABASE', MYSQL_TEST_DB: 'dbabc123xyz', MYSQL_TEST_EXPECTED_DB: 'dbabc123xyz', MYSQL_TEST_HOST: 'localhost', MYSQL_TEST_USER: 'test', MYSQL_TEST_PASSWORD: '' };
    assert.throws(() => mysqlTestConfig({ ...valid, MYSQL_TEST_CONFIRM: '' }), /MYSQL_TEST_CONFIRM/);
    assert.throws(() => mysqlTestConfig({ ...valid, MYSQL_TEST_EXPECTED_DB: 'altro_database' }), /MYSQL_TEST_EXPECTED_DB/);
    assert.throws(() => mysqlTestConfig({ ...valid, MYSQL_TEST_DB: 'database non valido' }), /MYSQL_TEST_DB/);
    assert.throws(() => mysqlTestConfig({ ...valid, DB_NAME: valid.MYSQL_TEST_DB }), /diverso da DB_NAME/);
    assert.throws(() => mysqlTestConfig({ ...valid, NODE_ENV: 'production' }), /produzione/);
    assert.equal(mysqlTestConfig(valid).database, 'dbabc123xyz');
    const connection = { async query(sql) { return sql.startsWith('SELECT') ? [[{ db: valid.MYSQL_TEST_DB }]] : [[{ table: 'users' }]]; } };
    await assert.rejects(requireEmptyDatabase(connection, valid.MYSQL_TEST_DB), /non e vuoto/);
});
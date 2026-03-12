import type { Knex } from 'knex';
import path from 'path';

const filename = (() => {
  if (process.env.NODE_ENV === 'test') {
    const workerId = process.env.VITEST_WORKER_ID || process.env.TEST_WORKER_ID || '1';
    return `test-${workerId}.db`;
  }
  if (process.env.NODE_ENV === 'e2e_test') {
    return 'e2e-test.db';
  }
  return 'data.db';
})();
const config: Knex.Config = {
  client: 'better-sqlite3',
  connection: {
    filename: path.join(__dirname, `../../${filename}`),
  },
  useNullAsDefault: true,
  migrations: {
    directory: path.join(__dirname, 'migrations'),
    extension: 'ts',
  },
  seeds: {
    directory: path.join(__dirname, 'seeds'),
    extension: 'ts',
  },
};

export default config;

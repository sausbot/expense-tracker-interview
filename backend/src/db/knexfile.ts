import type { Knex } from 'knex';
import path from 'path';

const dbPath = (name: string) => path.join(__dirname, '../../', name);
const getFilename = () => {
  if (process.env.NODE_ENV === 'test') return ':memory:';
  if (process.env.NODE_ENV === 'e2e_test') return dbPath('e2e-test.db');
  return dbPath('data.db');
};

const config: Knex.Config = {
  client: 'better-sqlite3',
  connection: { filename: getFilename() },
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

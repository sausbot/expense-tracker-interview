import { promises as fs } from 'fs';
import path from 'path';

/**
 * Playwright global teardown: deletes the e2e database after all tests finish.
 */
async function globalTeardown() {
  const dbPath = path.resolve(process.cwd(), '../backend/e2e-test.db');
  try {
    await fs.unlink(dbPath);
    console.log(`Deleted test database at: ${dbPath}`);
  } catch (error: any) {
    if (error.code === 'ENOENT') {
      console.log('No existing test database to delete.');
      return;
    }
    console.error(`Failed to delete E2E database: ${error.message}`);
  }
}

export default globalTeardown;

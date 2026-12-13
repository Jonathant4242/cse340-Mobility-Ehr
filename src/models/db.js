import { Pool } from 'pg';

const db = new Pool({
  connectionString: process.env.DB_URL,
});

export const inTransaction = async (save) => {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const result = await save(client);
    // A rejected change still needs a rollback even when no query failed.
    const rejected = result === false || result === null;
    await client.query(rejected ? 'ROLLBACK' : 'COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

export default db;

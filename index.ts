import { Client } from 'pg';

const DATABASE_URL =
  process.env.DATABASE_URL ||
  'postgres://asadmin:thisis%40test12@localhost:6432/pg_admin';

const COLUMNS = ['first_name', 'last_name', 'email', 'phone', 'ip'];

async function main() {
  const arg = process.argv[2];
  const db = new Client({ connectionString: DATABASE_URL });
  await db.connect();

  if (arg === '--drop') {
    const { rows } = await db.query<{ indexname: string }>(
      `SELECT indexname FROM pg_indexes
       WHERE tablename = 'users' AND indexname NOT LIKE '%_pkey'`
    );
    if (!rows.length) console.log('no indexes to drop');
    for (const { indexname } of rows) {
      await db.query(`DROP INDEX ${indexname}`);
      console.log(`dropped ${indexname}`);
    }
  } else {
    if (!COLUMNS.includes(arg)) {
      console.error(`usage: tsx index.ts <${COLUMNS.join('|')}> | --drop`);
      process.exit(1);
    }
    const started = Date.now();
    await db.query('CREATE EXTENSION IF NOT EXISTS pg_trgm');
    await db.query(
      `CREATE INDEX IF NOT EXISTS users_${arg}_trgm ON users USING gin (${arg} gin_trgm_ops)`
    );
    await db.query('ANALYZE users');
    console.log(`indexed ${arg} in ${((Date.now() - started) / 1000).toFixed(1)}s`);
  }

  const { rows } = await db.query(
    `SELECT indexname, pg_size_pretty(pg_relation_size(indexname::regclass)) AS size
     FROM pg_indexes WHERE tablename = 'users' ORDER BY indexname`
  );
  console.table(rows);
  await db.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

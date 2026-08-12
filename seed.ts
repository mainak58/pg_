import { Client } from 'pg';

// password thisis@test12 -> @ must be %40 in a URL
const DATABASE_URL =
  process.env.DATABASE_URL ||
  'postgres://asadmin:thisis%40test12@localhost:6432/pg_admin';

const TOTAL = Number(process.env.ROWS || 10000000); // 10 million
const BATCH = 5000;

const DOMAINS = ['gmail', 'yahoo', 'outlook', 'hotmail', 'proton', 'zoho'];
const TLDS = ['com', 'net', 'org', 'io', 'co', 'in'];

const rand = (n: number) => Math.floor(Math.random() * n);
const pick = <T>(a: T[]): T => a[rand(a.length)];

function word(len: number) {
  let s = '';
  for (let i = 0; i < len; i++) s += String.fromCharCode(97 + rand(26));
  return s;
}

function digits(len: number) {
  let s = String(1 + rand(9)); // no leading zero
  for (let i = 1; i < len; i++) s += rand(10);
  return s;
}

function row(): string[] {
  const f = word(5);
  const l = word(5);
  return [
    f[0].toUpperCase() + f.slice(1),
    l[0].toUpperCase() + l.slice(1),
    `${f}.${l}@${pick(DOMAINS)}.${pick(TLDS)}`,
    digits(8 + rand(5)), // 8..12 digits
    `${rand(256)}.${rand(256)}.${rand(256)}.${rand(256)}`,
  ];
}

function progress(done: number, started: number) {
  const pct = done / TOTAL;
  const secs = (Date.now() - started) / 1000;
  const rate = done / secs;
  const eta = Math.round((TOTAL - done) / rate);
  const width = 30;
  const bar = '█'.repeat(Math.round(pct * width)).padEnd(width, '░');
  process.stdout.write(
    `\r${bar} ${(pct * 100).toFixed(1).padStart(5)}%  ` +
      `${done.toLocaleString()}/${TOTAL.toLocaleString()}  ` +
      `${Math.round(rate).toLocaleString()} rows/s  ETA ${eta}s   `,
  );
}

async function main() {
  const db = new Client({ connectionString: DATABASE_URL });
  await db.connect();

  await db.query(`
    CREATE TABLE IF NOT EXISTS users (
      id         bigserial PRIMARY KEY,
      first_name text NOT NULL,
      last_name  text NOT NULL,
      email      text NOT NULL,
      phone      text,
      ip         text
    )
  `);

  const started = Date.now();
  for (let start = 0; start < TOTAL; start += BATCH) {
    const n = Math.min(BATCH, TOTAL - start);
    const values: string[] = [];
    const params: string[] = [];
    for (let i = 0; i < n; i++) {
      const p = i * 5;
      values.push(`($${p + 1},$${p + 2},$${p + 3},$${p + 4},$${p + 5})`);
      params.push(...row());
    }
    await db.query(
      `INSERT INTO users (first_name, last_name, email, phone, ip) VALUES ${values.join(',')}`,
      params,
    );
    progress(start + n, started);
  }

  console.log(`\ndone in ${((Date.now() - started) / 1000).toFixed(1)}s`);
  await db.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

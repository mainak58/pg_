import express, { Request, Response, NextFunction } from 'express';
import { Pool } from 'pg';

const DATABASE_URL =
  process.env.DATABASE_URL ||
  'postgres://asadmin:thisis%40test12@localhost:6432/pg_admin';

const db = new Pool({ connectionString: DATABASE_URL });
const app = express();

// no ETag -> no conditional requests -> no 304s
app.disable('etag');
app.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

// GET /users                        -> all (paginated)
// GET /users?email=foo              -> search by email
// GET /users?phone=1234             -> search by phone
// /users/search takes the same query params
app.get(['/users', '/users/search'], async (req: Request, res: Response, next: NextFunction) => {
  try {
    const email = req.query.email as string | undefined;
    const phone = req.query.phone as string | undefined;
    const limit = Math.min(Number(req.query.limit) || 100, 1000);
    const offset = Number(req.query.offset) || 0;

    const column = email ? 'email' : phone ? 'phone' : null;
    const where = column ? `WHERE ${column} LIKE $3` : '';
    const params: (string | number)[] = [limit, offset];
    if (column) params.push(`%${email || phone}%`);

    const { rows } = await db.query(
      `SELECT * FROM users ${where} ORDER BY id LIMIT $1 OFFSET $2`,
      params
    );
    res.json({ searchedBy: column, limit, offset, count: rows.length, rows });
  } catch (e) {
    next(e);
  }
});

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  res.status(500).json({ error: err.message });
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`http://localhost:${port}/users`));

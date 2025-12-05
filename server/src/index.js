import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import pkg from 'pg';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '..', '.env') });

const { Pool } = pkg;
const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) { console.error('DATABASE_URL is not set in server/.env'); process.exit(1); }

const app = express();
app.use(cors({ origin: (process.env.CORS_ORIGIN || 'http://localhost:5173').split(',') }));
app.use(express.json());


const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  statement_timeout: 2000, 
  query_timeout: 2000,     
});

app.get('/health', (req, res) => res.json({ ok: true }));

// Plaintext login: verify (username,password); update last_login
app.post('/auth/login', async (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) return res.status(400).json({ error: 'username and password are required' });
  try {
    const q = {
      name: 'login_by_username_and_password',
      text: 'SELECT id, username, last_login FROM users WHERE username = $1 AND password = $2 LIMIT 1',
      values: [username, password],
    };
    const result = await pool.query(q);
    if (result.rows.length === 0) return res.status(401).json({ error: 'Invalid credentials' });
    const user = result.rows[0];
    const upd = await pool.query('UPDATE users SET last_login = now() WHERE id = $1 RETURNING last_login', [user.id]);
    return res.json({ ok: true, username: user.username, last_login: upd.rows[0].last_login });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: 'Server error' });
  }
});

const hasCtlOrNull = s => /[\u0000-\u001F\u007F]/.test(s);
const escapeLike = s => String(s).replace(/[\\%_]/g, m => '\\' + m);
const cut = (s, n) => String(s ?? '').trim().slice(0, n);

// Music search by title (optional ?title=)
app.get('/api/music', async (req, res) => {
  try {
    const raw = cut(req.query.title, 100);
    if (!raw || hasCtlOrNull(raw)) return res.status(400).json({ error: 'Invalid title' });
    const term = escapeLike(raw); // ak nechceš, aby % a _ boli wildcards, použi ESCAPE nižšie

    const q = {
      name: 'music_search_title_ilike',
      // ak chceš wildcards: ILIKE $1
      // ak chceš doslovné porovnanie: ILIKE $1 ESCAPE '\'
      text: "SELECT id, title, length_seconds, author, album \
             FROM music \
             WHERE title ILIKE $1 ESCAPE '\\' \
             ORDER BY title \
             LIMIT 100",
      values: [`%${term}%`],
    };
    const { rows } = await pool.query(q);
    res.json({ results: rows });
  } catch {
    res.status(500).json({ error: 'Server error' });
  }
});

const port = Number(process.env.PORT || 4000);
app.listen(port, () => {
  console.log(`API running at http://localhost:${port}`);
});

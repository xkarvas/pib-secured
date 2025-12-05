import React, { useState } from 'react';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';

// limits
const MAX_USER = 32;
const MAX_PASS = 128;
const MAX_Q = 20;

// validators
const USER_RE = /^[A-Za-z0-9_.-]{3,32}$/;            
const PASS_OK = s => typeof s === 'string' && s.length >= 8 && s.length <= MAX_PASS;
const hasCtlOrNull = s => /[\u0000-\u001F\u007F]/.test(s);

// normalize query for search
const normalizeQ = s => String(s).replace(/\s+/g, ' ').trim().slice(0, MAX_Q);

function fmtTime(s) {
  if (s == null) return '';
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export default function App() {
  const [username, setUsername] = useState('test');
  const [password, setPassword] = useState('password123');
  const [loggedIn, setLoggedIn] = useState(false);
  const [lastLogin, setLastLogin] = useState('');
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [error, setError] = useState('');

  async function login(e) {
    e.preventDefault();
    setError('');

    const u = String(username).trim().slice(0, MAX_USER);
    const p = String(password).slice(0, MAX_PASS);

    if (!USER_RE.test(u)) { setError('Username invalid.'); return; }
    if (!PASS_OK(p)) { setError('Password invalid.'); return; }
    if (hasCtlOrNull(u) || hasCtlOrNull(p)) { setError('Control characters not allowed.'); return; }

    try {
      const res = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: u, password: p })
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || 'Login failed'); return; }
      setLoggedIn(true);
      setLastLogin(data.last_login || '');
    } catch {
      setError('Network error');
    }
  }

  async function search(e) {
    e.preventDefault();
    setError('');

    const qn = normalizeQ(q);
    if (!qn) { setError('Enter a title.'); return; }
    if (hasCtlOrNull(qn)) { setError('Control characters not allowed.'); return; }

    try {
      const res = await fetch(`${API_URL}/api/music?title=${encodeURIComponent(qn)}`);
      const data = await res.json();
      if (!res.ok) { setError(data.error || 'Search failed'); return; }
      setResults(Array.isArray(data.results) ? data.results : data);
    } catch {
      setError('Network error');
    }
  }

  if (!loggedIn) {
    return (
      <div style={styles.container}>
        <h1>Login</h1>
        <form onSubmit={login} style={styles.card} noValidate>
          <input
            style={styles.input}
            placeholder="Username"
            value={username}
            onChange={e => setUsername(e.target.value.slice(0, MAX_USER))}
            inputMode="text"
            autoComplete="username"
            aria-label="Username"
          />
          <input
            style={styles.input}
            type="password"
            placeholder="Password"
            value={password}
            onChange={e => setPassword(e.target.value.slice(0, MAX_PASS))}
            autoComplete="current-password"
            aria-label="Password"
          />
          <button style={styles.button} type="submit">Sign in</button>
          {error && <p style={styles.error}>{error}</p>}
        </form>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <div style={{ display:'flex', justifyContent:'space-between', width:'100%', maxWidth:480 }}>
        <h1>Music Search</h1>
        <div style={{color:'#555', fontSize:12}}>Last login: {String(lastLogin || '')}</div>
      </div>

      <form onSubmit={search} style={styles.card} noValidate>
        <input
          style={styles.input}
          placeholder="Search by title..."
          value={q}
          onChange={e => setQ(e.target.value.slice(0, MAX_Q))}
          aria-label="Search query"
        />
        <button style={styles.button} type="submit">Search</button>
      </form>

      {error && <p style={styles.error}>{error}</p>}

      <ul style={styles.list}>
        {results.map((r, i) => {
          // React escapes by default. Avoid innerHTML anywhere.
          const entries = Object.entries(r).filter(([k, v]) => k !== 'id' && v != null && v !== '');
          const title = entries[0]?.[1] ?? '—';
          const seconds = entries.find(([k, v]) => /length|duration|sec/i.test(k) && typeof v === 'number')?.[1];
          const restValues = entries.map(([, v]) => v).filter((v, idx) => idx !== 0 && v !== seconds).map(String);
          const subtitle = [seconds != null ? fmtTime(seconds) : null, ...restValues].filter(Boolean).slice(0, 3).join(' • ');
          const key = r._src && r.id != null ? `${r._src}-${r.id}` : (r.id != null ? `id-${r.id}-${i}` : `idx-${i}`);
          return (
            <li key={key} style={styles.listItem}>
              <div style={{ fontWeight: 600 }}>{String(title)}</div>
              <div style={{ fontSize: 12 }}>{subtitle || '—'}</div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const styles = {
  container: {
    minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center',
    justifyContent: 'flex-start', padding: '40px 16px',
    fontFamily: 'system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial'
  },
  card: { width: '100%', maxWidth: 480, display: 'flex', gap: 8, flexDirection: 'column', padding: 16, border: '1px solid #ddd', borderRadius: 12 },
  input: { padding: '10px 12px', border: '1px solid #ccc', borderRadius: 8, fontSize: 16 },
  button: { padding: '10px 12px', border: '1px solid #111', borderRadius: 8, background: '#111', color: '#fff', cursor: 'pointer', fontSize: 16 },
  list: { width: '100%', maxWidth: 480, listStyle: 'none', padding: 0, marginTop: 16 },
  listItem: { padding: '10px 12px', borderBottom: '1px solid #eee' },
  error: { color: '#b00020' },
  hint: { color: '#555', fontSize: 12 }
};
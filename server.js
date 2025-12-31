// Simple Express backend for Crazy Pong — stores users & progress in SQLite
const express = require('express');
const path = require('path');
const cors = require('cors');
const bodyParser = require('body-parser');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const morgan = require('morgan');

const JWT_SECRET = process.env.CP_JWT_SECRET || 'dev-secret-change-me';
const DB_FILE = process.env.CP_DB_FILE || './cp_data.sqlite';

const app = express();
app.use(cors());
app.use(bodyParser.json());
app.use(morgan('dev'));

// Serve the frontend from the same origin (avoid file:// + CORS confusion)
app.use(express.static(__dirname, { index: 'index.html' }));

const db = new sqlite3.Database(DB_FILE);

db.serialize(() => {
  db.run(
    `CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE,
      password TEXT,
      bestScore INTEGER DEFAULT 0,
      maxLevel INTEGER DEFAULT 1,
      coins INTEGER DEFAULT 0,
      createdAt TEXT
    )`
  );
});

function authMiddleware(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return res.status(401).json({ error: 'Missing token' });
  const token = auth.slice(7);
  try {
    const data = jwt.verify(token, JWT_SECRET);
    req.user = data;
    next();
  } catch (e) {
    return res.status(401).json({ error: 'Invalid token' });
  }
}

app.post('/api/signup', (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) return res.status(400).json({ error: 'username & password required' });
  const hash = bcrypt.hashSync(password, 10);
  const now = new Date().toISOString();
  const stmt = db.prepare('INSERT INTO users (username,password,createdAt) VALUES (?,?,?)');
  stmt.run(username, hash, now, function (err) {
    if (err) return res.status(400).json({ error: 'username_taken' });
    const id = this.lastID;
    const token = jwt.sign({ id, username }, JWT_SECRET, { expiresIn: '30d' });
    res.json({ token });
  });
});

app.post('/api/login', (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) return res.status(400).json({ error: 'username & password required' });
  db.get('SELECT * FROM users WHERE username = ?', [username], (err, row) => {
    if (err || !row) return res.status(400).json({ error: 'invalid_credentials' });
    if (!bcrypt.compareSync(password, row.password)) return res.status(400).json({ error: 'invalid_credentials' });
    const token = jwt.sign({ id: row.id, username: row.username }, JWT_SECRET, { expiresIn: '30d' });
    res.json({ token });
  });
});

app.get('/api/profile', authMiddleware, (req, res) => {
  db.get('SELECT id,username,bestScore,maxLevel,coins,createdAt FROM users WHERE id = ?', [req.user.id], (err, row) => {
    if (err || !row) return res.status(404).json({ error: 'not_found' });
    res.json(row);
  });
});

app.post('/api/profile', authMiddleware, (req, res) => {
  const data = req.body || {};
  const updates = [];
  const params = [];
  if (typeof data.bestScore === 'number') {
    updates.push('bestScore = max(bestScore, ?)');
    params.push(data.bestScore);
  }
  if (typeof data.maxLevel === 'number') {
    updates.push('maxLevel = max(maxLevel, ?)');
    params.push(Math.max(1, data.maxLevel));
  }
  if (typeof data.coins === 'number') {
    updates.push('coins = ?');
    params.push(data.coins);
  }
  if (updates.length === 0) return res.json({ ok: true });
  const sql = `UPDATE users SET ${updates.join(', ')} WHERE id = ?`;
  params.push(req.user.id);
  db.run(sql, params, function (err) {
    if (err) return res.status(500).json({ error: 'db_error' });
    db.get('SELECT id,username,bestScore,maxLevel,coins,createdAt FROM users WHERE id = ?', [req.user.id], (e, row) => {
      if (e || !row) return res.status(500).json({ error: 'db_error' });
      res.json(row);
    });
  });
});

app.get('/api/levels', (req, res) => {
  // Return level metadata: id, difficulty (1..5), description. Difficulty increases with level.
  const levels = [];
  for (let i = 1; i <= 50; i++) {
    const difficulty = 1 + Math.floor((i - 1) / 10); // 1..5
    levels.push({ id: i, difficulty, description: `Level ${i} — difficulty ${difficulty}` });
  }
  res.json({ levels });
});

app.get('/api/leaderboard', (req, res) => {
  db.all('SELECT username,bestScore FROM users ORDER BY bestScore DESC LIMIT 20', [], (err, rows) => {
    if (err) return res.status(500).json({ error: 'db_error' });
    res.json({ leaderboard: rows });
  });
});

app.get('/health', (req, res) => {
  res.json({ ok: true });
});

const PORT = process.env.PORT || 3000;
const server = app.listen(PORT, () => console.log(`Crazy Pong listening on http://localhost:${PORT}`));
server.on('error', (err) => {
  if (err && err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use. Close the other app or start with a different port (PowerShell: $env:PORT=3001; npm start).`);
    process.exit(1);
  }
  console.error(err);
  process.exit(1);
});

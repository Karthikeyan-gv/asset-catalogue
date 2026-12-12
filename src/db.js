const sqlite3 = require('sqlite3').verbose();

const DB_PATH = process.env.VERCEL ? '/tmp/assets.db' : './assets.db';

const db = new sqlite3.Database(DB_PATH, (err) => {
  if (err) console.log('DB error:', err.message);
  else console.log('DB connected:', DB_PATH);
});

db.run(`CREATE TABLE IF NOT EXISTS assets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  description TEXT,
  tags TEXT NOT NULL,
  file_type TEXT DEFAULT 'image',
  size_kb INTEGER DEFAULT 0,
  url TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
)`);

module.exports = db;

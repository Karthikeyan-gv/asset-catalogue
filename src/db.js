const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = process.env.DATABASE_URL || path.join(__dirname, '../assets.db');

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) console.error('DB error:', err.message);
  else console.log('DB connected:', dbPath);
});

db.serialize(() => {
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
});

module.exports = db;
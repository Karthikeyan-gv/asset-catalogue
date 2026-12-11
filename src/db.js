const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./assets.db', (err) => {
  if (err) console.log('DB error:', err.message);
  else console.log('DB connected');
});

db.run(`CREATE TABLE IF NOT EXISTS assets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  description TEXT,
  tags TEXT NOT NULL,
  file_type TEXT DEFAULT 'image',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
)`);

module.exports = db;
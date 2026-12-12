const express = require('express');
const router = express.Router();
const db = require('../db');

function getAsync(sql, params=[]) {
  return new Promise((res, rej) => db.get(sql, params, (e, row) => e ? rej(e) : res(row)));
}
function allAsync(sql, params=[]) {
  return new Promise((res, rej) => db.all(sql, params, (e, rows) => e ? rej(e) : res(rows)));
}
function runAsync(sql, params=[]) {
  return new Promise((res, rej) => db.run(sql, params, function(e) { e ? rej(e) : res(this); }));
}

router.post('/', async (req, res) => {
  try {
    const { name, description, tags, file_type, size_kb, url } = req.body;
    if (!name || String(name).trim().length < 2) {
      return res.status(400).json({ error: 'name min 2 chars', code: 'VALIDATION_ERROR' });
    }
    if (!tags || !Array.isArray(tags) || tags.length === 0) {
      return res.status(400).json({ error: 'tags array required', code: 'VALIDATION_ERROR' });
    }
    const cleaned = [...new Set(tags.map(t => String(t).trim().toLowerCase()).filter(t => t.length >= 2))];
    if (cleaned.length === 0) {
      return res.status(400).json({ error: 'each tag min 2 chars', code: 'VALIDATION_ERROR' });
    }
    const result = await runAsync(
      `INSERT INTO assets (name, description, tags, file_type, size_kb, url) VALUES (?,?,?,?,?,?)`,
      [name.trim(), description || '', cleaned.join(','), file_type || 'image', size_kb || 0, url || null]
    );
    const row = await getAsync(`SELECT * FROM assets WHERE id = ?`, [result.lastID]);
    row.tags = row.tags.split(',').filter(Boolean);
    res.status(201).json(row);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Internal error', code: 'SERVER_ERROR' });
  }
});

router.get('/', async (req, res) => {
  try {
    const { tags, page='1', limit='10' } = req.query;
    let pageNum = parseInt(page) || 1;
    let limitNum = Math.min(parseInt(limit) || 10, 100);
    if (pageNum < 1) pageNum = 1;
    let where = [];
    let params = [];
    if (tags) {
      const list = tags.split(',').map(t => t.trim().toLowerCase()).filter(Boolean);
      if (list.length) {
        where.push(`(${list.map(() => `tags LIKE ?`).join(' OR ')})`);
        list.forEach(t => params.push(`%${t}%`));
      }
    }
    const whereSQL = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const countRow = await getAsync(`SELECT COUNT(*) as total FROM assets ${whereSQL}`, params);
    const total = countRow ? countRow.total : 0;
    const total_pages = total === 0 ? 1 : Math.ceil(total / limitNum);
    if (pageNum > total_pages) {
      return res.status(400).json({ error: `Page ${pageNum} exceeds total_pages ${total_pages}`, code: 'PAGINATION_ERROR' });
    }
    const offset = (pageNum - 1) * limitNum;
    const rows = await allAsync(
      `SELECT * FROM assets ${whereSQL} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [...params, limitNum, offset]
    );
    const data = rows.map(r => ({ ...r, tags: r.tags ? r.tags.split(',').filter(Boolean) : [] }));
    res.json({ data, total, page: pageNum, limit: limitNum, total_pages, has_next: pageNum < total_pages, has_prev: pageNum > 1 });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Failed to fetch', code: 'SERVER_ERROR' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const row = await getAsync(`SELECT * FROM assets WHERE id = ?`, [req.params.id]);
    if (!row) return res.status(404).json({ error: 'Asset not found', code: 'NOT_FOUND' });
    row.tags = row.tags.split(',').filter(Boolean);
    res.json(row);
  } catch (e) {
    res.status(500).json({ error: 'Internal error', code: 'SERVER_ERROR' });
  }
});

router.post('/seed', async (req, res) => {
  try {
    const countRow = await getAsync(`SELECT COUNT(*) as total FROM assets`);
    if (countRow.total > 0) return res.json({ message: 'Already seeded - repeated request handled', count: countRow.total });
    const samples = [
      ['Homepage Hero','Main banner','design,banner,homepage','image',1200],
      ['Promo Video','Demo','video,demo,marketing','video',45000],
      ['Icon Set','UI icons','design,icons,ui','image',300],
      ['Brand Guidelines','PDF','doc,brand,design','doc',2500],
      ['Blog Cover','Template','design,template,blog','image',800],
      ['Onboarding Video','Onboarding','video,onboarding,ui','video',30000],
      ['Social Banner','Insta story','design,social,marketing','image',600],
      ['Analytics Report','Fictional data','doc,report,analytics','doc',1200],
      ['Landing Mock','Mockup','design,landing,wireframe','image',2000],
      ['Tutorial Audio','Audio','audio,tutorial,education','audio',5000],
      ['Ecommerce Banner','Sale','design,banner,ecommerce','image',900],
      ['Pitch Deck','Investor','doc,pitch,marketing','doc',3500],
    ];
    for (let s of samples) {
      await runAsync(`INSERT INTO assets (name,description,tags,file_type,size_kb) VALUES (?,?,?,?,?)`, s);
    }
    res.json({ message: 'Seeded 12 assets', count: 12 });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Seed failed', code: 'SERVER_ERROR' });
  }
});

module.exports = router;
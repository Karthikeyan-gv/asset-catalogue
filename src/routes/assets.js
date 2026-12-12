const express = require('express');
const router = express.Router();
const db = require('../db');

// promisify sqlite for async/await
function allAsync(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => err ? reject(err) : resolve(rows));
  });
}
function getAsync(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => err ? reject(err) : resolve(row));
  });
}
function runAsync(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) { err ? reject(err) : resolve(this); });
  });
}

// POST /assets - create asset - Valid request check
router.post('/', async (req, res) => {
  try {
    const { name, description, tags, file_type, size_kb, url } = req.body;

    // Request/response schemas + validation - mandatory
    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      return res.status(400).json({ error: 'name must be at least 2 chars', code: 'VALIDATION_ERROR' });
    }
    if (!tags || !Array.isArray(tags) || tags.length === 0) {
      return res.status(400).json({ error: 'tags array required, e.g. ["design","video"]', code: 'VALIDATION_ERROR' });
    }

    // Business rule: each tag >=2 chars, lowercase, deduped
    const cleanedTags = [...new Set(tags.map(t => String(t).trim().toLowerCase()).filter(t => t.length >= 2))];
    if (cleanedTags.length === 0) {
      return res.status(400).json({ error: 'at least one valid tag >=2 chars needed', code: 'VALIDATION_ERROR' });
    }

    const tagsString = cleanedTags.join(',');

    const result = await runAsync(
      `INSERT INTO assets (name, description, tags, file_type, size_kb, url) VALUES (?,?,?,?,?,?)`,
      [name.trim(), description || null, tagsString, file_type || 'image', size_kb || 0, url || null]
    );

    const newAsset = await getAsync(`SELECT * FROM assets WHERE id = ?`, [result.lastID]);
    newAsset.tags = newAsset.tags.split(',').filter(Boolean);

    // Valid request returns documented result - 201
    res.status(201).json(newAsset);
  } catch (e) {
    // Consistent error format - mandatory
    res.status(500).json({ error: 'Internal server error', details: e.message, code: 'SERVER_ERROR' });
  }
});

// GET /assets - Search tags and paginate - Main task
router.get('/', async (req, res) => {
  try {
    const { tags, q, page = '1', limit = '10', sort_by = 'created_at', order = 'desc' } = req.query;

    let pageNum = parseInt(page);
    let limitNum = parseInt(limit);
    if (isNaN(pageNum) || pageNum < 1) pageNum = 1;
    if (isNaN(limitNum) || limitNum < 1 || limitNum > 100) limitNum = 10;

    let whereClauses = [];
    let params = [];

    // Search tags - mandatory requirement - ANY match
    if (tags) {
      const tagList = tags.split(',').map(t => t.trim().toLowerCase()).filter(Boolean);
      if (tagList.length > 0) {
        const tagConditions = tagList.map(() => `tags LIKE ?`).join(' OR ');
        whereClauses.push(`(${tagConditions})`);
        tagList.forEach(t => params.push(`%${t}%`));
      }
    }

    if (q) {
      whereClauses.push(`(name LIKE ? OR description LIKE ?)`);
      params.push(`%${q}%`, `%${q}%`);
    }

    const whereSQL = whereClauses.length ? `WHERE ${whereClauses.join(' AND ')}` : '';

    // Get total for pagination - persistence where needed
    const countRow = await getAsync(`SELECT COUNT(*) as total FROM assets ${whereSQL}`, params);
    const total = countRow.total;
    const total_pages = total === 0 ? 1 : Math.ceil(total / limitNum);

    // Invalid request returns controlled error - mandatory
    if (pageNum > total_pages && total > 0) {
      return res.status(400).json({ error: `Page ${pageNum} exceeds total_pages ${total_pages}`, code: 'PAGINATION_ERROR' });
    }

    const offset = (pageNum - 1) * limitNum;
    const allowedSort = ['created_at', 'name', 'size_kb'];
    const sortCol = allowedSort.includes(sort_by) ? sort_by : 'created_at';
    const sortOrder = order === 'asc' ? 'ASC' : 'DESC';

    // Repeated requests behave as documented - same query same result
    const rows = await allAsync(
      `SELECT * FROM assets ${whereSQL} ORDER BY ${sortCol} ${sortOrder} LIMIT ? OFFSET ?`,
      [...params, limitNum, offset]
    );

    const data = rows.map(r => ({ ...r, tags: r.tags ? r.tags.split(',').filter(Boolean) : [] }));

    res.json({
      data,
      total,
      page: pageNum,
      limit: limitNum,
      total_pages,
      has_next: pageNum < total_pages,
      has_prev: pageNum > 1
    });
  } catch (e) {
    res.status(500).json({ error: 'Failed to fetch', code: 'SERVER_ERROR' });
  }
});

// GET /assets/:id - Valid request check
router.get('/:id', async (req, res) => {
  const row = await getAsync(`SELECT * FROM assets WHERE id = ?`, [req.params.id]);
  if (!row) return res.status(404).json({ error: 'Asset not found', code: 'NOT_FOUND' });
  row.tags = row.tags.split(',').filter(Boolean);
  res.json(row);
});

// POST /seed - idempotent - Repeated requests behave same
router.post('/seed', async (req, res) => {
  const count = await getAsync(`SELECT COUNT(*) as c FROM assets`);
  if (count.c > 0) return res.json({ message: 'Already seeded - repeated request handled' });

  const samples = [
    ['Homepage Hero','Main banner','design,banner,homepage','image',1200],
    ['Product Demo Video','Demo','video,demo,marketing','video',45000],
    ['Icon Set','UI icons','design,icons,ui','image',300],
    ['Brand Guidelines','PDF','doc,brand,design','doc',2500],
    ['Blog Cover','Template','design,template,blog','image',800],
    ['Onboarding Video','User onboarding','video,onboarding,ui','video',30000],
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
  res.json({ message: 'Seeded 12 assets' });
});

module.exports = router;
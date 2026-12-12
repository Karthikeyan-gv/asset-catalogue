// BE-034 Tests - Karthikeyan G - covers all acceptance checks
const request = require('supertest');
const app = require('../src/app');
const db = require('../src/db');

beforeAll(async () => {
  await new Promise((res, rej) => db.run('DELETE FROM assets', e => e ? rej(e) : res()));
});

describe('BE-034 Asset Catalogue', () => {
  test('1. Valid - health', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
  });
  test('2. Repeated - seed twice', async () => {
    await request(app).post('/assets/seed');
    const res2 = await request(app).post('/assets/seed');
    expect(res2.body.message).toContain('Already seeded');
  });
  test('3. MAIN - Search tags and paginate', async () => {
    const res = await request(app).get('/assets?tags=design&page=1&limit=5');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('total_pages');
    expect(res.body).toHaveProperty('has_next');
  });
  test('4. Valid - POST asset', async () => {
    const res = await request(app).post('/assets').send({ name: 'Test Valid', tags: ['test'] });
    expect(res.status).toBe(201);
  });
  test('5. Invalid - empty tags', async () => {
    const res = await request(app).post('/assets').send({ name: 'ab', tags: [] });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
  });
  test('6. Boundary - page exceeds', async () => {
    const res = await request(app).get('/assets?page=999&limit=10');
    expect(res.status).toBe(400);
  });
  test('7. Business rule - lowercase deduped', async () => {
    const res = await request(app).post('/assets').send({ name: 'Rule Test', tags: ['Design','DESIGN'] });
    expect(res.status).toBe(201);
    expect(res.body.tags).toEqual(['design']);
  });
});

afterAll(async () => {
  await new Promise((resolve) => db.close(() => resolve()));
});
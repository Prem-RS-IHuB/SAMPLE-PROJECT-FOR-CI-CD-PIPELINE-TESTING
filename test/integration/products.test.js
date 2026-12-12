import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { resetInventory } from '../../src/services/inventory.js';

const app = createApp();

describe('Products API', () => {
  beforeEach(() => {
    resetInventory();
  });

  it('GET /api/products returns public product catalog with schema fields', async () => {
    const res = await request(app).get('/api/products');

    expect(res.status).toBe(200);
    expect(res.body.count).toBe(4);
    expect(res.body.products[0]).toMatchObject({
      sku: expect.any(String),
      name: expect.any(String),
      category: expect.any(String),
      unitPrice: expect.any(Number),
      currency: 'USD',
      stock: expect.any(Number),
      inStock: expect.any(Boolean),
    });
  });

  it('GET /api/products?category=accessories filters products by category', async () => {
    const res = await request(app).get('/api/products?category=accessories');

    expect(res.status).toBe(200);
    expect(res.body.count).toBe(2);
    expect(res.body.products.every((p) => p.category === 'accessories')).toBe(true);
  });

  it('GET /api/products/:sku returns a single product or 404', async () => {
    const found = await request(app).get('/api/products/SKU-LAPTOP-01');
    expect(found.status).toBe(200);
    expect(found.body.sku).toBe('SKU-LAPTOP-01');

    const missing = await request(app).get('/api/products/SKU-UNKNOWN');
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('PRODUCT_NOT_FOUND');
  });

  it('GET /api/products/inventory/summary requires authentication', async () => {
    const unauth = await request(app).get('/api/products/inventory/summary');
    expect(unauth.status).toBe(401);

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@example.com', password: 'admin123' });

    const authed = await request(app)
      .get('/api/products/inventory/summary')
      .set('Authorization', `Bearer ${login.body.token}`);

    expect(authed.status).toBe(200);
    expect(authed.body).toMatchObject({
      requestedBy: 'admin@example.com',
      totalSkus: 4,
      totalUnits: 92,
      lowStockSkus: ['SKU-LIMITED-99'],
    });
  });
});

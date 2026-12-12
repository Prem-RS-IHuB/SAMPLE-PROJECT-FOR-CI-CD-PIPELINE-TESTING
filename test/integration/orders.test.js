import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { resetInventory, getProduct } from '../../src/services/inventory.js';
import { clearOrders } from '../../src/routes/orders.js';

const app = createApp();

async function getAuthToken() {
  const res = await request(app)
    .post('/api/auth/login')
    .send({ email: 'buyer@example.com', password: 'password123' });
  return res.body.token;
}

describe('E-Commerce Checkout API', () => {
  beforeEach(() => {
    resetInventory();
    clearOrders();
  });

  it('GET /health returns service health status', async () => {
    const res = await request(app).get('/health');

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.service).toBe('ecommerce-checkout-api');
  });

  it('POST /api/orders rejects unauthenticated requests with 401', async () => {
    const res = await request(app)
      .post('/api/orders')
      .send({ items: [{ sku: 'SKU-MOUSE-02', quantity: 1 }] });

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('POST /api/orders creates a confirmed order and deducts inventory', async () => {
    const token = await getAuthToken();

    const res = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({
        customerEmail: 'buyer@example.com',
        promoCode: 'SAVE10',
        items: [
          { sku: 'SKU-LAPTOP-01', quantity: 1 },
          { sku: 'SKU-CABLE-03', quantity: 2 },
        ],
      });

    expect(res.status).toBe(201);
    expect(res.body.id).toMatch(/^ord_/);
    expect(res.body.status).toBe('confirmed');
    expect(res.body.promoCode).toBe('SAVE10');
    expect(res.body.pricing).toEqual({
      subtotal: 119.97,
      discount: 12,
      tax: 8.64,
      shipping: 0,
      total: 116.61,
    });
    expect(getProduct('SKU-LAPTOP-01').stock).toBe(14);
    expect(getProduct('SKU-CABLE-03').stock).toBe(48);
  });

  it('GET /api/orders and GET /api/orders/:id retrieve authenticated orders', async () => {
    const token = await getAuthToken();

    const created = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({
        items: [{ sku: 'SKU-MOUSE-02', quantity: 1 }],
      });

    const list = await request(app)
      .get('/api/orders')
      .set('Authorization', `Bearer ${token}`);
    expect(list.status).toBe(200);
    expect(list.body.count).toBe(1);

    const fetched = await request(app)
      .get(`/api/orders/${created.body.id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(fetched.status).toBe(200);
    expect(fetched.body.id).toBe(created.body.id);
    expect(fetched.body.customerEmail).toBe('buyer@example.com');
  });

  it('POST /api/orders returns 400 when customerEmail is invalid', async () => {
    const token = await getAuthToken();

    const res = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({
        customerEmail: 'invalid-email',
        items: [{ sku: 'SKU-MOUSE-02', quantity: 1 }],
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_CUSTOMER_EMAIL');
  });

  it('POST /api/orders returns 409 when stock is insufficient without partial deduction', async () => {
    const token = await getAuthToken();

    const res = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({
        customerEmail: 'buyer@example.com',
        items: [
          { sku: 'SKU-MOUSE-02', quantity: 1 },
          { sku: 'SKU-LIMITED-99', quantity: 5 },
        ],
      });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('INSUFFICIENT_STOCK');
    expect(getProduct('SKU-MOUSE-02').stock).toBe(25);
  });

  it('GET /api/orders/:id returns 404 for unknown order IDs', async () => {
    const token = await getAuthToken();

    const res = await request(app)
      .get('/api/orders/ord_missing')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('ORDER_NOT_FOUND');
  });
});

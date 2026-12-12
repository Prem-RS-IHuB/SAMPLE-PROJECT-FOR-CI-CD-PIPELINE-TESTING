import { describe, it, expect, vi, afterEach } from 'vitest';
import { AppError, errorHandler, notFoundHandler } from '../../src/middleware/errorHandler.js';

function createMockRes() {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

describe('Error Handler Middleware', () => {
  const originalNodeEnv = process.env.NODE_ENV;

  afterEach(() => {
    process.env.NODE_ENV = originalNodeEnv;
  });

  it('notFoundHandler forwards a 404 AppError to next()', () => {
    const next = vi.fn();
    notFoundHandler({ method: 'GET', originalUrl: '/api/missing' }, {}, next);

    const err = next.mock.calls[0][0];
    expect(err).toBeInstanceOf(AppError);
    expect(err.statusCode).toBe(404);
    expect(err.code).toBe('ROUTE_NOT_FOUND');
  });

  it('errorHandler formats AppError responses with statusCode and code', () => {
    const res = createMockRes();
    const err = new AppError(409, 'INSUFFICIENT_STOCK', 'Out of stock');

    errorHandler(err, {}, res, vi.fn());

    expect(res.statusCode).toBe(409);
    expect(res.body).toEqual({
      error: {
        code: 'INSUFFICIENT_STOCK',
        message: 'Out of stock',
      },
    });
  });

  it('errorHandler redacts unexpected 500 error messages in production', () => {
    process.env.NODE_ENV = 'production';
    const res = createMockRes();

    errorHandler(new Error('Database connection string leaked'), {}, res, vi.fn());

    expect(res.statusCode).toBe(500);
    expect(res.body).toEqual({
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected error occurred',
      },
    });
  });
});

import { describe, it, expect, vi } from 'vitest';
import { requireAuth, signToken, verifyToken } from '../../src/middleware/auth.js';

describe('Auth Middleware & Token Utilities', () => {
  const sampleUser = { id: 'usr_101', email: 'buyer@example.com', role: 'customer' };

  it('signs and verifies a valid token payload', () => {
    const token = signToken(sampleUser, 3600);
    const decoded = verifyToken(token);

    expect(decoded.id).toBe('usr_101');
    expect(decoded.email).toBe('buyer@example.com');
    expect(decoded.role).toBe('customer');
  });

  it('rejects malformed or tampered tokens', () => {
    expect(() => verifyToken('not-a-jwt')).toThrow('Malformed authentication token');

    const token = signToken(sampleUser, 3600);
    const tampered = `${token.slice(0, -4)}aaaa`;
    expect(() => verifyToken(tampered)).toThrow('Invalid authentication token signature');
  });

  it('rejects expired tokens', () => {
    const expiredToken = signToken(sampleUser, -10);
    expect(() => verifyToken(expiredToken)).toThrow('Authentication token has expired');
  });

  it('requireAuth attaches req.user for valid Bearer headers and rejects missing headers', () => {
    const nextMissing = vi.fn();
    requireAuth({ headers: {} }, {}, nextMissing);
    expect(nextMissing).toHaveBeenCalledOnce();
    expect(nextMissing.mock.calls[0][0].statusCode).toBe(401);

    const token = signToken(sampleUser, 3600);
    const req = { headers: { authorization: `Bearer ${token}` } };
    const nextValid = vi.fn();
    requireAuth(req, {}, nextValid);

    expect(nextValid).toHaveBeenCalledWith();
    expect(req.user.email).toBe('buyer@example.com');
  });
});

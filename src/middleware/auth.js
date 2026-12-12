import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from '../config/env.js';
import { AppError } from './errorHandler.js';

function base64UrlEncode(input) {
  return Buffer.from(input).toString('base64url');
}

function base64UrlDecode(input) {
  return Buffer.from(input, 'base64url').toString('utf8');
}

/**
 * Signs a lightweight HMAC-SHA256 bearer token for API authentication.
 * @param {{ id: string, email: string, role: string }} payload
 * @param {number} [ttlSeconds=3600]
 * @returns {string}
 */
export function signToken(payload, ttlSeconds = 3600) {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = base64UrlEncode(
    JSON.stringify({
      ...payload,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + ttlSeconds,
    })
  );
  const signature = createHmac('sha256', env.jwtSecret)
    .update(`${header}.${body}`)
    .digest('base64url');

  return `${header}.${body}.${signature}`;
}

/**
 * Verifies a bearer token and returns its decoded payload.
 * @param {string} token
 */
export function verifyToken(token) {
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new AppError(401, 'INVALID_TOKEN', 'Malformed authentication token');
  }

  const [header, body, signature] = parts;
  const expectedSig = createHmac('sha256', env.jwtSecret)
    .update(`${header}.${body}`)
    .digest('base64url');

  const sigBuf = Buffer.from(signature);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !timingSafeEqual(sigBuf, expectedBuf)) {
    throw new AppError(401, 'INVALID_TOKEN', 'Invalid authentication token signature');
  }

  const decoded = JSON.parse(base64UrlDecode(body));
  if (decoded.exp && decoded.exp < Math.floor(Date.now() / 1000)) {
    throw new AppError(401, 'TOKEN_EXPIRED', 'Authentication token has expired');
  }

  return decoded;
}

/**
 * Express middleware that requires a valid Bearer token in the Authorization header.
 */
export function requireAuth(req, _res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new AppError(401, 'UNAUTHORIZED', 'Missing or invalid Authorization Bearer header'));
  }

  const token = authHeader.slice('Bearer '.length).trim();
  try {
    req.user = verifyToken(token);
    return next();
  } catch (err) {
    return next(err instanceof AppError ? err : new AppError(401, 'INVALID_TOKEN', 'Invalid authentication token'));
  }
}

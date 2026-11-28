// Authentication & Authorization Middleware
// Built-in JWT implementation with crypto (HS256) - zero external dependencies
const crypto = require('node:crypto');
const { db } = require('../db/database');

const JWT_SECRET = process.env.JWT_SECRET || 'wanderwise-production-secure-key-2026-supersecret!#';
const TOKEN_EXPIRY_SECONDS = 7 * 24 * 60 * 60; // 7 days

// Base64URL encode/decode
function base64UrlEncode(str) {
  return Buffer.from(str)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(str) {
  str = str.replace(/-/g, '+').replace(/_/g, '/');
  while (str.length % 4) {
    str += '=';
  }
  return Buffer.from(str, 'base64').toString();
}

// Generate JWT token
function generateToken(payload) {
  const header = { alg: 'HS256', typ: 'JWT' };
  const exp = Math.floor(Date.now() / 1000) + TOKEN_EXPIRY_SECONDS;
  const fullPayload = { ...payload, exp };

  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedPayload = base64UrlEncode(JSON.stringify(fullPayload));

  const signature = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`${encodedHeader}.${encodedPayload}`)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  return `${encodedHeader}.${encodedPayload}.${signature}`;
}

// Verify JWT token
function verifyToken(token) {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [encodedHeader, encodedPayload, signature] = parts;

  const expectedSignature = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`${encodedHeader}.${encodedPayload}`)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  // Constant-time comparison to prevent timing attacks
  if (signature.length !== expectedSignature.length) return null;
  const match = crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(expectedSignature)
  );

  if (!match) return null;

  try {
    const payload = JSON.parse(base64UrlDecode(encodedPayload));
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) {
      return null; // Expired
    }
    return payload;
  } catch (e) {
    return null;
  }
}

// Extract token from request headers
function extractToken(req) {
  const authHeader = req.headers['authorization'] || req.headers['Authorization'];
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.substring(7).trim();
  }
  return null;
}

// Authenticate request
function authenticate(req) {
  const token = extractToken(req);
  if (!token) {
    return { error: 'Authentication required. No token provided.', status: 401 };
  }

  const payload = verifyToken(token);
  if (!payload || !payload.userId) {
    return { error: 'Invalid or expired authentication token.', status: 401 };
  }

  const user = db.prepare('SELECT id, name, email, role, phone, travel_style, preferred_currency, bio, status, created_at FROM users WHERE id = ?').get(payload.userId);
  if (!user) {
    return { error: 'User account not found.', status: 401 };
  }

  if (user.status === 'suspended') {
    return { error: 'This user account has been suspended by an administrator.', status: 403 };
  }

  req.user = user;
  return { user };
}

// Require Admin authorization
function requireAdmin(req) {
  const authRes = authenticate(req);
  if (authRes.error) return authRes;

  if (req.user.role !== 'admin') {
    return { error: 'Access denied. Administrative privileges required.', status: 403 };
  }

  return { user: req.user };
}

// System audit logger
function logSystemAction(userId, action, details, ip = '127.0.0.1') {
  try {
    db.prepare('INSERT INTO system_logs (user_id, action, details, ip_address) VALUES (?, ?, ?, ?)').run(
      userId || null,
      action,
      details,
      ip
    );
  } catch (err) {
    console.error('[LOG ERROR]', err);
  }
}

module.exports = {
  generateToken,
  verifyToken,
  authenticate,
  requireAdmin,
  logSystemAction
};

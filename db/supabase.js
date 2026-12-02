// Supabase PostgreSQL Database Client & Security Utilities for TripNext
const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');

// Built-in lightweight .env loader (works even if dotenv is optional)
function loadEnvFile() {
  const envPath = path.join(__dirname, '..', '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnvFile();

let createClientFn = null;
try {
  ({ createClient: createClientFn } = require('@supabase/supabase-js'));
} catch (err) {
  // Handled gracefully when running test mocks prior to npm install
}

const SUPABASE_URL = process.env.SUPABASE_URL || '';
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || '';

let supabase = null;

if (createClientFn && SUPABASE_URL && SUPABASE_KEY && !SUPABASE_URL.includes('YOUR_PROJECT')) {
  supabase = createClientFn(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
}

function getSupabase() {
  if (!supabase) {
    throw new Error(
      'Supabase client is not initialized. Please set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env and run npm install.'
    );
  }
  return supabase;
}

function setSupabaseClientForTesting(mockClient) {
  supabase = mockClient;
}

// Password hashing utility using PBKDF2
function hashPassword(password, salt = null) {
  if (!salt) {
    salt = crypto.randomBytes(16).toString('hex');
  }
  const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
  return { hash, salt };
}

function verifyPassword(password, hash, salt) {
  const result = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
  return result === hash;
}

module.exports = {
  getSupabase,
  setSupabaseClientForTesting,
  hashPassword,
  verifyPassword
};

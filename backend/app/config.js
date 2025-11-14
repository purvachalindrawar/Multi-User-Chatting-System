import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Prefer backend/.env when app is launched from project root
dotenv.config({ path: path.join(__dirname, '..', '.env') });
// Fallback to repo root .env if not set
if (!process.env.DATABASE_URL) {
  dotenv.config({ path: path.join(__dirname, '..', '..', '.env') });
}

const bool = (name, def = 'false') => ((process.env[name] ?? def).trim().toLowerCase()).match(/^(1|true|yes|on)$/) !== null;

export const DATABASE_URL = process.env.DATABASE_URL;
if (!DATABASE_URL) throw new Error('DATABASE_URL missing in environment (.env)');

export const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';
export const JWT_ALGO = process.env.JWT_ALGO || 'HS256';
export const ACCESS_MIN = parseInt(process.env.ACCESS_MIN || process.env.ACCESS_TOKEN_EXPIRE_MINUTES || '120', 10);
export const REFRESH_DAYS = parseInt(process.env.REFRESH_DAYS || process.env.REFRESH_TOKEN_EXPIRE_DAYS || '14', 10);
export const ISSUER = process.env.ISSUER || 'pychatx';

export const SMTP_HOST = process.env.SMTP_HOST;
export const SMTP_PORT = parseInt(process.env.SMTP_PORT || '587', 10);
export const SMTP_USER = process.env.SMTP_USER;
export const SMTP_PASS = process.env.SMTP_PASS || process.env.SMTP_PASSWORD;
export const SMTP_FROM = process.env.SMTP_FROM || (SMTP_USER ? `PyChatX <${SMTP_USER}>` : '');

export const APP_ORIGIN = (
  process.env.APP_ORIGIN ||
  process.env.FRONTEND_URL ||
  ((process.env.FRONTEND_BASE_URL || 'http://localhost') + (process.env.FRONTEND_PORT ? `:${process.env.FRONTEND_PORT}` : ':5173'))
);
export const CORS_ORIGINS = (process.env.CORS_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);

export const FRONTEND_BASE_URL = process.env.FRONTEND_BASE_URL || APP_ORIGIN;

export const UPLOADS_ENABLED = bool('UPLOADS_ENABLED', 'false');
export const PUSH_ENABLED = bool('PUSH_ENABLED', 'false');

export const S3_ENDPOINT = process.env.S3_ENDPOINT || '';
export const S3_REGION = process.env.S3_REGION || '';
export const S3_ACCESS_KEY = process.env.S3_ACCESS_KEY || '';
export const S3_SECRET_KEY = process.env.S3_SECRET_KEY || '';
export const S3_BUCKET = process.env.S3_BUCKET || '';
export const S3_PRESIGN_EXPIRE = parseInt(process.env.S3_PRESIGN_EXPIRE || '3600', 10);
export const S3_PUBLIC_BASE_URL = process.env.S3_PUBLIC_BASE_URL || '';

export const VAPID_PUBLIC_KEY = process.env.VAPID_PUBLIC_KEY || '';
export const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY || '';
export const VAPID_EMAIL = process.env.VAPID_EMAIL || '';

export const SENTRY_DSN = process.env.SENTRY_DSN || '';
export const SENTRY_ENV = process.env.SENTRY_ENV || 'dev';

// Optional backend URL used in emails (parity with utils_mail.py)
export const BACKEND_URL = process.env.BACKEND_URL || '';

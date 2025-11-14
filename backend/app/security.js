import { randomUUID } from 'crypto';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import { JWT_SECRET, JWT_ALGO, ACCESS_MIN, REFRESH_DAYS, ISSUER } from './config.js';

export function hash_password(p) { return bcrypt.hashSync(p, 10); }
export function verify_password(p, h) { return bcrypt.compareSync(p, h); }

function now() { return Math.floor(Date.now() / 1000); }

export function make_access_token(sub) {
  const payload = {
    iss: ISSUER,
    sub,
    type: 'access',
    exp: now() + ACCESS_MIN * 60,
    iat: now(),
    jti: randomUUID(),
  };
  return jwt.sign(payload, JWT_SECRET, { algorithm: JWT_ALGO });
}

export function make_refresh_token(sub) {
  const jti = randomUUID();
  const payload = {
    iss: ISSUER,
    sub,
    type: 'refresh',
    exp: now() + REFRESH_DAYS * 86400,
    iat: now(),
    jti,
  };
  return [jwt.sign(payload, JWT_SECRET, { algorithm: JWT_ALGO }), jti];
}

export function decode_token(token) {
  return jwt.verify(token, JWT_SECRET, { algorithms: [JWT_ALGO] });
}

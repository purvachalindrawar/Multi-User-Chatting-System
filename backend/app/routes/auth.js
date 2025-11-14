import express from 'express';
import { rate_limit } from '../rate_limit.js';
import { conn_cursor } from '../db.js';
import { hash_password, verify_password, make_access_token, make_refresh_token, decode_token } from '../security.js';
import { send_verification_email } from '../emailer.js';
import { ISSUER } from '../config.js';

export const router = express.Router();
router.use('/auth', (req, res, next) => next());

router.post('/auth/signup', express.json(), async (req, res, next) => {
  try {
    rate_limit(req.ip || req.connection.remoteAddress || '');
    const { email, password, display_name } = req.body;
    const { conn, cur } = await conn_cursor();
    try {
      await cur.execute('SELECT 1 FROM users WHERE email=%s', [email]);
      const exists = await cur.fetchone();
      if (exists) return res.status(400).json({ detail: 'Email already registered' });
      const pw = hash_password(password);
      await cur.execute('INSERT INTO users(email,password_hash,display_name) VALUES(%s,%s,%s) RETURNING id', [email, pw, display_name]);
      const user_id = (await cur.fetchone())[0];
      await cur.execute('INSERT INTO email_verifications(user_id) VALUES(%s) RETURNING token', [user_id]);
      const token = (await cur.fetchone())[0];
      await conn.commit();
      try { await send_verification_email(email, String(token)); } catch {}
      return res.json({ ok: true, message: 'Check your email to verify your account.' });
    } finally {
      await cur.close();
    }
  } catch (e) { next(e); }
});

router.get('/auth/verify', async (req, res, next) => {
  try {
    const { token } = req.query;
    const { conn, cur } = await conn_cursor();
    try {
      await cur.execute('SELECT user_id, used FROM email_verifications WHERE token=%s', [token]);
      const row = await cur.fetchone();
      if (!row) return res.status(400).json({ detail: 'Invalid token' });
      const [user_id, used] = row;
      if (used) return res.json({ ok: true, message: 'Already verified' });
      await cur.execute('UPDATE users SET email_verified=TRUE WHERE id=%s', [user_id]);
      await cur.execute('UPDATE email_verifications SET used=TRUE WHERE token=%s', [token]);
      await conn.commit();
      return res.json({ ok: true, message: 'Email verified' });
    } finally { await cur.close(); }
  } catch (e) { next(e); }
});

router.post('/auth/login', express.json(), async (req, res, next) => {
  try {
    rate_limit(req.ip || req.connection.remoteAddress || '');
    const { email, password } = req.body;
    const { conn, cur } = await conn_cursor();
    try {
      await cur.execute('SELECT id,password_hash,email_verified FROM users WHERE email=%s', [email]);
      const row = await cur.fetchone();
      if (!row) return res.status(401).json({ detail: 'Invalid credentials' });
      const [user_id, pw_hash, verified] = row;
      if (!verify_password(password, pw_hash)) return res.status(401).json({ detail: 'Invalid credentials' });
      if (!verified) return res.status(403).json({ detail: 'Email not verified' });
      const access = make_access_token(String(user_id));
      const [refresh, jti] = make_refresh_token(String(user_id));
      await cur.execute('INSERT INTO refresh_tokens(jti,user_id) VALUES(%s,%s)', [jti, user_id]);
      await cur.execute('UPDATE users SET last_seen=NOW() WHERE id=%s', [user_id]);
      await conn.commit();
      return res.json({ access_token: access, refresh_token: refresh, token_type: 'bearer' });
    } finally { await cur.close(); }
  } catch (e) { next(e); }
});

router.post('/auth/refresh', express.json(), async (req, res, next) => {
  try {
    const { refresh_token } = req.body;
    let payload;
    try { payload = decode_token(refresh_token); } catch { return res.status(401).json({ detail: 'Invalid refresh' }); }
    if (payload.type !== 'refresh' || payload.iss !== ISSUER) return res.status(401).json({ detail: 'Invalid refresh' });
    const jti = payload.jti; const user_id = payload.sub;
    const { conn, cur } = await conn_cursor();
    try {
      await cur.execute('SELECT rotated, revoked FROM refresh_tokens WHERE jti=%s', [jti]);
      const row = await cur.fetchone();
      if (!row) return res.status(401).json({ detail: 'Unknown refresh' });
      const [rotated, revoked] = row;
      if (rotated || revoked) {
        await cur.execute('UPDATE refresh_tokens SET revoked=TRUE WHERE user_id=%s', [user_id]);
        await conn.commit();
        return res.status(401).json({ detail: 'Refresh reuse detected' });
      }
      await cur.execute('UPDATE refresh_tokens SET rotated=TRUE WHERE jti=%s', [jti]);
      const access = make_access_token(String(user_id));
      const [new_refresh, new_jti] = make_refresh_token(String(user_id));
      await cur.execute('INSERT INTO refresh_tokens(jti,user_id) VALUES(%s,%s)', [new_jti, user_id]);
      await conn.commit();
      return res.json({ access_token: access, refresh_token: new_refresh });
    } finally { await cur.close(); }
  } catch (e) { next(e); }
});

router.post('/auth/logout', express.json(), async (req, res, next) => {
  try {
    const { user_id } = req.body; // Python version expected param, kept same signature
    const hUser = user_id; // keep variable name
    const { conn, cur } = await conn_cursor();
    try {
      await cur.execute('UPDATE refresh_tokens SET revoked=TRUE WHERE user_id=%s', [hUser]);
      await conn.commit();
      return res.json({ ok: true });
    } finally { await cur.close(); }
  } catch (e) { next(e); }
});

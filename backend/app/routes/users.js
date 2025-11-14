import express from 'express';
import { conn_cursor } from '../db.js';
import { get_current_user_id } from '../deps.js';

export const router = express.Router();

router.get('/users/me', get_current_user_id, async (req, res, next) => {
  try {
    const user_id = req.user_id;
    const { cur } = await conn_cursor();
    try {
      await cur.execute('SELECT id,email,display_name,email_verified,last_seen,created_at FROM users WHERE id=%s', [user_id]);
      const row = await cur.fetchone();
      return res.json({
        id: row[0], email: row[1], display_name: row[2],
        email_verified: row[3],
        last_seen: row[4] ? new Date(row[4]).toISOString() : null,
        created_at: new Date(row[5]).toISOString(),
      });
    } finally { await cur.close(); }
  } catch (e) { next(e); }
});

router.put('/users/me', express.json(), get_current_user_id, async (req, res, next) => {
  try {
    const user_id = req.user_id;
    const { display_name } = req.body;
    const { conn, cur } = await conn_cursor();
    try {
      await cur.execute('UPDATE users SET display_name=%s WHERE id=%s', [display_name, user_id]);
      await conn.commit();
      return res.json({ ok: true });
    } finally { await cur.close(); }
  } catch (e) { next(e); }
});

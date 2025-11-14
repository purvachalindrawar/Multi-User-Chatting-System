import express from 'express';
import { conn_cursor } from '../db.js';
import { get_current_user_id } from '../deps.js';

export const router = express.Router();

router.post('/push/subscribe', express.json(), get_current_user_id, async (req, res, next) => {
  try {
    const user_id = req.user_id;
    const { endpoint, keys } = req.body;
    const p256dh = keys?.p256dh;
    const auth = keys?.auth;
    const { conn, cur } = await conn_cursor();
    try {
      await cur.execute(`
        INSERT INTO push_subscriptions(user_id, endpoint, p256dh, auth)
        VALUES(%s,%s,%s,%s)
        ON CONFLICT (endpoint) DO UPDATE SET user_id=EXCLUDED.user_id, p256dh=EXCLUDED.p256dh, auth=EXCLUDED.auth
      `, [user_id, endpoint, p256dh, auth]);
      await conn.commit();
      return res.json({ ok: true });
    } finally { await cur.close(); }
  } catch (e) { next(e); }
});

router.post('/push/unsubscribe', express.json(), get_current_user_id, async (req, res, next) => {
  try {
    const user_id = req.user_id;
    const { endpoint } = req.body;
    const { conn, cur } = await conn_cursor();
    try {
      await cur.execute('DELETE FROM push_subscriptions WHERE endpoint=%s AND user_id=%s', [endpoint, user_id]);
      await conn.commit();
      return res.json({ ok: true });
    } finally { await cur.close(); }
  } catch (e) { next(e); }
});

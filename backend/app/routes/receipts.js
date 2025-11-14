import express from 'express';
import { conn_cursor } from '../db.js';
import { get_current_user_id } from '../deps.js';

export const router = express.Router();

router.post('/receipts/delivered', express.json(), get_current_user_id, async (req, res, next) => {
  try {
    const user_id = req.user_id;
    const { message_ids } = req.body;
    const { conn, cur } = await conn_cursor();
    try {
      for (const mid of message_ids) {
        await cur.execute(`
          INSERT INTO message_receipts(message_id, user_id, delivered_at)
          VALUES(%s,%s,NOW())
          ON CONFLICT (message_id, user_id) DO UPDATE SET delivered_at=EXCLUDED.delivered_at
        `, [mid, user_id]);
      }
      await conn.commit();
      return res.json({ ok: true });
    } finally { await cur.close(); }
  } catch (e) { next(e); }
});

router.post('/receipts/read', express.json(), get_current_user_id, async (req, res, next) => {
  try {
    const user_id = req.user_id;
    const { message_ids } = req.body;
    const { conn, cur } = await conn_cursor();
    try {
      for (const mid of message_ids) {
        await cur.execute(`
          INSERT INTO message_receipts(message_id, user_id, read_at)
          VALUES(%s,%s,NOW())
          ON CONFLICT (message_id, user_id) DO UPDATE SET read_at=EXCLUDED.read_at
        `, [mid, user_id]);
      }
      await conn.commit();
      return res.json({ ok: true });
    } finally { await cur.close(); }
  } catch (e) { next(e); }
});

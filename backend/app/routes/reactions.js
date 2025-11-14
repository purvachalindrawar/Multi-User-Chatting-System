import express from 'express';
import { conn_cursor } from '../db.js';
import { get_current_user_id } from '../deps.js';

export const router = express.Router();

router.post('/reactions/add', express.json(), get_current_user_id, async (req, res, next) => {
  try {
    const user_id = req.user_id;
    const { message_id, emoji } = req.body;
    const { conn, cur } = await conn_cursor();
    try {
      await cur.execute('SELECT room_id FROM messages WHERE id=%s AND deleted=FALSE', [message_id]);
      const r = await cur.fetchone();
      if (!r) return res.status(404).json({ detail: 'Message not found' });
      const room_id = r[0];
      await cur.execute('SELECT 1 FROM room_members WHERE room_id=%s AND user_id=%s', [room_id, user_id]);
      if (!await cur.fetchone()) return res.status(403).json({ detail: 'Not a member' });
      try {
        await cur.execute(`
          INSERT INTO message_reactions(message_id,user_id,emoji)
          VALUES(%s,%s,%s)
        `, [message_id, user_id, emoji]);
        await conn.commit();
      } catch {}
      await cur.execute(`
        SELECT emoji, COUNT(*) FROM message_reactions WHERE message_id=%s GROUP BY emoji
      `, [message_id]);
      const rows = await cur.fetchall();
      return res.json(rows.map(x => ({ emoji: x[0], count: x[1] })));
    } finally { await cur.close(); }
  } catch (e) { next(e); }
});

router.post('/reactions/remove', express.json(), get_current_user_id, async (req, res, next) => {
  try {
    const user_id = req.user_id;
    const { message_id, emoji } = req.body;
    const { conn, cur } = await conn_cursor();
    try {
      await cur.execute('DELETE FROM message_reactions WHERE message_id=%s AND user_id=%s AND emoji=%s', [message_id, user_id, emoji]);
      await conn.commit();
      await cur.execute('SELECT emoji, COUNT(*) FROM message_reactions WHERE message_id=%s GROUP BY emoji', [message_id]);
      const rows = await cur.fetchall();
      return res.json(rows.map(x => ({ emoji: x[0], count: x[1] })));
    } finally { await cur.close(); }
  } catch (e) { next(e); }
});

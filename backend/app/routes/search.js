import express from 'express';
import { conn_cursor } from '../db.js';
import { get_current_user_id } from '../deps.js';

export const router = express.Router();

router.get('/search/messages', get_current_user_id, async (req, res, next) => {
  try {
    const user_id = req.user_id;
    const { room_id, q } = req.query;
    const { cur } = await conn_cursor();
    try {
      await cur.execute('SELECT 1 FROM room_members WHERE room_id=%s AND user_id=%s', [room_id, user_id]);
      if (!await cur.fetchone()) return res.status(403).json({ detail: 'Not a member' });
      await cur.execute(`
        SELECT id,user_id,content,created_at
        FROM messages
        WHERE room_id=%s AND deleted=FALSE AND content ILIKE '%%' || %s || '%%'
        ORDER BY created_at DESC LIMIT 100
      `, [room_id, q]);
      const rows = await cur.fetchall();
      return res.json(rows.map(r => ({ id: r[0], user_id: r[1], content: r[2], created_at: new Date(r[3]).toISOString() })));
    } finally { await cur.close(); }
  } catch (e) { next(e); }
});

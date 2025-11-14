import express from 'express';
import { conn_cursor } from '../db.js';
import { get_current_user_id } from '../deps.js';

export const router = express.Router();

router.post('/messages', express.json(), get_current_user_id, async (req, res, next) => {
  try {
    const user_id = req.user_id;
    const { room_id, content = '', parent_id = null, mentions = [] } = req.body;
    const { conn, cur } = await conn_cursor();
    try {
      await cur.execute('SELECT 1 FROM room_members WHERE room_id=%s AND user_id=%s', [room_id, user_id]);
      if (!await cur.fetchone()) return res.status(403).json({ detail: 'Not a member' });
      if (parent_id) {
        await cur.execute('SELECT room_id FROM messages WHERE id=%s', [parent_id]);
        const pr = await cur.fetchone();
        if (!pr || pr[0] !== room_id) return res.status(400).json({ detail: 'Invalid parent' });
      }
      await cur.execute(`
        INSERT INTO messages(room_id,user_id,content,parent_id)
        VALUES(%s,%s,%s,%s) RETURNING id, created_at
      `, [room_id, user_id, content, parent_id]);
      const row = await cur.fetchone();
      const mid = row[0];
      for (const m of Array.from(new Set(mentions))) {
        await cur.execute(`
          INSERT INTO message_mentions(message_id,mentioned_user_id)
          VALUES(%s,%s) ON CONFLICT DO NOTHING
        `, [mid, m]);
      }
      await conn.commit();
      return res.json({ id: mid, created_at: new Date(row[1]).toISOString() });
    } finally { await cur.close(); }
  } catch (e) { next(e); }
});

router.get('/messages', get_current_user_id, async (req, res, next) => {
  try {
    const user_id = req.user_id;
    const { room_id, cursor = null, limit = 50, thread_of = null } = req.query;
    const lim = Math.min(parseInt(limit || '50', 10), 200);
    const { cur } = await conn_cursor();
    try {
      await cur.execute('SELECT 1 FROM room_members WHERE room_id=%s AND user_id=%s', [room_id, user_id]);
      if (!await cur.fetchone()) return res.status(403).json({ detail: 'Not a member' });
      let base = `
        SELECT id,user_id,content,edited,deleted,created_at,updated_at,parent_id,
               attachment_key,attachment_name,attachment_type,attachment_size
        FROM messages
        WHERE room_id=%s`;
      const params = [room_id];
      if (thread_of) { base += ' AND parent_id=%s'; params.push(thread_of); }
      if (cursor) { base += ' AND created_at < %s'; params.push(cursor); }
      base += ' ORDER BY created_at DESC LIMIT %s';
      params.push(lim);
      await cur.execute(base, params);
      const rows = await cur.fetchall();
      return res.json(rows.map(r => ({
        id: r[0], user_id: r[1], content: r[2], edited: r[3], deleted: r[4],
        created_at: new Date(r[5]).toISOString(), updated_at: r[6] ? new Date(r[6]).toISOString() : null,
        parent_id: r[7],
        attachment: !r[8] ? null : { key: r[8], name: r[9], type: r[10], size: r[11] }
      })));
    } finally { await cur.close(); }
  } catch (e) { next(e); }
});

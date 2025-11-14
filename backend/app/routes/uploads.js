import express from 'express';
import { conn_cursor } from '../db.js';
import { get_current_user_id } from '../deps.js';
import { make_key, presign_put, presign_get, public_url } from '../storage.js';

export const router = express.Router();

router.post('/uploads/presign', express.json(), get_current_user_id, async (req, res, next) => {
  try {
    const user_id = req.user_id;
    const { room_id, filename, content_type } = req.body;
    const { cur } = await conn_cursor();
    try {
      await cur.execute('SELECT 1 FROM room_members WHERE room_id=%s AND user_id=%s', [room_id, user_id]);
      if (!await cur.fetchone()) return res.status(403).json({ detail: 'Not a member' });
    } finally { await cur.close(); }
    const key = make_key(room_id, filename);
    const put_url = await presign_put(key, content_type);
    return res.json({ key, put_url });
  } catch (e) { next(e); }
});

router.post('/uploads/attach', express.json(), get_current_user_id, async (req, res, next) => {
  try {
    const user_id = req.user_id;
    const { room_id, key, filename, content_type, size } = req.body;
    const { conn, cur } = await conn_cursor();
    try {
      await cur.execute('SELECT 1 FROM room_members WHERE room_id=%s AND user_id=%s', [room_id, user_id]);
      if (!await cur.fetchone()) return res.status(403).json({ detail: 'Not a member' });
      await cur.execute(`
        INSERT INTO messages(room_id,user_id,content,attachment_key,attachment_name,attachment_type,attachment_size)
        VALUES(%s,%s,'',%s,%s,%s,%s) RETURNING id, created_at
      `, [room_id, user_id, key, filename, content_type, size]);
      const row = await cur.fetchone();
      await conn.commit();
      return res.json({
        id: row[0], room_id, created_at: new Date(row[1]).toISOString(),
        attachment: {
          key, name: filename, type: content_type, size,
          get_url: public_url(key) || await presign_get(key)
        }
      });
    } finally { await cur.close(); }
  } catch (e) { next(e); }
});

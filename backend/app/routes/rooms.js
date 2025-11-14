import express from 'express';
import { conn_cursor } from '../db.js';
import { get_current_user_id } from '../deps.js';
import crypto from 'crypto';

export const router = express.Router();

router.post('/rooms', express.json(), get_current_user_id, async (req, res, next) => {
  try {
    const user_id = req.user_id;
    const { name, is_private = false } = req.body;
    const invite = crypto.randomBytes(8).toString('base64url');
    const { conn, cur } = await conn_cursor();
    try {
      await cur.execute('INSERT INTO rooms(name,is_private,invite_code,created_by) VALUES(%s,%s,%s,%s) RETURNING id', [name, is_private, invite, user_id]);
      const room_id = (await cur.fetchone())[0];
      await cur.execute("INSERT INTO room_members(room_id,user_id,role) VALUES(%s,%s,'owner')", [room_id, user_id]);
      await conn.commit();
      return res.json({ id: room_id, invite_code: invite });
    } finally { await cur.close(); }
  } catch (e) { next(e); }
});

router.post('/rooms/join', express.json(), get_current_user_id, async (req, res, next) => {
  try {
    const user_id = req.user_id;
    const { invite_code } = req.body;
    const { conn, cur } = await conn_cursor();
    try {
      await cur.execute('SELECT id FROM rooms WHERE invite_code=%s', [invite_code]);
      const row = await cur.fetchone();
      if (!row) return res.status(404).json({ detail: 'Invalid invite' });
      const room_id = row[0];
      await cur.execute('SELECT 1 FROM room_members WHERE room_id=%s AND user_id=%s', [room_id, user_id]);
      const exists = await cur.fetchone();
      if (!exists) {
        await cur.execute("INSERT INTO room_members(room_id,user_id,role) VALUES(%s,%s,'member')", [room_id, user_id]);
        await conn.commit();
      }
      return res.json({ ok: true, room_id });
    } finally { await cur.close(); }
  } catch (e) { next(e); }
});

router.get('/rooms', get_current_user_id, async (req, res, next) => {
  try {
    const user_id = req.user_id;
    const { cur } = await conn_cursor();
    try {
      await cur.execute(`
        SELECT r.id, r.name, r.is_private, r.invite_code, r.created_at
        FROM rooms r
        JOIN room_members m ON r.id=m.room_id
        WHERE m.user_id=%s
        ORDER BY r.created_at DESC
      `, [user_id]);
      const rows = await cur.fetchall();
      return res.json(rows.map(r => ({ id: r[0], name: r[1], is_private: r[2], invite_code: r[3], created_at: new Date(r[4]).toISOString() })));
    } finally { await cur.close(); }
  } catch (e) { next(e); }
});

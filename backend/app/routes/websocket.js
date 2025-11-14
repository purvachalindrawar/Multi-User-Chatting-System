import { WebSocketServer } from 'ws';
import url from 'url';
import { manager } from '../ws_manager.js';
import { conn_cursor } from '../db.js';

export function attachWebsocketServer(server) {
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', async (request, socket, head) => {
    const { pathname, query } = url.parse(request.url, true);
    if (pathname !== '/ws') return;
    const room_id = query.room_id; const user_id = query.user_id;
    // membership check
    try {
      const { cur } = await conn_cursor();
      try {
        await cur.execute('SELECT 1 FROM room_members WHERE room_id=%s AND user_id=%s', [room_id, user_id]);
        if (!await cur.fetchone()) { socket.write('HTTP/1.1 403 Forbidden\r\n\r\n'); socket.destroy(); return; }
      } finally { await cur.close(); }
    } catch { socket.destroy(); return; }

    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request, { room_id, user_id });
    });
  });

  wss.on('connection', async (ws, req, { room_id, user_id }) => {
    await manager.connect(room_id, user_id, ws);
    await manager.broadcast(room_id, { type: 'presence', user_id, event: 'join' });

    ws.on('message', async (buf) => {
      let data = {};
      try { data = JSON.parse(buf.toString('utf-8')); } catch { return; }
      const t = data.type;
      if (t === 'typing') {
        await manager.broadcast(room_id, { type: 'typing', user_id, state: data.state ?? true });
      } else if (t === 'delivered') {
        const mids = data.message_ids || [];
        const { conn, cur } = await conn_cursor();
        try {
          for (const mid of mids) {
            await cur.execute(`
              INSERT INTO message_receipts(message_id,user_id,delivered_at)
              VALUES(%s,%s,NOW())
              ON CONFLICT (message_id,user_id) DO UPDATE SET delivered_at=EXCLUDED.delivered_at
            `, [mid, user_id]);
          }
          await conn.commit();
        } finally { await cur.close(); }
      } else if (t === 'read') {
        const mids = data.message_ids || [];
        const { conn, cur } = await conn_cursor();
        try {
          for (const mid of mids) {
            await cur.execute(`
              INSERT INTO message_receipts(message_id,user_id,read_at)
              VALUES(%s,%s,NOW())
              ON CONFLICT (message_id,user_id) DO UPDATE SET read_at=EXCLUDED.read_at
            `, [mid, user_id]);
          }
          await conn.commit();
        } finally { await cur.close(); }
      } else if (t === 'reaction') {
        const mid = data.message_id; const emoji = data.emoji; const action = data.action || 'add';
        const { conn, cur } = await conn_cursor();
        try {
          if (action === 'remove') {
            await cur.execute('DELETE FROM message_reactions WHERE message_id=%s AND user_id=%s AND emoji=%s', [mid, user_id, emoji]);
          } else {
            try {
              await cur.execute('INSERT INTO message_reactions(message_id,user_id,emoji) VALUES(%s,%s,%s)', [mid, user_id, emoji]);
            } catch {}
          }
          await conn.commit();
        } finally { await cur.close(); }
        await manager.broadcast(room_id, { type: 'reaction', message_id: mid, emoji, user_id, action });
      } else if (t === 'message') {
        const content = String((data.content || '').trim());
        if (content) {
          const { conn, cur } = await conn_cursor();
          let row;
          try {
            await cur.execute(`
              INSERT INTO messages(room_id,user_id,content)
              VALUES(%s,%s,%s) RETURNING id, created_at
            `, [room_id, user_id, content]);
            row = await cur.fetchone();
            await conn.commit();
          } finally { await cur.close(); }
          await manager.broadcast(room_id, { type: 'message', id: row[0], room_id, user_id, content, created_at: new Date(row[1]).toISOString() });
        }
      } else if (t === 'ping') {
        try { ws.send(JSON.stringify({ type: 'pong' })); } catch {}
      }
    });

    ws.on('close', async () => {
      await manager.broadcast(room_id, { type: 'presence', user_id, event: 'leave' });
      manager.disconnect(room_id, user_id, ws);
      const { conn, cur } = await conn_cursor();
      try { await cur.execute('UPDATE users SET last_seen=NOW() WHERE id=%s', [user_id]); await conn.commit(); } finally { await cur.close(); }
    });
  });
}

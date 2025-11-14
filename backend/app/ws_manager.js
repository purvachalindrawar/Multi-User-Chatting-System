export class WSManager {
  constructor() {
    this.rooms_sockets = new Map(); // room_id -> Set<WebSocket>
    this.rooms_users = new Map();   // room_id -> Set<user_id>
  }
  async connect(room_id, user_id, ws) {
    ws.accepted = true; // marker
    if (!this.rooms_sockets.has(room_id)) this.rooms_sockets.set(room_id, new Set());
    if (!this.rooms_users.has(room_id)) this.rooms_users.set(room_id, new Set());
    this.rooms_sockets.get(room_id).add(ws);
    this.rooms_users.get(room_id).add(user_id);
  }
  disconnect(room_id, user_id, ws) {
    const s = this.rooms_sockets.get(room_id);
    if (s) { s.delete(ws); if (!s.size) this.rooms_sockets.delete(room_id); }
    const u = this.rooms_users.get(room_id);
    if (u) { u.delete(user_id); if (!u.size) this.rooms_users.delete(room_id); }
  }
  async broadcast(room_id, message) {
    const arr = Array.from(this.rooms_sockets.get(room_id) || []);
    for (const ws of arr) {
      try { ws.send(JSON.stringify(message)); } catch {}
    }
  }
  is_user_online_in_room(room_id, user_id) {
    const u = this.rooms_users.get(room_id) || new Set();
    return u.has(user_id);
  }
}

export const manager = new WSManager();

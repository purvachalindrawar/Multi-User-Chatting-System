import { Client } from 'pg';
import { DATABASE_URL } from './config.js';

export async function init_pool() { return; }
export async function close_pool() { return; }

export async function conn_cursor() {
  const client = new Client({ connectionString: DATABASE_URL });
  await client.connect();
  let inTx = false;
  try {
    await client.query('BEGIN');
    inTx = true;
  } catch {}

  const conn = {
    async commit() {
      if (inTx) { await client.query('COMMIT'); inTx = false; }
    }
  };
  const cur = {
    async execute(text, params = []) {
      let i = 0;
      const sql = text.replace(/%s/g, () => '$' + (++i));
      const r = await client.query(sql, params);
      this._last = r;
      return r;
    },
    async fetchone() { const r = this._last || { rows: [] }; return r.rows.length ? Object.values(r.rows[0]) : null; },
    async fetchall() { const r = this._last || { rows: [] }; return r.rows.map(row => Object.values(row)); },
    async close() {
      try { if (inTx) { await client.query('ROLLBACK'); inTx = false; } } catch {}
      try { await client.end(); } catch {}
    }
  };

  return { conn, cur };
}

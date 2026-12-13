// User storage: Postgres when DATABASE_URL is set, otherwise a local JSON file (dev only).
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

function fileStore() {
  const file = path.join(__dirname, '..', '.data-users.json');
  let users = [];
  try { users = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) {}
  const save = () => fs.writeFileSync(file, JSON.stringify(users));
  return {
    kind: 'file', persistent: false,
    async init() {},
    async byEmail(email) { return users.find(u => u.email === email) || null; },
    async byId(id) { return users.find(u => u.id === id) || null; },
    async byCustomer(cid) { return users.find(u => u.stripe_customer_id === cid) || null; },
    async create(email, hash) {
      const u = { id: crypto.randomUUID(), email, password_hash: hash, created_at: new Date().toISOString(), sub_status: 'none', stripe_customer_id: null, period_end: null };
      users.push(u); save(); return u;
    },
    async update(id, f) { const u = users.find(x => x.id === id); if (u) { Object.assign(u, f); save(); } return u || null; }
  };
}

function pgStore(url) {
  const { Pool } = require('pg');
  const pool = new Pool({ connectionString: url, max: 5, ssl: /localhost|127\.0\.0\.1/.test(url) ? false : { rejectUnauthorized: false } });
  const one = async (sql, args) => (await pool.query(sql, args)).rows[0] || null;
  return {
    kind: 'postgres', persistent: true,
    async init() {
      await pool.query(`CREATE TABLE IF NOT EXISTS users (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        sub_status TEXT NOT NULL DEFAULT 'none',
        stripe_customer_id TEXT,
        period_end TIMESTAMPTZ)`);
    },
    byEmail: email => one('SELECT * FROM users WHERE email=$1', [email]),
    byId: id => one('SELECT * FROM users WHERE id=$1', [id]),
    byCustomer: cid => one('SELECT * FROM users WHERE stripe_customer_id=$1', [cid]),
    create: (email, hash) => one('INSERT INTO users(email,password_hash) VALUES($1,$2) RETURNING *', [email, hash]),
    async update(id, f) {
      const keys = Object.keys(f).filter(k => ['sub_status', 'stripe_customer_id', 'period_end'].includes(k));
      if (!keys.length) return this.byId(id);
      const set = keys.map((k, i) => `${k}=$${i + 2}`).join(',');
      return one(`UPDATE users SET ${set} WHERE id=$1 RETURNING *`, [id, ...keys.map(k => f[k])]);
    }
  };
}

module.exports = () => process.env.DATABASE_URL ? pgStore(process.env.DATABASE_URL) : fileStore();

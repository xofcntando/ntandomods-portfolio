// User storage: Postgres when DATABASE_URL is set, otherwise a local JSON file (dev only).
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

function fileStore() {
  const file = path.join(__dirname, '..', '.data-users.json');
  let users = [];
  try { users = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) {}
  const save = () => fs.writeFileSync(file, JSON.stringify(users));
  const xfile = path.join(__dirname, '..', '.data-extra.json');
  let enq = [], subs = [];
  try { const x = JSON.parse(fs.readFileSync(xfile, 'utf8')); enq = x.enq || []; subs = x.subs || []; } catch (e) {}
  const saveX = () => fs.writeFileSync(xfile, JSON.stringify({ enq, subs }));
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
    async update(id, f) { const u = users.find(x => x.id === id); if (u) { Object.assign(u, f); save(); } return u || null; },
    async addEnquiry(e) { enq.push({ id: crypto.randomUUID(), created_at: new Date().toISOString(), ...e }); saveX(); },
    async listEnquiries() { return enq.slice().reverse().slice(0, 200); },
    async addSubscriber(email) { if (!subs.find(s => s.email === email)) { subs.push({ email, created_at: new Date().toISOString() }); saveX(); } },
    async listSubscribers() { return subs.slice().reverse().slice(0, 500); },
    async counts() { return { users: users.length, members: users.filter(u => ['active', 'trialing'].includes(u.sub_status)).length, enquiries: enq.length, subscribers: subs.length }; }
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
      await pool.query(`CREATE TABLE IF NOT EXISTS enquiries (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        name TEXT, contact TEXT, type TEXT, message TEXT, source TEXT)`);
      await pool.query(`CREATE TABLE IF NOT EXISTS subscribers (
        email TEXT PRIMARY KEY, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
    },
    byEmail: email => one('SELECT * FROM users WHERE email=$1', [email]),
    byId: id => one('SELECT * FROM users WHERE id=$1', [id]),
    byCustomer: cid => one('SELECT * FROM users WHERE stripe_customer_id=$1', [cid]),
    create: (email, hash) => one('INSERT INTO users(email,password_hash) VALUES($1,$2) RETURNING *', [email, hash]),
    async addEnquiry(e) { await pool.query('INSERT INTO enquiries(name,contact,type,message,source) VALUES($1,$2,$3,$4,$5)', [e.name, e.contact, e.type, e.message, e.source || null]); },
    async listEnquiries() { return (await pool.query('SELECT * FROM enquiries ORDER BY created_at DESC LIMIT 200')).rows; },
    async addSubscriber(email) { await pool.query('INSERT INTO subscribers(email) VALUES($1) ON CONFLICT DO NOTHING', [email]); },
    async listSubscribers() { return (await pool.query('SELECT * FROM subscribers ORDER BY created_at DESC LIMIT 500')).rows; },
    async counts() {
      const q = async t => +(await pool.query(`SELECT count(*) FROM ${t}`)).rows[0].count;
      return { users: await q('users'), members: +(await pool.query("SELECT count(*) FROM users WHERE sub_status IN ('active','trialing')")).rows[0].count, enquiries: await q('enquiries'), subscribers: await q('subscribers') };
    },
    async update(id, f) {
      const keys = Object.keys(f).filter(k => ['sub_status', 'stripe_customer_id', 'period_end'].includes(k));
      if (!keys.length) return this.byId(id);
      const set = keys.map((k, i) => `${k}=$${i + 2}`).join(',');
      return one(`UPDATE users SET ${set} WHERE id=$1 RETURNING *`, [id, ...keys.map(k => f[k])]);
    }
  };
}

module.exports = () => process.env.DATABASE_URL ? pgStore(process.env.DATABASE_URL) : fileStore();

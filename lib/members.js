const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const makeStore = require('./store');

const PRICE_CENTS = 999;
const SECRET = process.env.SESSION_SECRET || (process.env.RENDER ? null : 'dev-only-secret-change-me');
const ADMINS = (process.env.ADMIN_EMAILS || '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean);
const IS_PROD = !!process.env.RENDER || process.env.NODE_ENV === 'production';
const ACTIVE = new Set(['active', 'trialing']);

// Members-only resources. Only ever sent to signed-in members with an active plan.
const RESOURCES = [
  { title: 'Boomlify dashboard', description: 'Temporary email inbox dashboard.', url: 'https://boomlify.com/en/dashboard' },
  { title: 'Member support', description: 'Email us anytime for help with your membership.', url: 'mailto:Ntandomods@gozora.site' }
];

const store = makeStore();
const stripe = process.env.STRIPE_SECRET_KEY ? require('stripe')(process.env.STRIPE_SECRET_KEY) : null;
const ready = (async () => { await store.init(); })();
ready.catch(e => console.error('User store failed to start:', e.message));

// Registration is refused if accounts would be lost on redeploy.
const storageOk = () => store.persistent || !IS_PROD;
const isMember = u => !!u && (ADMINS.includes(u.email) || ACTIVE.has(u.sub_status));

function cookies(req) {
  const o = {}; (req.headers.cookie || '').split(';').forEach(p => { const i = p.indexOf('='); if (i > 0) o[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim()); });
  return o;
}
function setSession(res, user) {
  const token = jwt.sign({ uid: user.id }, SECRET, { expiresIn: '7d' });
  res.append('Set-Cookie', `nm_session=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800${IS_PROD ? '; Secure' : ''}`);
}
const clearSession = res => res.append('Set-Cookie', `nm_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${IS_PROD ? '; Secure' : ''}`);
async function auth(req, res, next) {
  try {
    const t = cookies(req).nm_session; if (!t) return res.status(401).json({ error: 'Not signed in' });
    const { uid } = jwt.verify(t, SECRET);
    const u = await store.byId(uid); if (!u) return res.status(401).json({ error: 'Not signed in' });
    req.user = u; next();
  } catch (e) { res.status(401).json({ error: 'Not signed in' }); }
}
const pub = u => ({ email: u.email, status: ADMINS.includes(u.email) ? 'admin' : u.sub_status, member: isMember(u), periodEnd: u.period_end });

// simple limiter for auth endpoints: 10 attempts / 10 min / IP
const tries = new Map();
function limit(req, res, next) {
  const now = Date.now(), a = (tries.get(req.ip) || []).filter(t => now - t < 600000);
  if (a.length >= 10) return res.status(429).json({ error: 'Too many attempts. Try again in a few minutes.' });
  a.push(now); tries.set(req.ip, a); next();
}

const base = req => `${req.protocol}://${req.get('host')}`;
const router = express.Router();

// Stripe webhook needs the raw body, so mount it before the JSON parser.
router.post('/api/billing/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  if (!stripe || !process.env.STRIPE_WEBHOOK_SECRET) return res.status(503).end();
  let ev;
  try { ev = stripe.webhooks.constructEvent(req.body, req.headers['stripe-signature'], process.env.STRIPE_WEBHOOK_SECRET); }
  catch (e) { return res.status(400).send('bad signature'); }
  try {
    const periodEnd = s => { const t = s.current_period_end || (s.items && s.items.data[0] && s.items.data[0].current_period_end); return t ? new Date(t * 1000).toISOString() : null; };
    if (ev.type === 'checkout.session.completed') {
      const s = ev.data.object, uid = s.client_reference_id;
      if (uid && s.subscription) {
        const sub = await stripe.subscriptions.retrieve(s.subscription);
        await store.update(uid, { stripe_customer_id: s.customer, sub_status: sub.status, period_end: periodEnd(sub) });
      }
    } else if (ev.type === 'customer.subscription.updated' || ev.type === 'customer.subscription.deleted') {
      const sub = ev.data.object, u = await store.byCustomer(sub.customer);
      if (u) await store.update(u.id, { sub_status: ev.type.endsWith('deleted') ? 'canceled' : sub.status, period_end: periodEnd(sub) });
    }
    res.json({ received: true });
  } catch (e) { console.error('webhook error', e.message); res.status(500).end(); }
});

router.use(express.json({ limit: '10kb' }));

router.get('/api/members/config', (req, res) => res.json({ priceUsd: PRICE_CENTS / 100, registration: storageOk() && !!SECRET, payments: !!stripe }));

router.post('/api/auth/register', limit, async (req, res) => {
  await ready.catch(() => {});
  if (!storageOk() || !SECRET) return res.status(503).json({ error: 'Registration is not available yet.' });
  const email = String(req.body.email || '').trim().toLowerCase(), pw = String(req.body.password || '');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 200) return res.status(400).json({ error: 'Enter a valid email address.' });
  if (pw.length < 8 || pw.length > 100) return res.status(400).json({ error: 'Password must be 8 to 100 characters.' });
  try {
    if (await store.byEmail(email)) return res.status(409).json({ error: 'That email is already registered. Sign in instead.' });
    const u = await store.create(email, await bcrypt.hash(pw, 10));
    setSession(res, u); res.json(pub(u));
  } catch (e) { res.status(e.code === '23505' ? 409 : 500).json({ error: e.code === '23505' ? 'That email is already registered.' : 'Could not register. Try again.' }); }
});

router.post('/api/auth/login', limit, async (req, res) => {
  await ready.catch(() => {});
  if (!SECRET) return res.status(503).json({ error: 'Sign-in is not available yet.' });
  const email = String(req.body.email || '').trim().toLowerCase(), pw = String(req.body.password || '');
  try {
    const u = await store.byEmail(email);
    const ok = u && await bcrypt.compare(pw, u.password_hash);
    if (!ok) return res.status(401).json({ error: 'Wrong email or password.' });
    setSession(res, u); res.json(pub(u));
  } catch (e) { res.status(500).json({ error: 'Could not sign in. Try again.' }); }
});

router.post('/api/auth/logout', (req, res) => { clearSession(res); res.json({ ok: true }); });
router.get('/api/me', auth, (req, res) => { res.set('Cache-Control', 'no-store'); res.json(pub(req.user)); });

router.get('/api/members/content', auth, (req, res) => {
  res.set('Cache-Control', 'no-store');
  if (!isMember(req.user)) return res.status(402).json({ error: 'Membership required' });
  res.json({ resources: RESOURCES });
});

router.post('/api/billing/checkout', auth, async (req, res) => {
  if (!stripe) return res.status(503).json({ error: 'Payments are not switched on yet. Please check back soon.' });
  if (isMember(req.user)) return res.status(400).json({ error: 'You are already a member.' });
  try {
    const s = await stripe.checkout.sessions.create({
      mode: 'subscription', client_reference_id: req.user.id,
      ...(req.user.stripe_customer_id ? { customer: req.user.stripe_customer_id } : { customer_email: req.user.email }),
      line_items: [{ quantity: 1, price_data: { currency: 'usd', unit_amount: PRICE_CENTS, recurring: { interval: 'month' }, product_data: { name: 'Ntandomods Membership' } } }],
      success_url: base(req) + '/members?subscribed=1', cancel_url: base(req) + '/members'
    });
    res.json({ url: s.url });
  } catch (e) { console.error('checkout error', e.message); res.status(500).json({ error: 'Could not start checkout.' }); }
});

router.post('/api/billing/portal', auth, async (req, res) => {
  if (!stripe || !req.user.stripe_customer_id) return res.status(400).json({ error: 'No billing account yet.' });
  try { const p = await stripe.billingPortal.sessions.create({ customer: req.user.stripe_customer_id, return_url: base(req) + '/members' }); res.json({ url: p.url }); }
  catch (e) { res.status(500).json({ error: 'Could not open billing.' }); }
});


// ---- enquiries, newsletter, admin ----
const isAdmin = u => !!u && ADMINS.includes(u.email);
const forms = new Map();
function formLimit(req, res, next) {
  const now = Date.now(), a = (forms.get(req.ip) || []).filter(t => now - t < 3600000);
  if (a.length >= 8) return res.status(429).json({ error: 'Too many submissions. Please try again later.' });
  a.push(now); forms.set(req.ip, a); next();
}
const clean = (v, n) => String(v || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);

router.get('/api/site/config', (req, res) => res.json({ whatsapp: (process.env.BOT_NUMBER || '263779622401').replace(/\D/g, ''), saveEnquiries: storageOk() }));

router.post('/api/enquiry', formLimit, async (req, res) => {
  if (req.body.website) return res.json({ ok: true }); // honeypot
  const e = { name: clean(req.body.name, 100), contact: clean(req.body.contact, 150), type: clean(req.body.type, 60), message: clean(req.body.msg, 3000), source: clean(req.body.source, 60) };
  if (!e.name || !e.contact || !e.message) return res.status(400).json({ error: 'Please fill in your name, contact and message.' });
  if (!storageOk()) return res.status(503).json({ error: 'fallback' });
  try { await ready; await store.addEnquiry(e); res.json({ ok: true }); }
  catch (err) { console.error('enquiry error', err.message); res.status(500).json({ error: 'Could not send. Please email us instead.' }); }
});

router.post('/api/subscribe', formLimit, async (req, res) => {
  if (req.body.website) return res.json({ ok: true });
  const email = clean(req.body.email, 200).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return res.status(400).json({ error: 'Enter a valid email address.' });
  if (!storageOk()) return res.status(503).json({ error: 'Sign-ups open soon.' });
  try { await ready; await store.addSubscriber(email); res.json({ ok: true }); }
  catch (err) { res.status(500).json({ error: 'Could not subscribe. Try again.' }); }
});

const adminOnly = (req, res, next) => isAdmin(req.user) ? next() : res.status(403).json({ error: 'Admins only' });
router.get('/api/admin/summary', auth, adminOnly, async (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ counts: await store.counts(), enquiries: await store.listEnquiries(), subscribers: await store.listSubscribers() });
});

module.exports = { router, store };

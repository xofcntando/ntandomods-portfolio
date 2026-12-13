const express = require('express');
const path = require('path');
const app = express();
const PORT = process.env.PORT || 3000;
const EMAIL = 'Ntandomods@gozora.site';

const PROJECTS = [
  { id: 'dwimtv',  name: 'DWIM TV',                 url: 'https://dwimtv.opik.net/' },
  { id: 'till',    name: 'Ntando Till',             url: 'https://ntills.camdvr.org/' },
  { id: 'api',     name: 'Ladybug API',             url: 'https://lbapis.opik.net/' },
  { id: 'cctv',    name: 'NtandoMods CCTV Gateway', url: 'https://cctvmods.camdvr.org/' },
  { id: 'cloud',   name: 'Ladybug Cloud',           url: 'https://lbcloud.remotewire.net/' }
];

app.disable('x-powered-by');
app.set('trust proxy', true);
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Frame-Options': 'SAMEORIGIN'
  });
  next();
});

// ---- live status monitor (checked every 60s, cached in memory) ----
let status = PROJECTS.map(p => ({ id: p.id, name: p.name, up: null, ms: null, checkedAt: null }));
async function check(p, retry = true) {
  const t = Date.now();
  try {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 10000);
    const r = await fetch(p.url, { method: 'GET', redirect: 'follow', signal: ctl.signal, headers: { 'user-agent': 'NtandomodsStatus/1.0' } });
    clearTimeout(timer);
    return { id: p.id, name: p.name, up: r.status < 500, ms: Date.now() - t, checkedAt: new Date().toISOString() };
  } catch (e) {
    if (retry) return check(p, false);
    return { id: p.id, name: p.name, up: false, ms: null, checkedAt: new Date().toISOString() };
  }
}
async function refresh() { status = await Promise.all(PROJECTS.map(check)); }
refresh(); setInterval(refresh, 60000).unref();

app.use(require('./lib/members').router);
const site = require('./lib/site');
site.mount(app);
const PAGES = { '/': 'index.html', '/services': 'services.html', '/about': 'about.html', '/contact': 'contact.html', '/privacy': 'privacy.html', '/terms': 'terms.html', '/search': 'search.html', '/status': 'status.html', '/bot': 'bot.html', '/members': 'members.html', '/admin': 'admin.html' };
Object.keys(PAGES).forEach(p => app.get(p, (req, res) => res.type('html').send(site.render(PAGES[p]))));

app.get('/healthz', (req, res) => res.status(200).send('ok'));
app.get('/api/status', (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ updated: new Date().toISOString(), services: status });
});


// ---- certificates (verify by ID) ----
const CERTS = {
  'NM-ICT-2026-0001': {
    name: 'Ntandoyenkosi Chisaya',
    title: 'Certificate of ICT Proficiency',
    issued: '2026-12-13',
    issuer: 'Ntandomods, Gweru, Zimbabwe',
    file: '/certificates/ntandoyenkosi-chisaya-ict-certificate.pdf',
    preview: '/certificates/ntandoyenkosi-chisaya-ict-certificate.png'
  }
};
app.get('/api/verify/:id', (req, res) => {
  const c = CERTS[String(req.params.id).toUpperCase().trim()];
  if (!c) return res.status(404).json({ valid: false });
  res.json({ valid: true, id: String(req.params.id).toUpperCase().trim(), ...c });
});

// ---- domain availability (RDAP) ----
const RDAP_TLDS = new Set(['com', 'net', 'org', 'info', 'xyz', 'site', 'online', 'store', 'tech']);
const domCache = new Map(); const hits = new Map();
app.get('/api/domain', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const ip = req.ip, now = Date.now();
  const h = (hits.get(ip) || []).filter(t => now - t < 600000);
  if (h.length >= 30) return res.status(429).json({ error: 'Too many checks. Try again in a few minutes.' });
  h.push(now); hits.set(ip, h);
  const d = String(req.query.name || '').toLowerCase().trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/^www\./, '');
  if (!/^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,10}$/.test(d)) return res.status(400).json({ error: 'Enter a domain like mybusiness.com' });
  const tld = d.split('.').pop();
  if (!RDAP_TLDS.has(tld)) return res.json({ domain: d, status: 'ask', message: `We register .${tld} domains too. Send an enquiry and we will confirm availability.` });
  const cached = domCache.get(d);
  if (cached && now - cached.t < 300000) return res.json(cached.v);
  try {
    const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), 8000);
    const rdapUrl = (tld === 'com' || tld === 'net') ? `https://rdap.verisign.com/${tld}/v1/domain/${d}` : tld === 'org' ? `https://rdap.publicinterestregistry.org/rdap/domain/${d}` : 'https://rdap.org/domain/' + d;
    const r = await fetch(rdapUrl, { redirect: 'follow', signal: ctl.signal, headers: { accept: 'application/rdap+json', 'user-agent': 'Mozilla/5.0 (compatible; NtandomodsBot/1.0)' } });
    clearTimeout(timer);
    const v = r.status === 404 ? { domain: d, status: 'available' } : r.status === 200 ? { domain: d, status: 'taken' } : { domain: d, status: 'unknown' };
    domCache.set(d, { t: now, v }); res.json(v);
  } catch (e) { res.json({ domain: d, status: 'unknown' }); }
});

// ---- SEO ----
const base = req => `${req.protocol}://${req.get('host')}`;
app.get('/robots.txt', (req, res) => res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /members\nSitemap: ${base(req)}/sitemap.xml\n`));
app.get('/sitemap.xml', (req, res) => res.type('application/xml').send(
  `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${site.urls().map(u => `<url><loc>${base(req)}${u}</loc></url>`).join('')}</urlset>`));
app.get('/.well-known/security.txt', (req, res) => res.type('text/plain').send(`Contact: mailto:${EMAIL}\n`));

app.use(express.static(path.join(__dirname, 'public'), { maxAge: '1d', index: false }));
app.use((req, res) => res.status(404).type('html').send(site.render('404.html')));

app.listen(PORT, '0.0.0.0', () => console.log('Ntandomods site listening on ' + PORT));

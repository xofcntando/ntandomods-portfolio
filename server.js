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

app.get('/healthz', (req, res) => res.status(200).send('ok'));
app.get('/api/status', (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ updated: new Date().toISOString(), services: status });
});

// ---- SEO ----
const base = req => `${req.protocol}://${req.get('host')}`;
app.get('/robots.txt', (req, res) => res.type('text/plain').send(`User-agent: *\nAllow: /\nSitemap: ${base(req)}/sitemap.xml\n`));
app.get('/sitemap.xml', (req, res) => res.type('application/xml').send(
  `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${base(req)}/</loc><changefreq>weekly</changefreq><priority>1.0</priority></url><url><loc>${base(req)}/status</loc><changefreq>always</changefreq></url></urlset>`));
app.get('/.well-known/security.txt', (req, res) => res.type('text/plain').send(`Contact: mailto:${EMAIL}\n`));

app.use(express.static(path.join(__dirname, 'public'), { maxAge: '1d', extensions: ['html'] }));
app.use((req, res) => res.status(404).sendFile(path.join(__dirname, 'public', '404.html')));

app.listen(PORT, '0.0.0.0', () => console.log('Ntandomods site listening on ' + PORT));

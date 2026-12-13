const fs = require('fs');
const path = require('path');
const { marked } = require('marked');

const PUB = path.join(__dirname, '..', 'public');
const BLOG = path.join(__dirname, '..', 'content', 'blog');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const HEADER = `<header class="nav"><a class="brand" href="/"><img src="/assets/icon-192.png" alt="Ntandomods logo" width="40" height="40"><span>Ntando<b>mods</b></span></a>
<button id="menu" class="icon-btn menu-btn" aria-label="Open menu" aria-expanded="false">&#9776;</button>
<nav id="nav"><a href="/services">Services</a><a href="/bot">WhatsApp Bot</a><a href="/#projects">Projects</a><a href="/#pricing">Pricing</a><a href="/blog">Blog</a><a href="/about">About</a><a href="/search" aria-label="Search">&#128269;</a><button id="theme" class="icon-btn" aria-label="Toggle light and dark theme">&#9728;&#65039;</button><a href="/members" class="btn ghost small">Members</a><a href="/contact" class="btn small">Contact</a></nav></header>`;

const FOOTER = `<footer class="site-footer"><div class="f-grid">
<div><div class="brand" style="margin-bottom:10px"><img src="/assets/icon-192.png" alt="" width="36" height="36"><span>Ntando<b>mods</b></span></div><p>We code anything, anywhere. Software studio in Gweru, Zimbabwe.</p><p style="margin-top:10px">&#128205; Gweru, Zimbabwe<br><a href="mailto:Ntandomods@gozora.site">Ntandomods@gozora.site</a></p></div>
<div><h4>Explore</h4><a href="/services">Services</a><a href="/bot">WhatsApp bot</a><a href="/#projects">Projects</a><a href="/#pricing">Pricing</a><a href="/#certificates">Certificates</a><a href="/blog">Blog</a><a href="/status">Live status</a></div>
<div><h4>Company</h4><a href="/about">About</a><a href="/contact">Contact</a><a href="/members">Members</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a></div>
<div><h4>Get updates</h4><p>Tips and news. No spam.</p><form id="nl" class="dform" style="margin:10px 0 4px"><input type="email" name="email" placeholder="Your email" aria-label="Email for newsletter" required><input type="text" name="website" tabindex="-1" autocomplete="off" style="position:absolute;left:-9999px" aria-hidden="true"><button class="btn" type="submit">Join</button></form><p class="msg" id="nlm" aria-live="polite"></p></div>
</div><div class="f-bottom">&copy; <span id="y"></span> Ntandomods. All rights reserved.</div></footer><button id="top-btn" aria-label="Back to top" hidden>&uarr;</button>`;

const cache = new Map();
function render(file) {
  const full = path.join(PUB, file);
  const m = fs.statSync(full).mtimeMs, c = cache.get(full);
  if (c && c.m === m) return c.html;
  const html = fs.readFileSync(full, 'utf8').replace('<!--HEADER-->', HEADER).replace('<!--FOOTER-->', FOOTER);
  cache.set(full, { m, html }); return html;
}
const wrap = ({ title, desc, body, canonical, extraHead = '' }) => `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><meta name="theme-color" content="#070b18"><link rel="icon" href="/assets/favicon-32.png"><link rel="manifest" href="/manifest.webmanifest"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="/assets/og-image.png"><meta name="twitter:card" content="summary_large_image"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;700&family=Inter:wght@400;500;600&display=swap" rel="stylesheet"><link rel="alternate" type="application/rss+xml" title="Ntandomods blog" href="/blog/rss.xml"><link rel="stylesheet" href="/style.css"><script>try{var t=localStorage.getItem('nm_theme');if(t)document.documentElement.dataset.theme=t}catch(e){}</script>${extraHead}</head><body>${HEADER}<main><section class="article">${body}</section></main>${FOOTER}<script src="/app.js" defer></script></body></html>`;

// ---- blog ----
function loadPosts() {
  let files = []; try { files = fs.readdirSync(BLOG).filter(f => f.endsWith('.md')); } catch (e) {}
  return files.map(f => {
    const raw = fs.readFileSync(path.join(BLOG, f), 'utf8');
    const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/); if (!m) return null;
    const meta = {}; m[1].split('\n').forEach(l => { const i = l.indexOf(':'); if (i > 0) meta[l.slice(0, i).trim()] = l.slice(i + 1).trim(); });
    const body = m[2];
    return { slug: f.replace(/\.md$/, ''), title: meta.title, date: meta.date, summary: meta.summary, body, words: body.split(/\s+/).length };
  }).filter(Boolean).sort((a, b) => b.date.localeCompare(a.date));
}
const fmt = d => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const posts = loadPosts();

function mount(app) {
  app.get('/blog', (req, res) => {
    const list = posts.map(p => `<a class="post-card" href="/blog/${p.slug}"><span class="tag">${fmt(p.date)} &middot; ${Math.max(1, Math.round(p.words / 200))} min read</span><h3>${esc(p.title)}</h3><p>${esc(p.summary)}</p><span class="go">Read &rarr;</span></a>`).join('');
    res.send(wrap({ title: 'Blog | Ntandomods', desc: 'Plain-English guides on domains, DNS, WhatsApp bots, CCTV and building software, from Ntandomods in Gweru, Zimbabwe.', body: `<h1>The Ntandomods <span class="grad">blog</span></h1><p class="sub">Plain-English guides from our studio in Gweru.</p><div class="grid">${list}</div><p class="hint" style="margin-top:24px"><a href="/blog/rss.xml">RSS feed</a></p>` }));
  });
  app.get('/blog/rss.xml', (req, res) => {
    const b = `${req.protocol}://${req.get('host')}`;
    res.type('application/rss+xml').send(`<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Ntandomods Blog</title><link>${b}/blog</link><description>Guides from Ntandomods, Gweru, Zimbabwe</description>${posts.map(p => `<item><title>${esc(p.title)}</title><link>${b}/blog/${p.slug}</link><guid>${b}/blog/${p.slug}</guid><pubDate>${new Date(p.date + 'T08:00:00Z').toUTCString()}</pubDate><description>${esc(p.summary)}</description></item>`).join('')}</channel></rss>`);
  });
  app.get('/blog/:slug', (req, res, next) => {
    const p = posts.find(x => x.slug === req.params.slug); if (!p) return next();
    const ld = `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'BlogPosting', headline: p.title, datePublished: p.date, author: { '@type': 'Organization', name: 'Ntandomods' }, description: p.summary })}</script>`;
    res.send(wrap({ title: p.title + ' | Ntandomods', desc: p.summary, extraHead: ld, body: `<p><a href="/blog">&larr; All posts</a></p><h1>${esc(p.title)}</h1><p class="hint">${fmt(p.date)} &middot; ${Math.max(1, Math.round(p.words / 200))} min read &middot; By Ntandomods</p><div class="prose">${marked.parse(p.body)}</div><div class="domain-box" style="margin-top:34px"><h3>Need help with this?</h3><p class="sub" style="margin:6px 0 14px">Tell us what you need and we will reply with a clear scope and price.</p><a class="btn" href="/contact">Contact us</a></div>` }));
  });

  // search index
  const pages = [
    { t: 'Services', u: '/services', d: 'Web apps, bots, streaming, till systems, CCTV, APIs and domains.' },
    { t: 'Ntando WhatsApp Bot', u: '/bot', d: 'Download songs and videos and manage WhatsApp groups. Chat on +263 77 962 2401.' },
    { t: 'Projects', u: '/#projects', d: 'DWIM TV, Ntando Till, Ladybug API, CCTV Gateway and Ladybug Cloud.' },
    { t: 'Pricing and domain registration', u: '/#pricing', d: 'Domain registration $30/year, bot hosting $3/month, members area $9.99/month.' },
    { t: 'Certificates and verification', u: '/#certificates', d: 'Download and verify Ntandomods ICT certificates.' },
    { t: 'About Ntandomods', u: '/about', d: 'Software studio in Gweru, Zimbabwe.' },
    { t: 'Contact', u: '/contact', d: 'Send an enquiry or request a quote.' },
    { t: 'Members area', u: '/members', d: 'Sign in or join for $9.99 a month.' },
    { t: 'Live status', u: '/status', d: 'Uptime of every Ntandomods product.' },
    { t: 'DWIM TV', u: 'https://dwimtv.opik.net/', d: 'Live church streaming for Destiny Word International Ministries.' },
    { t: 'Ntando Till', u: 'https://ntills.camdvr.org/', d: 'Multi-premises till operator system.' },
    { t: 'Ladybug API', u: 'https://lbapis.opik.net/#home', d: 'Media, AI, scraping and developer utilities API.' },
    { t: 'NtandoMods CCTV Gateway', u: 'https://cctvmods.camdvr.org/#/app', d: 'Watch RTSP and IP cameras on your phone.' },
    { t: 'Ladybug Cloud', u: 'https://lbcloud.remotewire.net/#/dashboard', d: 'WhatsApp bot hosting.' }
  ];
  app.get('/api/search-index', (req, res) => res.json([...pages, ...posts.map(p => ({ t: p.title, u: '/blog/' + p.slug, d: p.summary }))]));
  app.get('/blog.json', (req, res) => res.json(posts.map(({ body, ...r }) => r)));
}

const urls = () => ['/', '/services', '/about', '/bot', '/contact', '/blog', '/status', ...posts.map(p => '/blog/' + p.slug)];
module.exports = { mount, render, urls };

/* Mia service worker: fast start, works on weak networks. Never caches Google API calls. */
const V = 'mia-v3.2.0';
const CORE = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'three-mia.js'];
// 3D and video-tutor files are big and never change within a version: download once, then always from the phone's memory
const BIG = /(\.glb|three-mia\.js|simli\.js)$/;
self.addEventListener('install', e => {
  e.waitUntil(caches.open(V)
    .then(c => Promise.all(CORE.map(u => fetch(new Request(u, { cache: 'reload' })).then(r => { if (r.ok) return c.put(u === './' ? 'index.html' : u, r); }).catch(() => {}))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('mia-') && k !== V).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
const FONT = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  if (FONT.test(r.url)) { e.respondWith(swr(e, r)); return; }
  const u = new URL(r.url);
  if (u.origin !== location.origin) return;
  if (r.mode === 'navigate' || u.pathname.endsWith('/') || u.pathname.endsWith('.html')) { e.respondWith(page(e, u)); return; }
  if (BIG.test(u.pathname)) { e.respondWith(once(e, r, u)); return; }
  e.respondWith(swr(e, r));
});
async function page(e, u) {
  const c = await caches.open(V);
  const k = new URL(u); k.search = ''; k.hash = '';
  if (k.pathname.endsWith('/')) k.pathname += 'index.html';
  const key = new URL('index.html', self.registration.scope).href === k.href ? 'index.html' : k.href;
  const net = fetch(k.href, { cache: 'no-cache' }).then(res => { if (res.ok) e.waitUntil(c.put(key, res.clone())); return res; });
  const hit = await c.match(key);
  if (!hit) return net.catch(() => new Response('<meta charset="utf-8"><p style="font:18px sans-serif;padding:24px">Интернэт холболт алга. Холбогдоод дахин нээнэ үү.</p>', { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }));
  e.waitUntil(net.catch(() => {}));
  const res = await Promise.race([net.catch(() => null), new Promise(r => setTimeout(() => r(null), 3500))]);
  return res && res.ok ? res : hit;
}
async function once(e, r, u) {
  const c = await caches.open(V);
  const key = u.origin + u.pathname;
  const hit = await c.match(key);
  if (hit) return hit;
  const res = await fetch(r);
  if (res.ok && res.status === 200) e.waitUntil(c.put(key, res.clone()));
  return res;
}
async function swr(e, r) {
  const c = await caches.open(V);
  const hit = await c.match(r, { ignoreSearch: !FONT.test(r.url) });
  const net = fetch(r).then(res => { if (res.ok || res.type === 'opaque') e.waitUntil(c.put(r, res.clone())); return res; });
  if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
  return net;
}

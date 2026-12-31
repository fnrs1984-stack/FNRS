// Offline support. App files: answer from the cache, refresh in the background (a new version shows on the next launch).
// Recitation: install.js puts every file into the audio cache once; it is never fetched again.
const SHELL = 'quran-shell', AUDIO = 'quran-audio-suwayd';
const FILES = ['./', 'style.css', 'surahs.js', 'pages.js', 'data.js', 'hafs.js', 'search.js', 'notes.js', 'words.js', 'lessons.js', 'app.js', 'install.js', 'icon.svg', 'manifest.webmanifest', 'icons/192.png', 'icons/512.png',
  'fonts/amiri-quran.woff2', 'fonts/UthmanicHafs1Ver18.ttf', 'fonts/forum-latin-400-normal.woff2', 'fonts/forum-cyrillic-400-normal.woff2',
  'fonts/golos-text-latin-wght-normal.woff2', 'fonts/golos-text-cyrillic-wght-normal.woff2'];
// Saved copies of these had their ayat in the wrong order: replace them as soon as this version arrives
const REPLACE = ['007', '016', '026', '038', '056', '089'].map(n => `data/${n}.json`);

self.addEventListener('install', e => e.waitUntil(
  caches.open(SHELL).then(c => c.addAll([...FILES, ...REPLACE].map(f => new Request(f, {cache: 'reload'})))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.endsWith('.mp3')) return e.respondWith(audio(e.request, url));
  e.respondWith((async () => {
    const c = await caches.open(SHELL), key = e.request.mode === 'navigate' ? './' : e.request;
    const hit = await c.match(key, {ignoreSearch: true});
    const fresh = fetch(e.request.url, {cache: 'no-cache'}).then(async r => { if (r.ok) await c.put(key, r.clone()); return r; });
    if (!hit) return fresh;
    e.waitUntil(fresh.catch(() => {}));
    return hit;
  })());
});

// Safari asks for sound in byte ranges, so a stored file has to be cut on request
async function audio(req, url) {
  const hit = await (await caches.open(AUDIO)).match(url.href), range = req.headers.get('range');
  if (!hit) return fetch(req);
  if (!range) return hit;
  const buf = await hit.arrayBuffer(), m = /bytes=(\d*)-(\d*)/.exec(range) || [], size = buf.byteLength;
  const from = m[1] ? +m[1] : m[2] ? size - +m[2] : 0, to = m[1] && m[2] ? Math.min(+m[2], size - 1) : size - 1;
  if (from >= size) return new Response(null, {status: 416, headers: {'Content-Range': `bytes */${size}`}});
  return new Response(buf.slice(from, to + 1), {status: 206, headers: {'Content-Type': 'audio/mpeg', 'Accept-Ranges': 'bytes', 'Content-Length': to - from + 1, 'Content-Range': `bytes ${from}-${to}/${size}`}});
}

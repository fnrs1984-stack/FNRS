{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const app = $('#app'), sheet = $('#sheet');
// bundled surahs are here at once, the others are loaded when opened
const book = new Map(SURAHS.map(s => [s.n, {...s, full: true}]));
const S = n => book.get(n);
const nameOf = n => INDEX[n - 1][1];
const placeOf = p => `${nameOf(p.n)}, аят ${p.i + 1}`;
const fileOf = n => `data/${String(n).padStart(3, '0')}.json`;
async function load(n) {
  if (!book.has(n)) {
    const r = await fetch(fileOf(n)); if (!r.ok) throw Error(r.status);
    let s = await r.json(); if (s.a[0].tr.length < 4) s = await freshText(n) || s;
    book.set(n, s);
  }
  return book.get(n);
}
// a copy saved on the phone before al-Muntakhab was added: replace it, or keep it when there is no internet
const freshText = window.freshText = async n => {
  const u = fileOf(n); let c, old;
  try {
    c = await caches.open('quran-shell'); old = await c.match(u); await c.delete(u);
    const r = await fetch(u, {cache: 'reload'}); if (!r.ok) throw Error(r.status);
    await c.put(u, r.clone()); return await r.json();
  } catch { if (c && old) await c.put(u, old); return null; }
};
// translations as listed on screen: [name, place in the data]
const TR = [['Аль-Мунтахаб: смысл аятов (тафсир)', 3], ['Османов', 1], ['Кулиев (буквальный перевод аятов о сифатах)', 0], ['Абу Адель (буквальный перевод аятов о сифатах)', 2], ['Без перевода']];
const NO_TR = 4;
const trText = (n, i, t) => S(n).a[i].tr[TR[t][1]] || 'Этот перевод загрузится, когда появится интернет.';
const notesHTML = (n, i, t) => (window.NOTES || []).filter(x => x.a.includes(`${n}:${i + 1}`) && (x.only === undefined || x.only === t))
  .map(x => `<div class="note" role="note"><p>${x.t}</p>${x.src ? `<small>Источник: ${x.src}</small>` : ''}</div>`).join('');
// lessons and memorising always show a translation
const trBlock = (n, i) => { const t = st.tr === NO_TR ? 0 : st.tr; return `<p class="tr">${trText(n, i, t)}</p><div class="notes">${notesHTML(n, i, t)}</div>`; };
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(x => x[1]);
const plural = (n, a, b, c) => n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? b : c;
const ayatN = n => n + ' ' + plural(n, 'аят', 'аята', 'аятов');
const arNum = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);

// ---- saved state ----
// one device, two learners: each has separate progress and text size
const KEYS = {adult: 'quran20', child: 'quran20-child'}, ROLE = 'quran20-role';
const get = k => { try { return localStorage.getItem(k); } catch { return null; } };
const put = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
let role = KEYS[get(ROLE)] ? get(ROLE) : null, st;
const memory = {}, before = get(ROLE) ? null : get(KEYS.adult);   // progress saved before profiles existed
function loadState() {
  st = {size: role === 'child' ? 1 : 2, rate: 1, tr: 0, last: 1, done: {}, hifz: {}, reps: 3};
  try { st = {...st, ...JSON.parse(memory[role] || get(KEYS[role]) || before || '{}')}; } catch {}
  // the list of translations changed: everyone gets al-Muntakhab once, «Без перевода» (it was number 3) stays
  if (st.trList !== 2) { st.tr = st.tr === 3 ? NO_TR : 0; st.trList = 2; }
}
const save = () => { memory[role] = JSON.stringify(st); put(KEYS[role], memory[role]); };
const say2 = (child, adult) => role === 'child' ? child : adult;

// ---- icons ----
const ICON = {
  play: 'M8 5v14l11-7z', pause: 'M7 5h4v14H7zM13 5h4v14h-4z', find: 'M10 3a7 7 0 105 12l5 5 2-2-5-5A7 7 0 0010 3zm0 3a4 4 0 110 8 4 4 0 010-8z', mark: 'M6 3h12v18l-6-4.500L6 21z', next: 'M6 5l9 7-9 7zM16 5h3v14h-3z', prev: 'M18 5l-9 7 9 7zM5 5h3v14H5z',
  ear: 'M4 9v6h4l5 5V4L8 9zM16 8a5 5 0 010 8v-2a3 3 0 000-4z', star: 'M12 2l3 6.6 7 .8-5.200 4.800 1.400 7L12 17.700 5.800 21.200l1.400-7L2 9.400l7-.8z', check: 'M9 17.500L3.500 12l2-2L9 13.500 18.500 4l2 2z', back: 'M15 4l2 2-6 6 6 6-2 2-8-8z'
};
const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[n]}"/></svg>`;

// ---- tajweed colours: ranges are painted without cutting the word, so letters stay joined ----
const HL = !!(window.CSS && CSS.highlights && window.Highlight);
const marks = {};
if (HL) for (const c of [...Object.keys(COLORS), 'focus']) CSS.highlights.set('t-' + c, marks[c] = new Highlight());
const clearPaint = () => { if (HL) for (const h of Object.values(marks)) h.clear(); };
function paintWord(el, text, ranges) {           // ranges: [[colour, from, to]]
  el.textContent = text;
  if (!ranges.length) return;
  if (HL) {
    const node = el.firstChild;
    for (const [c, a, b] of ranges) { const r = document.createRange(); r.setStart(node, a); r.setEnd(node, b); marks[c].add(r); }
  } else {
    let pos = 0; const parts = [];
    for (const [c, a, b] of [...ranges].sort((x, y) => x[1] - y[1])) {
      if (a < pos) continue;
      if (a > pos) parts.push(text.slice(pos, a));
      const s = document.createElement('span'); s.className = 't-' + c; s.textContent = text.slice(a, b); parts.push(s); pos = b;
    }
    parts.push(text.slice(pos)); el.replaceChildren(...parts);
  }
}
const colours = w => w[1].map(([r, a, b]) => [RULES[r][0], a, b]);
const wordHTML = (n, i, j) => `<span class="w" data-w="${n}:${i}:${j}"></span>`;
const ayahHTML = (n, i) => S(n).a[i].w.map((_, j) => wordHTML(n, i, j)).join(' ');
const wordAt = id => { const [n, i, j] = id.split(':').map(Number); return S(n).a[i].w[j]; };
function paintAll(root = app) { for (const el of $$('.w[data-w]', root)) { const w = wordAt(el.dataset.w); paintWord(el, w[0], colours(w)); } }

// ---- player ----
const au = new Audio(); au.preload = 'auto'; au.preservesPitch = true;
let job = null, raf = 0;
const src = (n, i) => (S(n).full ? 'audio/suwayd/' : 'https://everyayah.com/data/Ayman_Sowaid_64kbps/') + String(n).padStart(3, '0') + String(i + 1).padStart(3, '0') + '.mp3';
// files are fetched ahead so that a single word can be cut out even if the server cannot seek
const ready = new Map();
function warm(n, i) {
  const u = src(n, i); if (ready.has(u)) return; ready.set(u, '');
  fetch(u).then(r => r.ok ? r.blob() : Promise.reject()).then(b => ready.set(u, URL.createObjectURL(new Blob([b], {type: 'audio/mpeg'})))).catch(() => {});
}
const warmSurah = n => { warm(1, 0); if (S(n).full) S(n).a.forEach((_, i) => warm(n, i)); };
let loaded = null;
function stop() { job = null; cancelAnimationFrame(raf); au.pause(); lit(null); }
// play ayah i of surah n, or only words from..to; resolves true when finished, false when interrupted
function say(n, i, {from = null, to = from, track = true} = {}) {
  cancelAnimationFrame(raf);
  return new Promise(async done => {
    if (job) job.end(false);
    const me = job = {end: v => { if (me.over) return; me.over = true; cancelAnimationFrame(raf); lit(null); done(v); }};
    const ws = S(n).a[i].w, url = src(n, i); track = track && !!S(n).full;
    const t0 = from === null ? 0 : Math.max(0, ws[from][2] - 40) / 1000, t1 = from === null || to === ws.length - 1 ? Infinity : ws[to][3] / 1000;
    au.onended = () => { if (job === me) { job = null; me.end(true); } };
    au.onerror = () => { if (job === me) { job = null; loaded = null; me.end(false); toast(!S(n).full && self !== top ? 'В этом просмотре звучат только 21 сура. Остальные заиграют, когда приложение будет на своём сайте.' : 'Запись не загрузилась. Проверьте интернет.'); } };
    if (loaded !== url) { au.src = ready.get(url) || url; loaded = url; }
    au.playbackRate = au.defaultPlaybackRate = st.rate;
    try { au.currentTime = t0; } catch {}
    if (t0 && au.readyState < 1) au.addEventListener('loadedmetadata', () => { if (job === me) au.currentTime = t0; }, {once: true});
    try { await au.play(); } catch (e) { if (job === me && e.name !== 'AbortError') { job = null; me.end(false); } return; }
    const tick = () => {
      if (job !== me) return me.end(false);
      const ms = au.currentTime * 1000;
      if (au.currentTime >= t1) { job = null; au.pause(); return me.end(true); }
      if (track) { let k = ws.findIndex(w => ms < w[3]); lit(k < 0 || ms < ws[0][2] - 60 ? null : `${n}:${i}:${k}`); }
      raf = requestAnimationFrame(tick);
    };
    tick();
  });
}
let litId = null;
function lit(id) {
  if (id === litId) return; litId = id;
  $$('.w.on').forEach(e => e.classList.remove('on'));
  if (id) $$(`.w[data-w="${id}"]`).forEach(e => e.classList.add('on'));
}
let toastT;
function toast(t) { let e = $('#toast'); if (!e) { e = document.createElement('div'); e.id = 'toast'; e.setAttribute('role', 'status'); document.body.append(e); } e.textContent = t; e.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => e.hidden = true, 4000); }

// ---- shared pieces ----
const legend = () => `<ul class="legend" aria-label="Цвета таджвида">${Object.entries(COLORS).map(([c, x]) => `<li><i class="b-${c}"></i><b>${x.name}</b><span>${x.hint}</span></li>`).join('')}</ul>`;
const BASMALA = '<p class="basmala ar" dir="rtl" lang="ar">' + ayahHTML(1, 0) + '</p>';
function starBand() {      // eight-point star ornament for the surah title
  let g = ''; for (let i = 0; i < 26; i++) for (let j = 0; j < 3; j++) { const x = i * 56 + (j % 2) * 28, y = j * 48; g += `<g transform="translate(${x} ${y})"><rect x="-15" y="-15" width="30" height="30"/><rect x="-15" y="-15" width="30" height="30" transform="rotate(45)"/><circle r="8"/></g>`; }
  return `<svg class="stars" viewBox="0 0 1400 96" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${g}</svg>`;
}
const surahOptions = n => INDEX.map(([k, ru, mean]) => `<option value="${k}" ${k === n ? 'selected' : ''}>${k}. ${ru} (${mean})</option>`).join('');
const sizeCtl = () => `<div class="size"><button data-size="-1" aria-label="Мельче текст">А−</button><button data-size="1" aria-label="Крупнее текст">А+</button></div>`;
const SIZES = [.8, 1, 1.25, 1.5];
const applySize = () => document.documentElement.style.setProperty('--k', SIZES[st.size]);

// ---- word card: hear one word, see its rules ----
let sheetFrom = null;
function openSheet(id) {
  const [n, i, j] = id.split(':').map(Number), w = wordAt(id); sheetFrom = id;
  const full = S(n).full;
  const rs = [...new Set(w[1].map(r => r[0]))];
  sheet.innerHTML = `<div class="card" role="dialog" aria-label="Слово"><p class="big ar" dir="rtl" lang="ar"><span class="w" data-w="${id}"></span></p>
    <button class="main" id="hearWord">${ic('ear')}${full ? 'Послушать слово' : 'Послушать весь аят'}</button>
    ${rs.length ? `<ul class="rules">${rs.map(r => `<li><i class="b-${RULES[r][0]}"></i><div><b>${COLORS[RULES[r][0]].name}: ${RULES[r][1]}</b><p>${RULES[r][2]}</p></div></li>`).join('')}</ul>` : '<p>Здесь нет особых правил. Читайте слово ровно.</p>'}
    <button class="plain" id="closeSheet">Закрыть</button></div>`;
  sheet.hidden = false; paintAll(sheet);
  $('#hearWord').onclick = () => say(n, i, full ? {from: j} : {}); $('#closeSheet').onclick = closeSheet;
  $('#hearWord').focus({preventScroll: true}); if (full) say(n, i, {from: j});
}
function closeSheet() { sheet.hidden = true; stop(); $(`#app .w[data-w="${sheetFrom}"]`)?.focus?.(); }
sheet.onclick = e => { if (e.target === sheet) closeSheet(); };
addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.hidden) closeSheet(); });

// ================= 1. Mushaf =================
const M = {i: 0, playing: false};
let target = null, opened = false;        // ayah to open at; whether the saved place was already offered
const PAUSES = [['ۘ', 'Остановитесь обязательно'], ['ۗ', 'Лучше остановиться'], ['ۚ', 'Можно остановиться, можно продолжить'], ['ۖ', 'Можно остановиться, лучше продолжить'], ['ۛ', 'Стоит парой: остановитесь только на одном из двух']];
function open(n, i = null) { stop(); st.last = n; target = i; save(); if (location.hash === '#mushaf') render(); else location.hash = 'mushaf'; }
async function mushaf() {
  if (!opened && location.hash !== '#search') { const p = st.mark || (st.heard?.i ? st.heard : null); if (p && target === null) { st.last = p.n; target = p.i; toast('Продолжаем: ' + placeOf(p)); } }
  opened = true;
  const n = st.last, me = runId;
  if (!S(n)) {
    app.innerHTML = '<section class="mushaf"><p class="wait" role="status">Открываем суру…</p></section>';
    try { await load(n); } catch { if (me === runId) { app.innerHTML = '<section class="mushaf"><p class="wait">Сура не загрузилась. Проверьте интернет.</p><button class="main" id="again">Попробовать ещё раз</button></section>'; $('#again').onclick = render; } return; }
    if (me !== runId) return;
  }
  const s = S(n), at = target; target = null; M.playing = false; M.i = at ?? 0;
  app.innerHTML = `<section class="mushaf">
    <form class="find" role="search"><label for="q">Найти суру и аят</label><div><input id="q" type="search" placeholder="мулк 12" autocomplete="off" enterkeyhint="search"><button class="main">${ic('find')}Найти</button></div><div id="hits" role="status"></div></form>
    <div id="places"></div>
    <div class="pick"><label for="surah">Сура</label><select id="surah">${surahOptions(n)}</select></div>
    <div class="tune">${sizeCtl()}<button id="slow" aria-pressed="${st.rate < 1}">Медленно</button></div>
    <div class="unwan">${starBand()}<div><b class="ar" dir="rtl" lang="ar">${s.ar}</b><span>${s.ru}, ${ayatN(s.a.length)}</span></div></div>
    ${legend()}
    <details class="stops"><summary>Знаки остановки</summary><ul>${PAUSES.map(([c, t]) => `<li><b class="ar" lang="ar">ـ${c}</b>${t}</li>`).join('')}</ul></details>
    ${n === 1 || n === 9 ? '' : BASMALA}
    <ol class="ayat">${s.a.map((a, i) => `<li data-a="${i}"><p class="ar" dir="rtl" lang="ar">${ayahHTML(n, i)}&nbsp;<span class="num">${arNum(i + 1)}</span></p><p class="tr"></p><div class="notes"></div>
      <div class="acts"><button class="hear" data-hear="${i}">${ic('ear')}Слушать аят ${i + 1}</button><button class="mark" data-mark="${i}"></button></div></li>`).join('')}</ol>
    <div class="foot"><label for="tr">Перевод</label><select id="tr">${TR.map(([t], i) => `<option value="${i}" ${i === st.tr ? 'selected' : ''}>${t}</option>`).join('')}</select>
      <button class="plain" id="nextS">${n < 114 ? 'Следующая: ' + nameOf(n + 1) : 'К началу: Аль-Фатиха'}</button>
      ${s.full ? '<button class="main wide" id="toHifz">Учить эту суру наизусть</button>' : ''}</div>
    </section>
    <div class="bar"><button id="prevA" aria-label="Предыдущий аят">${ic('prev')}</button><button id="playA" class="main"></button><button id="nextA" aria-label="Следующий аят">${ic('next')}</button><button id="findA">${ic('find')}Найти</button></div>`;
  paintAll(); drawTr(); drawPlay(); drawMarks(); warmSurah(n); finder();
  $('#surah').onchange = e => open(+e.target.value);
  if (s.full) $('#toHifz').onclick = () => goHifz(n);
  $('#nextS').onclick = () => open(n % 114 + 1);
  $('#tr').onchange = e => { st.tr = +e.target.value; save(); drawTr(); };
  $('#playA').onclick = () => M.playing ? (M.playing = false, stop(), drawPlay()) : run(M.i);
  $('#prevA').onclick = () => run(Math.max(0, M.i - 1)); $('#nextA').onclick = () => run(Math.min(s.a.length - 1, M.i + 1));
  $('#slow').onclick = e => { st.rate = st.rate < 1 ? 1 : .75; au.playbackRate = st.rate; e.currentTarget.setAttribute('aria-pressed', st.rate < 1); save(); };
  $('#findA').onclick = () => { scrollTo(0, 0); $('#q').focus(); };
  if (location.hash === '#search') $('#q').focus(); else if (at !== null) reach(at); else scrollTo(0, 0);
}
// long surahs are laid out piece by piece, so aim a few times
function reach(i) {
  const li = $(`.ayat li[data-a="${i}"]`); if (!li) return; li.classList.add('here');
  const me = runId; let k = 0; const aim = () => { if (me !== runId || !li.isConnected) return; li.scrollIntoView({block: 'start'}); if (++k < 5) setTimeout(aim, 70); }; aim();
}
function finder() {
  const q = $('#q'), box = $('#hits');
  const draw = () => {
    if (!q.value.trim()) { box.innerHTML = ''; return null; }
    const f = Search(q.value, st.last);
    box.innerHTML = (f.note ? `<p>${f.note}</p>` : '') + f.hits.map(h => `<button type="button" data-open="${h.n}:${h.i ?? ''}"><b>${nameOf(h.n)}${h.i === null ? '' : ', аят ' + (h.i + 1)}</b><span>${INDEX[h.n - 1][2]}, сура ${h.n}</span></button>`).join('');
    return f;
  };
  q.oninput = draw;
  $('.find').onsubmit = e => { e.preventDefault(); const f = draw(); if (!f) return q.focus(); if (f.hits.length && !f.stop) { q.blur(); open(f.hits[0].n, f.hits[0].i); } };
}
const same = (p, q) => !!p && !!q && p.n === q.n && p.i === q.i;
function drawMarks() {
  $$('.mark').forEach(b => { const on = same(st.mark, {n: st.last, i: +b.dataset.mark}); if (b.innerHTML && (b.getAttribute('aria-pressed') === 'true') === on) return; b.setAttribute('aria-pressed', on); b.innerHTML = ic('mark') + (on ? 'Место сохранено' : 'Сохранить место'); });
  const box = $('#places'); if (!box) return;
  const list = [st.mark && ['Продолжить с закладки', st.mark], st.heard && !same(st.heard, st.mark) && ['Недавно слушали', st.heard]].filter(Boolean);
  box.innerHTML = list.map(([t, p]) => `<button data-open="${p.n}:${p.i}">${ic('mark')}<span><b>${t}</b>${placeOf(p)}</span></button>`).join('');
}
function drawTr() { $$('.ayat .tr').forEach((p, i) => { p.hidden = st.tr === NO_TR; p.textContent = p.hidden ? '' : trText(st.last, i, st.tr); p.nextElementSibling.innerHTML = notesHTML(st.last, i, st.tr); }); }
function drawPlay() {
  const b = $('#playA'); if (!b) return;
  b.innerHTML = M.playing ? ic('pause') + 'Пауза' : ic('play') + (M.i ? 'Дальше' : 'Слушать');
  $$('.ayat li').forEach((l, i) => l.classList.toggle('now', M.playing && i === M.i));
}
let runId = 0;
async function run(i, only = false) {
  const n = st.last, me = ++runId; M.playing = true;
  if (i === 0 && n !== 1 && n !== 9 && !only) { M.i = 0; drawPlay(); const ok = await say(1, 0); if (me !== runId || !ok) { if (me === runId) { M.playing = false; drawPlay(); } return; } }
  for (; i < S(n).a.length; i++) {
    M.i = i; st.heard = {n, i}; save(); drawPlay(); drawMarks(); if (!S(n).full && S(n).a[i + 1]) { const x = new Audio(src(n, i + 1)); x.preload = 'auto'; }
    $(`.ayat li[data-a="${i}"]`)?.scrollIntoView({block: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth'});
    const ok = await say(n, i); if (me !== runId) return;
    if (!ok || only) { M.playing = false; drawPlay(); return; }
  }
  M.playing = false; M.i = 0; drawPlay();
}

// ================= 2. Lesson path =================
const lessonTitle = l => l.type === 'read' ? S(l.n).ru : l.title;
function path() {
  const next = LESSONS.findIndex(l => !st.done[l.id]), got = LESSONS.filter(l => st.done[l.id]).length;
  const part = {0: 'Буквы', 7: 'Огласовки', 9: 'Пять цветов', 14: 'Читаем суры'};
  app.innerHTML = `<section class="path"><div class="hello"><div><h2>${got ? (next < 0 ? 'Все уроки пройдены!' : 'Продолжим учиться') : 'Начнём с первых букв'}</h2><p>${got} ${plural(got, 'звезда', 'звезды', 'звёзд')} из ${LESSONS.length}</p></div>
    ${next < 0 ? '' : `<button class="main" data-lesson="${next}">${ic('play')}${lessonTitle(LESSONS[next])}</button>`}</div>
    <ol class="road">${LESSONS.map((l, i) => `${part[i] ? `<li class="part"><h3>${part[i]}</h3></li>` : ''}<li class="stop s${i % 4}"><button data-lesson="${i}" class="${st.done[l.id] ? 'done' : i === next ? 'cur' : ''}">
      <span class="tile ${l.type === 'color' ? 'b-' + l.color : ''}">${st.done[l.id] ? ic('star') : l.type === 'read' ? `<b>${l.n}</b>` : l.type === 'color' ? '' : `<b class="ar" dir="rtl" lang="ar">${l.show.split(' ')[l.type === 'letters' ? 3 : 0]}</b>`}</span><span class="cap">${lessonTitle(l)}${st.done[l.id] ? '<em>пройдено</em>' : ''}</span></button></li>`).join('')}</ol></section>`;
}
// words with trustworthy timing, short enough for a child
const POOL = []; for (const s of SURAHS) s.a.forEach((a, i) => a.w.forEach((w, j) => { if (w[4] && w[0].length < 15 && w[3] - w[2] > 350) POOL.push({n: s.n, i, j, w}); }));
const find = (f, k = 3) => { const seen = new Set(); return shuffle(POOL.filter(f)).sort((a, b) => a.w[0].length - b.w[0].length).slice(0, 14).filter(p => !seen.has(p.w[0]) && seen.add(p.w[0])).slice(0, k); };
const norm = c => 'أإآٱ'.includes(c) ? 'ا' : c;
const pid = p => `${p.n}:${p.i}:${p.j}`;
let L = null;
function startLesson(k) {
  stop(); const l = LESSONS[k]; L = {l, k, steps: [], at: 0};
  if (l.type === 'letters') {
    l.letters.forEach(c => L.steps.push({t: 'letter', c}));
    shuffle(l.letters).forEach(c => L.steps.push({t: 'quiz', q: 'Какая это буква?', big: c, opts: shuffle(l.letters).map(x => ({html: LETTERS[x][0], ok: x === c}))}));
    shuffle(l.letters).slice(0, 2).forEach(c => L.steps.push({t: 'quiz', q: `${say2('Найди', 'Найдите')} букву «${LETTERS[c][0]}»`, opts: shuffle(l.letters).map(x => ({html: `<span class="ar" lang="ar">${x}</span>`, ok: x === c}))}));
  } else if (l.type === 'signs') {
    l.signs.forEach(s => L.steps.push({t: 'sign', s}));
    shuffle(l.signs).forEach(s => L.steps.push({t: 'quiz', q: 'Как называется знак?', big: s[0], opts: shuffle(l.signs).map(x => ({html: x[1], ok: x === s}))}));
  } else if (l.type === 'color') {
    const mine = w => w[1].some(r => RULES[r[0]][0] === l.color);
    // the rule must be fully heard inside one word, not continue into the next
    const whole = p => p.w[1].some(r => RULES[r[0]][0] === l.color && (r[2] < p.w[0].length || p.j === S(p.n).a[p.i].w.length - 1));
    L.steps.push({t: 'color', c: l.color, ex: find(whole, 4)});
    for (const p of find(whole, 3)) {
      const other = find(q => !mine(q.w) && q.w[1].length, 2);
      L.steps.push({t: 'quiz', q: `Где правило «${COLORS[l.color].name}»?`, opts: shuffle([{p, ok: true}, ...other.map(p => ({p, ok: false}))])});
    }
  } else S(l.n).a.forEach((a, i) => L.steps.push({t: 'read', n: l.n, i}));
  for (const x of L.steps) if (x.t === 'read') warm(x.n, x.i);
  lesson();
}
function lesson() {
  clearPaint(); const {l, steps, at} = L, x = steps[at], end = at >= steps.length;
  const head = `<div class="lhead"><button id="quit" class="plain">${ic('back')}К дорожке</button><div class="prog" role="progressbar" aria-valuenow="${at}" aria-valuemax="${steps.length}" aria-label="Ход урока"><i style="width:${at / steps.length * 100}%"></i></div></div>`;
  let h = '';
  if (end) {
    st.done[l.id] = 1; save();
    h = `<div class="win">${ic('star').replace('ic', 'ic huge')}<h2>${say2('Молодец!', 'Отлично!')}</h2><p>Урок «${lessonTitle(l)}» пройден. ${say2('Звезда твоя.', 'Вы получили звезду.')}</p>${L.k < LESSONS.length - 1 ? `<button class="main" data-lesson="${L.k + 1}">Следующий: ${lessonTitle(LESSONS[L.k + 1])}</button>` : ''}${l.type === 'read' ? `<button id="learn">Учить суру наизусть</button>` : ''}</div>`;
  } else if (x.t === 'letter') {
    const [name, sound] = LETTERS[x.c], nj = NOJOIN.includes(x.c);
    x.ex ??= find(p => [...p.w[0]].some(c => norm(c) === x.c), 3);
    h = `<div class="letter"><p class="huge ar" dir="rtl" lang="ar">${x.c}</p><div><h2>${name}</h2><p>${sound}</p></div></div>
      <div class="forms" dir="rtl">${[['В начале', nj ? x.c : x.c + 'ـ'], ['В середине', nj ? 'ـ' + x.c : 'ـ' + x.c + 'ـ'], ['В конце', 'ـ' + x.c]].map(([n, f]) => `<div><b class="ar" lang="ar">${f}</b><span dir="ltr">${n}</span></div>`).join('')}</div>
      ${x.ex.length ? `<h3>${say2('Послушай', 'Послушайте')} букву в словах Корана</h3><div class="ex">${x.ex.map(p => `<button data-say="${pid(p)}">${ic('ear')}<span class="ar fw" dir="rtl" lang="ar" data-c="${x.c}">${p.w[0]}</span></button>`).join('')}</div>` : ''}`;
  } else if (x.t === 'sign') {
    x.ex ??= find(p => (x.s[3] === 'ٌ' ? /[ًٌٍ]/ : new RegExp(x.s[3])).test(p.w[0]), 3);
    h = `<div class="letter"><p class="huge ar" dir="rtl" lang="ar">${x.s[0]}</p><div><h2>${x.s[1]}</h2><p>${x.s[2]}</p></div></div><h3>${say2('Послушай', 'Послушайте')} в словах Корана</h3><div class="ex">${x.ex.map(p => `<button data-say="${pid(p)}">${ic('ear')}<span class="ar" dir="rtl" lang="ar">${p.w[0]}</span></button>`).join('')}</div>`;
  } else if (x.t === 'color') {
    const rs = Object.entries(RULES).filter(([r, v]) => v[0] === x.c && SURAHS.some(s => s.a.some(a => a.w.some(w => w[1].some(q => q[0] === r)))));
    h = `<div class="colorhead b-${x.c}"><h2>${COLORS[x.c].name}</h2><p>${COLORS[x.c].hint}</p></div>${x.c === 'soft' ? '<p>Обычные ا و ي после гласного тоже тянутся 2 счёта, их мы не раскрашиваем.</p>' : ''}<h3>${say2('Нажми и послушай', 'Нажмите и послушайте')}</h3><div class="ex">${x.ex.map(p => `<button data-say="${pid(p)}">${ic('ear')}<span class="ar" dir="rtl" lang="ar">${wordHTML(p.n, p.i, p.j)}</span></button>`).join('')}</div>
      <details><summary>Правила этого цвета</summary><ul class="rules">${rs.map(([, v]) => `<li><div><b>${v[1]}</b><p>${v[2]}</p></div></li>`).join('')}</ul></details>`;
  } else if (x.t === 'quiz') {
    h = `<h2 class="q">${x.q}</h2>${x.big ? `<p class="huge ar mid" dir="rtl" lang="ar">${x.big}</p>` : ''}<div class="opts">${x.opts.map((o, i) => `<button data-opt="${i}">${o.p ? `<span class="ar" dir="rtl" lang="ar">${wordHTML(o.p.n, o.p.i, o.p.j)}</span>` : o.html}</button>`).join('')}</div><p class="say" role="status"></p>`;
  } else {
    h = `<h2 class="q">${say2('Прочитай вслух, потом проверь себя', 'Прочитайте вслух, потом проверьте себя')}</h2><p class="read ar" dir="rtl" lang="ar">${ayahHTML(x.n, x.i)}</p>${trBlock(x.n, x.i)}<div class="two"><button class="main" id="hearAyah">${ic('ear')}Как читает чтец</button></div><p class="say">${say2('Нажми', 'Нажмите')} на слово, чтобы услышать только его.</p>`;
  }
  app.innerHTML = `<section class="lesson">${head}<div class="box">${h}</div>${end ? '' : `<div class="lfoot">${at ? `<button class="plain" id="back">Назад</button>` : ''}<button class="main" id="go" ${x.t === 'quiz' && !x.ok ? 'disabled' : ''}>Дальше</button></div>`}</section>`;
  paintAll(); document.body.classList.add('busy'); scrollTo(0, 0);
  for (const p of [...(x?.ex || []), ...(x?.opts || []).map(o => o.p).filter(Boolean)]) warm(p.n, p.i);
  $$('.fw').forEach(e => { const t = e.textContent, r = []; [...t].forEach((c, i) => { if (norm(c) === e.dataset.c) { let b = i + 1; while (b < t.length && /\p{Mn}/u.test(t[b])) b++; r.push(['focus', i, b]); } }); paintWord(e, t, r); });
  $('#quit').onclick = () => { L = null; stop(); render(); };
  if (end) { if ($('#learn')) $('#learn').onclick = () => goHifz(l.n); return; }
  $('#go').onclick = () => { stop(); L.at++; lesson(); }; if (at) $('#back').onclick = () => { stop(); L.at--; lesson(); };
  if (x.t === 'read') $('#hearAyah').onclick = () => say(x.n, x.i);
  $$('[data-opt]').forEach(b => b.onclick = () => {
    const o = x.opts[b.dataset.opt]; b.classList.add(o.ok ? 'yes' : 'no');
    $('.say').textContent = o.ok ? 'Верно!' : say2('Не то. Посмотри внимательно и попробуй ещё.', 'Не то. Посмотрите внимательно и попробуйте ещё.');
    if (o.p) say(o.p.n, o.p.i, {from: o.p.j});
    if (o.ok) { x.ok = true; $('#go').disabled = false; }
  });
}

// ================= 3. Memorising =================
const DAY = 864e5, STEPS = [1, 3, 7, 14, 30, 60];
const day0 = (t = Date.now()) => { const d = new Date(t); return Math.floor((d - d.getTimezoneOffset() * 6e4) / DAY); };
let H = null;
function hifz() {
  const due = Object.entries(st.hifz).filter(([, v]) => v.due <= day0()).map(([k]) => +k);
  const cell = s => { const v = st.hifz[s.n], d = v && v.due - day0(); return `<button data-hifz="${s.n}" class="${v ? (d <= 0 ? 'due' : 'kept') : ''}"><b class="ar" dir="rtl" lang="ar">${s.ar}</b><span>${s.n}. ${s.ru}</span><em>${v ? d <= 0 ? 'повторить сегодня' : 'повтор через ' + d + ' ' + plural(d, 'день', 'дня', 'дней') : ayatN(s.a.length)}</em></button>`; };
  const order = [1, 112, 108, 110, 103, 114, 113, 111, 106, 109, 105, 107, 97, 104, 102, 101, 99, 100, 98, 96, 67];
  app.innerHTML = `<section class="hifz"><h2>${due.length ? 'Сегодня повторяем: ' + due.map(n => S(n).ru).join(', ') : 'Какую суру учим?'}</h2><p>Сначала самые короткие. Когда сура выучена, приложение само напомнит, в какой день её повторить.</p><div class="grid">${order.map(n => cell(S(n))).join('')}</div></section>`;
}
function startHifz(n) { stop(); H = {n, i: 0, mode: 0}; warmSurah(n); drill(); scrollTo(0, 0); }
const MODES = ['Слушаю', 'Повторяю', 'По памяти'];
let drillId = 0;
function drill() {
  clearPaint(); drillId++; const s = S(H.n), a = s.a[H.i], last = H.i === s.a.length - 1;
  app.innerHTML = `<section class="hifz drill"><div class="lhead"><button id="quit" class="plain">${ic('back')}Все суры</button><b>${s.ru}: аят ${H.i + 1} из ${s.a.length}</b>${sizeCtl()}</div>
    <div class="modes" role="group" aria-label="Шаг">${MODES.map((m, i) => `<button data-mode="${i}" aria-pressed="${i === H.mode}">${m}</button>`).join('')}</div>
    <p class="read ar ${H.mode === 2 ? 'hide' : ''}" dir="rtl" lang="ar">${ayahHTML(H.n, H.i)}</p>${trBlock(H.n, H.i)}
    <div class="turn" role="status"><p>${[say2('Послушай аят три раза и следи за словами.', 'Послушайте аят три раза и следите за словами.'), say2('Чтец прочитает, потом твоя очередь: повтори вслух.', 'Чтец прочитает, потом ваша очередь: повторите вслух.'), say2('Читай наизусть. Не помнишь слово? Нажми на пустую плитку.', 'Читайте наизусть. Забыли слово? Нажмите на пустую плитку.')][H.mode]}</p><div class="prog"><i style="width:0"></i></div></div>
    <div class="two">${H.mode < 2 ? `<button class="main" id="go">${ic('play')}Начать</button>` : `<button class="main" id="openAll">Проверить</button><button id="rec" hidden>Записать себя</button>`}</div>
    <div class="lfoot"><button class="plain" id="pa" ${H.i ? '' : 'disabled'}>Прошлый аят</button><button class="plain" id="na">${last ? 'Сура выучена' : 'Следующий аят'}</button></div></section>`;
  paintAll(); document.body.classList.add('busy');
  $('#quit').onclick = () => { H = null; stop(); drillId++; render(); };
  $$('[data-mode]').forEach(b => b.onclick = () => { stop(); H.mode = +b.dataset.mode; drill(); });
  $('#pa').onclick = () => { stop(); H.i--; H.mode = 0; drill(); };
  $('#na').onclick = () => { stop(); if (last) grade(); else { H.i++; H.mode = 0; drill(); } };
  if (H.mode < 2) $('#go').onclick = loop; else {
    $('#openAll').onclick = () => { $$('.read .w').forEach(w => w.classList.add('seen')); say(H.n, H.i); };
    recorder();
  }
}
async function loop() {
  const me = ++drillId, msg = $('.turn p'), bar = $('.turn i'), b = $('#go'), ws = S(H.n).a[H.i].w; b.disabled = true;
  for (let r = 1; r <= st.reps; r++) {
    msg.textContent = `${say2('Слушай', 'Слушайте')}: ${r} из ${st.reps}`; bar.style.width = '0';
    const ok = await say(H.n, H.i); if (me !== drillId) return; if (!ok) break;
    const wait = H.mode ? (ws.at(-1)[3] - ws[0][2]) * 1.4 + 1500 : 700;
    if (H.mode) { msg.textContent = say2('Теперь ты: повтори вслух', 'Теперь вы: повторите вслух'); const t0 = performance.now(); while (performance.now() - t0 < wait) { bar.style.width = Math.min(100, (performance.now() - t0) / wait * 100) + '%'; await new Promise(f => setTimeout(f, 60)); if (me !== drillId) return; } }
    else { await new Promise(f => setTimeout(f, wait)); if (me !== drillId) return; }
  }
  b.disabled = false; b.innerHTML = ic('play') + 'Ещё раз'; msg.textContent = H.mode ? 'Получилось? Дальше шаг «По памяти».' : 'Хорошо. Дальше шаг «Повторяю».'; bar.style.width = '0';
}
function grade() {
  const v = st.hifz[H.n]; clearPaint();
  app.innerHTML = `<section class="hifz win"><h2>${S(H.n).ru}: как прошло чтение наизусть?</h2><div class="grades"><button data-g="1">Легко</button><button data-g="0">С подсказками</button><button data-g="-1">Пока трудно</button></div></section>`;
  $$('[data-g]').forEach(b => b.onclick = () => {
    const g = +b.dataset.g, step = g > 0 ? Math.min(STEPS.length - 1, (v ? v.step : -1) + 1) : g < 0 ? 0 : Math.max(0, v ? v.step : 0);
    st.hifz[H.n] = {step, due: day0() + STEPS[step]}; save(); H = null; render(); toast(`Повторим через ${STEPS[step]} ${plural(STEPS[step], 'день', 'дня', 'дней')}.`);
  });
}
// own voice: only where the browser gives a microphone (not inside an embedded preview)
function recorder() {
  if (self !== top || !navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return;
  const b = $('#rec'); b.hidden = false; let mr, url;
  b.onclick = async () => {
    if (mr?.state === 'recording') return mr.stop();
    if (url) { new Audio(url).play(); return; }
    try {
      stop(); const s = await navigator.mediaDevices.getUserMedia({audio: true}), parts = []; mr = new MediaRecorder(s);
      mr.ondataavailable = e => parts.push(e.data);
      mr.onstop = () => { s.getTracks().forEach(t => t.stop()); url = URL.createObjectURL(new Blob(parts, {type: mr.mimeType})); b.textContent = 'Послушать себя'; };
      mr.start(); b.textContent = 'Остановить запись';
    } catch { toast('Нет доступа к микрофону.'); }
  };
}

// ---- events and routing ----
document.addEventListener('click', e => {
  const t = e.target.closest('[data-lesson],[data-hifz],[data-say],[data-hear],[data-size],[data-mark],[data-open],.w'); if (!t || sheet.contains(t)) return;
  const d = t.dataset;
  if (d.lesson) startLesson(+d.lesson);
  else if (d.hifz) startHifz(+d.hifz);
  else if (d.say) { const [n, i, j] = d.say.split(':').map(Number); say(n, i, {from: j}); }
  else if (d.hear) run(+d.hear, true);
  else if (d.open) { const [n, i] = d.open.split(':'); open(+n, i === '' ? null : +i); }
  else if (d.mark) { const p = {n: st.last, i: +d.mark}; st.mark = same(st.mark, p) ? null : p; save(); drawMarks(); toast(st.mark ? `Место сохранено: ${placeOf(p)}. В следующий раз откроем здесь.` : 'Закладка убрана.'); }
  else if (d.size) { st.size = Math.max(0, Math.min(3, st.size + +d.size)); applySize(); save(); }
  else if (d.w && !t.closest('button')) {
    const [n, i, j] = d.w.split(':').map(Number);
    if (t.closest('.hide') && !t.classList.contains('seen')) { t.classList.add('seen'); say(n, i, {from: j}); }
    else if (t.closest('.lesson')) say(n, i, {from: j});
    else { runId++; drillId++; M.playing = false; drawPlay(); const go = $('.drill #go'); if (go) go.disabled = false; openSheet(d.w); }
  }
});
const VIEWS = {mushaf, path, hifz};
const home = () => role === 'child' ? 'path' : 'mushaf';
let wanted = null;                       // surah to open in the memorising section
function goHifz(n) { stop(); L = null; wanted = n; if (location.hash === '#hifz') render(); else location.hash = 'hifz'; }
function welcome() {
  runId++; drillId++; stop(); clearPaint(); L = H = null; sheet.hidden = true; document.body.className = 'ask busy';
  const pic = {child: '<rect x="18" y="26" width="84" height="84" rx="20" class="p1"/><text x="60" y="78" text-anchor="middle" class="ar">ب</text><path d="M96 4l6 13 14 2-10 10 2 14-12-7-12 7 2-14-10-10 14-2z" class="p2"/>',
    adult: '<path d="M60 40C44 26 24 26 8 32v52c16-6 36-6 52 8 16-14 36-14 52-8V32c-16-6-36-6-52 8z" class="p1"/><path d="M60 46C46 35 30 34 16 38v36c15-4 30-2 44 8 14-10 29-12 44-8V38c-14-4-30-3-44 8z" class="p3"/><path d="M60 46v36M26 48c9-1 18 1 25 5M26 60c9-1 18 1 25 5M94 48c-9-1-18 1-25 5M94 60c-9-1-18 1-25 5" class="ln"/><path d="M28 112L92 92M92 112L28 92" class="leg"/>'};
  app.innerHTML = `<section class="who">${starBand()}<h1>Коран для начинающих</h1><h2>Кто будет учиться?</h2><div class="cards">
    <button data-role="child"><svg viewBox="0 0 120 120" aria-hidden="true">${pic.child}</svg><b>Ребёнок</b><span>Буквы, задания и звёзды</span></button>
    <button data-role="adult"><svg viewBox="0 0 120 120" aria-hidden="true">${pic.adult}</svg><b>Взрослый</b><span>Крупный текст, чтец и перевод</span></button></div>
    <p>Поменять можно в любой момент. Успехи хранятся отдельно.</p></section>`;
  $$('[data-role]').forEach(b => b.onclick = () => {
    role = b.dataset.role; put(ROLE, role); loadState(); applySize(); scrollTo(0, 0); opened = false; target = null;
    if (location.hash === '#' + home()) render(); else location.hash = home();
  });
}
function render() {
  if (!role) return welcome();
  const v = location.hash === '#search' ? 'mushaf' : VIEWS[location.hash.slice(1)] ? location.hash.slice(1) : home();
  $('#who').textContent = role === 'child' ? 'Ребёнок' : 'Взрослый';
  const due = Object.values(st.hifz).filter(x => x.due <= day0()).length;
  $('#due').textContent = due ? `повторить: ${due}` : 'учим по аяту';
  runId++; drillId++; clearPaint(); document.body.className = v;
  $$('#tabs a').forEach(a => a.hash === '#' + v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  VIEWS[v]();
  if (v === 'hifz' && wanted) startHifz(wanted);
  wanted = null;
}
$('#who').onclick = welcome;
addEventListener('hashchange', () => { stop(); sheet.hidden = true; L = H = null; scrollTo(0, 0); render(); });
if (role) { loadState(); applySize(); }
render();
}

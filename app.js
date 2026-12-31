{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const app = $('#app'), sheet = $('#sheet');
// bundled surahs are here at once, the others are loaded when opened
const book = new Map(SURAHS.map(s => [s.n, {...s, full: true}]));
const S = n => book.get(n);
const nameOf = n => INDEX[n - 1][1];
const placeOf = p => `${nameOf(p.n)}, аят ${p.i + 1}`;
const fileOf = n => `data/${String(n).padStart(3, '0')}.json`;
// the same words written the way the Madinah font needs them (hafs.js, hafs/NNN.json); the first text stays for Amiri, search and rules
const hafs = new Map(Object.entries(window.HAFS || {}).map(([n, a]) => [+n, a]));
let fits = true;                         // whether this browser draws the Madinah font correctly, see tryFont
const medina = () => st.font !== 'amiri' && fits;
const has = n => book.has(n) && (!medina() || hafs.has(n));
async function loadHafs(n) { const r = await fetch(`hafs/${String(n).padStart(3, '0')}.json`); if (!r.ok) throw Error(r.status); hafs.set(n, await r.json()); }
async function load(n) {
  // without the second text the surah is still shown, in Amiri
  const second = medina() && !hafs.has(n) ? loadHafs(n).catch(() => {}) : null;
  if (!book.has(n)) {
    const r = await fetch(fileOf(n)); if (!r.ok) throw Error(r.status);
    let s = await r.json(); if (s.a[0].tr.length < 4) s = await freshText(n) || s;
    book.set(n, s);
  }
  await second;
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
  st = {size: role === 'child' ? 1 : 2, rate: 1, font: 'hafs', tr: 0, last: 1, done: {}, hifz: {}, reps: 3, read: {}, view: 'ayah'};
  try { st = {...st, ...JSON.parse(memory[role] || get(KEYS[role]) || before || '{}')}; } catch {}
  // the list of translations changed: everyone gets al-Muntakhab once, «Без перевода» (it was number 3) stays
  if (st.trList !== 2) { st.tr = st.tr === 3 ? NO_TR : 0; st.trList = 2; }
}
const save = () => { memory[role] = JSON.stringify(st); put(KEYS[role], memory[role]); };
const say2 = (child, adult) => role === 'child' ? child : adult;

// ---- icons ----
const ICON = {
  play: 'M8 5v14l11-7z', pause: 'M7 5h4v14H7zM13 5h4v14h-4z', find: 'M10 3a7 7 0 105 12l5 5 2-2-5-5A7 7 0 0010 3zm0 3a4 4 0 110 8 4 4 0 010-8z', mark: 'M6 3h12v18l-6-4.500L6 21z', next: 'M6 5l9 7-9 7zM16 5h3v14h-3z', prev: 'M18 5l-9 7 9 7zM5 5h3v14H5z',
  ear: 'M4 9v6h4l5 5V4L8 9zM16 8a5 5 0 010 8v-2a3 3 0 000-4z', star: 'M12 2l3 6.6 7 .8-5.200 4.800 1.400 7L12 17.700 5.800 21.200l1.400-7L2 9.400l7-.8z', check: 'M9 17.500L3.500 12l2-2L9 13.500 18.500 4l2 2z', back: 'M15 4l2 2-6 6 6 6-2 2-8-8z', fwd: 'M9 4L7 6l6 6-6 6 2 2 8-8z'
};
const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[n]}"/></svg>`;

// ---- tajweed colours: always by whole letters, each with everything written on it, so that no letter is cut ----
function letters(t) {                    // [[from, to]]; pause marks and the signs ۞ ۩ belong to no letter
  const out = [];
  for (let i = 0; i < t.length; i++) {
    if (/[\u06d6-\u06db\u06de\u06e9 ]/.test(t[i])) continue;
    if (out.length && (/\p{Mn}/u.test(t[i]) || (t[i] === '\u0640' && !/[\u0654\u0655\u06e7\u06e8]/.test(t[i + 1] || '')))) out.at(-1)[1] = i + 1;
    else out.push([i, i + 1]);
  }
  return out;
}
function pieces(t, ranges) {             // [[colour or '', from, to]] over the whole word; of two rules on one letter the later one shows
  const c = Array(t.length).fill('');
  for (const [a, b] of letters(t)) for (const [k, f, e] of ranges) if (a < e && b > f) c.fill(k, a, b);
  const out = []; c.forEach((k, i) => { if (out.length && out.at(-1)[0] === k) out.at(-1)[2] = i + 1; else out.push([k, i, i + 1]); });
  return out;
}
// Chrome joins letters across spans. Safari does not: there the word stays one piece and the colour is laid through it,
// so the shape of the word never depends on the colours.
const THROUGH = /Apple/.test(navigator.vendor || '');
const waiting = new Set();
function paintWord(el, text, ranges, m = false) {           // ranges: [[colour, from, to]]; m: text for the Madinah font
  el.classList.toggle('m', m);
  const k = text.startsWith('۞ ') ? 2 : 0, z = text.endsWith(' ۩') ? text.length - 2 : text.length, word = text.slice(k, z);
  const t = document.createElement('span'), sign = x => { const e = document.createElement('span'); e.className = 'sign'; e.textContent = x; return e; }; t.className = 't';
  const ps = pieces(word, ranges.map(([c, a, b]) => [c, a - k, b - k])), any = ps.some(p => p[0]);
  if (THROUGH || !any) { t.textContent = word; if (any) { t.ps = ps; waiting.add(t); } }
  else t.append(...ps.map(([c, a, b]) => { if (!c) return word.slice(a, b); const e = document.createElement('span'); e.className = 't-' + c; e.textContent = word.slice(a, b); return e; }));
  el.replaceChildren(...(k ? [sign('۞'), ' '] : []), t, ...(z < text.length ? [' ', sign('۩')] : []));
}
function lay(list) {                     // first measure everything, then change it
  const all = list.filter(t => t.isConnected).map(t => {
    const w = t.getBoundingClientRect(), r = document.createRange(), n = t.firstChild; if (!w.width) return null;
    const at = t.ps.filter(p => p[0]).map(([c, a, b]) => { r.setStart(n, a); r.setEnd(n, b); const q = r.getBoundingClientRect(); return [q.left, q.right, c]; }).sort((x, y) => y[1] - x[1]);
    return [t, at, w];
  }).filter(Boolean);
  for (const [t, at, w] of all) {
    // the painted box is wider than the word by .35em on each side (.lit in style.css)
    const pad = t.classList.contains('lit') ? 0 : parseFloat(getComputedStyle(t).fontSize) * .35, right = w.right + pad, full = w.width + 2 * pad;
    let p = 0; const g = [], f = x => x.toFixed(2) + '%';
    for (const [l, q, c] of at) { const from = Math.max((right - q) / full * 100, p), to = Math.max((right - l) / full * 100, from); g.push(`currentColor ${f(p)} ${f(from)}`, `var(--${c}) ${f(from)} ${f(to)}`); p = to; }
    t.style.backgroundImage = `linear-gradient(to left,${g.join(',')},currentColor ${f(p)} 100%)`; t.classList.add('lit');
  }
}
const laid = () => { const l = [...waiting]; waiting.clear(); lay(l); };
// letters stand elsewhere once the font has arrived
if (THROUGH) document.fonts?.addEventListener?.('loadingdone', () => lay($$('.t').filter(t => t.ps)));
// Some browsers put the vowel signs of this font on the line instead of above the letter. A wrong sign is worse than another font,
// so the letter ba is drawn with and without a sign: if the letter itself moves or the sign is not above it, Amiri is used.
async function tryFont() {
  const face = '100px "KFGQPC HAFS"'; let good = false;
  try {
    if ((await document.fonts.load(face, 'ب')).length) {
      const x = Object.assign(document.createElement('canvas'), {width: 300, height: 400}).getContext('2d', {willReadFrequently: true}); x.textAlign = 'center';
      const ink = t => { x.clearRect(0, 0, 300, 400); x.font = face; x.fillText(t, 150, 250); const d = x.getImageData(0, 0, 300, 400).data; let a = 0, b = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 80) { b = Math.floor(i / 1200); a ||= b; } return [a, b]; };
      const [top, low] = ink('ب'); good = low > 0 && ['بَ', 'بُ'].every(t => { const [a, b] = ink(t); return Math.abs(b - low) < 4 && a < top - 10; });
    }
  } catch {}
  if (good === fits) return; fits = good; fontNote(); paintAll();
}
function fontNote() { const f = $('#font'); if (f) { f.value = medina() ? 'hafs' : 'amiri'; $('#fontNote').hidden = fits; f.options[0].disabled = !fits; } }
const colours = w => w[1].map(([r, a, b]) => [RULES[r][0], a, b]);
const wordHTML = (n, i, j) => `<span class="w" data-w="${n}:${i}:${j}"></span>`;
const ayahHTML = (n, i) => S(n).a[i].w.map((_, j) => wordHTML(n, i, j)).join(' ');
// the number never leaves the last word of its ayah
const numberedHTML = (n, i) => { const w = S(n).a[i].w.map((_, j) => wordHTML(n, i, j)); return [...w.slice(0, -1), `<span class="end">${w.at(-1)}&nbsp;<span class="num">${arNum(i + 1)}</span></span>`].join(' '); };
const hafsOf = (n, i, j) => { const w = medina() && hafs.get(n)?.[i][j]; return w ? Array.isArray(w) ? w : [w, []] : null; };
const wordAt = id => { const [n, i, j] = id.split(':').map(Number); return S(n).a[i].w[j]; };
const shown = id => hafsOf(...id.split(':').map(Number)) || wordAt(id);
// .pw: a word of the lessons without tajweed colours; with data-c the letter being learned stands out
function paintAll(root = app) {
  for (const el of $$('.w[data-w]', root)) { const w = shown(el.dataset.w); paintWord(el, w[0], colours(w), w !== wordAt(el.dataset.w)); }
  for (const el of $$('.pw', root)) { const w = shown(el.dataset.p), c = el.dataset.c; paintWord(el, w[0], c ? [...w[0]].flatMap((x, i) => norm(x) === c ? [['focus', i, i + 1]] : []) : [], w !== wordAt(el.dataset.p)); }
  laid();
}

// ---- player ----
const au = new Audio(); au.preload = 'auto'; au.preservesPitch = true;
let job = null, raf = 0;
const src = (n, i) => (S(n).full ? 'audio/suwayd/' : 'https://everyayah.com/data/Ayman_Sowaid_64kbps/') + String(n).padStart(3, '0') + String(i + 1).padStart(3, '0') + '.mp3';
// a second reciter for whole ayat in «Читать»: Mahmoud Khalil al-Husary, streamed from alquran.cloud (needs the internet, no word times).
// Lessons, memorising and single words always use Ayman Suwayd.
const husary = () => st.voice === 'husary' && document.body.classList.contains('mushaf');
const husarySrc = (n, i) => `https://cdn.islamic.network/quran/audio/64/ar.husary/${INDEX.slice(0, n - 1).reduce((k, s) => k + s[3], 0) + i + 1}.mp3`;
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
    const other = from === null && husary(), ws = S(n).a[i].w, url = other ? husarySrc(n, i) : src(n, i); track = track && !other && !!S(n).full;
    const t0 = from === null ? 0 : Math.max(0, ws[from][2] - 40) / 1000, t1 = from === null || to === ws.length - 1 ? Infinity : ws[to][3] / 1000;
    au.onended = () => { if (job === me) { job = null; me.end(true); } };
    au.onerror = () => { if (job === me) { job = null; loaded = null; me.end(false); toast(other ? 'Запись не загрузилась. Аль-Хусари играет только с интернетом. Без интернета выберите Аймана Сувейда.' : !S(n).full && self !== top ? 'В этом просмотре звучат только 21 сура. Остальные заиграют, когда приложение будет на своём сайте.' : 'Запись не загрузилась. Проверьте интернет.'); } };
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
  sheet.className = '';
  const [n, i, j] = id.split(':').map(Number), w = wordAt(id); sheetFrom = id;
  const full = S(n).full;
  const rs = [...new Set(w[1].map(r => r[0]))];
  sheet.innerHTML = `<div class="card" role="dialog" aria-label="Слово"><p class="big ar" dir="rtl" lang="ar"><span class="w" data-w="${id}"></span></p>
    ${window.WORDS?.[n]?.[i]?.[j] ? `<p class="mean">${WORDS[n][i][j]}</p>` : ''}
    <button class="main" id="hearWord">${ic('ear')}${full ? 'Послушать слово' : 'Послушать весь аят'}</button>
    ${rs.length ? `<ul class="rules">${rs.map(r => `<li><i class="b-${RULES[r][0]}"></i><div><b>${COLORS[RULES[r][0]].name}: ${RULES[r][1]}</b><p>${RULES[r][2]}</p></div></li>`).join('')}</ul>` : '<p>Здесь нет особых правил. Читайте слово ровно.</p>'}
    <button class="plain" id="closeSheet">Закрыть</button></div>`;
  sheet.hidden = false; paintAll(sheet);
  $('#hearWord').onclick = () => say(n, i, full ? {from: j} : {}).then(ok => { if (ok && !full && document.body.classList.contains('mushaf')) credit([[n, i]]); }); $('#closeSheet').onclick = closeSheet;
  $('#hearWord').focus({preventScroll: true}); if (full) say(n, i, {from: j});
}
function closeSheet() { sheet.hidden = true; sheet.className = ''; stop(); $$('.ay.sel').forEach(e => { e.classList.remove('sel'); e.focus({preventScroll: true}); }); $(`#app .w[data-w="${sheetFrom}"]`)?.focus?.(); }
sheet.onclick = e => { if (e.target === sheet) closeSheet(); };
addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.hidden) closeSheet(); });

// ================= Goal for the day =================
// st.read[day] = {n: ayat read, ok: goal reached, a: which ones, kept for the last days only}; the day is the phone's local date
const GOALS = [3, 5, 10, 20, 0], WEEK = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const goalOf = () => st.goal ?? (role === 'child' ? 3 : 5);
const idOf = (n, i) => `${n}:${i + 1}`;
const readToday = () => new Set(st.read[day0()]?.a);
function credit(list) {                  // returns how many of them are new today
  const d = day0(), x = st.read[d] || {n: 0, a: []}, had = new Set(x.a), k = had.size, goal = goalOf(), was = x.n;
  list.forEach(([n, i]) => had.add(idOf(n, i)));
  const fresh = had.size - k; if (!fresh) return 0;
  x.a = [...had]; x.n += fresh; if (goal && x.n >= goal) x.ok = 1; st.read[d] = x;
  for (const q in st.read) if (q < d - 2) delete st.read[q].a;
  save(); drawDaily();
  if (goal && was < goal && x.n >= goal) toast(say2('Молодец! Цель на сегодня выполнена.', 'Цель на сегодня выполнена. Хороший день.'));
  return fresh;
}
function streak() { let d = day0(), k = 0; if (!st.read[d]?.ok) d--; while (st.read[d]?.ok) { k++; d--; } return k; }
const todayText = () => { const n = st.read[day0()]?.n || 0, g = goalOf(); return 'Сегодня: ' + (g ? `${n} из ${g} аятов` : ayatN(n)); };
let shownDay = null;
function drawDaily() {
  const box = $('#daily'), d = day0(); shownDay = d; drawRead(); if (!box) return;
  const n = st.read[d]?.n || 0, g = goalOf(), k = streak(), past = Object.keys(st.read).some(q => q < d);
  $('#dayText').textContent = todayText();
  $('#dayBar').hidden = !g; $('#dayBar i').style.width = g ? Math.min(100, n / g * 100) + '%' : 0;
  $('#dayNote').textContent = !g ? '' : [n >= g ? 'Цель выполнена.' : '', k ? `${k} ${plural(k, 'день', 'дня', 'дней')} подряд` : past ? 'Начнём снова' : ''].filter(Boolean).join(' ');
  $('#week').innerHTML = [6, 5, 4, 3, 2, 1, 0].map(b => { const x = st.read[d - b], w = WEEK[(d - b + 4) % 7];
    return `<li class="${x?.ok ? 'ok' : x?.n ? 'some' : ''}" aria-label="${w}: ${x?.n ? ayatN(x.n) + (x.ok ? ', цель выполнена' : '') : 'нет чтения'}"><i>${x?.ok ? ic('check') : x?.n || ''}</i><span>${b ? w : 'сегодня'}</span></li>`; }).join('');
}
const dailyHTML = () => `<div id="daily"><div class="dayrow"><b id="dayText"></b><select id="goal" aria-label="Цель на день">${GOALS.map(g => `<option value="${g}" ${g === goalOf() ? 'selected' : ''}>${g ? `Цель: ${g}` : 'Без цели'}</option>`).join('')}</select></div>
  <div class="prog" id="dayBar"><i></i></div><p id="dayNote" role="status"></p><ul id="week" aria-label="Последние 7 дней"></ul></div>`;
function bindDaily() {
  drawDaily();
  $('#goal').onchange = e => { st.goal = +e.target.value; const x = st.read[day0()]; if (x && st.goal && x.n >= st.goal) x.ok = 1; save(); drawDaily(); };
}
// ---- plan for reading the whole Quran: st.kh = {len: days, start: first day, done: last page read, day, base: done when that day began} ----
const PLANS = [30, 60, 120, 365];
function khatm() {                       // what is left for today; the pages still unread are shared between the days still left
  const k = st.kh; if (!k) return null; const d = day0();
  if (k.day !== d) { k.day = d; k.base = k.done; save(); }
  const left = k.start + k.len - d, late = left < 1, need = Math.ceil(late ? LAST / k.len : (LAST - k.base) / left);
  return {...k, left, late, to: Math.min(LAST, k.base + need), over: k.done >= LAST};
}
function khatmHTML() {
  const k = khatm(), pages = (a, b) => a === b ? `страница ${a}` : `страницы ${a}–${b}`;
  if (!k || k.edit) return `<p>Весь Коран: 604 страницы. Выберите срок, приложение скажет, сколько читать сегодня.</p>
    <div class="khrow"><label for="khLen">Срок</label><select id="khLen">${PLANS.map(x => `<option value="${x}" ${x === (k?.len || 120) ? 'selected' : ''}>${x} дней, по ${Math.ceil(LAST / x)} ${plural(Math.ceil(LAST / x), 'странице', 'страницы', 'страниц')}</option>`).join('')}</select>
    <label for="khFrom">Начать со страницы</label><input id="khFrom" type="number" inputmode="numeric" min="1" max="${LAST}" value="${k && !k.over ? k.done + 1 : 1}"></div>
    <div class="khacts"><button class="main" id="khStart">Начать</button>${k ? '<button class="plain" id="khBack">Отмена</button>' : ''}</div>`;
  const bar = `<div class="prog"><i style="width:${k.done / LAST * 100}%"></i></div><p>Прочитано ${k.done} из ${LAST}${k.over ? '' : k.late ? '. Срок прошёл, читаем дальше в том же темпе' : `. Осталось дней: ${k.left}`}</p>`;
  if (k.over) return `<b>Хатм завершён. Альхамдулиллях!</b>${bar}<div class="khacts"><button class="main" id="khEdit">Начать новый</button></div>`;
  return `<b>${k.done >= k.to ? 'План на сегодня выполнен' : `Сегодня: ${pages(k.done + 1, k.to)}`}</b>${bar}
    <div class="khacts"><button class="main" id="khGo">Открыть страницу ${k.done + 1}</button><button class="plain" id="khEdit">Изменить</button></div>
    <p class="small">Дочитали страницу? Нажмите под ней «Прочитал страницу».</p>`;
}
function drawKhatm() {
  const box = $('#khatm div.in'); if (!box || !window.PAGES) return; box.innerHTML = khatmHTML(); const k = khatm();
  $('#khatm summary').textContent = !k ? 'План хатма' : k.over ? 'План хатма: завершён' : `План хатма: ${k.done >= k.to ? 'на сегодня выполнен' : `осталось ${k.to - k.done} стр.`}`;
  const on = (id, f) => { const b = $(id); if (b) b.onclick = f; };
  on('#khStart', () => { const p = +$('#khFrom').value; if (!(Number.isInteger(p) && p >= 1 && p <= LAST)) return $('#khFrom').focus(); const d = day0(); st.kh = {len: +$('#khLen').value, start: d, done: p - 1, day: d, base: p - 1}; save(); drawKhatm(); });
  on('#khEdit', () => { st.kh.edit = 1; drawKhatm(); });
  on('#khBack', () => { delete st.kh.edit; drawKhatm(); });
  on('#khGo', () => { const [n, a] = PAGES[st.kh.done]; stop(); st.view = 'page'; st.last = n; target = a - 1; save(); render(); });
}
function khatmRead(p) {                  // pages count in order; returns the message for the reader, if there is one
  const k = khatm(); if (!k || k.over || p <= k.done) return ''; if (p > k.done + 1) return `Засчитано. План хатма идёт по порядку, в нём следующая страница ${k.done + 1}.`;
  st.kh.done = p; delete st.kh.edit; save(); drawKhatm();
  return p >= LAST ? 'Хатм завершён. Альхамдулиллях!' : p === k.to ? 'План хатма на сегодня выполнен.' : p < k.to ? `План хатма: на сегодня осталось страниц ${k.to - p}.` : '';
}
// «Прочитано» buttons in both views
function drawRead() {
  const had = readToday();
  $$('[data-read]').forEach(b => { const on = had.has(b.dataset.read); if (b.innerHTML && (b.getAttribute('aria-pressed') === 'true') === on) return; b.setAttribute('aria-pressed', on); b.innerHTML = ic('check') + (on ? 'Засчитано' : 'Прочитано'); });
  const p = $('#pageRead'); if (p && pageNo) { const all = ayatOf(pageNo).every(([n, i]) => had.has(idOf(n, i))); p.setAttribute('aria-pressed', all); p.innerHTML = ic('check') + (all ? 'Страница засчитана' : 'Прочитал страницу'); }
}
function markRead(id) {
  const [n, a] = id.split(':').map(Number), goal = goalOf(), was = st.read[day0()]?.n || 0, k = credit([[n, a - 1]]);
  placeRead({n, i: a - 1});
  if (!k) toast('Этот аят сегодня уже засчитан.'); else if (!(goal && was < goal && was + k >= goal)) toast('Засчитано. ' + todayText());
}
// where to continue: a place the person marked or read on purpose wins over one that was only listened to or leafed through
const placeSeen = p => { st.heard = p; if (!st.mark) st.seen = null; save(); };
const placeRead = p => { st.heard = st.seen = p; save(); drawMarks(); };
const placeMark = p => { st.mark = same(st.mark, p) ? null : p; st.seen = null; save(); drawMarks(); toast(st.mark ? `Место сохранено: ${placeOf(p)}. В следующий раз откроем здесь.` : 'Закладка убрана.'); };
// a new day may begin while the app is open
const newDay = () => { if (role && shownDay !== null && shownDay !== day0()) { drawDaily(); drawKhatm(); } };
document.addEventListener('visibilitychange', newDay); setInterval(newDay, 20000);

// ================= 1. Mushaf =================
const M = {i: 0, playing: false};
let target = null, opened = false;        // ayah to open at; whether the saved place was already offered
const PAUSES = [['ۘ', 'Остановитесь обязательно'], ['ۗ', 'Лучше остановиться'], ['ۚ', 'Можно остановиться, можно продолжить'], ['ۖ', 'Можно остановиться, лучше продолжить'], ['ۛ', 'Стоит парой: остановитесь только на одном из двух']];
function open(n, i = null) { stop(); st.last = n; target = i; save(); if (location.hash === '#mushaf') render(); else location.hash = 'mushaf'; }
// the same top for both views
const readHead = n => `${dailyHTML()}
    <details id="khatm"><summary>План хатма</summary><div class="in"></div></details>
    <div class="views" role="group" aria-label="Как читать"><button data-view="ayah" aria-pressed="${!paged()}">По аятам</button><button data-view="page" aria-pressed="${paged()}">Страницей</button></div>
    <form class="find" role="search"><label for="q">Найти суру и аят</label><div><input id="q" type="search" placeholder="мулк 12" autocomplete="off" enterkeyhint="search"><button class="main">${ic('find')}Найти</button></div><div id="hits" role="status"></div></form>
    <div id="places"></div>
    <div class="pick"><label for="surah">Сура</label><select id="surah">${surahOptions(n)}</select></div>
    <div class="tune">${sizeCtl()}<button id="slow" aria-pressed="${st.rate < 1}">Медленно</button></div>
    <div class="fontrow"><label for="font">Шрифт Корана</label><select id="font"><option value="hafs">Мединский</option><option value="amiri" ${medina() ? '' : 'selected'}>Amiri</option></select><p id="fontNote" hidden>Мединский шрифт на этом устройстве не показать правильно, поэтому стоит Amiri.</p>
    <label for="voice">Чтец</label><select id="voice"><option value="suwayd">Айман Сувейд</option><option value="husary" ${st.voice === 'husary' ? 'selected' : ''}>Аль-Хусари</option></select><p id="voiceNote" ${st.voice === 'husary' ? '' : 'hidden'}>Аль-Хусари звучит только с интернетом и без подсветки слов. В уроках и заучивании остаётся Айман Сувейд.</p></div>`;
const STOPS = `<details class="stops"><summary>Знаки остановки</summary><ul>${PAUSES.map(([c, t]) => `<li><b class="ar" lang="ar">ـ${c}</b>${t}</li>`).join('')}</ul></details>`;
const trPick = () => `<label for="tr">Перевод</label><select id="tr">${TR.map(([t], i) => `<option value="${i}" ${i === st.tr ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
function bindHead() {
  fontNote();
  bindDaily(); drawKhatm(); drawMarks(); finder();
  $('#surah').onchange = e => open(+e.target.value); $('[data-copy]').onclick = copySheet;
  $('#font').onchange = e => { const p = nowAt; stop(); st.font = e.target.value; st.last = p.n; target = p.i; save(); render(); };
  $('#voice').onchange = e => { st.voice = e.target.value; $('#voiceNote').hidden = st.voice !== 'husary'; save(); stop(); runId++; M.playing = false; drawPlay(); };
  $('#slow').onclick = e => { st.rate = st.rate < 1 ? 1 : .75; au.playbackRate = st.rate; e.currentTarget.setAttribute('aria-pressed', st.rate < 1); save(); };
  $$('[data-view]').forEach(b => b.onclick = () => { if (b.dataset.view === st.view) return; const p = nowAt; stop(); st.view = b.dataset.view; st.last = p.n; target = p.i; save(); render(); });
}
let nowAt = {n: 1, i: 0};                 // the ayah both views agree on
async function mushaf() {
  if (!opened && location.hash !== '#search') { const p = st.seen || st.mark || (st.heard?.i ? st.heard : null); if (p && target === null) { st.last = p.n; target = p.i; toast('Продолжаем: ' + placeOf(p) + (paged() ? ', страница ' + pageOf(p.n, p.i) : '')); } }
  opened = true;
  if (paged()) return pageView();
  const n = st.last, me = runId;
  if (!has(n)) {
    app.innerHTML = '<section class="mushaf"><p class="wait" role="status">Открываем суру…</p></section>';
    try { await load(n); } catch { if (me === runId) { app.innerHTML = '<section class="mushaf"><p class="wait">Сура не загрузилась. Проверьте интернет.</p><button class="main" id="again">Попробовать ещё раз</button></section>'; $('#again').onclick = render; } return; }
    if (me !== runId) return;
  }
  const s = S(n), at = target; target = null; M.playing = false; M.i = at ?? 0;
  app.innerHTML = `<section class="mushaf">
    ${readHead(n)}
    <div class="unwan">${starBand()}<div><b class="ar" dir="rtl" lang="ar">${s.ar}</b><span>${s.ru}, ${ayatN(s.a.length)}</span></div></div>
    ${legend()}
    ${STOPS}
    ${n === 1 || n === 9 ? '' : BASMALA}
    <ol class="ayat">${s.a.map((a, i) => `<li data-a="${i}"><p class="ar" dir="rtl" lang="ar">${numberedHTML(n, i)}</p><p class="tr"></p><div class="notes"></div>
      <div class="acts"><button class="hear" data-hear="${i}">${ic('ear')}Слушать аят ${i + 1}</button><button class="read1" data-read="${n}:${i + 1}"></button><button class="mark" data-mark="${i}"></button></div></li>`).join('')}</ol>
    <div class="foot">${trPick()}<button class="plain" data-copy="1">Сохранить копию прогресса</button>
      <button class="plain" id="nextS">${n < 114 ? 'Следующая: ' + nameOf(n + 1) : 'К началу: Аль-Фатиха'}</button>
      ${s.full ? '<button class="main wide" id="toHifz">Учить эту суру наизусть</button>' : ''}</div>
    </section>
    <div class="bar"><button id="prevA" aria-label="Предыдущий аят">${ic('prev')}</button><button id="playA" class="main"></button><button id="nextA" aria-label="Следующий аят">${ic('next')}</button><button id="findA">${ic('find')}Найти</button></div>`;
  nowAt = {n, i: M.i};
  paintAll(); drawTr(); drawPlay(); warmSurah(n); bindHead();
  if (s.full) $('#toHifz').onclick = () => goHifz(n);
  $('#nextS').onclick = () => open(n % 114 + 1);
  $('#tr').onchange = e => { st.tr = +e.target.value; save(); drawTr(); };
  $('#playA').onclick = () => M.playing ? (M.playing = false, stop(), drawPlay()) : run(M.i);
  $('#prevA').onclick = () => run(Math.max(0, M.i - 1)); $('#nextA').onclick = () => run(Math.min(s.a.length - 1, M.i + 1));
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
  const box = $('#places'); if (!box) return; const last = st.seen || st.heard;
  const list = [st.mark && ['Продолжить с закладки', st.mark], last && !same(last, st.mark) && ['Недавно читали', last]].filter(Boolean);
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
    M.i = i; nowAt = {n, i}; placeSeen(nowAt); drawPlay(); drawMarks(); if ((husary() || !S(n).full) && S(n).a[i + 1]) { const x = new Audio(husary() ? husarySrc(n, i + 1) : src(n, i + 1)); x.preload = 'auto'; }
    $(`.ayat li[data-a="${i}"]`)?.scrollIntoView({block: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth'});
    const ok = await say(n, i); if (ok) credit([[n, i]]); if (me !== runId) return;
    if (!ok || only) { M.playing = false; drawPlay(); return; }
  }
  M.playing = false; M.i = 0; drawPlay();
}

// ---- the same section, page by page. PAGES and JUZ (pages.js) hold the first ayah of each page and juz ----
const paged = () => st.view === 'page' && !!window.PAGES;
const spot = (list, n, i) => { let a = 0, b = list.length - 1; while (a < b) { const m = (a + b + 1) >> 1, [s, y] = list[m]; if (s < n || (s === n && y <= i + 1)) a = m; else b = m - 1; } return a + 1; };
const pageOf = (n, i) => spot(PAGES, n, i), juzOf = (n, i) => spot(JUZ, n, i);
const LAST = 604;
function ayatOf(p) {                      // [[surah, index]] on the page
  let [n, a] = PAGES[p - 1]; const [en, ea] = PAGES[p] || [115, 1], out = [];
  while (n < en || (n === en && a < ea)) { out.push([n, a - 1]); if (++a > INDEX[n - 1][3]) { n++; a = 1; } }
  return out;
}
let pageNo = 0;
function pageView() {
  const at = target, n = st.last; target = null; M.playing = false;
  app.innerHTML = `<section class="mushaf paged">
    ${readHead(n)}
    <div id="page"></div>
    <button class="main wide" id="pageRead"></button>
    <form id="jump"><label for="pno">Страница</label><input id="pno" type="number" inputmode="numeric" min="1" max="${LAST}" required><button>Перейти</button></form>
    <div class="foot">${trPick()}<button class="plain" data-copy="1">Сохранить копию прогресса</button></div>
    ${legend()}${STOPS}
    </section>
    <div class="bar turnbar"><button id="nextP">${ic('back')}Следующая страница</button><button id="prevP">Предыдущая${ic('fwd')}</button></div>`;
  pageNo = 0; bindHead();
  $('#nextP').onclick = () => turn(1); $('#prevP').onclick = () => turn(-1);
  $('#tr').onchange = e => { st.tr = +e.target.value; save(); };
  $('#jump').onsubmit = e => { e.preventDefault(); const p = +$('#pno').value; if (p >= 1 && p <= LAST) { $('#pno').blur(); showPage(p, null, true); } };
  $('#pageRead').onclick = () => {
    const goal = goalOf(), was = st.read[day0()]?.n || 0, k = credit(ayatOf(pageNo)), [s, a] = PAGES[pageNo] || PAGES[pageNo - 1];
    placeRead({n: s, i: a - 1});
    const plan = khatmRead(pageNo);
    if (plan) toast(plan); else if (!k) toast('Эта страница сегодня уже засчитана.'); else if (!(goal && was < goal && was + k >= goal)) toast(`Засчитано: ${ayatN(k)}. ${todayText()}`);
  };
  let from = null; const box = $('#page');      // as in a printed mushaf, the next page is on the left: it is pulled to the right
  box.addEventListener('touchstart', e => { const t = e.touches[0]; from = e.touches.length === 1 && t.clientX > 20 && t.clientX < innerWidth - 20 ? [t.clientX, t.clientY] : null; }, {passive: true});
  box.addEventListener('touchend', e => { if (!from) return; const t = e.changedTouches[0], x = t.clientX - from[0], y = t.clientY - from[1]; from = null; if (Math.abs(x) > 60 && Math.abs(x) > 2 * Math.abs(y)) turn(x > 0 ? 1 : -1); }, {passive: true});
  showPage(pageOf(n, at ?? 0), at, at !== null && location.hash !== '#search');
  if (location.hash === '#search') $('#q').focus(); else if (at === null) scrollTo(0, 0);
}
const turn = d => { const p = pageNo + d; if (p >= 1 && p <= LAST) { const [n, a] = PAGES[p - 1]; showPage(p, null, true); placeSeen({n, i: a - 1}); drawMarks(); } };
addEventListener('keydown', e => { if (!$('#page') || !sheet.hidden || /INPUT|SELECT/.test(e.target.tagName)) return; if (e.key === 'ArrowLeft') turn(1); else if (e.key === 'ArrowRight') turn(-1); });
async function showPage(p, at, scroll) {
  stop(); pageNo = p; const me = ++runId, list = ayatOf(p), surahs = [...new Set(list.map(x => x[0]))], box = $('#page');
  const first = list[0], juz = [...new Set([juzOf(...first), juzOf(...list.at(-1))])];
  nowAt = at === null ? {n: first[0], i: first[1]} : {n: st.last, i: at}; st.last = nowAt.n; save(); $('#surah').value = st.last;
  $('#prevP').disabled = p === 1; $('#nextP').disabled = p === LAST; $('#pno').value = p; drawRead();
  const head = `<header class="phead"><b>${surahs.map(nameOf).join(', ')}</b><span>Джуз ${juz.join(' и ')}</span><span>Страница ${p}</span></header>`;
  if (!surahs.every(has)) {
    box.innerHTML = head + '<p class="wait" role="status">Открываем страницу…</p>';
    try { await Promise.all(surahs.map(load)); } catch { if (me === runId) { box.innerHTML = head + '<p class="wait">Страница не загрузилась. Проверьте интернет.</p><button class="main" id="again">Попробовать ещё раз</button>'; $('#again').onclick = () => showPage(p, at, scroll); } return; }
    if (me !== runId) return;
  }
  box.innerHTML = head + surahs.map(n => {
    const mine = list.filter(x => x[0] === n), s = S(n);
    return (mine[0][1] ? '' : `<div class="unwan">${starBand()}<div><b class="ar" dir="rtl" lang="ar">${s.ar}</b><span>${s.ru}, ${ayatN(s.a.length)}</span></div></div>${n === 1 || n === 9 ? '' : BASMALA}`) +
      `<p class="txt ar" dir="rtl" lang="ar">${mine.map(([, i]) => `<span class="ay" role="button" tabindex="0" data-ay="${n}:${i}">${numberedHTML(n, i)}</span>`).join(' ')}</p>`;
  }).join('');
  paintAll(box);
  if (at !== null) $(`.ay[data-ay="${nowAt.n}:${at}"]`)?.classList.add('here');
  if (scroll) { const a = at !== null && $('.ay.here'), y = a && a.getBoundingClientRect().top - box.getBoundingClientRect().top > innerHeight * .6 ? a.getBoundingClientRect().top - 90 : box.getBoundingClientRect().top - 8; scrollBy(0, y); }
  for (const q of [p + 1, p - 1]) if (q >= 1 && q <= LAST) for (const [n] of [ayatOf(q)[0], ayatOf(q).at(-1)]) load(n).catch(() => {});
}
// tapped ayah: translation, footnote and actions at the bottom
function ayahSheet(id) {
  const [n, i] = id.split(':').map(Number), el = $(`.ay[data-ay="${id}"]`), p = {n, i}; sheetFrom = null; nowAt = p; stop();
  $$('.ay.sel,.ay.here').forEach(e => e.classList.remove('sel', 'here')); el.classList.add('sel');
  sheet.className = 'low';
  sheet.innerHTML = `<div class="card" role="dialog" aria-label="${placeOf(p)}"><div class="cardhead"><b>${placeOf(p)}</b><button class="plain" id="closeSheet">Закрыть</button></div>
    <div class="cardtext">${st.tr === NO_TR ? '' : `<p class="tr">${trText(n, i, st.tr)}</p>`}<div class="notes">${notesHTML(n, i, st.tr)}</div></div>
    <div class="acts"><button class="main" id="hearAy"></button><button class="read1" data-read="${idOf(n, i)}"></button><button class="mark" id="markAy"></button></div></div>`;
  sheet.hidden = false; drawRead();
  const mark = () => { const on = same(st.mark, p); $('#markAy').setAttribute('aria-pressed', on); $('#markAy').innerHTML = ic('mark') + (on ? 'Место сохранено' : 'Сохранить место'); };
  const hear = on => { const b = $('#hearAy'); if (b) { b.dataset.on = on ? 1 : ''; b.innerHTML = on ? ic('pause') + 'Остановить' : ic('ear') + 'Слушать'; } };
  mark(); hear(false);
  $('#closeSheet').onclick = closeSheet; $('#markAy').onclick = () => { placeMark(p); mark(); };
  $('.card [data-read]').onclick = () => markRead(idOf(n, i));
  const mine = $('.card');
  $('#hearAy').onclick = async () => {
    if ($('#hearAy').dataset.on) { stop(); return hear(false); }
    hear(true); placeSeen(p); drawMarks(); const ok = await say(n, i); if (ok) credit([[n, i]]); if (mine.isConnected) hear(false);
  };
  const top = el.getBoundingClientRect().top; if (top < 10 || top > innerHeight * .3) scrollBy(0, top - 70);
  $('#hearAy').focus({preventScroll: true});
}
addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset?.ay) { e.preventDefault(); ayahSheet(e.target.dataset.ay); } });

// ================= 2. Lesson path =================
const lessonTitle = l => l.type === 'read' ? S(l.n).ru : l.title;
function path() {
  const next = LESSONS.findIndex(l => !st.done[l.id]), got = LESSONS.filter(l => st.done[l.id]).length;
  const part = {0: 'Буквы', 7: 'Огласовки', 9: 'Пять цветов', 14: 'Читаем суры'};
  app.innerHTML = `<section class="path"><div class="hello"><div><h2>${got ? (next < 0 ? 'Все уроки пройдены!' : 'Продолжим учиться') : 'Начнём с первых букв'}</h2><p>${got} ${plural(got, 'звезда', 'звезды', 'звёзд')} из ${LESSONS.length}</p></div>
    ${next < 0 ? '' : `<button class="main" data-lesson="${next}">${ic('play')}${lessonTitle(LESSONS[next])}</button>`}</div>
    <ol class="road">${LESSONS.map((l, i) => `${part[i] ? `<li class="part"><h3>${part[i]}</h3></li>` : ''}<li class="stop s${i % 4}"><button data-lesson="${i}" class="${st.done[l.id] ? 'done' : i === next ? 'cur' : ''}">
      <span class="tile ${l.type === 'color' ? 'b-' + l.color : ''}">${st.done[l.id] ? ic('star') : l.type === 'read' ? `<b>${l.n}</b>` : l.type === 'color' ? '' : `<b class="ar" dir="rtl" lang="ar">${l.type === 'letters' ? l.show.split(' ')[3] : signHTML(l.show.split(' ')[0])}</b>`}</span><span class="cap">${lessonTitle(l)}${st.done[l.id] ? '<em>пройдено</em>' : ''}</span></button></li>`).join('')}</ol></section>`;
}
// words with trustworthy timing, short enough for a child
const POOL = []; for (const s of SURAHS) s.a.forEach((a, i) => a.w.forEach((w, j) => { if (w[4] && w[0].length < 15 && w[3] - w[2] > 350) POOL.push({n: s.n, i, j, w}); }));
const find = (f, k = 3) => { const seen = new Set(); return shuffle(POOL.filter(f)).sort((a, b) => a.w[0].length - b.w[0].length).slice(0, 14).filter(p => !seen.has(p.w[0]) && seen.add(p.w[0])).slice(0, k); };
const norm = c => 'أإآٱ'.includes(c) ? 'ا' : c;
const pid = p => `${p.n}:${p.i}:${p.j}`;
// a letter with a sign, as the chosen font writes it: the Madinah form is taken from a word of the Quran with the same letter and sign
const forms = new Map();
function signHTML(x) {
  if (!medina()) return x;
  if (!forms.has(x)) {
    let f = null;
    for (const s of SURAHS) s.a.forEach((a, i) => a.w.forEach((w, j) => {
      const m = f !== x && hafsOf(s.n, i, j); if (!m) return;
      const p = letters(w[0]), q = letters(m[0]), k = p.findIndex(([b, e]) => w[0].slice(b, e) === x);
      if (k >= 0 && p.length === q.length) { const y = m[0].slice(...q[k]); if (!f || y === x) f = y; }
    }));
    forms.set(x, f);
  }
  return forms.get(x) ? `<span class="m">${forms.get(x)}</span>` : x;
}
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
  const {l, steps, at} = L, x = steps[at], end = at >= steps.length;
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
      ${x.ex.length ? `<h3>${say2('Послушай', 'Послушайте')} букву в словах Корана</h3><div class="ex">${x.ex.map(p => `<button data-say="${pid(p)}">${ic('ear')}<span class="ar" dir="rtl" lang="ar"><span class="pw" data-p="${pid(p)}" data-c="${x.c}"></span></span></button>`).join('')}</div>` : ''}`;
  } else if (x.t === 'sign') {
    x.ex ??= find(p => (x.s[3] === 'ٌ' ? /[ًٌٍ]/ : new RegExp(x.s[3])).test(p.w[0]), 3);
    h = `<div class="letter"><p class="huge ar" dir="rtl" lang="ar">${signHTML(x.s[0])}</p><div><h2>${x.s[1]}</h2><p>${x.s[2]}</p></div></div><h3>${say2('Послушай', 'Послушайте')} в словах Корана</h3><div class="ex">${x.ex.map(p => `<button data-say="${pid(p)}">${ic('ear')}<span class="ar" dir="rtl" lang="ar"><span class="pw" data-p="${pid(p)}"></span></span></button>`).join('')}</div>`;
  } else if (x.t === 'color') {
    const rs = Object.entries(RULES).filter(([r, v]) => v[0] === x.c && SURAHS.some(s => s.a.some(a => a.w.some(w => w[1].some(q => q[0] === r)))));
    h = `<div class="colorhead b-${x.c}"><h2>${COLORS[x.c].name}</h2><p>${COLORS[x.c].hint}</p></div>${x.c === 'soft' ? '<p>Обычные ا و ي после гласного тоже тянутся 2 счёта, их мы не раскрашиваем.</p>' : ''}<h3>${say2('Нажми и послушай', 'Нажмите и послушайте')}</h3><div class="ex">${x.ex.map(p => `<button data-say="${pid(p)}">${ic('ear')}<span class="ar" dir="rtl" lang="ar">${wordHTML(p.n, p.i, p.j)}</span></button>`).join('')}</div>
      <details><summary>Правила этого цвета</summary><ul class="rules">${rs.map(([, v]) => `<li><div><b>${v[1]}</b><p>${v[2]}</p></div></li>`).join('')}</ul></details>`;
  } else if (x.t === 'quiz') {
    h = `<h2 class="q">${x.q}</h2>${x.big ? `<p class="huge ar mid" dir="rtl" lang="ar">${signHTML(x.big)}</p>` : ''}<div class="opts">${x.opts.map((o, i) => `<button data-opt="${i}">${o.p ? `<span class="ar" dir="rtl" lang="ar">${wordHTML(o.p.n, o.p.i, o.p.j)}</span>` : o.html}</button>`).join('')}</div><p class="say" role="status"></p>`;
  } else {
    h = `<h2 class="q">${say2('Прочитай вслух, потом проверь себя', 'Прочитайте вслух, потом проверьте себя')}</h2><p class="read ar" dir="rtl" lang="ar">${ayahHTML(x.n, x.i)}</p>${trBlock(x.n, x.i)}<div class="two"><button class="main" id="hearAyah">${ic('ear')}Как читает чтец</button></div><p class="say">${say2('Нажми', 'Нажмите')} на слово, чтобы услышать только его.</p>`;
  }
  app.innerHTML = `<section class="lesson">${head}<div class="box">${h}</div>${end ? '' : `<div class="lfoot">${at ? `<button class="plain" id="back">Назад</button>` : ''}<button class="main" id="go" ${x.t === 'quiz' && !x.ok ? 'disabled' : ''}>Дальше</button></div>`}</section>`;
  paintAll(); document.body.classList.add('busy'); scrollTo(0, 0);
  for (const p of [...(x?.ex || []), ...(x?.opts || []).map(o => o.p).filter(Boolean)]) warm(p.n, p.i);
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
  drillId++; const s = S(H.n), a = s.a[H.i], last = H.i === s.a.length - 1;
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
  const v = st.hifz[H.n];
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
  const t = e.target.closest('[data-lesson],[data-hifz],[data-say],[data-hear],[data-size],[data-mark],[data-open],[data-read],.ay,.w'); if (!t || sheet.contains(t)) return;
  const ay = e.target.closest('.ay'); if (ay) return ayahSheet(ay.dataset.ay);
  const d = t.dataset;
  if (d.lesson) startLesson(+d.lesson);
  else if (d.hifz) startHifz(+d.hifz);
  else if (d.say) { const [n, i, j] = d.say.split(':').map(Number); say(n, i, {from: j}); }
  else if (d.hear) run(+d.hear, true);
  else if (d.open) { const [n, i] = d.open.split(':'); open(+n, i === '' ? null : +i); }
  else if (d.mark) { nowAt = {n: st.last, i: +d.mark}; placeMark(nowAt); }
  else if (d.read) { const [n, a] = d.read.split(':').map(Number); nowAt = {n, i: a - 1}; markRead(d.read); }
  else if (d.size) { st.size = Math.max(0, Math.min(3, st.size + +d.size)); applySize(); save(); }
  else if (d.w && !t.closest('button')) {
    const [n, i, j] = d.w.split(':').map(Number);
    if (t.closest('.hide') && !t.classList.contains('seen')) { t.classList.add('seen'); say(n, i, {from: j}); }
    else if (t.closest('.lesson')) say(n, i, {from: j});
    else { runId++; drillId++; M.playing = false; drawPlay(); const go = $('.drill #go'); if (go) go.disabled = false; openSheet(d.w); }
  }
});
// ================= Copy of the progress =================
// Everything is kept only on this device. The copy is a short text that can be sent to oneself in any messenger:
// KORAN1:<z packed | p plain>:<checksum>:<base64url of the JSON>. It works in the Android app too, where files cannot be saved.
const UNDO = 'quran20-undo', both = f => Object.fromEntries(Object.keys(KEYS).map(r => [r, f(r)]).filter(x => x[1]));
const kept = r => { try { return JSON.parse(memory[r] || get(KEYS[r])); } catch { return null; } };
const sum32 = t => { let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0).toString(36); };
async function through(bytes, stream, max = 2e6) {
  const r = new Blob([bytes]).stream().pipeThrough(stream).getReader(), out = []; let n = 0;
  for (;;) { const {done, value} = await r.read(); if (done) return new Uint8Array(await new Blob(out).arrayBuffer()); if ((n += value.length) > max) { r.cancel(); throw Error('too big'); } out.push(value); }
}
async function makeCopy() {
  const raw = new TextEncoder().encode(JSON.stringify({d: day0(), ...both(kept)})); let kind = 'p', b = raw;
  try { b = await through(raw, new CompressionStream('deflate-raw')); kind = 'z'; } catch {}
  const t = btoa(Array.from(b, x => String.fromCharCode(x)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `KORAN1:${kind}:${sum32(t)}:${t}`;
}
// the text may come from anyone, so only known fields with sensible values are taken
const int = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
const spotOk = p => isObj(p) && int(p.n, 1, 114) && int(p.i, 0, INDEX[p.n - 1][3] - 1) ? {n: p.n, i: p.i} : null;
function clean(x) {
  if (!isObj(x)) return null; const o = {}, now = day0(), day = d => int(d, 18000, now + 2);
  const take = (k, ok) => { if (ok(x[k])) o[k] = x[k]; };
  take('size', v => int(v, 0, 3)); take('rate', v => v === 1 || v === .75); take('font', v => v === 'hafs' || v === 'amiri'); take('tr', v => int(v, 0, NO_TR)); take('trList', v => v === 2);
  take('last', v => int(v, 1, 114)); take('reps', v => int(v, 1, 20)); take('view', v => v === 'ayah' || v === 'page'); take('goal', v => GOALS.includes(v)); take('voice', v => v === 'suwayd' || v === 'husary');
  for (const k of ['mark', 'seen', 'heard']) { const p = spotOk(x[k]); if (p) o[k] = p; }
  o.done = {}; if (isObj(x.done)) for (const l of LESSONS) if (x.done[l.id]) o.done[l.id] = 1;
  o.hifz = {}; if (isObj(x.hifz)) for (const {n} of SURAHS) { const v = x.hifz[n]; if (isObj(v) && int(v.step, 0, STEPS.length - 1) && int(v.due, 18000, now + 400)) o.hifz[n] = {step: v.step, due: v.due}; }
  o.read = {}; if (isObj(x.read)) for (const [q, v] of Object.entries(x.read)) if (/^\d{5}$/.test(q) && day(+q) && isObj(v) && int(v.n, 0, 99999)) {
    o.read[q] = {n: v.n, ...(v.ok ? {ok: 1} : {}), ...(Array.isArray(v.a) ? {a: v.a.filter(t => typeof t === 'string' && /^\d{1,3}:\d{1,3}$/.test(t)).slice(0, 7000)} : {})}; }
  const k = x.kh; if (isObj(k) && PLANS.includes(k.len) && day(k.start) && day(k.day) && int(k.done, 0, LAST) && int(k.base, 0, k.done)) o.kh = {len: k.len, start: k.start, done: k.done, day: k.day, base: k.base};
  return o;
}
async function readCopy(text) {
  const m = /KORAN1:([zp]):([a-z0-9]+):([\w-]+)/.exec(text.replace(/\s+/g, '')); if (!m || sum32(m[3]) !== m[2]) return null;
  try {
    let b = Uint8Array.from(atob(m[3].replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    if (m[1] === 'z') b = await through(b, new DecompressionStream('deflate-raw'));
    const x = JSON.parse(new TextDecoder().decode(b)), o = both(r => clean(x[r])); if (!Object.keys(o).length) return null;
    return {day: int(x.d, 18000, day0() + 2) ? x.d : null, o};
  } catch { return null; }
}
const about = (r, x) => { const k = Object.keys(x.done).length, h = Object.keys(x.hifz).length, d = Object.values(x.read).filter(v => v.n).length;
  return `<li><b>${r === 'child' ? 'Ребёнок' : 'Взрослый'}</b>: ${[`пройдено уроков ${k}`, `сур наизусть ${h}`, `дней с чтением ${d}`, x.mark ? 'закладка: ' + placeOf(x.mark) : '', x.kh ? `хатм: ${x.kh.done} из ${LAST} страниц` : ''].filter(Boolean).join(', ')}</li>`; };
function useAll(o) {                      // o: {role: state}
  for (const r in KEYS) { delete memory[r]; try { localStorage.removeItem(KEYS[r]); } catch {} if (o[r]) { memory[r] = JSON.stringify(o[r]); put(KEYS[r], memory[r]); } }
  if (role) loadState(); applySize0(); closeSheet(); opened = false; target = null; render();
}
const applySize0 = () => { if (role) applySize(); };
async function copySheet() {
  stop(); runId++; M.playing = false; drawPlay(); sheetFrom = null; sheet.className = ''; const any = Object.keys(both(kept)).length, code = await makeCopy(); let undo = null; try { undo = JSON.parse(get(UNDO)); } catch {}
  sheet.innerHTML = `<div class="card copy" role="dialog" aria-label="Копия прогресса"><div class="cardhead"><b>Копия прогресса</b><button class="plain" id="closeSheet">Закрыть</button></div>
    <p>Уроки, закладка и суры наизусть хранятся только на этом устройстве. Сохраните копию, чтобы не потерять их при смене телефона.</p>
    ${any ? `<button class="main" id="cpGet">Скопировать мой код</button><p id="cpDone" role="status" hidden></p><textarea id="cpCode" readonly hidden rows="3" aria-label="Код копии"></textarea>${navigator.share ? '<button id="cpSend">Отправить</button>' : ''}` : '<p><b>Пока сохранять нечего.</b> Код появится, когда вы начнёте читать или учиться.</p>'}
    <hr><label for="cpIn">Восстановить: вставьте сюда свой код</label><textarea id="cpIn" rows="3" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="KORAN1:…"></textarea><button id="cpCheck">Проверить код</button><div id="cpOut" role="status"></div>
    ${isObj(undo) ? '<button class="plain" id="cpUndo">Вернуть, как было до восстановления</button>' : ''}</div>`;
  sheet.hidden = false; $('#closeSheet').onclick = closeSheet;
  if (any) $('#cpCode').value = code;
  if (any) $('#cpGet').onclick = async () => {
    const box = $('#cpCode'); box.hidden = false; let ok = false;
    try { await navigator.clipboard.writeText(code); ok = true; } catch { box.focus(); box.select(); try { ok = document.execCommand('copy'); } catch {} }
    $('#cpDone').hidden = false; $('#cpDone').textContent = ok ? 'Код скопирован. Отправьте его себе в WhatsApp или Telegram и сохраните.' : 'Нажмите на код, выделите весь текст и скопируйте его.';
    try { navigator.storage?.persist?.(); } catch {}
  };
  if ($('#cpSend')) $('#cpSend').onclick = () => navigator.share({text: code}).catch(() => {});
  $('#cpCheck').onclick = async () => {
    const r = await readCopy($('#cpIn').value), out = $('#cpOut'); if (!out) return;
    if (!r) { out.innerHTML = '<p>Код не подошёл. Скопируйте его целиком, от слова KORAN1 до конца.</p>'; return; }
    out.innerHTML = `<p>${r.day ? 'Копия от ' + new Date(r.day * DAY).toLocaleDateString('ru', {timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric'}) : 'Копия'}:</p><ul>${Object.entries(r.o).map(([k, x]) => about(k, x)).join('')}</ul><p>Она заменит то, что сейчас на этом устройстве${Object.keys(r.o).length > 1 ? '' : '. Прогресс второго ученика останется'}.</p><button class="main" id="cpUse">Восстановить</button>`;
    $('#cpUse').onclick = () => { const now = both(kept); put(UNDO, JSON.stringify(now)); useAll({...now, ...r.o}); toast('Прогресс восстановлен.'); };
  };
  if ($('#cpUndo')) $('#cpUndo').onclick = () => { try { localStorage.removeItem(UNDO); } catch {} useAll(both(q => clean(undo[q]))); toast('Вернули, как было.'); };
}
const VIEWS = {mushaf, path, hifz};
const home = () => role === 'child' ? 'path' : 'mushaf';
let wanted = null;                       // surah to open in the memorising section
function goHifz(n) { stop(); L = null; wanted = n; if (location.hash === '#hifz') render(); else location.hash = 'hifz'; }
function welcome() {
  runId++; drillId++; stop(); L = H = null; sheet.hidden = true; document.body.className = 'ask busy';
  const pic = {child: '<rect x="18" y="26" width="84" height="84" rx="20" class="p1"/><text x="60" y="78" text-anchor="middle" class="ar">ب</text><path d="M96 4l6 13 14 2-10 10 2 14-12-7-12 7 2-14-10-10 14-2z" class="p2"/>',
    adult: '<path d="M60 40C44 26 24 26 8 32v52c16-6 36-6 52 8 16-14 36-14 52-8V32c-16-6-36-6-52 8z" class="p1"/><path d="M60 46C46 35 30 34 16 38v36c15-4 30-2 44 8 14-10 29-12 44-8V38c-14-4-30-3-44 8z" class="p3"/><path d="M60 46v36M26 48c9-1 18 1 25 5M26 60c9-1 18 1 25 5M94 48c-9-1-18 1-25 5M94 60c-9-1-18 1-25 5" class="ln"/><path d="M28 112L92 92M92 112L28 92" class="leg"/>'};
  app.innerHTML = `<section class="who">${starBand()}<h1>Коран для начинающих</h1><h2>Кто будет учиться?</h2><div class="cards">
    <button data-role="child"><svg viewBox="0 0 120 120" aria-hidden="true">${pic.child}</svg><b>Ребёнок</b><span>Буквы, задания и звёзды</span></button>
    <button data-role="adult"><svg viewBox="0 0 120 120" aria-hidden="true">${pic.adult}</svg><b>Взрослый</b><span>Крупный текст, чтец и перевод</span></button></div>
    <p>Поменять можно в любой момент. Успехи хранятся отдельно.</p><button class="plain" id="copyBtn">Копия прогресса</button></section>`;
  $('#copyBtn').onclick = copySheet;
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
  runId++; drillId++; document.body.className = v;
  $$('#tabs a').forEach(a => a.hash === '#' + v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  VIEWS[v]();
  if (v === 'hifz' && wanted) startHifz(wanted);
  wanted = null;
}
$('#who').onclick = welcome;
addEventListener('hashchange', () => { stop(); sheet.hidden = true; sheet.className = ''; L = H = null; scrollTo(0, 0); render(); });
if (role) { loadState(); applySize(); }
render(); tryFont();
}

// Installing on the phone's home screen and keeping everything for use without internet.
// Does nothing inside an embedded preview, where the browser does not allow it.
{
const bar = document.getElementById('install');
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const HIDE = 'quran20-install-hidden';
const hidden = () => { try { return localStorage.getItem(HIDE); } catch { return null; } };
const close = () => { bar.hidden = true; try { localStorage.setItem(HIDE, 1); } catch {} };

if (self === top && 'serviceWorker' in navigator && isSecureContext) {
  navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(keepAudio).catch(() => {});
  if (!standalone && !hidden()) {
    if (ios) show('Чтобы открывать одним нажатием, поставьте приложение на экран.', () => {
      bar.querySelector('ol').hidden = false; bar.querySelector('.main').hidden = true;
    });
    else addEventListener('beforeinstallprompt', e => {
      e.preventDefault();
      show('Поставьте приложение на экран телефона, чтобы открывать одним нажатием.', async () => { e.prompt(); await e.userChoice; bar.hidden = true; });
    });
  }
  addEventListener('appinstalled', () => { bar.hidden = true; });
}
function show(text, go) {
  bar.innerHTML = `<p>${text}</p><ol hidden><li>Нажмите кнопку «Поделиться»: квадрат со стрелкой вверх.</li><li>Выберите «На экран „Домой“».</li><li>Нажмите «Добавить».</li></ol>
    <div><button class="main">Установить</button><button class="plain">Не сейчас</button></div>`;
  bar.querySelector('.main').onclick = go; bar.querySelector('.plain').onclick = close; bar.hidden = false;
}
// about 20 MB with the text, four files at a time; a broken download continues on the next launch
async function keepAudio() {
  const note = document.getElementById('offline'), c = await caches.open('quran-audio-suwayd');
  const pad = n => String(n).padStart(3, '0');
  const all = SURAHS.flatMap(s => s.a.map((_, i) => new URL(`audio/suwayd/${pad(s.n)}${pad(i + 1)}.mp3`, location.href).href));
  // text of the other surahs, so that search and reading work offline too
  const shell = await caches.open('quran-shell');
  // copies saved before the list of translations changed are replaced once
  const DONE = 'quran-text', V = '2', mark = () => { try { return localStorage.getItem(DONE); } catch { return null; } }, check = mark() !== V; let whole = true;
  for (const [n] of INDEX) if (!SURAHS.some(s => s.n === n)) {
    const hit = await shell.match(`data/${pad(n)}.json`);
    if (hit && !(check && (await hit.json()).a[0].tr.length < 4)) continue;
    if (!await freshText(n)) whole = false;
  }
  if (whole) try { localStorage.setItem(DONE, V); } catch {}
  // the second text, for the Madinah font
  const more = INDEX.map(([n]) => n).filter(n => !SURAHS.some(s => s.n === n)).map(n => `hafs/${pad(n)}.json`);
  await Promise.all([0, 1, 2, 3].map(async () => { while (more.length) { const f = more.shift(); try { if (!await shell.match(f)) await shell.add(f); } catch { whole = false; } } }));
  const have = new Set((await c.keys()).map(r => r.url)), todo = all.filter(u => !have.has(u));
  let left = todo.length;
  const draw = () => { note.hidden = false; note.textContent = left ? `Сохраняем чтение для работы без интернета: ${Math.round((all.length - left) / all.length * 100)}%` : 'Весь текст и чтение 21 суры сохранены для работы без интернета.'; };
  draw();
  if (left) navigator.storage?.persist?.().catch(() => {});
  let failed = false;
  await Promise.all([0, 1, 2, 3].map(async () => { while (todo.length && !failed) { const u = todo.shift(); try { await c.add(u); left--; draw(); } catch { failed = true; } } }));
  if (failed || !whole) note.textContent = 'Текст и чтение сохранены не полностью. Продолжим, когда появится интернет.';
}
}

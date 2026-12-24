// «мулк 12», «сура 67 аят 12», «2:255», «аятуль курси» → surah and ayah
const Search = (() => {
  // spelling varies a lot, so compare only what people agree on
  const plain = t => t.toLowerCase().replace(/ё/g, 'е').replace(/[ьъ'’`]/g, '').replace(/[эе]/g, 'е').replace(/[ыйи]/g, 'и').replace(/я/g, 'а').replace(/ю/g, 'у')
    .replace(/(\d+)/g, ' $1 ').replace(/[^а-я\d]+/g, ' ').replace(/([а-я])\1+/g, '$1').trim();
  const SKIP = new Set(['сура', 'суру', 'сури', 'суре', 'аат', 'аата', 'аату', 'ааати', 'аати', 'коран', 'на', 'из', 'в', 'номер', 'ал', 'ан', 'ат', 'аз', 'ас', 'аш', 'ад', 'ар', 'ел']);
  const words = t => plain(t).split(' ').filter(w => w && !SKIP.has(w));
  const key = t => words(t).join('');
  const far = (a, b) => {                       // edit distance
    let p = [...Array(b.length + 1).keys()];
    for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = q; }
    return p[b.length];
  };
  const TABLE = INDEX.map(([n, ru, mean, count, also]) => ({n, count, names: [key(ru), ...also.split(' ').filter(Boolean).map(plain)], mean: key(mean)}));
  const score = (q, s) => {
    let best = 99;
    for (const x of s.names) {
      if (x === q) return 0;
      const d = far(q, x), near = d <= Math.max(1, Math.floor(q.length / 4)) && q.length > 2;
      best = Math.min(best, q.length > 1 && x.startsWith(q) ? 1 + (x.length - q.length) / 20 : near ? 2 + d : q.length > 2 && x.includes(q) ? 3 : 99);
    }
    return s.mean === q ? Math.min(best, 1.5) : q.length > 3 && s.mean.startsWith(q) ? Math.min(best, 4) : best;
  };
  // returns {hits: [{n, i}], note}; i is null when no ayah was asked for
  return (text, current) => {
    const all = words(text), nums = all.filter(w => /^\d/.test(w)).map(Number), name = all.filter(w => !/^\d/.test(w)).join('');
    const onlyAyah = !name && nums.length === 1 && /а[йя]т/i.test(text);
    if (/курси/.test(name)) return {hits: [{n: 2, i: 254}]};
    let hits = [], ayah = null;
    if (name) {
      hits = TABLE.map(s => [score(name, s), s]).filter(x => x[0] < 99).sort((a, b) => a[0] - b[0] || a[1].n - b[1].n);
      if (hits.length && hits[0][0] < 2) hits = hits.filter(x => x[0] < 2);
      hits = hits.slice(0, 5).map(x => x[1]); ayah = nums.length ? nums.at(-1) : null;
    } else if (onlyAyah) { hits = [TABLE[current - 1]]; ayah = nums[0]; }
    else if (nums.length) { hits = nums[0] > 0 && nums[0] <= 114 ? [TABLE[nums[0] - 1]] : []; ayah = nums[1] ?? null; if (!hits.length) return {hits, note: 'В Коране 114 сур.'}; }
    if (!hits.length) return {hits, note: all.length ? 'Такой суры не нашли. Попробуйте написать иначе или введите её номер.' : 'Напишите название суры и номер аята, например: мулк 12.'};
    if (ayah === null) return {hits: hits.map(s => ({n: s.n, i: null}))};
    const fit = hits.filter(s => ayah >= 1 && ayah <= s.count);
    if (fit.length && fit[0] === hits[0]) return {hits: fit.map(s => ({n: s.n, i: ayah - 1}))};
    return {hits: [{n: hits[0].n, i: null}], note: `В суре ${INDEX[hits[0].n - 1][1]} аятов всего ${hits[0].count}.`, stop: true};
  };
})();

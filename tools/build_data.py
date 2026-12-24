"""Builds data.js (surahs with bundled recitation), data/NNN.json (the rest) and surahs.js (index of all 114).
usage: build_data.py WORKDIR   (see README, section «Данные»)"""
import sqlite3, json, sys, re, os, unicodedata, difflib
W = sys.argv[1]; D = W + '/dl'
from names import NAMES, ALSO
import qpc_text
FULL = [1, 67] + list(range(96, 115))     # recitation and word timings are bundled
db = sqlite3.connect(D + '/npm/quran-0.0.9/package/data/qurandb')
T = {(s, a): t for s, a, t in db.execute('select chapter,verse,ar from ar')}
AR = dict(db.execute('select id,arname from chapters'))
A = {(x['surah'], x['ayah']): x['annotations'] for x in json.load(open(D + '/taj.json'))}
def tr(f):
    return {(v['chapter'], v['verse']): re.sub(r'\s+', ' ', re.sub(r'\[\[.*?(\]\]|\]$|$)', '', v['text'])).strip()
            for v in json.load(open(f'{D}/{f}.json'))['quran']}
# order inside the files: Kuliev, Osmanov, Abu Adel, al-Muntakhab; the order of the list on screen is TR in app.js
TRS = [tr(f) for f in ('rus-elmirkuliev', 'rus-magomednuriosma', 'rus-abuadel', 'rus-ministryofawqaf')]
for t in TRS: assert len(t) == 6236 and all(t.values()) and t.keys() == T.keys()
TM = json.load(open(W + '/suw.json'))
# pause marks come from the second text (quran-json); words are matched by their letters
PAUSE = 'ۖۗۘۙۚۛۜ'
P = {(c['id'], v['id']): v['text'].replace('۞', '').replace('۩', '').split() for c in json.load(open(D + '/npm/quran-json-3.1.2/package/dist/quran.json')) for v in c['verses']}
bare = lambda w: ''.join(c for c in w if unicodedata.category(c) == 'Lo').translate(str.maketrans('ٱأإآىۧ', 'ااااي ')).strip()
def pauses(k, ws):
    ps = P[k]; res = [''] * len(ws)
    for t, a, b, c, d in difflib.SequenceMatcher(None, [bare(w) for w in ws], [bare(w) for w in ps], autojunk=False).get_opcodes():
        for j in range(c, d):
            m = ''.join(x for x in ps[j] if x in PAUSE)
            if m and b > a: res[min(b - 1, a + j - c) if t == 'equal' or b - a == d - c else b - 1] += m
    return res
want = got = 0
out = []
for s, (ru, mean) in NAMES.items():
    ay = []
    for (cs, a), t in sorted(T.items()):
        if cs != s: continue
        words = []; pos = 0; first = 4 if a == 1 and s not in (1, 9) else 0
        tm = TM[f'{s}:{a}'] if s in FULL else None
        ps = pauses((s, a), t.split(' ')[first:])
        want += sum(c in PAUSE for w in P[s, a] for c in w); got += sum(map(len, ps))
        for i, w in enumerate(t.split(' ')):
            st, en = pos, pos + len(w); pos = en + 1
            if i < first: continue
            r = []
            for x in A[s, a]:
                b, e = max(x['start'], st), min(x['end'], en)
                if b >= e: continue
                # keep the marks that belong to the last letter with it
                while e < en and unicodedata.category(t[e]) == 'Mn' and t[e] != 'ٰ': e += 1
                # merged letters: only the first one falls silent, the second is read
                if x['rule'] == 'idghaam_no_ghunnah' and x['start'] < st: continue
                if x['rule'] == 'idghaam_mutajanisayn': e = b + 1
                # a connecting hamza is read aloud when the ayah starts with it
                if x['rule'] == 'hamzat_wasl' and i == first: continue
                r.append([x['rule'], b - st, e - st])
            n = i - first
            shown = w + ''.join(c for c in ps[n] if c not in w)
            if not tm: words.append([shown, r]); continue
            beg = tm['t'][n]; end = tm['t'][n + 1] if n + 1 < len(tm['t']) else tm['off'] + 120
            words.append([shown, r, beg, min(end, tm['dur']), 1 if tm['sup'][n] >= 4 and (n + 1 >= len(tm['t']) or tm['sup'][n + 1] >= 4) else 0])
        assert not tm or len(words) == len(tm['t'])
        ay.append({'w': words, 'tr': [t[s, a] for t in TRS]})
    out.append({'n': s, 'ru': ru, 'mean': mean, 'ar': AR[s], 'a': ay})
# borders of the 604 pages of the Madinah mushaf and of the 30 juz: info.json of fawazahmed0/quran-api, checked against api.quran.com
INFO = {(c['chapter'], v['verse']): [v['page'], v['juz']] for c in json.load(open(D + '/info.json'))['chapters'] for v in c['verses']}
QCOM = {tuple(map(int, k.split(':'))): v for k, v in json.load(open(D + '/qcom_pages.json')).items()}
assert INFO == QCOM and INFO.keys() == T.keys()
order = sorted(INFO); starts = []
for f, total in ((0, 604), (1, 30)):
    vals = [INFO[k][f] for k in order]
    assert vals[0] == 1 and vals[-1] == total and all(y - x in (0, 1) for x, y in zip(vals, vals[1:]))   # so each ayah is on one page only
    starts.append([list(k) for k, p, q in zip(order, vals, [0] + vals) if p != q]); assert len(starts[-1]) == total
print('pages', len(starts[0]), 'juz', len(starts[1]))
here = os.path.dirname(os.path.abspath(__file__)); dump = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))
print('pause marks', want, got); assert want == got
# every ayah must stand at its own number: compare each place with the same ayah of the second text (quran-json)
def check_order(out):
    letters = lambda ws: ''.join(bare(w) for w in ws).replace('ا', '').replace(' ', '')
    alike = lambda x, y: difflib.SequenceMatcher(None, x, y, autojunk=False).ratio()
    seen = 0; bad = []
    for x in out:
        s = x['n']; ref = [letters(P[s, a]) for a in range(1, sum(k[0] == s for k in P) + 1)]
        if len(x['a']) != len(ref): bad.append((s, 'count', len(x['a']), len(ref))); continue
        for i, y in enumerate(x['a']):
            seen += 1; mine = letters(w[0] for w in y['w']); his = ref[i]
            if i == 0 and s not in (1, 9) and alike(mine, his) < .9: his = his.removeprefix(letters(P[1, 1]))
            if mine != his and alike(mine, his) < .9: bad.append((s, i + 1, round(alike(mine, his), 2)))
            if y['tr'] != [t[s, i + 1] for t in TRS]: bad.append((s, i + 1, 'translation'))
    print('ayat in order', seen - len(bad), 'of', seen, bad[:20])
    assert seen == 6236 and not bad
    here = {f"{x['n']}:{i + 1}" for x in out for i in range(len(x['a']))}
    notes = re.findall(r"'(\d+:\d+)'", open(os.path.dirname(os.path.abspath(__file__)) + '/../notes.js', encoding='utf8').read())
    print('footnotes', len(notes)); assert notes and set(notes) <= here
check_order(out)
# a rule without a description in lessons.js would break the page
known = open(os.path.dirname(os.path.abspath(__file__)) + '/../lessons.js', encoding='utf8').read()
used = {r[0] for x in out for y in x['a'] for w in y['w'] for r in w[1]}
print('rules', len(used)); assert all(re.search(rf'^  {r}: *\[', known, re.M) for r in used)
# the same words as the Madinah font needs them: text_qpc_hafs of api.quran.com, saved by tools/fetch_qpc.py
HAFS = qpc_text.build(out, json.load(open(D + '/qpc_hafs.json')))
with open(here + '/../hafs.js', 'w', encoding='utf8') as f:
    f.write('// generated by tools/build_data.py — text_qpc_hafs of api.quran.com for the surahs of data.js: {surah: [ayah: [word or [word, [[rule, from, to]]]]]}\nwindow.HAFS = {\n' +
            ',\n'.join(f'{n}: {dump(HAFS[n])}' for n in FULL) + '\n};\n')
os.makedirs(here + '/../hafs', exist_ok=True)
for n in HAFS:
    if n not in FULL:
        with open(here + f'/../hafs/{n:03}.json', 'w', encoding='utf8') as f: f.write(dump(HAFS[n]))
with open(here + '/../data.js', 'w', encoding='utf8') as f:
    f.write('// generated by tools/build_data.py — word = [text, [[rule, from, to]], startMs, endMs, timingReliable]\nwindow.SURAHS = [\n' +
            ',\n'.join(dump(x) for x in out if x['n'] in FULL) + '\n];\n')
with open(here + '/../surahs.js', 'w', encoding='utf8') as f:
    f.write('// generated by tools/build_data.py — all surahs: number, name, meaning, number of ayat, other names\nwindow.INDEX = [\n' +
            ',\n'.join(dump([x['n'], x['ru'], x['mean'], len(x['a']), ALSO.get(x['n'], '')]) for x in out) + '\n];\n')
with open(here + '/../pages.js', 'w', encoding='utf8') as f:
    f.write('// generated by tools/build_data.py — first ayah [surah, ayah] of each page of the Madinah mushaf and of each juz\n' +
            f'window.PAGES = {dump(starts[0])};\nwindow.JUZ = {dump(starts[1])};\n')
os.makedirs(here + '/../data', exist_ok=True)
for x in out:
    if x['n'] not in FULL:
        with open(here + f"/../data/{x['n']:03}.json", 'w', encoding='utf8') as f: f.write(dump(x))
print(len(out), sum(len(x['a']) for x in out))

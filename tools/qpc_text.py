"""Second Quran text, text_qpc_hafs of api.quran.com, written the way the font KFGQPC HAFS Uthmanic Script expects it.
Nothing is typed here: words come from the source as they are. This file only checks them against the first text (Tanzil)
and moves the tajweed ranges from the letters of one spelling to the same letters of the other."""
import unicodedata, difflib

PAUSE = 'ۖۗۘۙۚۛ'
MARK = lambda c: unicodedata.category(c) == 'Mn' or c in 'ۥۦ'
# the same sign, written with another character
SAME = str.maketrans({'ۡ': 'S', 'ْ': 'S', 'ٗ': 'ً', 'ٞ': 'ٌ', 'ٖ': 'ٍ', 'ى': 'ي', 'ۧ': 'ۦ', 'ٕ': 'ٔ', 'ۤ': 'ٓ'})

def split_words(ayah, ours):
    """words of one ayah; «إِلۡ يَاسِينَ» (37:130) is one word there and two here"""
    got = [w for w, kind in ayah if kind == 'word']
    if len(got) != len(ours):
        got = [p for w in got for p in (w.split(' ') if '۞' not in w and '۩' not in w and len(w.split(' ')) == 2 else [w])]
    assert len(got) == len(ours), (got, ours)
    return got

TANWEEN = str.maketrans('ًٌٍ', 'َُِ')
def plain(w, qpc):
    """both spellings brought to one, only to compare them"""
    w = w.replace('۞', '').replace('۩', '').replace(' ', '')
    if qpc: w = w.replace('ْ', '0').replace('ۤ', '')          # the round zero over a silent letter; the line over a word of prostration
    else: w = w.replace('۟', '0').replace('۫', '۬')           # one sign of ishmam (12:11)
    w = w.translate(SAME)
    for x, y in (('\u0621\u064e\u0627', '\u0623\u0653'), ('\u0626', '\u064a\u0654'), ('\u0624', '\u0648\u0654'), ('\u0640', '')): w = w.replace(x, y)     # a long alef after hamza; hamza on ya and waw; a stroke
    if not qpc:                                              # tanween turning into a small meem is a single vowel there
        for m in 'ۭۢ':
            for t in 'ًٌٍ': w = w.replace(t + m, t.translate(TANWEEN) + m)
    out, i = [], 0
    while i < len(w):                                        # the order of marks on one letter does not matter
        j = i + 1
        while j < len(w) and (MARK(w[j]) or w[j] in 'S0'): j += 1
        out.append(w[i] + ''.join(sorted(w[i + 1:j]))); i = j
    return ''.join(out)

def clusters(w):
    """[(start, end)] of the letters, each with everything written on it; pause marks and the signs ۞ ۩ belong to no letter"""
    out = []
    for i, c in enumerate(w):
        if c in PAUSE or c in ' ۞۩': continue
        stroke = c == 'ـ' and (i + 1 == len(w) or w[i + 1] not in 'ٕٔۧۨ')      # a bare stroke is a part of the letter before it
        if (unicodedata.category(c) == 'Mn' or stroke) and out: out[-1][1] = i + 1
        else: out.append([i, i + 1])
    return out

ROOT = str.maketrans('ٱأإآىئؤ', 'ااااييو')
def key(w, c):
    """the letter itself; hamza is one sign however it is seated, small ۦ ۧ and ۥ stay themselves"""
    b, rest = w[c[0]], w[c[0] + 1:c[1]]
    if b == 'ـ': return 'ء' if 'ٔ' in rest or 'ٕ' in rest else 'ۦ' if 'ۧ' in rest else 'ـ'
    return b.translate(ROOT)

def match(ours, theirs):
    """for each letter of ours the numbers of the same letters of theirs"""
    a, b = clusters(ours), clusters(theirs)
    x, y = [key(ours, c) for c in a], [key(theirs, c) for c in b]
    n, m = len(x), len(y); INF = 9**9
    alike = lambda p, q: 0 if p == q else 1 if {p, q} <= {'ا', 'ء'} or {p, q} <= {'ي', 'ء', 'ۦ'} or {p, q} <= {'و', 'ء'} else 9
    cost = [[INF] * (m + 1) for _ in range(n + 1)]; cost[0][0] = 0; back = {}
    for i in range(n + 1):
        for j in range(m + 1):
            for di, dj, c in ((1, 1, alike(x[i - 1], y[j - 1]) if i and j else INF), (1, 0, 3), (0, 1, 3)):
                if i >= di and j >= dj and cost[i - di][j - dj] + c < cost[i][j]:
                    cost[i][j] = cost[i - di][j - dj] + c; back[i, j] = di, dj
    i, j, to = n, m, [[] for _ in a]
    while i or j:
        di, dj = back[i, j]
        if di and dj: to[i - 1].append(j - 1)
        elif di:                                          # a letter that the other spelling writes on its neighbour
            to[i - 1].append(max(0, j - 1))
        i, j = i - di, j - dj
    return a, b, to

def move(ours, theirs, ranges):
    """[[rule, from, to]] over ours becomes the same over theirs, by whole letters"""
    a, b, to = match(ours, theirs); out = []
    for r, f, t in ranges:
        hit = sorted({q for p, c in enumerate(a) if c[0] < t and c[1] > f for q in to[p]})
        if not hit: hit = [len(b) - 1]
        extra = set(range(len(b))) - {q for x in to for q in x}     # a stroke that only the other spelling has, inside the range
        assert set(range(hit[0], hit[-1] + 1)) - set(hit) <= extra, (ours, theirs, r, hit)
        out.append([r, b[hit[0]][0], b[hit[-1]][1]])
    return out

# ayat where the two sources differ in the signs themselves; left as each source has them, for a teacher to look at
KNOWN = {'12:39', '12:41', '17:7', '52:37'}
SEAT = {'2:72'}          # the same hamza, above the line in one and on the line in the other

def build(out, source):
    """{surah: [[word or [word, ranges]]]} for all surahs, checked word by word against the first text"""
    res, words, longer, differ, other = {}, 0, 0, [], []
    for x in out:
        rows = []
        for i, y in enumerate(x['a']):
            k = f"{x['n']}:{i + 1}"; ours = [w[0] for w in y['w']]; theirs = split_words(source[k], ours); row = []
            for w, t in zip(y['w'], theirs):
                words += 1; longer += len(w[0]) != len(t)
                if plain(w[0], False) != plain(t, True): differ.append(k)
                moved = move(w[0], t, w[1]); a, b = clusters(w[0]), clusters(t)
                for (r, f, e), (_, f2, e2) in zip(w[1], moved):      # the colour must lie on the same letters
                    p = [key(w[0], c) for c in a if c[0] < e and c[1] > f]; q = [key(t, c) for c in b if c[0] < e2 and c[1] > f2]
                    if p != [z for z in q if z != 'ـ' or z in p]: other.append(k)
                row.append([t, moved] if moved else t)
            rows.append(row)
        res[x['n']] = rows
    print('second text: words', words, 'of another length', longer, 'differ', sorted(set(differ)), 'colours on another letter', sorted(set(other)))
    assert len(source) == 6236 and set(differ) == KNOWN | SEAT and set(other) <= KNOWN
    return res

"""Saves text_qpc_hafs, the text of the font KFGQPC HAFS, page by page from api.quran.com.
usage: fetch_qpc.py WORKDIR"""
import json, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
def get(p):
    out=[]
    u=f'https://api.quran.com/api/v4/verses/by_page/{p}?words=true&word_fields=text_qpc_hafs&per_page=50'
    for t in range(5):
        try: r=json.load(urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'curl/8'}),timeout=25)); break
        except Exception as e: err=e; time.sleep(2)
    else: raise err
    assert r['pagination']['total_pages']==1,p
    return {v['verse_key']:[[w['text_qpc_hafs'],w['char_type_name']] for w in v['words']] for v in r['verses']}
A={}
with ThreadPoolExecutor(6) as x:
    for o in x.map(get,range(1,605)): A.update(o)
json.dump(A,open(sys.argv[1] + '/dl/qpc_hafs.json','w'),ensure_ascii=False)
print(len(A), sum(w[1] == 'word' for v in A.values() for w in v)); assert len(A) == 6236

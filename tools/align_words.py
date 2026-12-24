# transfer word timings to Suwayd audio by DTW against two pre-timed reciters
# usage: align_words.py WORKDIR  (WORKDIR/dl/al = quran-align json, WORKDIR/ref/<reciter> = reference mp3)
import json,sys,numpy as np,librosa,sqlite3
from concurrent.futures import ProcessPoolExecutor
S=sys.argv[1]; D=S+'/dl'; OUT=__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)),'../audio/suwayd/')
SR=16000;H=160
def load(p):
  y,_=librosa.load(p,sr=SR,mono=True); return y
def feat(y):
  m=librosa.feature.mfcc(y=y,sr=SR,n_mfcc=20,hop_length=H,n_fft=512)[1:]
  m=np.vstack([m,librosa.feature.delta(m)*2]); return (m-m.mean(1,keepdims=True))/(m.std(1,keepdims=True)+1e-6)
def bounds(y):
  e=librosa.feature.rms(y=y,frame_length=512,hop_length=H)[0]; on=np.where(e>e.max()*0.03)[0]; return on[0],on[-1]
def one(k):
  f=f'{k[0]:03}{k[1]:03}.mp3'; y=load(OUT+f); a,b=bounds(y); res={}
  Y=feat(y[a*H:(b+1)*H])
  for r in SEG:
    seg=SEG[r][k]
    if len(seg)!=len(SEG['husary'][k]): continue
    x=load(f'{S}/ref/{r}/{f}')
    s0=int(seg[0][2]/10); s1=min(int(seg[-1][3]/10),len(x)//H-1)
    X=feat(x[s0*H:(s1+1)*H])
    _,wp=librosa.sequence.dtw(X,Y,metric='cosine',step_sizes_sigma=np.array([[1,1],[1,2],[2,1],[1,3],[3,1]]),weights_mul=np.array([1,1.2,1.2,1.5,1.5])) if .4<Y.shape[1]/X.shape[1]<2.4 else librosa.sequence.dtw(X,Y,metric='cosine')
    wp=wp[::-1]
    res[r]=[int((a+np.interp(s[2]/10-s0,wp[:,0],wp[:,1]))*10) for s in seg]
  return k,res,int(a*10),int((b+1)*10),len(y)*1000//SR
SEG={}
REFS=(('husary','Husary_Muallim_128kbps'),('alafasy','Alafasy_128kbps'),('shaatree','Abu_Bakr_Ash-Shaatree_128kbps'),('tablaway','Mohammad_al_Tablaway_128kbps'),('minshawy','Minshawy_Murattal_128kbps'),('husary2','Husary_64kbps'))
for r,q in REFS:
  SEG[r]={(x['surah'],x['ayah']):x['segments'] for x in json.load(open(f'{D}/al/{q}.json')) if x['surah'] in (1,67) or x['surah']>95}
def dense(c):
  best=max(([v for v in c if x<=v<=x+400] for x in c),key=len); return np.median(best) if len(best)<4 else np.median(c)
if __name__=='__main__':
  ks=sorted(SEG['husary']);out={};diffs=[]
  with ProcessPoolExecutor() as e:
    for k,res,a,b,d in e.map(one,ks):
      M=np.array([res[r] for r in res]); med=np.array([dense(c) for c in M.T]); 
      base=np.median(M,0); med=np.where(np.append(np.diff(med),999)<80,base,med); med=base if (np.diff(med)<80).any() else med
      sup=(abs(M-med)<250).sum(0)
      diffs+=[(int(s),len(M),k,i,sorted(M[:,i].tolist())) for i,s in enumerate(sup)]
      out['%d:%d'%k]={'t':med.astype(int).tolist(),'sup':sup.tolist(),'on':a,'off':b,'dur':d}
  json.dump(out,open(S+'/suw.json','w'))
  import collections;print(collections.Counter(x[0] for x in diffs))
  print(*[x for x in sorted(diffs) if x[0]<4],sep='\n')
  print('nonmono',[k for k in out if any(b-a<80 for a,b in zip(out[k]['t'],out[k]['t'][1:]+[out[k]['off']]))])

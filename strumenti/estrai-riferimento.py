# Uso: python3 strumenti/estrai-riferimento.py [cartella di bach] [file di uscita]
# Ricava messaggi e attributi di roll e score da documentazione e codice.
import re,html,json,sys,os,glob,collections
USCITA=os.path.abspath(sys.argv[2] if len(sys.argv)>2 else 'uscita/riferimento.json')
os.makedirs(os.path.dirname(USCITA),exist_ok=True)
os.chdir(sys.argv[1] if len(sys.argv)>1 else 'esterni/bach')
def pul1(x):
    x=re.sub(r'<br ?/>',' ',x);x=html.unescape(re.sub(r'<[^>]+>','',x));return re.sub(r'\s+',' ',x).strip()
R={}
for f in ('roll','score'):
    t=open(f'docs/refpages/bach_ref/bach.{f}.maxref.xml',encoding='utf8',errors='replace').read()
    me=[];at=[]
    for m in re.finditer(r'<method name="([^"]+)"(.*?)</method>',t,re.S):
        b=m[2];d=re.search(r'<digest>(.*?)</digest>',b,re.S);de=re.search(r'<description>(.*?)</description>',b,re.S)
        me.append(dict(n=m[1],d=pul1(d[1]) if d else '',t=pul1(de[1]) if de else '',a=[dict(re.findall(r'(\w+)="([^"]*)"',q)) for q in re.findall(r'<arg ([^>]*)>',b)]))
    i=t.find('<attributelist>')
    for m in re.finditer(r'<attribute name="([^"]+)"([^>]*)>(.*?)</attribute>\s*(?=<attribute name="[^"]+" get|<!--|</attributelist>|<attribute name)',t[i:],re.S):
        b=m[3];d=re.search(r'<digest>(.*?)</digest>',b,re.S);de=re.search(r'<description>(.*?)</description>',b,re.S)
        x=dict(re.findall(r'<attribute name="(\w+)"[^>]*value="([^"]*)"',b));ty=re.search(r'type="([^"]*)"',m[2]);en=re.findall(r'<enum name="([^"]*)"',b)
        if d: at.append(dict(n=m[1],y=ty and ty[1],d=pul1(d[1]),t=pul1(de[1]) if de else '',x=x,e=en))
    R[f]=dict(m=me,a=at)
def pul(x):
    x=re.sub(r'\s+',' ',x);x=re.sub(r'<br ?/>','\n',x);x=html.unescape(re.sub(r'<[^>]+>','',x));x=re.sub(r'@description ?','',x)
    x=re.sub(r' *\n *','\n',re.sub(r'[ \t]+',' ',x));return re.sub(r'\n{3,}','\n\n',x).strip()
J=R
src=''.join(open(f,errors='replace').read() for f in glob.glob('source/commons/notation/*.c')+['source/mains/roll/roll.c'])
sc=open('source/mains/score/score.c',errors='replace').read()
def attr(S):
    D={}
    for m in re.finditer(r'CLASS_ATTR_DEFAULT\w*\(\s*c\s*,\s*"(\w+)"\s*,\s*0\s*,\s*"((?:[^"\\]|\\.)*)"',S): D[m[1]]=m[2].replace('\\"','')
    E={m[1]:m[2] for m in re.finditer(r'CLASS_ATTR_ENUM(?:INDEX)?\w*\(\s*c\s*,\s*"(\w+)"\s*,\s*0\s*,\s*"((?:[^"\\]|\\.)*)"',S)}
    return D,E
out={}
for f in ('roll','score'):
    D,E=attr(src if f=='roll' else open('source/commons/notation/notation_maxinterface.c',errors='replace').read()+sc)
    t=open(f'docs/refpages/bach_ref/bach.{f}.maxref.xml',encoding='utf8',errors='replace').read();A=[];seen=set()
    raw={}
    for m in re.finditer(r'<(?:attribute|method) name="([^"]+)"[^>]*>(?:(?!</?(?:method|attribute)\b).)*?<description>(.*?)</description>',t,re.S): raw.setdefault(m[1],m[2])
    for a in J[f]['a']:
        if a['n'] in seen or 'category' not in a['x']: continue
        seen.add(a['n']);en=E.get(a['n']);A.append([a['n'],a['x'].get('label') or a['d'],a['x']['category'],a['x'].get('style',''),D.get(a['n'],a['x'].get('default','')).strip('\\'),a['y'],pul(raw.get(a['n'],'')),(en or '')])
    visti=set();M=[[m['n'],m['d'],[[q.get('name'),q.get('type'),q.get('optional')] for q in m['a']],pul(raw.get(m['n'],m['t']))] for m in J[f]['m'] if not (m['n'] in visti or visti.add(m['n']))]
    out[f]={'a':A,'m':M};print(f,len(M),'messaggi,',len(A),'attributi')
json.dump(out,open(USCITA,'w'),ensure_ascii=False,separators=(',',':'))

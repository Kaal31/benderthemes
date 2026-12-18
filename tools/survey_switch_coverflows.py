"""Inventory actual cover geometry before selecting new Themezer fixtures."""
import argparse, hashlib, json, re, sys, time, urllib.error, urllib.request
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
sys.path.insert(0,str(ROOT/'py_modules'))
import switch_themes
from switch_layout import convert_layout
if hasattr(sys.stdout,'reconfigure'):sys.stdout.reconfigure(encoding='utf-8')
parser=argparse.ArgumentParser();parser.add_argument('--target',type=int,default=300);parser.add_argument('--cached-only',action='store_true');args=parser.parse_args()
cache=ROOT/'work/themezer-validation';out=ROOT/'work/themezer-coverflow-survey';out.mkdir(exist_ok=True)
existing=json.loads((ROOT/'tests/fixtures/switch/themezer-cases.json').read_text(encoding='utf-8'))
seen_ids={x['id'] for x in existing}
fields={'Position','Scale','Rotation','Size','Visible','Origin','ParentOrigin','radius'}
def normalize(value):
 if isinstance(value,float):return round(value,5)
 if isinstance(value,list):return [normalize(x) for x in value]
 if isinstance(value,dict):return {k:normalize(v) for k,v in sorted(value.items())}
 return value
def signature(c):
 panes={k:{p:v for p,v in x.items() if p in fields} for k,x in c.get('panes',{}).items() if re.match(r'N_(Game|Icon|Scroll)|L_BtnFlc',k)}
 effects={k:{p:v for p,v in x.items() if p in fields} for k,x in c.get('effects',{}).items() if k in {'gameRoot','game','gameBase','gameArt','gameFocus','gameInnerCursor','gameHit'}}
 motion=[{k:a.get(k) for k in ('pane','event','frames','loop')}|{'tracks':[t for t in a.get('tracks',[]) if t.get('property') in range(0,10)]} for a in c.get('animations',[]) if a.get('pane','').startswith('game')]
 payload=normalize({'panes':{k:v for k,v in panes.items() if v},'effects':{k:v for k,v in effects.items() if v},'motion':[a for a in motion if a['tracks']]})
 return hashlib.sha256(json.dumps(payload,sort_keys=True).encode()).hexdigest(),payload
known={};results=[];groups={}
for item in existing:
 try:
  conversion=convert_layout(switch_themes._archive(cache/(item['id']+'.nxtheme')),'home',warning_limit=None)
  sig,payload=signature(conversion);known.setdefault(sig,item['id'])
  groups.setdefault(sig,{'representative':item['id'],'ids':[],'geometry':payload})['ids'].append(item['id'])
 except Exception as e:print('Existing unavailable',item['id'],str(e),flush=True)
baseline=len(known);print('Baseline distinct geometry signatures',baseline,'from',len(existing),'themes',flush=True)
candidates={}
for p in (ROOT/'work/themezer-expansion-2026-12-17').glob('_switch_layouts_*.html'):
 source=p.read_text(encoding='utf-8');title=re.search(r'<h1[^>]*>(.*?)</h1>',source,re.S);layout=re.sub('<[^>]+>','',title[1]) if title else p.stem
 for card in re.finditer(r'<a href="/switch/themes/([^"?#]+)-([0-9A-Fa-f]+)"[^>]*>(.*?)</a>',source,re.S):
  if 'Home Menu' not in re.sub('<[^>]+>',' ',card[3]):continue
  slug,ident=card[1],card[2]
  ident=ident.upper()
  if ident not in seen_ids:candidates.setdefault(ident,{'id':ident,'slug':slug,'category':layout,'batch':'themezer-unique-coverflows-2026-12-18'})
print('Untested candidate IDs',len(candidates),flush=True)
def inspect(item):
 try:
  target=cache/(item['id']+'.nxtheme')
  if not target.exists():
   if args.cached_only:return item|{'skip':'archive not cached'}
   time.sleep(1)
   req=urllib.request.Request('https://api.themezer.net/switch/themes/'+item['id']+'/download',headers={'User-Agent':'ThemeHub-visual-validation/1.0'})
   with urllib.request.urlopen(req,timeout=40) as response:data=response.read(switch_themes.MAX_FILE+1)
   if len(data)>switch_themes.MAX_FILE:raise ValueError('Archive too large')
   target.write_bytes(data)
  archive=switch_themes._archive(target)
  info=json.loads(archive.get('info.json',b'{}'))
  if info.get('Target')!='home':return item|{'skip':'not Home Menu'}
  c=convert_layout(archive,'home',warning_limit=None);sig,payload=signature(c)
  return item|{'signature':sig,'geometry':payload,'warningCount':c['warningCount'],'warnings':c['warnings']}
 except urllib.error.HTTPError as e:return item|{'error':str(e),'rateLimited':e.code==429,'retryAfter':e.headers.get('Retry-After')}
 except Exception as e:return item|{'error':str(e)}
selected=[]
for candidate in candidates.values():
  item=inspect(candidate)
  sig=item.get('signature')
  if sig:
   if sig in known:item['duplicateOf']=known[sig]
   else:known[sig]=item['id'];selected.append({k:item[k] for k in ('id','slug','category','batch')});print('NEW',len(known),item['id'],item['category'],'warnings',item['warningCount'],flush=True)
   groups.setdefault(sig,{'representative':item['id'],'ids':[],'geometry':item['geometry']})['ids'].append(item['id'])
  results.append(item)
  if len(results)%20==0:(out/'survey.json').write_text(json.dumps(results,indent=2),encoding='utf-8')
  if item.get('rateLimited'):
   print('Download service rate-limited: stopped new requests. Resume only after the service permits downloads.',flush=True)
   break
  if len(known)>=args.target:break
(out/'survey.json').write_text(json.dumps(results,indent=2),encoding='utf-8')
(out/'selected.json').write_text(json.dumps(selected,indent=2),encoding='utf-8')
(out/'inventory.json').write_text(json.dumps({'fixtureCount':len(existing),'fixtureGeometrySignatures':baseline,'surveyedCandidates':len(results),'distinctGeometrySignatures':len(known),'groups':groups,'scope':'Normalized imported cover geometry and geometry-motion command signatures. Excludes color, wallpaper and titles. Different signatures require visual review; not proof of pixel-distinct effective coverflows.'},indent=2),encoding='utf-8')
print('Surveyed',len(results),'new candidates; unique geometry signatures',len(known),'baseline',baseline,'new',len(selected),flush=True)

"""Discover Home candidates outside the curated layout directory, with resumable pages."""
import argparse,html,json,re,time,urllib.error,urllib.request
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
p=argparse.ArgumentParser();p.add_argument('--pages',type=int,default=60);p.add_argument('--target',type=int,default=200);p.add_argument('--start-page',type=int,default=1);p.add_argument('--out',default='work/themezer-custom-survey');args=p.parse_args()
out=ROOT/args.out;out.mkdir(parents=True,exist_ok=True)
known={x['id'] for x in json.loads((ROOT/'tests/fixtures/switch/themezer-cases.json').read_text(encoding='utf-8'))}
for checked in (ROOT/'preview').glob('themezer-*/checks.json'):
 known.update(x['id'] for x in json.loads(checked.read_text(encoding='utf-8')) if x.get('pass') or x.get('skippedDuplicate'))
items={};status={'pagesRead':0,'target':args.target,'rateLimited':False}
def atomic_json(path,data):
 temporary=path.with_name(path.name+'.tmp');temporary.write_text(json.dumps(data,indent=2),encoding='utf-8');temporary.replace(path)
for number in range(args.start_page,args.pages+1):
 cache=out/f'page-{number}.html'
 try:
  if not cache.exists():
   time.sleep(1.5)
   url='https://themezer.net/switch/themes/?page='+str(number)
   req=urllib.request.Request(url,headers={'User-Agent':'ThemeHub-visual-validation/1.0'})
   with urllib.request.urlopen(req,timeout=30) as r:cache.write_bytes(r.read())
  source=cache.read_text(encoding='utf-8')
  for m in re.finditer(r'<a href="(/switch/themes/([^"?#]+)-([0-9a-fA-F]+))"[^>]*>(.*?)</a>',source,re.S):
   text=html.unescape(re.sub('<[^>]+>',' ',m[4]));ident=m[3].upper()
   if 'Home Menu' not in text or ident in known:continue
   items.setdefault(ident,{'id':ident,'slug':m[2],'category':'Custom Home catalog','batch':'themezer-custom-200','page':'https://themezer.net'+m[1],'catalogPage':number})
  status.update(pagesRead=number,candidateCount=len(items))
  print('Page',number,'untested Home candidates',len(items),flush=True)
 except urllib.error.HTTPError as e:
  status.update(error=str(e),rateLimited=e.code==429)
  print('Stopped at HTTP',e.code,flush=True);break
 except Exception as e:status['error']=str(e);print('Stopped',str(e),flush=True);break
 finally:
  atomic_json(out/'candidates.json',list(items.values()))
  atomic_json(out/'discovery-status.json',status)
 if len(items)>=args.target:break
print('Discovered',len(items),'untested Home candidates; this is not a count of distinct coverflows',flush=True)

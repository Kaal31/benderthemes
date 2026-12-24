"""Prepare an independent candidate manifest without padding the admitted fixture set."""
import argparse,base64,hashlib,json,re,sys,time,urllib.error,urllib.request
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent;sys.path.insert(0,str(ROOT/'py_modules'))
import switch_themes
from switch_layout import convert_layout
if hasattr(sys.stdout,'reconfigure'):sys.stdout.reconfigure(encoding='utf-8')
p=argparse.ArgumentParser();p.add_argument('--target',type=int,default=200);p.add_argument('--delay',type=float,default=3);p.add_argument('--refresh',action='store_true');p.add_argument('--out',default='work/themezer-custom-survey');p.add_argument('--batch',default='themezer-custom-200');p.add_argument('--catalog-only',action='store_true');args=p.parse_args()
out=ROOT/args.out;out.mkdir(parents=True,exist_ok=True);archives=ROOT/'work/themezer-validation'
known={x['id'] for x in json.loads((ROOT/'tests/fixtures/switch/themezer-cases.json').read_text(encoding='utf-8'))}
catalog=json.loads((out/'candidates.json').read_text(encoding='utf-8'));mapping={x['id']:x for x in catalog}
for page in (ROOT/'work/themezer-expansion-2026-12-17').glob('_switch_layouts_*.html'):
 for m in re.finditer(r'<a href="/switch/themes/([^"?#]+)-([0-9a-fA-F]+)"[^>]*>(.*?)</a>',page.read_text(encoding='utf-8'),re.S):
  if 'Home Menu' not in re.sub('<[^>]+>',' ',m[3]):continue
  ident=m[2].upper();mapping.setdefault(ident,{'id':ident,'slug':m[1],'category':'Cached custom Home'})
targeted=json.loads((ROOT/'work/themezer-targeted-2026-12-19/candidates.json').read_text(encoding='utf-8'))
for x in targeted:mapping[x['id']]=x
priority=[] if args.catalog_only else [x for x in targeted if x['id'] in {'11552','2CCB','11CEC','FCE1'}]
if not args.catalog_only:priority.extend(x for ident,x in mapping.items() if ident not in known and (archives/(ident+'.nxtheme')).exists())
priority.extend(catalog)
candidates={x['id']:x for x in priority if x['id'] not in known}
manifest_path=out/'manifest.json';old=json.loads(manifest_path.read_text(encoding='utf-8')) if manifest_path.exists() else []
results={x['id']:x for x in old if not x.get('fetchError')};status={'target':args.target,'prepared':len(results),'rateLimited':False}
if args.refresh:candidates={x['id']:x for x in old};results={}
def save():
 for path,data in ((manifest_path,list(results.values())),(out/'prepare-status.json',status)):
  temporary=path.with_name(path.name+'.tmp');temporary.write_text(json.dumps(data,indent=2),encoding='utf-8',newline='\n');temporary.replace(path)
for ident,x in candidates.items():
 if len(results)>=args.target:break
 if ident in results:continue
 item={**x,'batch':args.batch,'page':x.get('page','https://themezer.net/switch/themes/'+x['slug']+'-'+ident)}
 path=archives/(ident+'.nxtheme')
 try:
  if not path.exists():
   time.sleep(max(2,args.delay));req=urllib.request.Request('https://api.themezer.net/switch/themes/'+ident+'/download',headers={'User-Agent':'ThemeHub-visual-validation/1.0'})
   with urllib.request.urlopen(req,timeout=35) as r:data=r.read(switch_themes.MAX_FILE+1)
   if len(data)>switch_themes.MAX_FILE:raise ValueError('Archive too large')
   path.write_bytes(data)
  archive=switch_themes._archive(path);info=json.loads(archive.get('info.json',b'{}'))
  if info.get('Target')!='home':print('Skip non-Home',ident,flush=True);continue
  screen=switch_themes.read_screen(path,lambda d,m:'data:'+m+';base64,'+base64.b64encode(d).decode())
  if not screen:raise ValueError('Home archive did not decode')
  conversion=convert_layout(archive,'home',warning_limit=None);screen['conversion']=conversion
  skin={'name':screen['name'],'author':screen['author'],'file':ident+'.nxtheme','screens':{'home':screen},'icons':screen['icons'],'otherScreens':[]}
  (archives/(ident+'.json')).write_text(json.dumps(skin),encoding='utf-8',newline='\n')
  item.update(title=screen['name'],reference=x.get('reference',''),warningCount=conversion['warningCount'],warnings=conversion['warnings'],inputRepairs=conversion.get('inputRepairs',[]),archiveSha256=hashlib.sha256(path.read_bytes()).hexdigest(),referenceColors=x.get('referenceColors','dark'))
  results[ident]=item;status.update(prepared=len(results),lastId=ident)
  print('Prepared',len(results),ident,item['title'],'warnings',item['warningCount'],flush=True);save()
 except urllib.error.HTTPError as e:
  status.update(lastError=str(e),rateLimited=e.code==429,failedId=ident);save();print('HTTP',e.code,ident,flush=True)
  if e.code==429:print('Stopped at archive rate limit',flush=True);break
 except Exception as e:status.update(lastError=str(e),failedId=ident);save();print('ERROR',ident,str(e),flush=True)
save();print('Prepared',len(results),'candidates; neither unique-flow admission nor full browser validation is implied',flush=True)

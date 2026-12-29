"""Prepare previously captured imports for deeper UI behaviour checks; no downloads."""
import argparse,hashlib,json
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('--target',type=int,default=100);p.add_argument('--out',default='work/switch-behaviour-expansion');p.add_argument('--gallery',default='preview/switch-behaviour-expansion');args=p.parse_args()
root=Path('.');out=root/args.out;out.mkdir(parents=True,exist_ok=True);gallery=root/args.gallery;(gallery/'skins').mkdir(parents=True,exist_ok=True)
inventory=json.loads((root/'preview/switch-coverflow-inventory/inventory.json').read_text(encoding='utf-8'));prior_ui={x['id'] for x in json.loads((root/'work/switch-author-retry/manifest.json').read_text(encoding='utf-8'))};records={x['id']:x for x in inventory['records']};meta={}
for path in (root/'work').glob('*/manifest.json'):
 if 'themezer' not in str(path) and 'switch-' not in str(path):continue
 try:
  for item in json.loads(path.read_text(encoding='utf-8')):
   if isinstance(item,dict) and 'id' in item:meta[item['id']]=item
 except (ValueError,TypeError):pass
fixtures=json.loads((root/'tests/fixtures/switch/themezer-cases.json').read_text(encoding='utf-8'))
for item in fixtures:meta[item['id']]={**meta.get(item['id'],{}),**item}
priority=['3595','DE49','106EF','2CCD','15D30','FFF4','FFDC','1EFD1','F5C1','F5EB','12251','25BEC','119FF','441B','75B9','103A2','13AEB','EA21','ECDB','E6FE']
canonical=[x['id'] for x in inventory['records'] if not x.get('sameArrangementAs') and x['id'] not in prior_ui]
geometry_keys={'Position','Rotation','Scale','Size','Visible','OriginX','OriginY','ParentOriginX','ParentOriginY','radius'}
def load(ident):
 path=root/'work/themezer-validation'/(ident+'.json')
 if not path.exists():return
 skin=json.loads(path.read_text(encoding='utf-8'));c=skin.get('screens',{}).get('home',{}).get('conversion',{})
 controls={}
 for file,panes in c.get('nativePanes',{}).items():
  if file in ('RdtBtnIconGame','RdtBalloon'):continue
  if file=='RdtBase':panes={k:v for k,v in panes.items() if k.startswith('L_Btn') or k in ('N_System','N_MyPage','L_Hud')}
  controls[file]={name:{k:v for k,v in values.items() if k in geometry_keys} for name,values in panes.items()}
 return skin,c,hashlib.sha256(json.dumps(controls,sort_keys=True).encode()).hexdigest()
selected=[];seen=set();signatures=set()
def add(ident,reason,require_distinct=False):
 if ident in seen or ident in prior_ui:return
 loaded=load(ident)
 if not loaded:return
 skin,c,signature=loaded
 if require_distinct and signature in signatures:return
 seen.add(ident);signatures.add(signature);record=records.get(ident,{});item=meta.get(ident,{})
 page=item.get('page') or record.get('reference') or ('https://themezer.net/switch/themes/'+item.get('slug','theme')+'-'+ident)
 row={'id':ident,'title':item.get('title') or skin['name'],'batch':'switch-behaviour-expansion','category':reason,'page':page,'priorGallery':record.get('source','themezer-validation'),'referenceColors':item.get('referenceColors','dark'),'warningCount':c.get('warningCount',len(c.get('warnings',[]))),'warnings':c.get('warnings',[]),'controlGeometrySignature':signature,'capturedArrangement':record.get('signature')}
 for screen in skin.get('screens',{}).values():
  if screen.get('conversion'):
   for key in ('nativePictures','nativeFonts','nativeTextures'):screen['conversion'][key]={}
 (gallery/'skins'/(ident+'.json')).write_text(json.dumps(skin),encoding='utf-8');selected.append(row)
for ident in priority:add(ident,'Previously reported or unusual visual case')
for ident in canonical:add(ident,'Representative of an already captured distinct arrangement')
for ident in records:
 if len(selected)>=args.target:break
 add(ident,'Additional distinct system/control geometry',True)
for ident in records:
 if len(selected)>=args.target:break
 add(ident,'Additional previously captured theme')
(out/'manifest.json').write_text(json.dumps(selected,indent=2)+'\n',encoding='utf-8')
summary={'selectedCases':len(selected),'canonicalArrangementsIncluded':sum(x in seen for x in canonical),'priorityCasesIncluded':[x for x in priority if x in seen],'selection':'Earlier visual corpus, all available old arrangement representatives, earlier reported issues, then different control geometry. Excludes the last 21 UI cases.','missingCanonical':[x for x in canonical if x not in seen]}
(out/'selection.json').write_text(json.dumps(summary,indent=2)+'\n',encoding='utf-8');print(json.dumps(summary,indent=2))

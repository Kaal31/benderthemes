"""Fetch author references only for candidates admitted by the rendered-geometry filter."""
import argparse,html,json,re,time,urllib.error,urllib.request
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('--out',default='preview/themezer-custom-200');p.add_argument('--survey',default='work/themezer-custom-survey');args=p.parse_args()
ROOT=Path(__file__).resolve().parent.parent;out=ROOT/args.out;cache=ROOT/args.survey
checks=json.loads((out/'checks.json').read_text(encoding='utf-8'));items={x['id']:x for x in json.loads((cache/'manifest.json').read_text(encoding='utf-8'))}
p=cache/'reference-metadata.json';metadata=json.loads(p.read_text(encoding='utf-8')) if p.exists() else {}
for result in checks:
 if result.get('skippedDuplicate'):continue
 ident=result['id'];item=items[ident]
 try:
  if ident not in metadata:
   page=cache/(ident+'-page.html')
   if not page.exists():
    time.sleep(1);req=urllib.request.Request(item['page'],headers={'User-Agent':'ThemeHub-visual-validation/1.0'})
    with urllib.request.urlopen(req,timeout=30) as r:page.write_bytes(r.read())
   text=page.read_text(encoding='utf-8');ref=html.unescape(re.search(r'<meta property="og:image" content="([^"]+)',text)[1]);title=html.unescape(re.sub('<[^>]+>','',re.search(r'<h1[^>]*>(.*?)</h1>',text,re.S)[1]))
   metadata[ident]={'title':title,'reference':ref}
   p.write_text(json.dumps(metadata,indent=2),encoding='utf-8',newline='\n')
  image=out/(ident+'-reference.png')
  if not image.exists():
   with urllib.request.urlopen(metadata[ident]['reference'],timeout=30) as r:image.write_bytes(r.read())
  print('Reference',ident,metadata[ident]['title'],flush=True)
 except urllib.error.HTTPError as e:
  print('HTTP',e.code,ident,flush=True)
  if e.code==429:break
 except Exception as e:print('Reference error',ident,str(e),flush=True)

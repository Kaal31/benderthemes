"""Reconvert cached research packages after a shared importer change; no downloads."""
import argparse,json,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
sys.path.insert(0,str(ROOT/'py_modules'))
import switch_themes
from switch_layout import convert_layout
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--ids',required=True)
p.add_argument('--manifest',action='append',default=[])
args=p.parse_args();ids={x.strip().upper() for x in args.ids.split(',') if x.strip()}
if not ids:p.error('Select at least one cached package')
reports={};cache=ROOT/'work/themezer-validation'
for ident in sorted(ids):
 if any(c not in '0123456789ABCDEF' for c in ident):p.error('Invalid package identifier')
 path=cache/(ident+'.json');skin=json.loads(path.read_text(encoding='utf-8'))
 old=skin['screens']['home']['conversion'];conversion=convert_layout(switch_themes._archive(cache/(ident+'.nxtheme')),'home',warning_limit=None)
 for key in ('nativePictures','nativeTextures','nativeFonts'):
  if key in old:conversion[key]=old[key]
 skin['screens']['home']['conversion']=conversion
 path.write_text(json.dumps(skin),encoding='utf-8')
 reports[ident]=conversion
 print(ident,'unsupported',len(old['warnings']),'->',len(conversion['warnings']))
for filename in args.manifest:
 path=ROOT/filename;items=json.loads(path.read_text(encoding='utf-8'))
 for item in items:
  if item['id'] in reports:
   c=reports[item['id']];item.update(warnings=c['warnings'],warningCount=c['warningCount'],inputRepairs=c.get('inputRepairs',[]),converted=c['converted'])
 path.write_text(json.dumps(items,indent=2)+'\n',encoding='utf-8')

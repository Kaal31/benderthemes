"""Add measured numeric text-part flags when local pane geometry matches defaults.

Reads existing plaintext layout files only; no keys, decryption or binary export.
"""
import hashlib,json,struct
from pathlib import Path
path=Path('src/themes/switchWidgetDefaults.ts');text=path.read_text(encoding='utf-8');start=text.index('=')+1;end=text.index(';',start);defaults=json.loads(text[start:end]);provenance=Path('tests/fixtures/switch/part-text-flags.json');records=json.loads(provenance.read_text(encoding='utf-8')) if provenance.exists() else [];added=0
for profile,layouts in defaults.items():
 for file,nodes in layouts.items():
  for version in (['23.0.1','20.0.0'] if profile=='modern' else ['20.0.0','23.0.1']):
   source=next((p for group in ('common','ResidentMenu') if (p:=Path('work/switch-base-analysis')/('firmware-'+version)/group/'blyt'/(file+'.bflyt')).exists()),None)
   if not source:continue
   data=source.read_bytes();endian='<' if data[4:6]==b'\xff\xfe' else '>';offset=struct.unpack_from(endian+'H',data,6)[0];found={}
   while offset+8<=len(data):
    tag=data[offset:offset+4];length=struct.unpack_from(endian+'I',data,offset+4)[0]
    if length<8:raise ValueError('Invalid layout section')
    if tag==b'txt1':
     body=data[offset+8:offset+length];name=body[4:28].split(b'\0')[0].decode();found[name]=body
    offset+=length
   for node in nodes:
    if node['type']!='txt1' or 'partsFlags' in node or node['name'] not in found:continue
    body=found[node['name']];values=struct.unpack_from(endian+'10f',body,36);expected=node['position']+node['rotation']+node['scale']+node['size'];font=struct.unpack_from(endian+'2f',body,104)
    if any(abs(a-b)>1e-5 for a,b in zip(values,expected)) or any(abs(a-b)>1e-5 for a,b in zip(font,node['text']['fontSize'])):continue
    node['partsFlags']=body[3];records.append({'profile':profile,'file':file,'pane':node['name'],'flags':body[3],'measuredFirmware':version,'sha256':hashlib.sha256(data).hexdigest()});added+=1
path.write_text(text[:start]+json.dumps(defaults,separators=(',',':'))+text[end:],encoding='utf-8')
provenance.write_text(json.dumps(records,indent=2)+'\n',encoding='utf-8')
print('Added',added,'measured text pane flags;',len(records),'total provenance records retained')

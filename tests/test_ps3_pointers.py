"""P3T pointer images and authored hotspots, using a tiny self-contained package."""
import ast,base64,logging,os,struct,sys,tempfile,types,unittest,zlib
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'py_modules'))
source=ast.parse((ROOT/'main.py').read_text(encoding='utf-8'))
scope=dict(os=os,struct=struct,zlib=zlib,decky=types.SimpleNamespace(logger=logging.getLogger('pointers')),
           _data_url=lambda raw,mime:'data:'+mime+';base64,'+base64.b64encode(raw).decode(),_gim_to_png=lambda raw:None)
exec(compile(ast.Module(body=[n for n in source.body if isinstance(n,ast.FunctionDef) and n.name=='_read_p3t'],type_ignores=[]),'main.py','exec'),scope)

class Pointers(unittest.TestCase):
 def test_image_and_hotspot(self):
  words=['theme','pointer','src','id','pointer_arrow','size','base_x','base_y'];strings=b'';offsets={}
  for word in words:offsets[word]=len(strings);strings+=word.encode()+b'\0'
  png=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLttAAAAABJRU5ErkJggg==')
  attrs=[('src',6,0,len(png)),('id',3,offsets['pointer_arrow'],0),('size',1,len(png),0),('base_x',1,20,0),('base_y',1,2,0)]
  tree=struct.pack('>7i',offsets['theme'],0,-1,-1,-1,28,0)
  tree+=struct.pack('>7i',offsets['pointer'],len(attrs),0,0,-1,-1,0)
  tree+=b''.join(struct.pack('>4i',offsets[k],t,a,b) for k,t,a,b in attrs)
  string_offset=56+len(tree);file_offset=string_offset+len(strings)
  header=struct.pack('>4s13I',b'P3TF',1,56,len(tree),string_offset,0,string_offset,len(strings),0,0,0,0,file_offset,len(png))
  with tempfile.TemporaryDirectory() as folder:
   path=Path(folder)/'cursor.p3t';path.write_bytes(header+tree+strings+png);skin=scope['_read_p3t'](str(path))
  self.assertEqual(skin['pointers']['pointer_arrow'],{'image':scope['_data_url'](png,'image/png'),'x':20,'y':2})
  self.assertEqual(skin['icons'],{})

if __name__=='__main__':unittest.main()

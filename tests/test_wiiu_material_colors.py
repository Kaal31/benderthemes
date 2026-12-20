"""Wii U palette-only edits must survive unchanged texture payloads."""
import ast,struct,sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'py_modules'))
import wiiu_themes as W
# Reuse the test archive builder without executing that module's full test suite.
builder=ast.parse((Path(__file__).parent/'test_wiiu_themes.py').read_text(encoding='utf-8'))
exec(compile(ast.Module(body=[n for n in builder.body if isinstance(n,ast.FunctionDef) and n.name=='sarc'],type_ignores=[]),'sarc fixture','exec'))

def layout(name,black,white):
 material=name.encode().ljust(28,b'\0')+bytes(black)+bytes(white)+bytes(4)
 section=b'mat1'+struct.pack('>IHHI',16+len(material),1,0,16)+material
 return b'FLYT'+struct.pack('>HHIIHH',0xfeff,20,0x02020000,20+len(section),1,0)+section

class MaterialColors(unittest.TestCase):
 def test_palette_and_channels(self):
  black=(0,112,153,0);white=(53,221,244,255)
  pack={'Common/Layout/LauncherIcon.szs':sarc([('blyt/LauncherIcon.bflyt',layout('ActiveFrame_01',black,white))])}
  colors=W.layout_material_colors(pack,'Common/Layout/LauncherIcon.szs')
  self.assertEqual(colors['ActiveFrame_01'],(black,white))
  self.assertEqual(W.colorize_rgba((2,1,bytes([0,0,0,0,255,255,255,255])),colors['ActiveFrame_01']), (2,1,bytes(black+white)))
 def test_corrupt_table_ignored(self):
  raw=bytearray(layout('bad',(0,0,0,0),(255,255,255,255)));struct.pack_into('>I',raw,32,0xfffffff0)
  self.assertEqual(W.layout_material_colors({'x':sarc([('x.bflyt',raw)])},'x'),{})

if __name__=='__main__':unittest.main()

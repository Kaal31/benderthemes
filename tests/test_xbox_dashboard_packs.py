import importlib.util,json,sys,tempfile,unittest,zipfile
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'py_modules'))
spec=importlib.util.spec_from_file_location('dashboard_pack_builder',ROOT/'tools/package_themes.py')
builder=importlib.util.module_from_spec(spec);spec.loader.exec_module(builder)

class DashboardPackTests(unittest.TestCase):
 def test_each_dashboard_builds_an_independent_archive(self):
  with tempfile.TemporaryDirectory() as temp:
   root=Path(temp);(root/'package.json').write_text('{"version":"1.10.8"}')
   for folder in ['MC360 Blades Test','Xbox 360 UI']:
    path=root/'bundle/sounds'/folder/'select.wav';path.parent.mkdir(parents=True);path.write_bytes(b'wave')
   before=builder.ROOT
   try:builder.ROOT=root;builder.build()
   finally:builder.ROOT=before
   catalog=json.loads((root/'theme-catalog.json').read_text())
   packs=[p for p in catalog['themes'] if p.get('dashboard')]
   self.assertEqual({p['dashboard'] for p in packs},{'blades','nxe','kinect','metro'})
   self.assertNotIn('x360',[p['id'] for p in catalog['themes']])
   for pack in packs:
    self.assertEqual(pack['theme'],'x360')
    with zipfile.ZipFile(root/'out/themes'/pack['url'].split('/')[-1]) as archive:
     if pack['dashboard']=='blades':self.assertTrue(any('MC360 Blades Test' in n for n in archive.namelist()))
     else:self.assertFalse(any('Blades' in n for n in archive.namelist()))
 def test_stock_artwork_groups_are_independent(self):
  import console_artwork
  for style,asset in [('blades','x360-blades-original'),('nxe','x360-nxe-dash'),('kinect','x360-kinect-dash'),('metro','x360-metro-dash')]:
   self.assertEqual(console_artwork.GROUPS['x360-'+style],[asset])
   self.assertEqual(builder.owners(Path('sounds')/('Xbox 360 '+style+' Dashboard')/'select.wav'),['x360-'+style])

if __name__=='__main__':unittest.main()

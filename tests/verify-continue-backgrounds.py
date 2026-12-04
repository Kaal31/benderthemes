import importlib.util,json,tempfile,unittest,asyncio,logging,sys,types
from urllib.parse import urlsplit
from pathlib import Path
spec=importlib.util.spec_from_file_location('continue_backgrounds',Path(__file__).parents[1]/'py_modules/continue_backgrounds.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
class ContinueReader(unittest.TestCase):
 def test_selection_revocation_and_readonly(self):
  with tempfile.TemporaryDirectory() as tmp:
   root=Path(tmp)/'Continue';(root/'media').mkdir(parents=True);runtime=Path(tmp)/'ThemeHub'
   config=root/'settings.json';config.write_text(json.dumps({'preset':'maximum','game_bg':{},'game_source':{}}));before=config.read_bytes()
   rec=root/'media/10_recording.mp4';rec.write_bytes(b'\x00\x00\x00\x18ftypisom'+b'\x00'*30)
   trailer=root/'media/10_steam.webm';trailer.write_bytes(bytes.fromhex('1a45dfa3')+b'\x00'*32)
   got=m.background(runtime,10);self.assertEqual(got['file'],'10_recording.mp4');self.assertEqual(got['policy'],'always');self.assertEqual(config.read_bytes(),before)
   self.assertEqual(m.resolve(runtime,10,got['signature']),str(rec));self.assertIsNone(m.background(runtime,'10'));self.assertIsNone(m.background(runtime,True));self.assertIsNone(m.background(runtime,-1))
   config.write_text(json.dumps({'game_bg':{'10':'trailer'}}));self.assertIsNone(m.resolve(runtime,10,got['signature']));self.assertEqual(m.background(runtime,10)['file'],'10_steam.webm')
   config.write_text(json.dumps({'game_bg':{'10':'steam'}}));self.assertIsNone(m.background(runtime,10))
   config.write_text(json.dumps({'game_bg':{'10':'image'}}));wall=root/'media/10_wall.png';wall.write_bytes(b'\x89PNG\r\n\x1a\n'+b'\x00'*30);self.assertEqual(m.background(runtime,10)['kind'],'image')
   wall.unlink();self.assertIsNone(m.background(runtime,10))
 def test_malformed_and_foreign_files(self):
  with tempfile.TemporaryDirectory() as tmp:
   root=Path(tmp)/'Continue';(root/'media').mkdir(parents=True);runtime=Path(tmp)/'ThemeHub'
   (root/'settings.json').write_text('{broken');(root/'media/10_recording.mp4').write_text('not a video')
   self.assertIsNone(m.background(runtime,10));(root/'settings.json').write_text(json.dumps({'game_bg':[],'game_source':True}));self.assertIsNone(m.background(runtime,10))
class Stream(unittest.IsolatedAsyncioTestCase):
 async def test_range_and_revocation(self):
  with tempfile.TemporaryDirectory() as tmp:
   root=Path(__file__).parents[1];runtime=Path(tmp)/'ThemeHub';folder=Path(tmp)/'Continue';(folder/'media').mkdir(parents=True)
   media=folder/'media/10_recording.mp4';media.write_bytes(b'\x00\x00\x00\x18ftypisom'+b'0'*80);(folder/'settings.json').write_text('{"preset":"maximum"}')
   sys.modules['decky']=types.SimpleNamespace(DECKY_PLUGIN_DIR=str(root),DECKY_PLUGIN_SETTINGS_DIR=str(runtime),DECKY_PLUGIN_RUNTIME_DIR=str(runtime),logger=logging.getLogger('test'))
   sys.path.insert(0,str(root/'py_modules'));spec=importlib.util.spec_from_file_location('continue_host_test',root/'main.py');host=importlib.util.module_from_spec(spec);spec.loader.exec_module(host)
   try:
    item=await host.Plugin().continue_background(10);self.assertNotIn('path',item);self.assertNotIn('signature',item);url=urlsplit(item['url'])
    async def fetch():
     reader,writer=await asyncio.open_connection('127.0.0.1',url.port);writer.write(f'GET {url.path} HTTP/1.1\r\nHost: localhost\r\nRange: bytes=4-7\r\n\r\n'.encode());await writer.drain();response=await reader.read();writer.close();await writer.wait_closed();return response
    response=await fetch();self.assertTrue(response.startswith(b'HTTP/1.1 206'));self.assertEqual(response.split(b'\r\n\r\n')[1],b'ftyp');media.unlink();self.assertTrue((await fetch()).startswith(b'HTTP/1.1 404'))
   finally:
    if host._vi.server:host._vi.server.close();await host._vi.server.wait_closed()
    sys.path.pop(0)
if __name__=='__main__':unittest.main()

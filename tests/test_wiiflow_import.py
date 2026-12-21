import re
import importlib.util
import json
import tempfile
import unittest
import zipfile
from pathlib import Path

spec = importlib.util.spec_from_file_location('wiiflow_import', Path(__file__).resolve().parents[1] / 'tools/import_wiiflow_theme.py')
importer = importlib.util.module_from_spec(spec)
spec.loader.exec_module(importer)


class ImportTests(unittest.TestCase):
    def test_shadow_colours_scale_and_offset_are_preserved(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp);source=root/'source';source.mkdir()
            (source/'Shadows.ini').write_text('[MAIN/BG]\n[_COVERFLOW_1]\ncolor_shadow_center=#10203000\ncolor_shadow_beg=#20304060\ncolor_shadow_end=#00000000\ncolor_shadow_off=#00000020\nshadow_scale=1.25\nshadow_x=4\nshadow_y=-3\n[_COVERFLOW_1_S]\ncolor_shadow_center=#3040507F\n')
            report=importer.convert(source,root/'out.zip')
            browse=report['modes'][0]['browse'];selected=report['modes'][0]['selected']
            self.assertEqual(browse['color_shadow_center'],'#10203000')
            self.assertEqual(browse['color_shadow_off'],'#00000020')
            self.assertEqual((browse['shadow_scale'],browse['shadow_x'],browse['shadow_y']),(1.25,4,-3))
            self.assertEqual(selected['color_shadow_center'],'#3040507F')

    def test_zip_case_insensitive_assets_and_manifest(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            source = root / 'input.zip'
            with zipfile.ZipFile(source, 'w') as z:
                z.writestr('wiiflow/themes_lite/Test.ini', '[MAIN/BG]\ntexture=BG.PNG\n')
                z.writestr('wiiflow/themes_lite/Test/bg.png', b'asset')
                z.writestr('wiiflow/themes_lite/coverflows/Test.ini', '[_COVERFLOW_1]\nleft_angle=0,70,0\n')
            report = importer.convert(source, root / 'output.zip')
            self.assertEqual(report['assets']['background']['source'], 'BG.PNG')
            self.assertEqual(report['coverflow']['left_angle'], [0, 70, 0])
            with zipfile.ZipFile(root / 'output.zip') as z:
                self.assertTrue(json.loads(z.read('theme.json'))['id'].startswith('wiiflow-input-test-'))
                self.assertEqual(report['provenance']['archiveName'],'input.zip')
                self.assertIn('theme-config.js', z.namelist())

    def test_filename_and_content_identity_and_repository_id(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp)
            for name,angle in [('Carbonik-v1.zip',10),('Carbonik-v2.zip',20)]:
                with zipfile.ZipFile(root/name,'w') as z:z.writestr('Carbonik.ini',f'[MAIN/BG]\n[_COVERFLOW_1]\nleft_angle=0,{angle},0\n')
            first=importer.convert(root/'Carbonik-v1.zip',root/'a.zip')
            again=importer.convert(root/'Carbonik-v1.zip',root/'b.zip')
            second=importer.convert(root/'Carbonik-v2.zip',root/'c.zip')
            self.assertEqual(first['provenance']['identity'],again['provenance']['identity'])
            self.assertNotEqual(first['provenance']['identity'],second['provenance']['identity'])
            with zipfile.ZipFile(root/'Carbonik-v1.zip','w') as z:z.writestr('Carbonik.ini','[MAIN/BG]\n[_COVERFLOW_1]\nleft_angle=0,99,0\n')
            changed=importer.convert(root/'Carbonik-v1.zip',root/'changed.zip')
            self.assertNotEqual(first['provenance']['identity'],changed['provenance']['identity'])
            repo=importer.convert(root/'Carbonik-v1.zip',root/'repo.zip',ident='existing-repo-theme',source_kind='repository')
            self.assertEqual(repo['provenance']['identity'],'existing-repo-theme')

    def test_companion_is_not_borrowed_from_another_release(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp);source=root/'source';(source/'edition1').mkdir(parents=True);(source/'edition2').mkdir()
            (source/'edition1/Carbonik.ini').write_text('[MAIN/BG]\n')
            (source/'edition2/Carbonik.ini').write_text('[_COVERFLOW_1]\nleft_angle=0,40,0\n')
            with self.assertRaisesRegex(ValueError,'--coverflow'):importer.convert(source,root/'bad.zip',selected='Carbonik')
            result=importer.convert(source,root/'good.zip',selected='Carbonik',coverflow='edition2/Carbonik.ini')
            self.assertEqual(result['provenance']['coverflowIni'],'edition2/Carbonik.ini')

    def test_legacy_footer_info_and_user_overlays_are_preserved(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp);source=root/'Legacy';source.mkdir()
            (source/'Legacy.ini').write_text('[MAIN/BG]\ntexture=bg.png\n[MAIN/QUIT_BTN]\ntexture_normal=quit.png\nx=145\ny=398\nwidth=92\nheight=92\n[MAIN/INFO_BTN]\ntexture_normal=info.png\nx=421\ny=398\nwidth=92\nheight=92\n[MAIN/USER1]\nbackground_texture=footer.png\nx=0\ny=340\nwidth=640\nheight=140\n[_COVERFLOW_1]\ncenter_pos=0,0,1\n')
            for name in ['bg.png','quit.png','info.png','footer.png']:(source/name).write_bytes(b'fixture')
            importer.convert(source,root/'output.zip')
            with zipfile.ZipFile(root/'output.zip') as z:
                config=json.loads(z.read('theme-config.js').decode().split('=',1)[1].rstrip(';'))
                self.assertTrue(config['ui']['infoButton'])
                self.assertEqual(config['ui']['overlays'][0]['y'],340)
                style=z.read('style.css').decode()
                self.assertIn('footer #imported-info{left:403px;top:-2px;width:92px;height:92px}',style)
                self.assertIn('MAIN/QUIT_BTN/texture_normal',json.loads(z.read('import-report.json'))['assets'])

    def test_rejects_traversal(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            with zipfile.ZipFile(root / 'bad.zip', 'w') as z:
                z.writestr('../escape.ini', 'bad')
            with self.assertRaises(ValueError):
                importer.unpack(root / 'bad.zip', root / 'unpack')
            self.assertFalse((root / 'escape.ini').exists())

    def test_legacy_embedded_modes_and_selected_motion(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            source = root / 'source'
            source.mkdir()
            (source / 'Legacy.ini').write_text('[MAIN/BG]\ntexture=\n[_COVERFLOW_1]\nrows=3\ncolumns=9\ncamera_pos=0,1,8\ncover_osc_amp=1,2,3\n[_COVERFLOW_1_S]\ncenter_angle=0,380,0\nflip_angle=0,160,0\n[_COVERFLOW_2]\nrows=1\nleft_angle=0,90,0\n')
            report = importer.convert(source, root / 'output.zip')
            self.assertEqual(len(report['modes']), 2)
            self.assertEqual(report['modes'][0]['browse']['rows'], 3)
            self.assertEqual(report['modes'][0]['selected']['center_angle'], [0, 380, 0])

    def test_reports_missing_assets(self):
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            source = root / 'source'
            source.mkdir()
            (source / 'Test.ini').write_text('[MAIN/BG]\ntexture=missing.png\n')
            report = importer.convert(source, root / 'output.zip')
            self.assertTrue(any('missing.png' in w for w in report['warnings']))


class LayoutFamiliesTests(unittest.TestCase):
    def test_legacy_emulator_and_homebrew_modes_need_no_family_header(self):
        config=importer.configparser.ConfigParser(interpolation=None)
        config.read_string('[_BREWFLOW_2]\ncenter_pos=1,2,3\n[_EMUFLOW_1]\ncenter_scale=1,0.6,1\n[_BREWFLOW_1]\ncenter_pos=0,1,2\n[_SMALLFLOW_1]\ncenter_pos=9,9,9\n[_EMUFLOW_1_S]\ncenter_angle=0,380,0\n')
        self.assertEqual(importer.coverflow_sections(config),['_BREWFLOW_1','_BREWFLOW_2','_EMUFLOW_1'])

    def test_declared_game_families_preserve_selected_poses_and_classic_default(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp);source=root/'Skin';source.mkdir()
            (source/'Skin.ini').write_text('[MAIN/BG]\n[CART_BOX]\nnumber_of_modes=2\n[CART_BOX_2]\ncenter_pos=2,0,1\n[CART_BOX_1]\ncenter_pos=1,0,1\n[CART_BOX_1_S]\ncenter_angle=0,395,0\n[_SMALLFLOW]\nnumber_of_modes=1\n[_SMALLFLOW_1]\ncenter_pos=9,9,9\n[_COVERFLOW_1]\ncenter_pos=0,0,1\n')
            report=importer.convert(source,root/'out.zip')
            self.assertEqual([m['family'] for m in report['modes']],['_COVERFLOW','CART_BOX','CART_BOX'])
            self.assertEqual([m['name'] for m in report['modes']],['Layout 1','Cart Box 1','Cart Box 2'])
            self.assertEqual(report['modes'][1]['selected']['center_angle'],[0,395,0])

    def test_family_only_theme_uses_its_own_layout(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp);source=root/'Skin';source.mkdir()
            (source/'Skin.ini').write_text('[MAIN/BG]\n[CD_CASE]\nnumber_of_modes=1\n[CD_CASE_1]\ncenter_scale=1.3,0.7,0.5\n')
            report=importer.convert(source,root/'out.zip')
            self.assertEqual(report['coverflow']['center_scale'],[1.3,0.7,0.5])
            self.assertFalse(any('No coverflow mode' in w for w in report['warnings']))

    def test_unrelated_and_undeclared_sections_are_not_game_layouts(self):
        config=importer.configparser.ConfigParser(interpolation=None,allow_no_value=True)
        config.read_string('[UI]\nnumber_of_modes=2\n[UI_1]\nx=2\n[CD_CASE]\nnumber_of_modes=1\n[CD_CASE_2]\ncenter_pos=1,2,3\n[CART_BOX]\nnumber_of_modes=bad\n[CART_BOX_1]\ncenter_pos=1,2,3\n')
        self.assertEqual(importer.coverflow_sections(config),[])


class SelectedArtworkTests(unittest.TestCase):
    def test_controller_focus_uses_imported_artwork_and_normal_fallback(self):
        with tempfile.TemporaryDirectory() as temp:
            root=Path(temp);source=root/'Skin';source.mkdir()
            sections=['[MAIN/BG]','texture=bg.png']
            for name,stem in [('CONFIG_BTN','config'),('DVD_BTN','disc'),('FAVORITES_OFF','star'),('INFO_BTN','info'),('PREV_BTN','prev'),('NEXT_BTN','next')]:
                sections += [f'[MAIN/{name}]',f'texture_normal={stem}.png',f'texture_selected={stem}-selected.png','x=10','y=20','width=48','height=48']
                (source/(stem+'.png')).write_bytes(b'normal')
                (source/(stem+'-selected.png')).write_bytes(b'selected')
            (source/'Skin.ini').write_text('\n'.join(sections))
            (source/'bg.png').write_bytes(b'background')
            report=importer.convert(source,root/'output.zip')
            with zipfile.ZipFile(root/'output.zip') as z:
                css=z.read('style.css').decode()
                self.assertIn('header,footer{opacity:0;pointer-events:none}',css)
                self.assertIn('body.controls header,body.controls footer',css)
                self.assertNotIn('#animation-speed{display:none}',css)
                self.assertIn('footer #layout{display:none!important}',css)
                for section,selector in [('CONFIG_BTN','#options'),('DVD_BTN','#home'),('FAVORITES_OFF','#layout'),('INFO_BTN','#imported-info'),('PREV_BTN','#previous'),('NEXT_BTN','#next')]:
                    target=report['assets'][f'MAIN/{section}/texture_selected']['target']
                    self.assertRegex(css,re.escape(selector)+r'[^{}]*\[data-wiiflow-focused=true\][^{]*\{[^}]*'+re.escape(target))
            # If selected artwork is absent, focus keeps the imported normal
            # image rather than falling back to the built-in disc/gear/star.
            (source/'config-selected.png').unlink()
            report=importer.convert(source,root/'fallback.zip')
            normal=report['assets']['MAIN/CONFIG_BTN/texture_normal']['target']
            with zipfile.ZipFile(root/'fallback.zip') as z:
                css=z.read('style.css').decode()
                self.assertRegex(css,r'#options\[data-wiiflow-focused=true\]\{[^}]*'+re.escape(normal))


if __name__ == '__main__':
    unittest.main()

import io
import json
import sys
import tempfile
import unittest
from html import escape
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'py_modules'))
import intro_videos as intros


class Response(io.BytesIO):
    headers = {}


class IntroVideosTests(unittest.TestCase):
    def test_defaults_are_downloaded_once_and_reused_offline(self):
        raw = b'\x1aE\xdf\xa3webm V_VP9' + b'\0' * 30
        with tempfile.TemporaryDirectory() as root, patch.object(intros, 'urlopen', side_effect=[self.page(), Response(raw)]) as network:
            self.assertIsNone(intros.default_video(root, 'switch'))
            item = intros.default_video(root, 'switch', True)
            self.assertEqual(intros.default_video(root, 'switch', True), item)
            self.assertEqual(network.call_count, 2)
            self.assertIsNone(intros.default_video(root, 'not-a-theme', True))

    def page(self, **patches):
        post = dict(type='boot_video', title='Gamecube', user={'steam_name': 'Creator'}, video='https://cdn.steamdeckrepo.com/videos/clip.webm')
        post.update(patches)
        return Response(('<div data-page="' + escape(json.dumps({'props': {'post': {'data': post}}}), quote=True) + '"></div>').encode())

    def test_repository_import_keeps_credit_and_validates_download(self):
        raw = b'\x1aE\xdf\xa3webm V_VP9' + b'\0' * 30
        with tempfile.TemporaryDirectory() as root, patch.object(intros, 'urlopen', side_effect=[self.page(), Response(raw)]) as network:
            item = intros.import_video(root, 'https://steamdeckrepo.com/post/E1Zza/gamecube')
            self.assertEqual(item['author'], 'Creator')
            self.assertEqual(intros.resolve(root, item['file']).read_bytes(), raw)
            self.assertEqual(intros.entries(root), [item])
            self.assertEqual(network.call_count, 2)

    def test_local_import_copies_media_and_rejects_wrong_contents(self):
        with tempfile.TemporaryDirectory() as scratch:
            source = Path(scratch) / 'my intro.webm'
            source.write_bytes(b'\x1aE\xdf\xa3webm V_VP8' + b'\0' * 30)
            root = Path(scratch) / 'library'
            item = intros.import_video(root, str(source))
            source.unlink()
            self.assertTrue(intros.resolve(root, item['file']).is_file())
            source.write_bytes(b'<html>not a movie</html>')
            with self.assertRaises(ValueError):
                intros.import_video(root, str(source))
            self.assertEqual(len(intros.entries(root)), 1)

    def test_only_repository_boot_posts_and_cdn_media_are_accepted(self):
        for source in ('https://evil.test/post/id', 'http://steamdeckrepo.com/post/id', 'https://steamdeckrepo.com@evil.test/post/id'):
            with self.subTest(source=source), self.assertRaises(ValueError):
                intros._page(source)
        for change in ({'type': 'suspend_video'}, {'video': 'https://evil.test/clip.webm'}):
            with patch.object(intros, 'urlopen', return_value=self.page(**change)), self.assertRaises(ValueError):
                intros._page('https://steamdeckrepo.com/post/id')

    def test_bounds_and_paths_leave_no_partial_import(self):
        with tempfile.TemporaryDirectory() as root:
            for name in ('../movie.webm', '/etc/passwd', 'not-an-id.mp4'):
                with self.assertRaises(ValueError):
                    intros.resolve(root, name)
            with patch.object(intros, 'MAX_BYTES', 8), patch.object(intros, 'urlopen', side_effect=[self.page(), Response(b'x' * 9)]), self.assertRaises(ValueError):
                intros.import_video(root, 'https://steamdeckrepo.com/post/id')
            self.assertEqual(list(Path(root).iterdir()), [])


if __name__ == '__main__':
    unittest.main()

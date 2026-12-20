"""Layout-only Wii U launcher edits must not fall back to opaque stock rims."""
import struct
import unittest
from unittest.mock import patch
from test_wiiu_material_colors import sarc, layout, W


def picture(name, alpha=255, visible=True, width=300, height=300):
    out = bytearray(104)
    out[:4] = b'pic1'
    struct.pack_into('>I', out, 4, len(out))
    out[8], out[10] = int(visible), alpha
    out[12:36] = name.encode().ljust(24, b'\0')
    struct.pack_into('>ff', out, 76, width, height)
    out[84:100] = bytes([255]) * 16
    return bytes(out)


def pack(white=(255, 255, 255, 255), alpha=255, visible=True):
    raw = bytearray(layout('PF_LauncherBtnBase', (0, 0, 0, 0), white))
    raw += picture('PF_LauncherBtnBase', alpha, visible)
    raw += picture('PF_LauncherBtnSpec_00', alpha, visible)
    struct.pack_into('>I', raw, 12, len(raw))
    return {'Common/Layout/LauncherIcon.szs': sarc([('nested.arc', sarc([('x.bflyt', raw)]))])}


class LauncherStyle(unittest.TestCase):
    def test_clear_replacement_frame_maps_hide_native_rim(self):
        before = {'PF_LauncherBtnBase': {'textures': ['DummyFB', 'mask', 'spec']}}
        after = {'PF_LauncherBtnBase': {'textures': ['DummyFB', 'blank', 'blank']}}
        for alpha, hidden in ((0, True), (8, True), (255, False)):
            with self.subTest(alpha=alpha), patch.object(W, 'layout_bound_pictures', side_effect=[before, after]), patch.object(W, 'layout_textures', return_value={'blank': b'bitmap'}), patch.object(W, 'bflim_rgba', return_value=(1, 1, bytes([255, 255, 255, alpha]))):
                self.assertEqual(bool(W.launcher_style(pack(), pack()).get('hiddenRim')), hidden)

    def test_missing_frame_map_keeps_usable_native_frame(self):
        with patch.object(W, 'layout_bound_pictures', side_effect=[{'PF_LauncherBtnBase': {'textures': ['DummyFB', 'mask']}}, {'PF_LauncherBtnBase': {'textures': ['DummyFB', 'missing']}}]), patch.object(W, 'layout_textures', return_value={}):
            self.assertEqual(W.launcher_style(pack(), pack()), {})

    def test_unchanged_stock_does_not_override_native_design(self):
        self.assertEqual(W.launcher_style(pack(), pack()), {})

    def test_hidden_base_and_glass(self):
        style = W.launcher_style(pack(), pack(alpha=0, visible=False))
        self.assertTrue(style['hiddenRim'])
        self.assertEqual(style['rim'], 'rgba(255,255,255,0.0000)')
        self.assertEqual(style['glassOpacity'], 0)

    def test_material_alpha_multiplies_pane_alpha(self):
        style = W.launcher_style(pack(), pack((45, 45, 45, 146), alpha=128))
        self.assertEqual(style['rim'], 'rgba(45,45,45,0.2874)')

    def test_truncated_picture_is_ignored(self):
        raw = bytearray(layout('base', (0, 0, 0, 0), (255, 255, 255, 255)))
        raw += b'pic1' + struct.pack('>I', 104) + bytes(5)
        result = W.layout_picture_styles({'x': sarc([('x.bflyt', raw)])}, 'x')
        self.assertEqual(result, {})


if __name__ == '__main__':
    unittest.main()

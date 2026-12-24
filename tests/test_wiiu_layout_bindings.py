"""Renamed texture and per-part picture bindings, independent console-free fixtures."""
import struct
import unittest
from test_wiiu_material_colors import sarc, W
from test_wiiu_launcher_style import picture


def layout(parts=False, refs=1):
    names = [b'original^f.bflim\0', b'custom icon.bflim\0']
    tx = bytearray(b'txl1' + bytes(4) + struct.pack('>HH', 2, 0) + bytes(8))
    for i, name in enumerate(names):
        struct.pack_into('>I', tx, 12 + i * 4, len(tx) - 12)
        tx += name
    while len(tx) % 4:
        tx += b'\0'
    struct.pack_into('>I', tx, 4, len(tx))
    mat = bytearray(b'mat1' + bytes(4) + struct.pack('>HH', 2, 0) + bytes(8))
    for index in range(2):
        struct.pack_into('>I', mat, 12 + index * 4, len(mat))
        mat += b'P_base'.ljust(28, b'\0') + bytes(4) + bytes([255]) * 4
        mat += struct.pack('>I', refs)
        for _ in range(refs):
            mat += struct.pack('>HBB', index, 0, 0)
    struct.pack_into('>I', mat, 4, len(mat))
    pic = bytearray(picture('P_base'))
    struct.pack_into('>H', pic, 100, 1)
    if parts:
        pane = bytearray(136)
        pane[:4] = b'prt1'
        struct.pack_into('>I', pane, 4, 136 + len(pic))
        pane[12:36] = b'L_Surf'.ljust(24, b'\0')
        struct.pack_into('>I', pane, 84, 1)
        pane[96:120] = b'P_base'.ljust(24, b'\0')
        struct.pack_into('>I', pane, 124, 136)
        pic = pane + pic
    sections = tx + mat + pic
    return b'FLYT' + struct.pack('>HHIIHH', 0xfeff, 20, 0x02020000, 20 + len(sections), 3, 0) + sections


class PictureBindings(unittest.TestCase):
    def test_multitexture_material_preserves_maps_without_flattening_shader(self):
        result = W.layout_bound_pictures({'x': sarc([('test.bflyt', layout(refs=3))])}, 'x')
        self.assertIsNone(result['P_base']['texture'])
        self.assertEqual(result['P_base']['textures'], ['custom icon'] * 3)

    def test_duplicate_material_names_keep_indexed_texture(self):
        result = W.layout_bound_pictures({'x': sarc([('test.bflyt', layout())])}, 'x')
        self.assertEqual(result['P_base']['texture'], 'custom icon')

    def test_embedded_part_overrides_resolve_to_parent_texture_table(self):
        result = W.layout_bound_pictures({'x': sarc([('nested.arc', sarc([('test.bflyt', layout(True))]))])}, 'x')
        self.assertEqual(result['L_Surf/P_base']['texture'], 'custom icon')

    def test_truncated_part_offset_is_ignored(self):
        raw = bytearray(layout(True))
        part = raw.index(b'prt1')
        struct.pack_into('>I', raw, part + 124, 0xfffffff0)
        self.assertEqual(W.layout_bound_pictures({'x': sarc([('test.bflyt', raw)])}, 'x'), {})


if __name__ == '__main__':
    unittest.main()

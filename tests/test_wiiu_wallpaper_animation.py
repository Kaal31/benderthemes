"""Authored texture steps, timing and PNG animation without console resources."""
import struct
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'py_modules'))
import wiiu_themes as W


def model(modern=False):
    data = bytearray(2048)
    data[:4] = b'FRES'
    struct.pack_into('>I', data, 4, 0x03040000 if modern else 0x03000001)
    data[8:10] = b'\xfe\xff'
    def put(at, fmt, *values):
        struct.pack_into('>' + fmt, data, at, *values)
    def pointer(at, to):
        put(at, 'i', to - at)
    def string(at, to, text):
        pointer(at, to)
        data[to:to + len(text) + 1] = text.encode() + b'\0'
    pointer(0x38, 128)
    put(132, 'I', 1)
    pointer(128 + 36, 256)
    data[256:260] = b'FTXP'
    put(268, 'H', 4)
    if modern:
        put(272, 'IHH', 60, 2, 1)
    else:
        put(270, 'HHH', 60, 2, 1)
    pointer(300, 384)
    pointer(304, 512)
    put(384, 'HH', 1, 1)
    pointer(400, 640)
    pointer(404, 704)
    put(640, 'b', 0)
    string(644, 896, '_a0')
    # Step integer curve; byte frame positions and byte texture indices.
    put(704, 'HH', 0x4a, 3)
    pointer(704 + (28 if modern else 24), 800)
    pointer(704 + (32 if modern else 28), 816)
    data[800:803] = bytes((0, 6, 60))
    data[816:819] = bytes((0, 1, 0))
    if modern:
        put(516, 'I', 2)
        string(544, 928, 'sky')
        string(560, 944, 'sea')
    else:
        string(512, 928, 'sky')
        string(520, 944, 'sea')
    return data


class WallpaperAnimation(unittest.TestCase):
    def test_authored_order_durations_and_versions(self):
        for modern in (False, True):
            self.assertEqual(W.fres_texture_animation(model(modern), {'sky': {}, 'sea': {}}),
                             ([('sky', .1), ('sea', .9)], True))

    def test_bad_frame_order_and_pointers(self):
        data = model()
        data[801] = 0
        with self.assertRaises(ValueError):
            W.fres_texture_animation(data, {'sky': {}, 'sea': {}})
        data = model()
        struct.pack_into('>i', data, 0x38, 0x7fffffff)
        with self.assertRaises(ValueError):
            W.fres_texture_animation(data, {})

    def test_apng_controls_and_separate_pixel_data(self):
        png = W.animated_png(iter([((1, 1, bytes((255, 0, 0, 255))), .1),
                                   ((1, 1, bytes((0, 0, 255, 255))), .9)]), 2)
        chunks, at = [], 8
        while at < len(png):
            size = struct.unpack_from('>I', png, at)[0]
            chunks.append((png[at + 4:at + 8], png[at + 8:at + 8 + size]))
            at += size + 12
        self.assertEqual([name for name, _ in chunks], [b'IHDR', b'acTL', b'fcTL', b'IDAT', b'fcTL', b'fdAT', b'IEND'])
        self.assertEqual(struct.unpack('>II', chunks[1][1]), (2, 0))
        controls = [struct.unpack('>IIIIIHHBB', raw) for name, raw in chunks if name == b'fcTL']
        self.assertEqual([c[5:7] for c in controls], [(1, 10), (9, 10)])
        self.assertEqual([c[0] for c in controls], [0, 1])
        self.assertEqual(struct.unpack_from('>I', chunks[5][1])[0], 2)


if __name__ == '__main__':
    unittest.main()

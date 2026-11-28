import math,struct,sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'py_modules'))
import wii_themes as W

def texture():
    header=struct.pack('>III',0x0020af30,1,12)+struct.pack('>II',32,0)+bytes(12)
    sampler=struct.pack('>HHIIIIIIfBBBB',8,8,1,68,0,0,5,1,.5,0,1,3,0)
    return header+sampler+bytes([32])*64+bytes([96])*32+bytes([160])*32+bytes([224])*32

class WiiMipmapTests(unittest.TestCase):
    def test_authored_levels_are_not_regenerated(self):
        source=texture();sampling=W.tpl_sampling(source)
        self.assertEqual((sampling['minFilter'],sampling['magFilter'],sampling['minLod'],sampling['maxLod'],sampling['lodBias']),(5,1,1,3,.5))
        self.assertEqual([(p['width'],p['height']) for p in sampling['mipmaps']],[(4,4),(2,2),(1,1)])
        for level,value in enumerate((32,96,160,224)):
            w,h,pixels=W.tpl_decode(source,level=level)
            self.assertEqual((w,h),(8>>level,8>>level));self.assertEqual(set(pixels),{value})

    def test_truncated_mip_chain_is_rejected(self):
        with self.assertRaises(ValueError):W.tpl_sampling(texture()[:-1])

    def test_bad_sampler_and_level_are_rejected(self):
        for offset,value in ((54,255),(66,16)):
            source=bytearray(texture());source[offset]=value
            with self.assertRaises(ValueError):W.tpl_sampling(source)
        with self.assertRaises(ValueError):W.tpl_decode(texture(),level=4)
        source=bytearray(texture());struct.pack_into('>f',source,60,math.nan)
        with self.assertRaises(ValueError):W.tpl_sampling(source)

if __name__=='__main__':unittest.main()

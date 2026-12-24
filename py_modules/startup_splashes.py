"""Read Themezer/Hekate BMP startup images as display-oriented PNGs."""
import os
import struct

MAX_BYTES = 16 << 20


def _geometry(header, file_size):
    if len(header) < 54 or header[:2] != b"BM" or file_size > MAX_BYTES:
        return None
    offset, dib_size, width, height, planes, bits, compression = struct.unpack_from(
        "<IIiiHHI", header, 10
    )
    if (dib_size < 40 or offset < 14 + dib_size or not 0 < width <= 2048
            or not 0 < abs(height) <= 2048 or planes != 1
            or bits not in (24, 32) or compression != 0):
        return None
    stride = ((width * bits + 31) // 32) * 4
    if offset + stride * abs(height) > file_size:
        return None
    return offset, width, height, bits // 8, stride


def valid_bmp(path):
    try:
        with open(path, "rb") as source:
            return _geometry(source.read(54), os.fstat(source.fileno()).st_size) is not None
    except OSError:
        return False


def read_png(path):
    try:
        with open(path, "rb") as source:
            raw = source.read(MAX_BYTES + 1)
    except OSError:
        return None
    geometry = _geometry(raw, len(raw))
    if geometry is None:
        return None
    offset, width, signed_height, channels, stride = geometry
    height = abs(signed_height)
    # Hekate stores its artwork in the native portrait panel orientation.
    rotate = height > width
    out_width, out_height = (height, width) if rotate else (width, height)
    pixels = bytearray(out_width * out_height * 3)
    for y in range(height):
        row = offset + stride * (height - 1 - y if signed_height > 0 else y)
        if rotate:
            for x in range(width):
                src = row + x * channels
                dst = (x * out_width + height - 1 - y) * 3
                pixels[dst:dst + 3] = raw[src:src + 3][::-1]
        else:
            end = row + width * channels
            dst = y * width * 3
            for channel in range(3):
                pixels[dst + channel:dst + width * 3:3] = raw[row + 2 - channel:end:channels]
    from console_themes import png
    return png(out_width, out_height, pixels, 3)

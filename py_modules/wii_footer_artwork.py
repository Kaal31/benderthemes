"""Independently drawn Wii-style footer controls and clock; no extracted artwork."""
import math


def _line(x, y, points):
    distance = float("inf")
    for (ax, ay), (bx, by) in zip(points, points[1:]):
        dx, dy = bx-ax, by-ay
        t = max(0, min(1, ((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy or 1)))
        distance = min(distance, math.hypot(x-ax-t*dx, y-ay-t*dy))
    return distance


def _polygon(x, y, points):
    inside = False
    for (ax, ay), (bx, by) in zip(points, points[1:]+points[:1]):
        if (ay > y) != (by > y) and x < (bx-ax)*(y-ay)/(by-ay)+ax:
            inside = not inside
    return inside


def draw(name, role, encoder):
    scale = 3
    bw, bh = (64, 64) if role == "button" else (32, 48) if role == "digit" else (40, 24)
    w, h = bw*scale, bh*scale
    pixels = bytearray(w*h*4)
    # Slim bevel-ended display segments, with space between the strokes.
    horizontal = lambda cy: [(8, cy-2), (24, cy-2), (26, cy), (24, cy+2), (8, cy+2), (6, cy)]
    vertical = lambda cx, top, bottom: [(cx, top), (cx+2, top+2), (cx+2, bottom-2), (cx, bottom), (cx-2, bottom-2), (cx-2, top+2)]
    segments = dict(a=horizontal(5), b=vertical(27, 7, 23), c=vertical(27, 25, 41),
                    d=horizontal(43), e=vertical(5, 25, 41), f=vertical(5, 7, 23), g=horizontal(24))
    digits = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg']
    suffix = name.rsplit('clock_a', 1)[-1]
    ink = []
    for iy in range(h):
        for ix in range(w):
            x, y = (ix+.5)/scale, (iy+.5)/scale
            color = (0, 0, 0, 0)
            if role == 'button':
                r = math.hypot(x-32, y-32)
                if r < 31:
                    light = 239-25*y/64+12*math.exp(-((x-22)**2+(y-14)**2)/350)
                    color = (int(light), int(light+2), min(255, int(light+4)), 255)
                    if r > 29.3: color = (85, 191, 222, 255)
                    elif r > 28.5: color = (246, 253, 255, 255)
                    elif r > 27.5: color = (181, 202, 211, 255)
                    if name.endswith('/my_topbtn_a'):
                        strokes = [[(15,25),(18,41),(23,30),(28,41),(31,25)], [(38,31),(38,41)], [(46,31),(46,41)]]
                        d = min(_line(x,y,p) for p in strokes)
                        d = min(d, math.hypot(x-38,y-26.5), math.hypot(x-46,y-26.5))
                        if d < 1.35: color = (154, 162, 167, 255)
                    else:
                        # Inset envelope with a folded flap and a soft silver fill.
                        if 16<x<48 and 22<y<43: color = (238, 242, 244, 255)
                        d = min(_line(x,y,[(16,22),(48,22),(48,43),(16,43),(16,22)]),
                                _line(x,y,[(17,23),(32,34),(47,23)]),
                                _line(x,y,[(17,42),(27,33)]),_line(x,y,[(47,42),(37,33)]))
                        if d < 1: color = (150, 161, 168, 255)
            elif role == 'digit':
                on = suffix.isdigit() and int(suffix)<10 and any(_polygon(x,y,segments[k]) for k in digits[int(suffix)])
                if suffix == 'b': on = min(math.hypot(x-16,y-16),math.hypot(x-16,y-33)) < 2
                if on: color = (145, 151, 155, 255)
            else:
                glyphs = {'A':[[(0,16),(4,2),(8,16)],[(2,11),(6,11)]],
                          'P':[[(0,16),(0,2),(6,2),(8,4),(8,8),(6,10),(0,10)]],
                          'M':[[(0,16),(0,2),(5,10),(10,2),(10,16)]]}
                chars = 'PM' if name.endswith('1') else 'AM'
                d = min(_line(x-5-i*15,y-3,path) for i,ch in enumerate(chars) for path in glyphs[ch])
                if d < .95: color = (145,151,155,255)
            at = (iy*w+ix)*4
            pixels[at:at+4] = bytes(color)
            if color[3]>16: ink.append((ix,iy))
    return dict(url=encoder._data_url(encoder.png_encode(w,h,pixels)),width=w,height=h,
                ink=[min(x for x,y in ink)/w,min(y for x,y in ink)/h,(max(x for x,y in ink)+1)/w,(max(y for x,y in ink)+1)/h] if ink else [])

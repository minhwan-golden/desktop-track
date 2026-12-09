"""Cut building_full.png (file scale, 32 px/BU) into roof / floor tile / base pieces that stack seamlessly.
Stack top->bottom: roof, tile x N, base. Origin (base centre on ground) pixel stored in building_spec.json.
"""
import os, json, math, sys
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOBBY_H, FLOOR_H, W = 1.8, 2.0, 3.5
FLOORS = int(os.environ.get('DT_FLOORS', 12))
meta = json.load(open(os.path.join(BASE, 'renders/raw/building/meta.json')))
ox, oy = [v / 2 for v in meta['origin_px_render']]
PPU = 32
c25, s25 = math.cos(math.radians(25)), math.sin(math.radians(25))


def row(z):  # image row of front-face height z
    return oy - (z * c25 + (-W / 2) * s25) * PPU


full = Image.open(os.path.join(BASE, 'renders/building/building_full.png'))
period = FLOOR_H * c25 * PPU
r_base = round(row(LOBBY_H + 0.5))
k = FLOORS // 2
r_tile_bot = round(row(LOBBY_H + 2 * k + 0.5))
tile_h = round(period)
r_roof = round(row(LOBBY_H + 2 * (FLOORS - 1) + 0.5))
d = os.path.join(BASE, 'renders/building')
full.crop((0, 0, full.width, r_roof)).save(os.path.join(d, 'building_roof.png'))
full.crop((0, r_tile_bot - tile_h, full.width, r_tile_bot)).save(os.path.join(d, 'building_floor_tile.png'))
full.crop((0, r_base, full.width, full.height)).save(os.path.join(d, 'building_base.png'))
spec = dict(file_px_per_bu=PPU, display_px_per_bu=16, image_width=full.width,
            tower_width_display_px=W * 16, floor_tile_height_file_px=tile_h,
            floor_period_exact_file_px=period,
            full_origin_px=[ox, oy], base_origin_px=[ox, oy - r_base],
            stack='roof, floor_tile x N, base (N=%d reproduces building_full.png)' % (FLOORS - 1),
            note='origin = base centre on ground; place base_origin_px on the taskbar top at pillarX')
json.dump(spec, open(os.path.join(d, 'building_spec.json'), 'w'), indent=1)
# self-check: restack and compare with the full render
pieces = [Image.open(os.path.join(d, n)) for n in ('building_roof.png',)] + \
         [Image.open(os.path.join(d, 'building_floor_tile.png'))] * (FLOORS - 1) + [Image.open(os.path.join(d, 'building_base.png'))]
H = sum(p.height for p in pieces)
st = Image.new('RGBA', (full.width, H))
y = 0
for p in pieces:
    st.paste(p, (0, y)); y += p.height
st.save(os.path.join(d, 'building_restacked_check.png'))
import numpy as np
a = np.asarray(st, np.int16); b = np.asarray(full, np.int16)
hh = min(a.shape[0], b.shape[0])
print('restack height', H, 'full', full.height, 'mean abs diff', float(np.abs(a[:hh] - b[:hh]).mean()))

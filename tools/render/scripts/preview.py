"""Contact sheet: 5 cars x (d00,d04..d28) on light bg, dark-bg strip, building, track sample (+car on track)."""
import os, json
from PIL import Image, ImageDraw, ImageFont
BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CARS = [('box_van', '박스 밴'), ('toy_pickup', '토이 픽업'), ('formula', '포뮬러'),
        ('icecream_truck', '아이스크림 트럭'), ('city_car', '시티카')]
F = '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc'
fb, fs = ImageFont.truetype(F, 30), ImageFont.truetype(F, 20)
DIRS = list(range(0, 32, 4))
C = 200            # cell size (sprite 256 shown at 200 -> crop centre)
LW = 190
light, dark = (238, 242, 247, 255), (43, 47, 54, 255)
bld = Image.open(os.path.join(BASE, 'renders/building/building_full.png'))
trk = Image.open(os.path.join(BASE, 'renders/track/track_sample.png'))
gridW = LW + C * len(DIRS)
W = gridW + 40 + bld.width + 60
H = 70 + C * len(CARS) + 50 + C + 40 + trk.height + 70
sheet = Image.new('RGBA', (W, H), light)
d = ImageDraw.Draw(sheet)
d.text((20, 15), 'desktop-track N2 토이 시티 · 프리렌더 3D 스프라이트 미리보기', font=fb, fill=(27, 42, 74))
for j, k in enumerate(DIRS):
    d.text((LW + j * C + C // 2 - 20, 60), 'd%02d' % k, font=fs, fill=(27, 42, 74))
y0 = 90


def cell(cid, k):
    im = Image.open(os.path.join(BASE, 'renders/cars', cid, '%s_d%02d.png' % (cid, k)))
    o = (256 - C) // 2
    return im.crop((o, o - 30, o + C, o + C - 30))  # shift up: car sits above the pivot


for i, (cid, ko) in enumerate(CARS):
    d.text((20, y0 + i * C + C // 2 - 30), ko, font=fs, fill=(27, 42, 74))
    d.text((20, y0 + i * C + C // 2 - 4), cid, font=ImageFont.truetype(F, 15), fill=(90, 100, 120))
    for j, k in enumerate(DIRS):
        sheet.alpha_composite(cell(cid, k), (LW + j * C, y0 + i * C))
yd = y0 + C * len(CARS) + 30
d.rectangle((0, yd, gridW, yd + C + 10), fill=dark)
d.text((20, yd + C // 2 - 14), '어두운 배경', font=fs, fill=(240, 240, 240))
step = (gridW - LW) // 10
for j, (cid, _) in enumerate(CARS):
    for q, k in enumerate((0, 20)):
        im = cell(cid, k).resize((int(C * 0.8), int(C * 0.8)), Image.LANCZOS)
        sheet.alpha_composite(im, (LW + (j * 2 + q) * step, yd + 15))
yt = yd + C + 40
d.text((20, yt + 10), '트랙 샘플', font=fs, fill=(27, 42, 74))
d.text((20, yt + 38), '윗면 #2F7BD6 · 옆면 #1F57A0', font=ImageFont.truetype(F, 14), fill=(90, 100, 120))
d.text((20, yt + 58), '턱 #F6EEDC (양쪽)', font=ImageFont.truetype(F, 14), fill=(90, 100, 120))
tx, ty = LW, yt
tr = trk.copy()
m = json.load(open(os.path.join(BASE, 'renders/raw/track/meta.json')))
ox, oy = m['origin_px_render'][0] / 2, m['origin_px_render'][1] / 2
car = Image.open(os.path.join(BASE, 'renders/cars/box_van/box_van_d00.png'))
px, py = ox + (-3.2) * 32, oy - (1.5 * 0.42262 + 0.53 * 0.90631) * 32
canvas = Image.new('RGBA', (tr.width, tr.height + 60), (0, 0, 0, 0))
canvas.alpha_composite(tr, (0, 60))
canvas.alpha_composite(car, (round(px - 128), round(py - 128 + 60)))
sheet.alpha_composite(canvas, (tx, ty))
d.rectangle((tx + canvas.width + 30, ty, tx + canvas.width * 2 + 30, ty + canvas.height), fill=dark)
sheet.alpha_composite(canvas, (tx + canvas.width + 30, ty))
bx = gridW + 40
d.text((bx, 60), '빌딩 기둥', font=fs, fill=(27, 42, 74))
sheet.alpha_composite(bld, (bx, 90))
out = os.path.join(BASE, 'preview.png')
sheet.convert('RGB').save(out)
print(out, sheet.size)

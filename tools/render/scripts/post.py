"""Post-process raw 512 renders -> final 256x256 sprites (system python: Pillow, numpy, scipy).
outline: alpha dilation at 4x display (radius 4 px @512 = 1 px display), colour #1B2A4A, behind the model.
shadow : shadow-catcher alpha, normalised, navy at max 18% opacity, under everything.
downsample: Lanczos 512 -> 256.
Usage: python3 post.py cars [carId ...] | python3 post.py single <beauty.png> <shadow.png|-> <out.png> [scale]
"""
import sys, os, glob
import numpy as np
from PIL import Image
from scipy import ndimage

NAVY = np.array([0x1B, 0x2A, 0x4A], np.float32) / 255
OUTLINE_R = 4          # px at 4x display
SHADOW_MAX = 0.18
SHADOW_SHIFT_X = 4     # render px (= 1 display px)
SHADOW_REF = 0.85      # catcher alpha treated as "full" shadow (fixed for every frame)
BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def disk(r):
    y, x = np.mgrid[-r:r + 1, -r:r + 1]
    return (x * x + y * y) <= r * r + 0.5


def over(top_rgb, top_a, bot_rgb, bot_a):
    a = top_a + bot_a * (1 - top_a)
    rgb = (top_rgb * top_a[..., None] + bot_rgb * (bot_a * (1 - top_a))[..., None]) / np.maximum(a, 1e-6)[..., None]
    return rgb, a


def process(beauty, shadow, out, scale=0.5):
    b = np.asarray(Image.open(beauty).convert('RGBA'), np.float32) / 255
    rgb, a = b[..., :3], b[..., 3]
    # outline: grey dilation of alpha with a disk -> soft but uniform ring
    ring = ndimage.grey_dilation(a, footprint=disk(OUTLINE_R))
    o_rgb = np.broadcast_to(NAVY, rgb.shape)
    rgb2, a2 = over(rgb, a, o_rgb, ring)
    if shadow:
        s = np.asarray(Image.open(shadow).convert('RGBA'), np.float32)[..., 3] / 255
        s = ndimage.gaussian_filter(s, 1.0)
        s = ndimage.shift(s, (0, SHADOW_SHIFT_X), order=1)  # +1 display px to the right
        sa = np.clip(s / SHADOW_REF, 0, 1) * SHADOW_MAX
        rgb2, a2 = over(rgb2, a2, o_rgb, sa)
    img = Image.fromarray(np.dstack([rgb2, a2[..., None]]).clip(0, 1).__mul__(255).round().astype(np.uint8), 'RGBA')
    if scale != 1:
        # resize in premultiplied space to avoid dark/bright fringes
        arr = np.asarray(img, np.float32) / 255
        pm = np.dstack([arr[..., :3] * arr[..., 3:4], arr[..., 3:4]])
        w, h = img.size
        nw, nh = round(w * scale), round(h * scale)
        ch = [np.asarray(Image.fromarray(pm[..., k]).resize((nw, nh), Image.LANCZOS)) for k in range(4)]
        pm2 = np.clip(np.dstack(ch), 0, 1)
        al = pm2[..., 3:4]
        col = np.where(al > 1e-4, pm2[..., :3] / np.maximum(al, 1e-4), 0)
        img = Image.fromarray((np.dstack([np.clip(col, 0, 1), al]) * 255).round().astype(np.uint8), 'RGBA')
    # cap shadow-only pixels at SHADOW_MAX (Lanczos can overshoot slightly)
    arr = np.asarray(img).copy()
    al = arr[..., 3].astype(np.float32) / 255
    solid = ndimage.binary_dilation(al >= 0.5, iterations=1)
    cap = np.where(solid, al, np.minimum(al, SHADOW_MAX))
    arr[..., 3] = np.round(cap * 255).astype(np.uint8)
    img = Image.fromarray(arr, 'RGBA')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    img.save(out, optimize=True)


if __name__ == '__main__':
    if sys.argv[1] == 'cars':
        cars = sys.argv[2:] or ['box_van', 'toy_pickup', 'formula', 'icecream_truck', 'city_car']
        for cid in cars:
            raw = os.path.join(BASE, 'renders', 'raw', cid)
            for bp in sorted(glob.glob(os.path.join(raw, 'beauty_d*.png'))):
                tag = os.path.basename(bp)[7:-4]
                process(bp, os.path.join(raw, 'shadow_' + tag + '.png'),
                        os.path.join(BASE, 'renders', 'cars', cid, '%s_%s.png' % (cid, tag)))
            print('post', cid)
    else:
        _, _, bp, sp, op, *rest = sys.argv
        process(bp, None if sp == '-' else sp, op, float(rest[0]) if rest else 0.5)

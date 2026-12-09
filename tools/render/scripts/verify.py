"""Image-side checklist checks -> renders/checklist_results.json (+ prints a summary)."""
import os, re, json, glob, colorsys
import numpy as np
from PIL import Image
from scipy import ndimage
BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CARS = ['box_van', 'toy_pickup', 'formula', 'icecream_truck', 'city_car']
NAVY = np.array([0x1B, 0x2A, 0x4A], float)
PAL = {'base': '#2F7BD6', 'side': '#1F57A0', 'yellow': '#F5B82E', 'red': '#E8453C', 'cream': '#F6EEDC',
       'navy': '#1B2A4A', 'tire': '#2A2A2E', 'glass': '#8FB4D6'}
HUES = sorted({round(colorsys.rgb_to_hsv(*[int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])[0] * 360) for h in PAL.values()
               if colorsys.rgb_to_hsv(*[int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)])[1] > 0.2})


def hue_check(rgba):
    a = rgba[..., 3] > 200
    rgb = rgba[..., :3][a] / 255.0
    mx, mn = rgb.max(1), rgb.min(1)
    sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    chrom = (sat > 0.25) & (mx > 0.15)
    if chrom.sum() == 0:
        return 0.0, 0
    c = rgb[chrom]
    r, g, b = c[:, 0], c[:, 1], c[:, 2]
    M, m = c.max(1), c.min(1)
    dl = np.maximum(M - m, 1e-6)
    h = np.where(M == r, ((g - b) / dl) % 6, np.where(M == g, (b - r) / dl + 2, (r - g) / dl + 4)) * 60
    d = np.min([np.minimum(abs(h - x), 360 - abs(h - x)) for x in HUES], axis=0)
    return float((d > 15).mean()), int(chrom.sum())


def isolated_off_hue(rgba):
    """off-hue pixels NOT touching a navy/tyre/transparent pixel within 1px = real off-palette colour, not AA blend"""
    a = rgba[..., 3] > 200
    rgb = rgba[..., :3].astype(float) / 255
    M, m = rgb.max(2), rgb.min(2)
    sat = np.where(M > 0, (M - m) / np.maximum(M, 1e-6), 0)
    chrom = a & (sat > 0.25) & (M > 0.15)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    dl = np.maximum(M - m, 1e-6)
    h = np.where(M == r, ((g - b) / dl) % 6, np.where(M == g, (b - r) / dl + 2, (r - g) / dl + 4)) * 60
    d = np.min([np.minimum(abs(h - x), 360 - abs(h - x)) for x in HUES], axis=0)
    off = chrom & (d > 15)
    dark = (np.linalg.norm(rgba[..., :3].astype(float) - NAVY, axis=2) < 60) | (M < 0.25) | ~a
    near = ndimage.binary_dilation(dark, iterations=1)
    # also blends between two palette colours (e.g. red/yellow -> orange) at region borders
    edges = ndimage.morphological_gradient(np.round(h / 20), size=3) > 0
    iso = off & ~near & ~edges
    return float(iso.sum() / max(chrom.sum(), 1))


def outline_stats(rgba):
    a = rgba[..., 3].astype(float) / 255
    solid = a >= 0.5
    edge = solid & ~ndimage.binary_erosion(solid)
    rgb = rgba[..., :3].astype(float)
    dist = np.linalg.norm(rgb[edge] - NAVY, axis=1)
    return float((dist < 40).mean()), int(edge.sum())


def shadow_stats(rgba):
    a = rgba[..., 3].astype(float) / 255
    solid = a >= 0.5
    sh = (a > 0.06) & (a < 0.25) & ~ndimage.binary_dilation(solid, iterations=1)
    ys, xs = np.nonzero(solid)
    sy, sx = np.nonzero(sh)
    if len(sx) == 0:
        return None
    return dict(max_shadow_alpha=round(float(a[sh].max()), 3),
                extends_right_px=int(sx.max() - xs.max()), extends_down_px=int(sy.max() - ys.max()),
                extends_left_px=int(xs.min() - sx.min()), extends_up_px=int(ys.min() - sy.min()),
                shadow_rgb_mean=[round(float(v)) for v in rgba[..., :3][sh].mean(0)])


rep = {'cars': {}}
name_re = re.compile(r'^(%s)_d(\d\d)\.png$' % '|'.join(CARS))
vb = json.load(open(os.path.join(BASE, 'renders/verify_blend.json')))
for cid in CARS:
    d = os.path.join(BASE, 'renders/cars', cid)
    files = sorted(os.listdir(d))
    idx = sorted(int(name_re.match(f).group(2)) for f in files if name_re.match(f))
    sizes, bad_hue, outl, shadows, bbox, iso_hue = set(), [], [], [], [], []
    for f in files:
        im = Image.open(os.path.join(d, f))
        sizes.add((im.size, im.mode))
        arr = np.asarray(im.convert('RGBA'))
        bh, _ = hue_check(arr)
        bad_hue.append(bh)
        iso_hue.append(isolated_off_hue(arr))
        o, _ = outline_stats(arr)
        outl.append(o)
        shadows.append(shadow_stats(arr))
        ys, xs = np.nonzero(arr[..., 3] > 10)
        bbox.append((xs.min(), ys.min(), xs.max(), ys.max()))
    bb = np.array(bbox)
    raw_meta = json.load(open(os.path.join(BASE, 'renders/raw', cid, 'meta.json')))
    sv = [s for s in shadows if s]
    rep['cars'][cid] = dict(
        count=len(files), indices_ok=idx == list(range(32)), names_ok=all(name_re.match(f) for f in files),
        sizes=[f'{s[0][0]}x{s[0][1]} {s[1]}' for s in sizes],
        pivot_file_px=[v / 2 for v in raw_meta['pivot_px_512']],
        pivot_contact_max_dev_px=vb[cid]['pivot_max_dev_file_px'],
        contact_centroid_bu=vb[cid]['contact_centroid_bu'],
        nose_dirs=vb[cid]['nose_offset_from_pivot_px'],
        off_palette_hue_fraction_max=round(max(bad_hue), 4),
        off_palette_isolated_fraction_max=round(max(iso_hue), 4),
        outline_edge_navy_fraction_min=round(min(outl), 3),
        shadow_max_alpha=max(s['max_shadow_alpha'] for s in sv),
        shadow_extends_right_px_range=[min(s['extends_right_px'] for s in sv), max(s['extends_right_px'] for s in sv)],
        shadow_extends_down_px_range=[min(s['extends_down_px'] for s in sv), max(s['extends_down_px'] for s in sv)],
        shadow_extends_left_px_max=max(s['extends_left_px'] for s in sv),
        shadow_extends_up_px_max=max(s['extends_up_px'] for s in sv),
        content_bbox_union=[int(bb[:, 0].min()), int(bb[:, 1].min()), int(bb[:, 2].max()), int(bb[:, 3].max())],
        materials_non_palette=vb[cid]['non_palette_materials'])
for nm, p in (('building', 'renders/building/building_full.png'), ('track', 'renders/track/track_sample.png')):
    arr = np.asarray(Image.open(os.path.join(BASE, p)).convert('RGBA'))
    rep[nm] = dict(size=list(Image.open(os.path.join(BASE, p)).size), off_palette_hue_fraction=round(hue_check(arr)[0], 4),
                   off_palette_isolated_fraction=round(isolated_off_hue(arr), 4),
                   outline_edge_navy_fraction=round(outline_stats(arr)[0], 3),
                   materials_non_palette=vb['building' if nm == 'building' else 'track_sample']['non_palette_materials'])
rep['track']['shadow'] = shadow_stats(np.asarray(Image.open(os.path.join(BASE, 'renders/track/track_sample.png')).convert('RGBA')))
k = vb['box_van']
rep['scene'] = dict(camera=k['camera'], key_light=k['DT_KeyLight'], shadow_sun=k['DT_ShadowSun'])
mats = {}
for v in vb.values():
    mats.update(v['materials'])
rep['materials'] = mats
rep['allowed_hues_deg'] = HUES
json.dump(rep, open(os.path.join(BASE, 'renders/checklist_results.json'), 'w'), indent=1, default=int)
print(json.dumps(rep, indent=1, default=int))

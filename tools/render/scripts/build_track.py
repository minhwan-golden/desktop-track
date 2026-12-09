"""Track (rail) sample: cross-section swept along a path.
Profile (lateral offset, z) in BU, width 1.9 total (~30 display px):
  side wall  #1F57A0  (darker tone of base)  z 0.00..0.45
  top slab   #2F7BD6  toy blue driving surface z 0.45..0.53
  lips       #F6EEDC  cream raised curbs, 0.18 wide, z 0.53..0.71, both edges
Car contact height = 0.53 BU. Collection TRACK, root empty 'track_sample', origin = path start on ground.
"""
import bpy, bmesh, sys, os, math
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import dt_common as C

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HALF = 0.95
DECK_TOP = 0.45
SURF = 0.53
LIP_W, LIP_H = 0.18, 0.18
PROFILE = [  # name, mat, l0, l1, z0, z1
    ('wall', 'side', -HALF, HALF, 0.0, DECK_TOP),
    ('surface', 'base', -HALF, HALF, DECK_TOP, SURF),
    ('lip_L', 'cream', HALF - LIP_W, HALF, SURF - 0.01, SURF + LIP_H),
    ('lip_R', 'cream', -HALF, -HALF + LIP_W, SURF - 0.01, SURF + LIP_H),
]


def path_points():
    pts = []
    # straight along +X from x=-6 to 0 at y=1.5, then 90deg arc (r=2.5) turning toward camera (-Y)
    for i in range(13):
        pts.append(Vector((-6 + i * 0.5, 1.5, 0)))
    cx, cy, r = 0.0, 1.5 - 2.5, 2.5
    for i in range(1, 25):
        a = math.pi / 2 - i * (math.pi / 2) / 24
        pts.append(Vector((cx + r * math.cos(a), cy + r * math.sin(a), 0)))
    for i in range(1, 3):
        pts.append(Vector((2.5, cy - i * 0.5, 0)))
    return pts


def sweep(name, mat, pts, l0, l1, z0, z1, col):
    bm = bmesh.new()
    rings = []
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        n = Vector((-t.y, t.x, 0))  # left
        ring = [bm.verts.new(p + n * l + Vector((0, 0, z))) for l, z in ((l0, z0), (l1, z0), (l1, z1), (l0, z1))]
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for k in range(4):
            bm.faces.new((a[k], a[(k + 1) % 4], b[(k + 1) % 4], b[k]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    ob = bpy.data.objects.new(name, me)
    col.objects.link(ob)
    return C._finish(ob, mat, 0.035, 2, None)


def build():
    col = C.new_collection('TRACK')
    root = C.root_empty('track_sample', col)
    pts = path_points()
    for name, mat, l0, l1, z0, z1 in PROFILE:
        sweep(name, mat, pts, l0, l1, z0, z1, col)
    C.parent_all(root, col)
    return col


if __name__ == '__main__':
    C.reset()
    C.setup_scene()
    build()
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BASE, 'models', 'track_sample.blend'))
    bpy.ops.export_scene.gltf(filepath=os.path.join(BASE, 'models', 'track_sample.glb'))
    print('saved track')

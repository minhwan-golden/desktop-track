"""Render building / track sample with the shared camera at the same scale as the cars (64 render px per BU).
Run: blender -b -P render_static.py -- building|track
Writes renders/raw/<name>/beauty.png (+ shadow.png for track) and meta.json with the origin pixel.
"""
import bpy, sys, os, math, json
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import dt_common as C

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
which = sys.argv[sys.argv.index('--') + 1]
blend, collname, rootname, shadow = {
    'building': ('building.blend', 'BUILDING', 'building', False),
    'track': ('track_sample.blend', 'TRACK', 'track_sample', True),
}[which]
bpy.ops.wm.open_mainfile(filepath=os.path.join(BASE, 'models', blend))
meshes = [o for o in bpy.data.collections[collname].objects if o.type == 'MESH']
R = C.camera_matrix_rot()
right, up = R @ Vector((1, 0, 0)), R @ Vector((0, 1, 0))
dg = bpy.context.evaluated_depsgraph_get()
us, vs = [], []
for o in meshes:
    ev = o.evaluated_get(dg)
    for v in ev.to_mesh().vertices:
        p = o.matrix_world @ v.co
        us.append(p.dot(right)); vs.append(p.dot(up))
m = 0.6
u0, u1, v0, v1 = min(us) - m, max(us) + m, min(vs) - m, max(vs) + m
ppu = C.PX_PER_BU_RENDER
W = int(math.ceil((u1 - u0) * ppu / 8) * 8)
H = int(math.ceil((v1 - v0) * ppu / 8) * 8)
uc, vc = (u0 + u1) / 2, (v0 + v1) / 2
target = right * uc + up * vc
cam = C.setup_scene(W, H, max(W, H) / ppu, tuple(target), samples=64)
sc = bpy.context.scene
cam.data.sensor_fit = 'AUTO'
out = os.path.join(BASE, 'renders', 'raw', which)
os.makedirs(out, exist_ok=True)
catcher = C.shadow_catcher(80)
passes = ('beauty', 'shadow') if shadow else ('beauty',)
for kind in passes:
    C.set_pass(kind, meshes, catcher)
    sc.render.filepath = os.path.join(out, kind + '.png')
    bpy.ops.render.render(write_still=True)
o = world_to_camera_view(sc, cam, Vector((0, 0, 0)))
meta = dict(res=[W, H], origin_px_render=[o.x * W, (1 - o.y) * H], ppu_render=ppu,
            up=list(up), right=list(right))
json.dump(meta, open(os.path.join(out, 'meta.json'), 'w'))
print('rendered', which, meta)

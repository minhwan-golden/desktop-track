"""Render 32 directions (beauty + shadow pass) per car at 512x512.
Run: blender -b -P render_cars.py -- [carId ...] [--dirs 0,8,16]
Raw output: renders/raw/<carId>/beauty_dNN.png, shadow_dNN.png  (post.py makes the final sprites)
d00 = nose +X (screen right); index increases clockwise on screen: rot_z = -i * 11.25 deg.
"""
import bpy, sys, os, math, json
from bpy_extras.object_utils import world_to_camera_view
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import dt_common as C

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
dirs = list(range(32))
if '--dirs' in args:
    i = args.index('--dirs'); dirs = [int(x) for x in args[i + 1].split(',')]; del args[i:i + 2]
cars = args or ['box_van', 'toy_pickup', 'formula', 'icecream_truck', 'city_car']

for cid in cars:
    bpy.ops.wm.open_mainfile(filepath=os.path.join(BASE, 'models', 'cars', cid + '.blend'))
    cam = C.setup_scene(512, 512, 8.0, (0, 0, 0), samples=48)
    sc = bpy.context.scene
    catcher = C.shadow_catcher()
    root = bpy.data.objects[cid]
    meshes = [o for o in bpy.data.collections['CAR_' + cid].objects if o.type == 'MESH']
    out = os.path.join(BASE, 'renders', 'raw', cid)
    os.makedirs(out, exist_ok=True)
    piv = world_to_camera_view(sc, cam, root.matrix_world.translation)
    meta = {'pivot_ndc': [piv.x, piv.y], 'pivot_px_512': [piv.x * 512, (1 - piv.y) * 512]}
    for i in dirs:
        root.rotation_euler = (0, 0, -math.radians(i * 11.25))
        for kind in os.environ.get('DT_PASSES', 'beauty,shadow').split(','):
            C.set_pass(kind, meshes, catcher)
            sc.cycles.samples = 48 if kind == 'beauty' else 24
            sc.render.filepath = os.path.join(out, '%s_d%02d.png' % (kind, i))
            bpy.ops.render.render(write_still=True)
    json.dump(meta, open(os.path.join(out, 'meta.json'), 'w'))
    print('done', cid, meta)

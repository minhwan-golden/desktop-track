"""Blender-side checks -> renders/verify_blend.json. Run: blender -b -P verify_blend.py"""
import bpy, sys, os, math, json
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import dt_common as C
BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CARS = ['box_van', 'toy_pickup', 'formula', 'icecream_truck', 'city_car']
res = {}
files = [('cars/%s.blend' % c, 'CAR_' + c, c) for c in CARS] + [('building.blend', 'BUILDING', 'building'), ('track_sample.blend', 'TRACK', 'track_sample')]
allowed = {v.upper() for v in C.HEX.values()}
for path, coll, root in files:
    bpy.ops.wm.open_mainfile(filepath=os.path.join(BASE, 'models', path))
    sc = bpy.context.scene
    cam = sc.camera
    r = {}
    r['camera'] = dict(type=cam.data.type, rot_deg=[round(math.degrees(a), 3) for a in cam.rotation_euler])
    cm = cam.matrix_world.to_3x3()
    for ln in ('DT_KeyLight', 'DT_ShadowSun'):
        L = bpy.data.objects[ln]
        to_light = (L.matrix_world.to_3x3() @ Vector((0, 0, 1))).normalized()
        vc = cm.inverted() @ to_light   # camera space: x right, y up, z toward viewer
        az = math.degrees(math.atan2(vc.y, -vc.x))  # 45 = upper-left
        el = math.degrees(math.asin(max(-1, min(1, vc.z))))
        wel = math.degrees(math.asin(to_light.z))
        r[ln] = dict(screen_azimuth_upper_left=round(az, 2), elevation_toward_viewer=round(el, 2), world_elevation=round(wel, 2))
    mats = {}
    bad_mats = []
    for o in bpy.data.collections[coll].objects:
        if o.type != 'MESH':
            continue
        for m in o.data.materials:
            b = m.node_tree.nodes['Principled BSDF']
            col = b.inputs['Base Color'].default_value
            def lin2s(c):
                return c * 12.92 if c <= 0.0031308 else 1.055 * c ** (1 / 2.4) - 0.055
            hx = '#%02X%02X%02X' % tuple(round(lin2s(col[i]) * 255) for i in range(3))
            mats[m.name] = dict(hex=hx, roughness=round(b.inputs['Roughness'].default_value, 3),
                                specular=round(b.inputs['Specular IOR Level'].default_value, 3),
                                metallic=b.inputs['Metallic'].default_value,
                                coat=round(b.inputs['Coat Weight'].default_value, 3),
                                emission=b.inputs['Emission Strength'].default_value)
            if hx not in allowed:
                bad_mats.append((o.name, m.name, hx))
    r['materials'] = mats
    r['non_palette_materials'] = bad_mats
    rt = bpy.data.objects[root]
    r['root_location'] = list(rt.location)
    dg = bpy.context.evaluated_depsgraph_get()
    zs = []
    for o in bpy.data.collections[coll].objects:
        if o.type == 'MESH':
            ev = o.evaluated_get(dg)
            zs += [(o.matrix_world @ v.co).z for v in ev.to_mesh().vertices]
    r['min_z'] = round(min(zs), 4)
    if root in CARS:
        # tyre contact points -> centroid, and projection per direction
        tires = [o for o in bpy.data.collections[coll].objects if o.name.startswith('tire')]
        contacts = []
        for t in tires:
            ev = t.evaluated_get(dg)
            vs = [t.matrix_world @ v.co for v in ev.to_mesh().vertices]
            mz = min(v.z for v in vs)
            low = [v for v in vs if v.z < mz + 1e-3]
            contacts.append(sum(low, Vector()) / len(low))
        cen = sum(contacts, Vector()) / len(contacts)
        r['contact_centroid_bu'] = [round(c, 4) for c in cen]
        C.setup_scene(512, 512, 8.0)
        cam = sc.camera
        devs, nose = [], {}
        for i in range(32):
            rt.rotation_euler = (0, 0, -math.radians(i * 11.25))
            bpy.context.view_layer.update()
            cs = [rt.matrix_world @ (rt.matrix_world.inverted_safe() @ c) for c in contacts]
            # contacts were measured at rot 0 -> rotate them with the root
            from mathutils import Matrix
            Rz = Matrix.Rotation(-math.radians(i * 11.25), 3, 'Z')
            cc = Rz @ cen
            p = world_to_camera_view(sc, cam, cc)
            px, py = p.x * 256, (1 - p.y) * 256
            devs.append(math.hypot(px - 128, py - 128))
            if i in (0, 8, 16, 24):
                n = world_to_camera_view(sc, cam, Rz @ Vector((2, 0, 0)))
                nose['d%02d' % i] = [round(n.x * 256 - 128, 1), round((1 - n.y) * 256 - 128, 1)]
        r['pivot_max_dev_file_px'] = round(max(devs), 4)
        r['nose_offset_from_pivot_px'] = nose
    res[root] = r
json.dump(res, open(os.path.join(BASE, 'renders', 'verify_blend.json'), 'w'), indent=1)
print('verify_blend ok')

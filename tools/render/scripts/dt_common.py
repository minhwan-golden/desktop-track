"""desktop-track N2 Toy City — shared Blender conventions (direction note v2).

Units: 1 Blender unit (BU) = 16 display px = 32 file px = 64 render px.
Camera: orthographic, rot X=65 deg (elevation 25), Z=0 (azimuth 0), looking +Y.
Key light: screen-space upper-left 45 deg azimuth, 50 deg elevation (toward viewer).
Ground shadow: separate shadow pass (catcher plane), composited in post at 18% navy,
offset ~2-3 display px to the lower right.
"""
import bpy, math
from mathutils import Vector, Matrix, Euler

PX_PER_BU_DISPLAY = 16
PX_PER_BU_RENDER = 64          # 4x display
HEX = {
    'base':   '#2F7BD6',  # toy blue (track top, car bodies)
    'side':   '#1F57A0',  # dark tone of base (track side wall)
    'yellow': '#F5B82E',  # accent 1
    'red':    '#E8453C',  # accent 2
    'cream':  '#F6EEDC',  # neutral
    'navy':   '#1B2A4A',  # neutral ink (outline / shadow / trim)
    'tire':   '#2A2A2E',  # tires
    'glass':  '#8FB4D6',  # light blue-tone neutral for windows
}
MAT = dict(roughness=0.40, specular=0.45, metallic=0.0, coat=0.20, coat_glass=0.15)
CAM_ROT_X = 65.0
CAM_ELEV = 25.0
KEY_AZ, KEY_EL = 45.0, 50.0
KEY_STRENGTH = 2.6
WORLD_FILL = 0.55
SHADOW_SUN_EL = 77.0           # gives ~2-3 display px offset for a ~1.3 BU tall car


def srgb_to_lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_lin(h):
    h = h.lstrip('#')
    return tuple(srgb_to_lin(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (1.0,)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def material(key):
    name = 'DT_' + key
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = hex_lin(HEX[key])
    b.inputs['Roughness'].default_value = MAT['roughness']
    b.inputs['Metallic'].default_value = MAT['metallic']
    b.inputs['Specular IOR Level'].default_value = MAT['specular']
    b.inputs['Coat Weight'].default_value = MAT['coat_glass'] if key == 'glass' else MAT['coat']
    m.diffuse_color = hex_lin(HEX[key])
    return m


def _finish(ob, mat, bevel, segs, coll):
    if bevel > 0:
        md = ob.modifiers.new('bevel', 'BEVEL')
        md.width = bevel
        md.segments = segs
        md.limit_method = 'ANGLE'
        md.harden_normals = False
    for p in ob.data.polygons:
        p.use_smooth = True
    ob.modifiers.new('wn', 'WEIGHTED_NORMAL').keep_sharp = True
    ob.data.materials.append(material(mat))
    if coll is not None:
        for c in ob.users_collection:
            c.objects.unlink(ob)
        coll.objects.link(ob)
    return ob


def box(name, center, size, mat, bevel=0.06, segs=3, coll=None, rot=(0, 0, 0)):
    """Rounded box. center=(x,y,z), size=(sx,sy,sz) full extents."""
    bpy.ops.mesh.primitive_cube_add(size=1, location=center, rotation=rot)
    ob = bpy.context.active_object
    ob.name = name
    ob.scale = size
    bpy.ops.object.transform_apply(scale=True)
    b = min(bevel, min(size) * 0.45)
    return _finish(ob, mat, b, segs, coll)


def cyl(name, center, radius, depth, mat, axis='Y', bevel=0.04, verts=24, coll=None):
    rot = {'X': (0, math.pi / 2, 0), 'Y': (math.pi / 2, 0, 0), 'Z': (0, 0, 0)}[axis]
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth,
                                        location=center, rotation=rot)
    ob = bpy.context.active_object
    ob.name = name
    bpy.ops.object.transform_apply(rotation=True)
    return _finish(ob, mat, min(bevel, depth * 0.4, radius * 0.4), 2, coll)


def cone(name, center, r1, r2, depth, mat, verts=24, coll=None):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, location=center)
    ob = bpy.context.active_object
    ob.name = name
    return _finish(ob, mat, 0.03, 2, coll)


def sphere(name, center, radius, mat, scale=(1, 1, 1), coll=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=radius, location=center)
    ob = bpy.context.active_object
    ob.name = name
    ob.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    return _finish(ob, mat, 0, 0, coll)


def new_collection(name):
    c = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(c)
    return c


def root_empty(name, coll):
    e = bpy.data.objects.new(name, None)
    e.empty_display_type = 'ARROWS'
    coll.objects.link(e)
    return e


def parent_all(root, coll):
    for ob in coll.objects:
        if ob is not root and ob.parent is None:
            ob.parent = root


def camera_matrix_rot():
    return Euler((math.radians(CAM_ROT_X), 0, 0), 'XYZ').to_matrix()


def key_light_dir():
    """World-space unit vector pointing TO the key light (screen-space upper-left, toward viewer)."""
    az, el = math.radians(KEY_AZ), math.radians(KEY_EL)
    v_cam = Vector((-math.cos(el) * math.cos(az), math.cos(el) * math.sin(az), math.sin(el)))
    return (camera_matrix_rot() @ v_cam).normalized()


def shadow_light_dir():
    """Points TO the shadow sun: casts ground shadow to screen lower-right (+X world, -Y world)."""
    el = math.radians(SHADOW_SUN_EL)
    # screen offset equal in x and y: ground dx : dy = 1 : 1/sin(25)
    hx, hy = 1.0, 1.0 / math.sin(math.radians(CAM_ELEV))
    hl = math.hypot(hx, hy)
    return Vector((-hx / hl * math.cos(el), hy / hl * math.cos(el), math.sin(el))).normalized()


def add_sun(name, to_light, strength, angle_deg):
    d = bpy.data.lights.new(name, 'SUN')
    d.energy = strength
    d.angle = math.radians(angle_deg)
    ob = bpy.data.objects.new(name, d)
    bpy.context.scene.collection.objects.link(ob)
    ob.rotation_euler = (-to_light).to_track_quat('-Z', 'Y').to_euler()
    return ob


def setup_scene(res_x=512, res_y=512, ortho_scale=8.0, target=(0, 0, 0), samples=48):
    """Camera + lights + render settings preset (saved into every .blend)."""
    sc = bpy.context.scene
    cam_d = bpy.data.cameras.get('DT_Camera') or bpy.data.cameras.new('DT_Camera')
    cam_d.type = 'ORTHO'
    cam_d.ortho_scale = ortho_scale
    cam_d.clip_start, cam_d.clip_end = 0.1, 400
    cam = bpy.data.objects.get('DT_Camera') or bpy.data.objects.new('DT_Camera', cam_d)
    if cam.name not in sc.collection.objects:
        sc.collection.objects.link(cam)
    cam.rotation_euler = (math.radians(CAM_ROT_X), 0, 0)
    fwd = camera_matrix_rot() @ Vector((0, 0, -1))
    cam.location = Vector(target) - fwd * 100
    sc.camera = cam
    if not bpy.data.objects.get('DT_KeyLight'):
        add_sun('DT_KeyLight', key_light_dir(), KEY_STRENGTH, 3.0)
    old = bpy.data.objects.get('DT_ShadowSun')
    if old:  # always refresh to current constants
        bpy.data.objects.remove(old)
    if True:
        s = add_sun('DT_ShadowSun', shadow_light_dir(), 3.0, 12.0)
        s.hide_render = True
    w = sc.world or bpy.data.worlds.new('DT_World')
    sc.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes['Background']
    bg.inputs['Color'].default_value = (1, 1, 1, 1)
    bg.inputs['Strength'].default_value = WORLD_FILL
    r = sc.render
    r.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 4
    r.film_transparent = True
    r.resolution_x, r.resolution_y = res_x, res_y
    r.resolution_percentage = 100
    r.filter_size = 1.2
    r.image_settings.file_format = 'PNG'
    r.image_settings.color_mode = 'RGBA'
    r.image_settings.color_depth = '8'
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.look = 'None'
    sc.view_settings.exposure = 0.0
    sc.unit_settings.system = 'METRIC'
    sc.unit_settings.scale_length = 1.0
    return cam


def shadow_catcher(size=60):
    bpy.ops.mesh.primitive_plane_add(size=size, location=(0, 0, 0))
    p = bpy.context.active_object
    p.name = 'DT_ShadowCatcher'
    p.is_shadow_catcher = True
    p.hide_render = True
    return p


def set_pass(kind, model_objs, catcher):
    """kind='beauty' (key light, no ground) or 'shadow' (shadow sun, catcher only, model invisible to camera)."""
    key = bpy.data.objects['DT_KeyLight']
    ss = bpy.data.objects['DT_ShadowSun']
    sc = bpy.context.scene
    w = sc.world.node_tree.nodes['Background']
    if kind == 'beauty':
        key.hide_render, ss.hide_render, catcher.hide_render = False, True, True
        w.inputs['Strength'].default_value = WORLD_FILL
        for o in model_objs:
            o.visible_camera = True
    else:
        key.hide_render, ss.hide_render, catcher.hide_render = True, False, False
        w.inputs['Strength'].default_value = 0.0
        for o in model_objs:
            o.visible_camera = False

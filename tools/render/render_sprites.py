# Headless placeholder renderer for desktop-track v2.
#   blender -b -P tools/render/render_sprites.py --
# Reads tools/render/config.json. If tools/render/models/<carId>.glb (or .blend)
# exists, that file is used instead of the procedural toy. CAR_MODEL=/path.glb
# overrides every car. RENDER_CARS=delivery RENDER_LIMIT=4 limit a run.
#
# Output (final art can replace these files with no code change):
#   assets/cars/<carId>/<carId>_d00.png ... _d31.png
#   256x256, pivot (128,128) = wheel ground-contact center
#   d00 nose to screen +x, index increases clockwise (atan2, y down)

import json
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
CFG_PATH = os.path.join(os.path.dirname(__file__), 'config.json')
with open(CFG_PATH, 'r', encoding='utf-8') as handle:
    CFG = json.load(handle)

DIRECTIONS = int(CFG['directions'])
RENDER = int(CFG['renderSize'])
FILE = int(CFG['fileSize'])
ELEV = float(CFG['elevationDeg'])
CAM_X = float(CFG['cameraEulerXDeg'])
OUTLINE_R = int(CFG['outlinePxAtRender'])
SHADOW_OX, SHADOW_OY = CFG['shadowOffsetPxAtRender']
SHADOW_A = float(CFG['shadowOpacity'])
NAVY = (0x1B / 255, 0x2A / 255, 0x4A / 255)

PALETTE = {
    'blue': '#2F7BD6',
    'blueDark': '#1F57A0',
    'yellow': '#F5B82E',
    'red': '#E8453C',
    'cream': '#F6EEDC',
    'navy': '#1B2A4A',
    'tire': '#2A2A2E',
    'glass': '#8FB4D6',
}


def srgb(hex_color):
    raw = hex_color.lstrip('#')
    channels = [int(raw[i:i + 2], 16) / 255 for i in (0, 2, 4)]

    def curve(u):
        return u / 12.92 if u <= 0.04045 else ((u + 0.055) / 1.055) ** 2.4

    return tuple(curve(c) for c in channels) + (1.0,)


def argv_after_double_dash():
    if '--' not in sys.argv:
        return []
    return sys.argv[sys.argv.index('--') + 1:]


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.resolution_x = RENDER
    scene.render.resolution_y = RENDER
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.image_settings.compression = 15
    try:
        scene.render.engine = 'BLENDER_EEVEE'
    except TypeError:
        scene.render.engine = 'CYCLES'
    if scene.render.engine == 'BLENDER_EEVEE':
        scene.eevee.taa_render_samples = 8
        scene.eevee.use_soft_shadows = True
    else:
        scene.cycles.samples = 16
        scene.cycles.use_denoising = False
    scene.view_settings.view_transform = 'Standard'
    world = bpy.data.worlds.new('world')
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes['Background']
    bg.inputs[0].default_value = (0.93, 0.95, 0.98, 1)
    bg.inputs[1].default_value = 0.18
    return scene


def plastic(name, hex_color, roughness=None, coat=None, transmission=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = srgb(hex_color)
    bsdf.inputs['Roughness'].default_value = CFG['roughness'] if roughness is None else roughness
    bsdf.inputs['Metallic'].default_value = 0.0
    spec = CFG['specular']
    if 'Specular IOR Level' in bsdf.inputs:
        bsdf.inputs['Specular IOR Level'].default_value = spec
    elif 'Specular' in bsdf.inputs:
        bsdf.inputs['Specular'].default_value = spec
    coat_value = CFG['clearcoat'] if coat is None else coat
    if 'Coat Weight' in bsdf.inputs:
        bsdf.inputs['Coat Weight'].default_value = coat_value
    elif 'Clearcoat' in bsdf.inputs:
        bsdf.inputs['Clearcoat'].default_value = coat_value
    if transmission and 'Transmission Weight' in bsdf.inputs:
        bsdf.inputs['Transmission Weight'].default_value = transmission
    elif transmission and 'Transmission' in bsdf.inputs:
        bsdf.inputs['Transmission'].default_value = transmission
    return mat


def activate(obj):
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)


def finish_mesh(obj, mat, bevel=0.035):
    activate(obj)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    if bevel and bevel > 0:
        mod = obj.modifiers.new('Bevel', 'BEVEL')
        mod.width = bevel
        mod.segments = 1
        mod.limit_method = 'ANGLE'
        bpy.ops.object.modifier_apply(modifier='Bevel')
    bpy.ops.object.shade_flat()
    if mat:
        obj.data.materials.append(mat)
    return obj


def add_box(loc, size, mat, bevel=0.04):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    obj = bpy.context.active_object
    obj.scale = size
    return finish_mesh(obj, mat, bevel)


def add_cyl(loc, radius, depth, rot, mat, verts=16, bevel=0.0):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    return finish_mesh(bpy.context.active_object, mat, bevel)


def add_wheel(x, y):
    # Axle along Y. Contact patch sits on z=0 when the cylinder center is at z=radius.
    add_cyl((x, y, 0.22), 0.22, 0.15, (math.radians(90), 0, 0), MATS['tire'], verts=14, bevel=0.0)
    add_cyl((x, y, 0.22), 0.11, 0.16, (math.radians(90), 0, 0), MATS['cream'], verts=10, bevel=0.0)


def parent_all(root, objects):
    for obj in objects:
        obj.parent = root
        obj.matrix_parent_inverse = root.matrix_world.inverted()


def new_root():
    root = bpy.data.objects.new('car-root', None)
    bpy.context.collection.objects.link(root)
    return root


def mesh_objects():
    return [obj for obj in bpy.context.scene.objects if obj.type == 'MESH']


MATS = {}


def make_mats():
    global MATS
    MATS = {
        'blue': plastic('blue', PALETTE['blue']),
        'blueDark': plastic('blueDark', PALETTE['blueDark']),
        'yellow': plastic('yellow', PALETTE['yellow']),
        'red': plastic('red', PALETTE['red']),
        'cream': plastic('cream', PALETTE['cream']),
        'navy': plastic('navy', PALETTE['navy'], roughness=0.5, coat=0.05),
        'tire': plastic('tire', PALETTE['tire'], roughness=0.7, coat=0.0),
        'glass': plastic('glass', PALETTE['glass'], roughness=0.12, coat=CFG['windowClearcoat'], transmission=0.35),
    }


def build_delivery():
    before = set(mesh_objects())
    add_box((0.05, 0, 0.58), (1.55, 0.72, 0.62), MATS['blue'], 0.05)
    add_box((0.05, 0, 0.62), (1.15, 0.74, 0.28), MATS['cream'], 0.02)
    add_box((0.72, 0, 0.62), (0.08, 0.55, 0.32), MATS['glass'], 0.01)
    add_box((-0.55, 0, 0.95), (0.42, 0.42, 0.22), MATS['yellow'], 0.03)
    for x in (-0.5, 0.5):
        for y in (-0.34, 0.34):
            add_wheel(x, y)
    return claim_new(before)


def build_pickup():
    before = set(mesh_objects())
    add_box((-0.15, 0, 0.42), (1.35, 0.7, 0.28), MATS['cream'], 0.03)
    add_box((0.45, 0, 0.62), (0.62, 0.68, 0.42), MATS['red'], 0.04)
    add_box((0.62, 0, 0.66), (0.22, 0.52, 0.22), MATS['glass'], 0.01)
    add_box((0.78, 0, 0.48), (0.08, 0.5, 0.1), MATS['cream'], 0.01)
    for x in (-0.52, 0.52):
        for y in (-0.36, 0.36):
            add_wheel(x, y)
    return claim_new(before)


def build_formula():
    before = set(mesh_objects())
    add_box((0.05, 0, 0.32), (1.7, 0.55, 0.16), MATS['red'], 0.03)
    add_box((0.15, 0, 0.46), (0.42, 0.28, 0.16), MATS['navy'], 0.02)
    add_cyl((0.05, 0.0, 0.48), 0.12, 0.04, (0, 0, 0), MATS['cream'], verts=16, bevel=0.0)
    add_box((0.05, 0, 0.5), (0.04, 0.1, 0.08), MATS['red'], 0.0)
    for x in (-0.58, 0.58):
        for y in (-0.32, 0.32):
            add_wheel(x, y)
    return claim_new(before)


def build_icecream():
    before = set(mesh_objects())
    add_box((0.0, 0, 0.55), (1.45, 0.7, 0.55), MATS['cream'], 0.04)
    add_box((0.0, 0, 0.86), (0.7, 0.66, 0.16), MATS['yellow'], 0.02)
    add_box((0.55, 0, 0.58), (0.1, 0.5, 0.28), MATS['glass'], 0.01)
    add_cyl((-0.15, 0, 1.05), 0.16, 0.28, (0, 0, 0), MATS['red'], verts=12, bevel=0.01)
    bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=0.2, depth=0.28, location=(-0.15, 0, 1.32))
    finish_mesh(bpy.context.active_object, MATS['cream'], 0.0)
    for x in (-0.5, 0.5):
        for y in (-0.34, 0.34):
            add_wheel(x, y)
    return claim_new(before)


def build_city():
    before = set(mesh_objects())
    add_box((0.02, 0, 0.4), (1.25, 0.66, 0.28), MATS['yellow'], 0.05)
    add_box((0.05, 0, 0.58), (0.7, 0.6, 0.16), MATS['yellow'], 0.03)
    add_box((0.18, 0, 0.6), (0.36, 0.5, 0.12), MATS['glass'], 0.01)
    add_box((-0.35, 0, 0.58), (0.22, 0.48, 0.1), MATS['glass'], 0.01)
    for x in (-0.42, 0.42):
        for y in (-0.32, 0.32):
            add_wheel(x, y)
    return claim_new(before)


BUILDERS = {
    'delivery': build_delivery,
    'pickup': build_pickup,
    'formula': build_formula,
    'icecream': build_icecream,
    'city': build_city,
}


def claim_new(before):
    fresh = [obj for obj in mesh_objects() if obj not in before]
    root = new_root()
    parent_all(root, fresh)
    bpy.context.view_layer.update()
    min_z = 0.0
    for obj in fresh:
        for corner in obj.bound_box:
            world = obj.matrix_world @ Vector(corner)
            min_z = min(min_z, world.z)
    root.location.z -= min_z
    return root


def clear_meshes():
    for obj in list(bpy.context.scene.objects):
        if obj.type == 'MESH' or obj.name.startswith('car-root'):
            bpy.data.objects.remove(obj, do_unlink=True)


def import_external(path):
    ext = os.path.splitext(path)[1].lower()
    before = set(mesh_objects())
    if ext in ('.glb', '.gltf'):
        bpy.ops.import_scene.gltf(filepath=path)
    elif ext == '.blend':
        with bpy.data.libraries.load(path) as (src, dst):
            dst.objects = [name for name in src.objects]
        for obj in dst.objects:
            if obj is not None:
                bpy.context.collection.objects.link(obj)
    else:
        raise SystemExit('Unsupported model: ' + path)
    return claim_new(before)


def model_path_for(car_id):
    override = os.environ.get('CAR_MODEL', '').strip()
    if override:
        return override
    folder = os.path.join(os.path.dirname(__file__), 'models')
    for ext in ('.glb', '.gltf', '.blend'):
        candidate = os.path.join(folder, car_id + ext)
        if os.path.exists(candidate):
            return candidate
    return ''


def setup_camera_and_light(scene):
    target = bpy.data.objects.new('target', None)
    bpy.context.collection.objects.link(target)
    target.location = (0, 0, 0)
    elev = math.radians(ELEV)
    dist = 14.0
    # X rotation 65° looks along +Y and 25° down. Sit the camera on that axis.
    view = Vector((0.0, math.sin(math.radians(CAM_X)), -math.cos(math.radians(CAM_X))))
    cam_data = bpy.data.cameras.new('cam')
    cam_data.type = 'ORTHO'
    cam_data.ortho_scale = 3.6
    cam = bpy.data.objects.new('cam', cam_data)
    bpy.context.collection.objects.link(cam)
    cam.location = -view * dist
    cam.rotation_euler = (math.radians(CAM_X), 0.0, 0.0)
    scene.camera = cam

    # Key light: screen upper-left, 45° off the view-forward, elevation 50°.
    key_elev = math.radians(float(CFG['keyElevationDeg']))
    # Camera looks +Y. Left is -X. 45° from forward toward left.
    horiz = Vector((-math.sin(math.radians(45)), math.cos(math.radians(45)), 0.0))
    light_pos = horiz * math.cos(key_elev) * 10.0 + Vector((0, 0, math.sin(key_elev) * 10.0))
    light_data = bpy.data.lights.new('key', 'SUN')
    light_data.energy = 4.2
    light_data.angle = math.radians(10)
    light_data.color = (1.0, 0.98, 0.94)
    light = bpy.data.objects.new('key', light_data)
    bpy.context.collection.objects.link(light)
    light.location = light_pos
    con = light.constraints.new('TRACK_TO')
    con.target = target
    con.track_axis = 'TRACK_NEGATIVE_Z'
    con.up_axis = 'UP_Y'
    return cam


def render_to(path):
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


def load_rgba(path):
    img = bpy.data.images.load(path)
    w, h = img.size
    arr = np.array(img.pixels[:], dtype=np.float32).reshape((h, w, 4))
    arr = np.flipud(arr)
    bpy.data.images.remove(img)
    return arr


def save_rgba(path, arr):
    arr = np.flipud(np.clip(arr, 0.0, 1.0))
    h, w, _ = arr.shape
    img = bpy.data.images.new('out', width=w, height=h, alpha=True, float_buffer=True)
    img.pixels.foreach_set(arr.reshape(-1))
    img.filepath_raw = path
    img.file_format = 'PNG'
    img.save()
    bpy.data.images.remove(img)


def box_blur(mask, radius):
    out = mask
    for _ in range(2):
        acc = np.zeros_like(out)
        count = 0
        for dy in range(-radius, radius + 1):
            for dx in range(-radius, radius + 1):
                acc += np.roll(np.roll(out, dy, axis=0), dx, axis=1)
                count += 1
        out = acc / count
    return out


def dilate(mask, radius):
    out = mask.copy()
    for dy in range(-radius, radius + 1):
        for dx in range(-radius, radius + 1):
            if dx * dx + dy * dy > radius * radius:
                continue
            out = np.maximum(out, np.roll(np.roll(mask, dy, axis=0), dx, axis=1))
    return out


def shift_down_right(mask, dy, dx):
    out = np.zeros_like(mask)
    h, w = mask.shape
    src_y0 = max(0, -dy)
    src_y1 = min(h, h - dy)
    dst_y0 = max(0, dy)
    dst_y1 = dst_y0 + (src_y1 - src_y0)
    src_x0 = max(0, -dx)
    src_x1 = min(w, w - dx)
    dst_x0 = max(0, dx)
    dst_x1 = dst_x0 + (src_x1 - src_x0)
    out[dst_y0:dst_y1, dst_x0:dst_x1] = mask[src_y0:src_y1, src_x0:src_x1]
    return out


def postprocess(src_path, dst_path):
    car = load_rgba(src_path)
    alpha = car[:, :, 3]
    soft = box_blur(alpha, 6)
    shifted = shift_down_right(soft, int(SHADOW_OY), int(SHADOW_OX))
    base = np.zeros_like(car)
    base[:, :, 0] = NAVY[0]
    base[:, :, 1] = NAVY[1]
    base[:, :, 2] = NAVY[2]
    base[:, :, 3] = shifted * SHADOW_A
    a = car[:, :, 3:4]
    base[:, :, :3] = base[:, :, :3] * (1.0 - a) + car[:, :, :3] * a
    base[:, :, 3] = np.maximum(base[:, :, 3], car[:, :, 3])
    grown = dilate((alpha > 0.2).astype(np.float32), OUTLINE_R)
    outline = grown > 0.5
    ink = base.copy()
    ink[outline, 0] = NAVY[0]
    ink[outline, 1] = NAVY[1]
    ink[outline, 2] = NAVY[2]
    ink[outline, 3] = 1.0
    cover = alpha > 0.45
    ink[cover] = car[cover]
    outside = (alpha < 0.15) & (~outline)
    ink[outside] = base[outside]
    save_rgba(dst_path, ink)
    return dst_path


def lanczos_file(src, dst):
    import subprocess
    subprocess.check_call([
        'ffmpeg', '-y', '-i', src,
        '-vf', 'scale=%d:%d:flags=lanczos' % (FILE, FILE),
        dst,
    ], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def measure_width(path):
    img = load_rgba(path)
    alpha = img[:, :, 3]
    cols = np.where(alpha.max(axis=0) > 0.2)[0]
    if len(cols) < 2:
        return RENDER * 0.5
    return float(cols[-1] - cols[0])


def fit_camera(cam, root):
    # Side view (d00) should be about half the frame, so the car is ~64px on screen.
    tmp = os.path.join('/tmp', 'desktop-track-fit.png')
    root.rotation_euler = (0.0, 0.0, 0.0)
    render_to(tmp)
    width = measure_width(tmp)
    target = RENDER * 0.50
    if width > 8:
        cam.data.ortho_scale *= width / target
    render_to(tmp)
    width = measure_width(tmp)
    if width > 8:
        cam.data.ortho_scale *= width / target
    print('ortho_scale', round(cam.data.ortho_scale, 3), 'car px', round(width, 1))


def render_car(scene, cam, car_id, limit):
    clear_meshes()
    external = model_path_for(car_id)
    if external:
        print('import', external)
        root = import_external(external)
    else:
        root = BUILDERS[car_id]()
    fit_camera(cam, root)
    out_dir = os.path.join(ROOT, 'assets', 'cars', car_id)
    os.makedirs(out_dir, exist_ok=True)
    work = os.path.join('/tmp', 'desktop-track-' + car_id)
    os.makedirs(work, exist_ok=True)
    count = DIRECTIONS if not limit else min(DIRECTIONS, int(limit))
    for index in range(count):
        alpha = index * (math.pi * 2 / DIRECTIONS)
        # Screen clockwise == canvas atan2. Nose +X is d00. Positive screen
        # angle points the nose toward the camera (-Y), which is screen down.
        root.rotation_euler = (0.0, 0.0, -alpha)
        raw = os.path.join(work, 'raw_%02d.png' % index)
        full = os.path.join(work, 'full_%02d.png' % index)
        render_to(raw)
        postprocess(raw, full)
        dest = os.path.join(out_dir, '%s_d%02d.png' % (car_id, index))
        lanczos_file(full, dest)
        print(car_id, 'd%02d' % index)
    return out_dir, count


def overlay_frames(car_id, count, dest):
    acc = np.zeros((FILE, FILE, 4), dtype=np.float32)
    for index in range(count):
        path = os.path.join(ROOT, 'assets', 'cars', car_id, '%s_d%02d.png' % (car_id, index))
        img = load_rgba(path)
        # Max composite so every heading stays visible on one pivot.
        take = img[:, :, 3] > acc[:, :, 3]
        acc[take] = img[take]
    # Crosshair at the required pivot.
    c = FILE // 2
    acc[c - 1:c + 2, :, 0:3] = 1.0
    acc[c - 1:c + 2, :, 3] = 1.0
    acc[:, c - 1:c + 2, 0] = 1.0
    acc[:, c - 1:c + 2, 1] = 0.1
    acc[:, c - 1:c + 2, 2] = 0.1
    acc[:, c - 1:c + 2, 3] = 1.0
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    save_rgba(dest, acc)


def contact_sheet(dest):
    cars = [c for c in CFG['cars'] if os.path.exists(os.path.join(ROOT, 'assets', 'cars', c, c + '_d00.png'))]
    if not cars:
        return
    cols = 8
    thumbs = [0, 4, 8, 12, 16, 20, 24, 28]
    cell = 128
    sheet = np.zeros((cell * len(cars), cell * cols, 4), dtype=np.float32)
    for row, car_id in enumerate(cars):
        for col, index in enumerate(thumbs):
            path = os.path.join(ROOT, 'assets', 'cars', car_id, '%s_d%02d.png' % (car_id, index))
            if not os.path.exists(path):
                continue
            img = load_rgba(path)
            small = img[::2, ::2][:cell, :cell]
            sheet[row * cell:(row + 1) * cell, col * cell:(col + 1) * cell] = small
    save_rgba(dest, sheet)


def main():
    wanted = os.environ.get('RENDER_CARS', '').strip()
    cars = [c.strip() for c in wanted.split(',') if c.strip()] or list(CFG['cars'])
    limit = os.environ.get('RENDER_LIMIT', '').strip()
    scene = reset_scene()
    make_mats()
    cam = setup_camera_and_light(scene)
    for car_id in cars:
        if car_id not in BUILDERS and not model_path_for(car_id):
            raise SystemExit('Unknown car ' + car_id)
        render_car(scene, cam, car_id, limit)
    if not limit:
        overlay = os.path.join(ROOT, 'docs', 'screenshots', 'sprite_pivot_overlay.png')
        overlay_frames(cars[0], DIRECTIONS, overlay)
        contact_sheet(os.path.join(ROOT, 'docs', 'screenshots', 'sprite_sheet_preview.png'))
        meta = {
            'directions': DIRECTIONS,
            'stepDegrees': 360 / DIRECTIONS,
            'fileSize': FILE,
            'displaySize': int(CFG['displaySize']),
            'pivot': CFG['pivot'],
            'd00': 'nose +x, screen right',
            'order': 'clockwise on screen, same as canvas atan2',
            'elevationDeg': ELEV,
            'cameraEulerXDeg': CAM_X,
            'cars': CFG['cars'],
        }
        with open(os.path.join(ROOT, 'assets', 'cars', 'directions.json'), 'w', encoding='utf-8') as handle:
            json.dump(meta, handle, indent=2)
            handle.write('\n')
    print('done')


if __name__ == '__main__':
    argv_after_double_dash()
    main()

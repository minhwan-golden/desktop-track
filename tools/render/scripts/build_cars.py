"""Build the 5 original toy cars. Run: blender -b -P build_cars.py
Each car: models/cars/<carId>.blend, collection CAR_<carId>, root empty <carId> at the
wheel ground-contact centre (0,0,0). Nose = +X, up = +Z, 1 BU = 16 display px.
"""
import bpy, sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import dt_common as C

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'models', 'cars')
os.makedirs(OUT, exist_ok=True)


def wheels(col, xf, xr, rf, rr=None, y=0.64, wf=0.30, wr=None):
    rr = rr or rf
    wr = wr or wf
    for x, r, w in ((xf, rf, wf), (xr, rr, wr)):
        for s in (1, -1):
            C.cyl('tire', (x, s * y, r), r, w, 'tire', 'Y', 0.06, 28, col)
            C.cyl('hub', (x, s * (y + 0.012), r), r * 0.48, w + 0.01, 'cream', 'Y', 0.03, 20, col)


def lights(col, xf, xr, y=0.5, z=0.55, front='yellow', rear='red'):
    for s in (1, -1):
        C.box('headlight', (xf, s * y, z), (0.06, 0.24, 0.15), front, 0.03, 2, col)
        C.box('taillight', (xr, s * (y + 0.08), z), (0.06, 0.18, 0.15), rear, 0.03, 2, col)


def bumpers(col, xf, xr, z=0.34, w=1.5):
    C.box('bumper_f', (xf, 0, z), (0.14, w, 0.17), 'navy', 0.05, 2, col)
    C.box('bumper_r', (xr, 0, z), (0.14, w, 0.17), 'navy', 0.05, 2, col)


def box_van(col):
    wheels(col, 1.15, -1.15, 0.36)
    C.box('cargo_box', (-0.45, 0, 0.95), (2.75, 1.5, 1.3), 'cream', 0.13, 3, col)
    C.box('cargo_stripe', (-0.45, 0, 0.66), (2.62, 1.53, 0.16), 'red', 0.04, 2, col)
    C.box('cab', (1.3, 0, 0.78), (1.1, 1.46, 0.96), 'base', 0.16, 3, col)
    C.box('windshield', (1.82, 0, 1.0), (0.06, 1.18, 0.36), 'glass', 0.03, 2, col)
    for s in (1, -1):
        C.box('side_window', (1.36, s * 0.735, 1.0), (0.55, 0.04, 0.32), 'glass', 0.03, 2, col)
    C.box('chassis', (0, 0, 0.36), (3.5, 1.3, 0.16), 'navy', 0.04, 2, col)
    lights(col, 1.84, -1.83, 0.5, 0.56)
    bumpers(col, 1.86, -1.86)


def toy_pickup(col):
    wheels(col, 1.13, -1.13, 0.38, wf=0.32)
    C.box('lower_body', (0, 0, 0.58), (3.7, 1.5, 0.56), 'red', 0.13, 3, col)
    C.box('cab', (0.35, 0, 1.15), (1.1, 1.42, 0.62), 'red', 0.14, 3, col)
    C.box('windshield', (0.91, 0, 1.16), (0.05, 1.18, 0.38), 'glass', 0.03, 2, col)
    C.box('rear_window', (-0.21, 0, 1.18), (0.05, 1.1, 0.3), 'glass', 0.03, 2, col)
    for s in (1, -1):
        C.box('side_window', (0.38, s * 0.712, 1.18), (0.72, 0.04, 0.34), 'glass', 0.03, 2, col)
        C.box('bed_wall', (-1.05, s * 0.69, 0.95), (1.62, 0.12, 0.22), 'red', 0.05, 2, col)
    C.box('tailgate', (-1.8, 0, 0.95), (0.12, 1.5, 0.22), 'red', 0.05, 2, col)
    C.box('bed_floor', (-1.05, 0, 0.87), (1.5, 1.26, 0.04), 'navy', 0.01, 1, col)
    C.box('crate', (-1.0, 0, 1.1), (0.6, 0.62, 0.46), 'yellow', 0.07, 2, col)
    lights(col, 1.86, -1.87, 0.5, 0.62, 'yellow', 'yellow')
    bumpers(col, 1.88, -1.88, 0.36)


def formula(col):
    wheels(col, 1.22, -1.22, 0.36, 0.42, y=0.7, wf=0.34, wr=0.44)
    C.box('nose', (1.15, 0, 0.4), (1.5, 0.46, 0.3), 'yellow', 0.12, 3, col)
    C.box('tub', (-0.3, 0, 0.5), (1.9, 0.86, 0.5), 'yellow', 0.18, 3, col)
    C.box('sidepods', (-0.45, 0, 0.42), (1.05, 1.06, 0.36), 'yellow', 0.14, 3, col)
    C.box('cockpit', (0.08, 0, 0.75), (0.52, 0.46, 0.08), 'navy', 0.03, 2, col)
    C.sphere('helmet', (0.06, 0, 0.86), 0.17, 'red', coll=col)
    C.box('visor', (0.2, 0, 0.88), (0.06, 0.2, 0.07), 'navy', 0.02, 1, col)
    C.box('airbox', (-0.62, 0, 0.84), (0.9, 0.44, 0.34), 'yellow', 0.14, 3, col)
    C.box('front_wing', (1.86, 0, 0.17), (0.34, 1.62, 0.06), 'navy', 0.02, 1, col)
    C.box('rear_wing', (-1.78, 0, 1.05), (0.36, 1.3, 0.07), 'red', 0.025, 1, col)
    for s in (1, -1):
        C.box('wing_end_f', (1.86, s * 0.8, 0.24), (0.38, 0.04, 0.18), 'navy', 0.01, 1, col)
        C.box('wing_end_r', (-1.78, s * 0.66, 0.95), (0.4, 0.04, 0.3), 'red', 0.01, 1, col)
        C.box('wing_strut', (-1.65, s * 0.25, 0.8), (0.07, 0.07, 0.48), 'navy', 0.01, 1, col)
        C.box('arm_f', (1.22, s * 0.38, 0.38), (0.06, 0.5, 0.05), 'navy', 0.01, 1, col)
        C.box('arm_r', (-1.22, s * 0.42, 0.42), (0.06, 0.5, 0.05), 'navy', 0.01, 1, col)
        C.cyl('roundel', (-0.45, s * 0.535, 0.44), 0.16, 0.03, 'cream', 'Y', 0.01, 24, col)
        C.box('number_1', (-0.45, s * 0.552, 0.44), (0.055, 0.03, 0.2), 'navy', 0.005, 1, col)


def icecream_truck(col):
    wheels(col, 1.18, -1.18, 0.36)
    C.box('body', (-0.15, 0, 0.98), (3.4, 1.5, 1.36), 'cream', 0.15, 3, col)
    C.box('hood', (1.72, 0, 0.6), (0.4, 1.44, 0.56), 'cream', 0.12, 3, col)
    C.box('skirt', (0.05, 0, 0.43), (3.75, 1.53, 0.26), 'base', 0.08, 2, col)
    C.box('windshield', (1.56, 0, 1.22), (0.05, 1.2, 0.46), 'glass', 0.03, 2, col)
    for s in (1, -1):
        C.box('serve_window', (-0.35, s * 0.755, 1.16), (1.3, 0.04, 0.5), 'glass', 0.03, 2, col)
        C.box('awning', (-0.35, s * 0.83, 1.47), (1.46, 0.2, 0.07), 'yellow', 0.02, 1, col)
        C.box('cab_window', (1.15, s * 0.755, 1.22), (0.45, 0.04, 0.36), 'glass', 0.03, 2, col)
    C.cyl('cone_base', (-0.3, 0, 1.69), 0.28, 0.08, 'navy', 'Z', 0.02, 24, col)
    C.cone('cone', (-0.3, 0, 1.98), 0.06, 0.3, 0.52, 'yellow', 24, col)
    C.sphere('scoop', (-0.3, 0, 2.3), 0.32, 'cream', coll=col)
    C.sphere('cherry', (-0.3, 0, 2.66), 0.09, 'red', coll=col)
    lights(col, 1.93, -1.86, 0.5, 0.62)
    bumpers(col, 1.95, -1.9)


def city_car(col):
    wheels(col, 0.98, -0.98, 0.36)
    C.box('lower_body', (0, 0, 0.6), (3.2, 1.5, 0.62), 'base', 0.18, 3, col)
    C.box('cabin_glass', (-0.1, 0, 1.12), (1.78, 1.36, 0.44), 'glass', 0.06, 2, col)
    for x in (0.84, -0.1, -0.95):
        for s in (1, -1):
            C.box('pillar', (x, s * 0.66, 1.12), (0.11, 0.1, 0.44), 'base', 0.03, 1, col)
    C.box('flat_roof', (-0.1, 0, 1.39), (1.96, 1.5, 0.12), 'cream', 0.05, 2, col)
    for s in (1, -1):
        C.cyl('headlamp', (1.6, s * 0.48, 0.66), 0.11, 0.06, 'yellow', 'X', 0.02, 20, col)
        C.box('taillight', (-1.6, s * 0.55, 0.66), (0.06, 0.2, 0.14), 'red', 0.02, 1, col)
    C.box('door_line_stripe', (0.0, 0, 0.62), (3.0, 1.52, 0.08), 'cream', 0.02, 1, col)
    bumpers(col, 1.62, -1.62, 0.36)


CARS = dict(box_van=box_van, toy_pickup=toy_pickup, formula=formula,
            icecream_truck=icecream_truck, city_car=city_car)

if __name__ == '__main__':
    only = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else list(CARS)
    for cid in only:
        C.reset()
        C.setup_scene()
        col = C.new_collection('CAR_' + cid)
        root = C.root_empty(cid, col)
        CARS[cid](col)
        C.parent_all(root, col)
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, cid + '.blend'))
        bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, cid + '.glb'), use_selection=False,
                                  export_apply=True)
        print('saved', cid)

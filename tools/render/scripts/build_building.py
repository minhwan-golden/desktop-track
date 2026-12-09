"""N2 toy skyscraper pillar. Origin = base centre (0,0,0). Collection BUILDING, root empty 'building'.
Cream body, light blue-tone glass (#8FB4D6), red rooftop water tank, navy antenna, yellow beacon.
Floors are identical (2 BU tall) so a single floor crop tiles vertically.
"""
import bpy, sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import dt_common as C

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = 3.5            # tower width/depth (56 display px)
LOBBY_H = 1.8
FLOOR_H = 2.0
FLOORS = int(os.environ.get('DT_FLOORS', 12))


def build():
    col = C.new_collection('BUILDING')
    root = C.root_empty('building', col)
    # lobby
    C.box('lobby', (0, 0, 0.8), (W + 0.4, W + 0.4, 1.6), 'cream', 0.18, 3, col)
    C.box('lobby_cornice', (0, 0, 1.7), (W + 0.55, W + 0.55, 0.2), 'cream', 0.07, 2, col)
    C.box('door', (0, -(W + 0.4) / 2 - 0.01, 0.6), (0.9, 0.06, 1.2), 'navy', 0.04, 2, col)
    for s in (1, -1):
        C.box('lobby_win', (s * 1.2, -(W + 0.4) / 2 - 0.01, 0.85), (0.8, 0.06, 0.9), 'glass', 0.04, 2, col)
    top = LOBBY_H + FLOORS * FLOOR_H
    C.box('tower', (0, 0, (LOBBY_H + top) / 2), (W, W, top - LOBBY_H), 'cream', 0.3, 4, col)
    for f in range(FLOORS):
        z0 = LOBBY_H + f * FLOOR_H
        C.box('ledge', (0, 0, z0 + 0.08), (W + 0.14, W + 0.14, 0.16), 'cream', 0.06, 2, col)
        for face in (0, 2):  # front/back only (camera azimuth is fixed at 0)
            ang = face * math.pi / 2
            for k in (-1, 0, 1):
                lx, ly = k * 1.0, -W / 2 - 0.02
                x = lx * math.cos(ang) - ly * math.sin(ang)
                y = lx * math.sin(ang) + ly * math.cos(ang)
                C.box('win', (x, y, z0 + 1.05), (0.62, 0.08, 1.0), 'glass', 0.05, 2, col,
                      rot=(0, 0, ang))
    # roof
    C.box('parapet', (0, 0, top + 0.15), (W + 0.2, W + 0.2, 0.3), 'cream', 0.08, 2, col)
    C.box('roof_deck', (0, 0, top + 0.34), (W - 0.3, W - 0.3, 0.1), 'cream', 0.03, 1, col)
    for sx in (1, -1):
        for sy in (1, -1):
            C.box('tank_leg', (0.6 + sx * 0.45, 0.4 + sy * 0.45, top + 0.75), (0.1, 0.1, 0.8), 'navy', 0.02, 1, col)
    C.cyl('tank', (0.6, 0.4, top + 1.65), 0.72, 1.1, 'red', 'Z', 0.08, 32, col)
    C.cone('tank_roof', (0.6, 0.4, top + 2.4), 0.8, 0.05, 0.45, 'red', 32, col)
    C.box('hatch', (-0.9, -0.6, top + 0.55), (0.9, 0.9, 0.35), 'cream', 0.08, 2, col)
    C.cyl('antenna', (-0.9, 0.7, top + 2.0), 0.07, 3.2, 'navy', 'Z', 0.02, 12, col)
    C.sphere('beacon', (-0.9, 0.7, top + 3.65), 0.16, 'yellow', coll=col)
    C.parent_all(root, col)
    return col


if __name__ == '__main__':
    C.reset()
    C.setup_scene()
    build()
    os.makedirs(os.path.join(BASE, 'models'), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BASE, 'models', 'building.blend'))
    bpy.ops.export_scene.gltf(filepath=os.path.join(BASE, 'models', 'building.glb'))
    print('saved building floors', FLOORS)

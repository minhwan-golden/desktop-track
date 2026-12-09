"""Save the shared camera/light/render preset (no models) -> models/dt_scene_preset.blend"""
import bpy, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import dt_common as C
C.reset(); C.setup_scene(); C.shadow_catcher()
for k in C.HEX: C.material(k).use_fake_user = True
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'models', 'dt_scene_preset.blend'))
print('preset saved')

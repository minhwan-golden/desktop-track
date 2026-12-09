"""Launch the N2 Blender pipeline.

Conventions (units, camera, lights, car ids, collection names) live in
tools/render/scripts/dt_common.py. This replaces the old placeholder renderer.

  blender -b -P tools/render/render_sprites.py -- [carId ...]

is the same as:

  blender -b -P tools/render/scripts/render_cars.py -- [carId ...]

Models: tools/render/models/cars/<carId>.blend
Raw frames: tools/render/renders/raw/<carId>/
Final sprites (post.py): tools/render/renders/cars/<carId>/<carId>_dNN.png
Copy those into assets/cars/ for the app.
"""
import os
import runpy

HERE = os.path.dirname(os.path.abspath(__file__))
TARGET = os.path.join(HERE, 'scripts', 'render_cars.py')
runpy.run_path(TARGET, run_name='__main__')

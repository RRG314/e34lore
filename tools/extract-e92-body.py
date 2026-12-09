"""Export the reviewed Mike Pan body from Blender, excluding source textures.

Blender --background --threads 1 mikepan_bmw3v6.blend --python tools/extract-e92-body.py
"""
import hashlib
from pathlib import Path
import bpy
from mathutils import Vector, Matrix

source = Path(bpy.data.filepath)
assert hashlib.sha256(source.read_bytes()).hexdigest() == "3119e508046702c80bb7bde1f62fa26318068c7bc5f81cc70c9c488cf506d476", "Use the reviewed creator archive."
output = Path(__file__).resolve().parents[1] / "data/digital-twin/source-geometry/e92-coupe/exterior.glb"
keep = {"BlackTrimming", "Grill", "GrillRim", "FogLight", "Light", "Light.001", "LightInterior", "LightInterior.001", "LightInterior.002", "LightInterior.003", "LightInterior.004", "LightInterior.005", "LightInterior.006", "BreakLight", "BreakLight.001", "Mirror", "Meshed", "MeshedCenter", "Window", "Window.001", "Window.002", "Window.003", "Window.004"}
keep.update("Shell.%03d" % i for i in range(1, 16))
installed = {obj.name: obj.matrix_world.copy() for obj in bpy.data.objects}
for obj in list(bpy.data.objects):
    if obj.name not in keep:
        bpy.data.objects.remove(obj, do_unlink=True)
scale = 2.760 / 5.921
for obj in list(bpy.data.objects):
    if obj.type != "MESH":
        continue
    for modifier in list(obj.modifiers):
        if modifier.type == "SUBSURF":
            modifier.levels = min(2, max(1, modifier.levels))
            modifier.render_levels = modifier.levels
        elif modifier.type == "NODES":
            obj.modifiers.remove(modifier)
    evaluated = obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
    mesh = bpy.data.meshes.new_from_object(evaluated)
    matrix = installed[obj.name]
    obj.modifiers.clear()
    obj.data = mesh
    obj.parent = None
    obj.matrix_world = Matrix.Identity(4)
    for vertex in mesh.vertices:
        point = matrix @ vertex.co
        vertex.co = Vector((-(point.x + 3.3165) * scale, (point.y - .725) * scale, (point.z - .044) * scale - .018))
    if matrix.determinant() > 0:
        mesh.flip_normals()
    mesh.materials.clear()
    for polygon in mesh.polygons:
        polygon.use_smooth = True
    obj.animation_data_clear()
output.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.export_scene.gltf(filepath=str(output), export_format="GLB", export_animations=False, export_materials="NONE", export_texcoords=False, export_normals=True, export_yup=True)

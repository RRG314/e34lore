"""Adapt the attributed coupe shell to the E36 reference coordinate system."""
import hashlib
import json
from collections import defaultdict
from pathlib import Path

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[2]
CABIN = json.loads((ROOT / 'data/digital-twin/e36-325i-cabin.json').read_text())
DOOR = CABIN['door']
SOURCE = ROOT / 'private/site-content/sources/e36/ricy/source.glb'
OUTPUT = ROOT / 'work/e36/donor'
SOURCE_SHA = 'b04d950f80adb59d1826464b50d6ab04f3b6fb26b3ca97aa18cde7153d8d052d'
# Axle centres and the ground/roof extrema are taken from the source mesh.
FRONT, REAR = -.572856, .520380
MID = .045053
SIDE_SCALE = 1.710 / .706111
UP_SCALE = 1.366 / (.514639 - .001779)
CENTRE_SCALE = 2.700 / (REAR - FRONT)
FRONT_SCALE = .748 / (FRONT - (-.863728))
REAR_SCALE = .985 / (.899099 - REAR)


def position(p):
    x = (1.35 + (FRONT - p.y) * FRONT_SCALE if p.y < FRONT else
         -1.35 - (p.y - REAR) * REAR_SCALE if p.y > REAR else
         1.35 - (p.y - FRONT) * CENTRE_SCALE)
    # Blender exports X,Z,-Y as glTF X,Y,Z.
    return Vector((x, (p.x - MID) * SIDE_SCALE, (p.z - .001779) * UP_SCALE))


def normal(n, p):
    sx = FRONT_SCALE if p.y < FRONT else REAR_SCALE if p.y > REAR else CENTRE_SCALE
    return Vector((-n.y / sx, n.x / SIDE_SCALE, n.z / UP_SCALE)).normalized()


def clip(poly, axis, limit, keep_less=True):
    """Clip vertices (position, UV, normal) without changing texture coordinates."""
    if not poly:
        return []
    result = []
    previous = poly[-1]
    pd = sum(previous[0][i] * axis[i] for i in range(3)) - limit
    pin = pd <= 1e-8 if keep_less else pd >= -1e-8
    for current in poly:
        cd = sum(current[0][i] * axis[i] for i in range(3)) - limit
        cin = cd <= 1e-8 if keep_less else cd >= -1e-8
        if cin != pin:
            t = pd / (pd - cd)
            result.append(tuple(a.lerp(b, t) for a, b in zip(previous, current)))
        if cin:
            result.append(current)
        previous, pd, pin = current, cd, cin
    return result


def partition(poly, planes):
    inside = poly
    outside = []
    for axis, limit, less in planes:
        remainder = clip(inside, axis, limit, not less)
        if len(remainder) >= 3:
            outside.append(remainder)
        inside = clip(inside, axis, limit, less)
        if not inside:
            break
    return inside, outside


def door_planes(sign):
    return [((0, sign, 0), DOOR['lateralThreshold'], False),
            ((1, 0, -DOOR['frontSlope']), DOOR['frontIntercept'], True),
            ((1, 0, -DOOR['rearSlope']), DOOR['rearIntercept'], False),
            ((0, 0, 1), DOOR['minHeight'], False), ((0, 0, 1), DOOR['maxHeight'], True)]


def rect_planes(xmin, xmax, ymin, ymax, lateral=None):
    planes = [((1, 0, 0), xmin, False), ((1, 0, 0), xmax, True),
              ((0, 0, 1), ymin, False), ((0, 0, 1), ymax, True)]
    if lateral:
        planes.append(((0, 1, 0), lateral, True))
    return planes


bpy.ops.wm.read_factory_settings(use_empty=True)
if hashlib.sha256(SOURCE.read_bytes()).hexdigest() != SOURCE_SHA:
    raise RuntimeError('The attributed E36 source model changed')
bpy.ops.import_scene.gltf(filepath=str(SOURCE))
original = [o for o in bpy.data.objects if o.type == 'MESH']
OUTPUT.mkdir(parents=True, exist_ok=True)
faces = defaultdict(list)
materials = {}
specs = {}
headliner = bpy.data.materials.new('E36_Headliner_Adapted')
headliner.use_nodes = True
headliner_shader = headliner.node_tree.nodes.get('Principled BSDF')
headliner_shader.inputs['Base Color'].default_value = (.10, .105, .10, 1)
headliner_shader.inputs['Roughness'].default_value = .95
headliner_shader.inputs['Coat Weight'].default_value = 0
surface_vertices = defaultdict(list)
surface_faces = defaultdict(list)


def spec(key, name, page, parent='e36assembly:body', systems=None, **attributes):
    specs.setdefault(key, dict(id=key, name=name, page=page, parentId=parent,
                              systemIds=systems or ['body', 'exterior'], **attributes))
    return key


def emit(key, poly, material):
    if len(poly) < 3:
        return
    if material.name.startswith('Carpaint_Flakes_Blue'):
        specs[key]['paintSurface'] = True
    materials[material.name] = material
    for i in range(1, len(poly) - 1):
        triangle = [poly[0], poly[i], poly[i + 1]]
        if (triangle[1][0] - triangle[0][0]).cross(triangle[2][0] - triangle[0][0]).length > 1e-12:
            faces[key].append((triangle, material.name))


def side_of(poly):
    return 'left' if sum(v[0].y for v in poly) > 0 else 'right'


def body_remainder(poly, material):
    center = sum((v[0] for v in poly), Vector()) / len(poly)
    if center.x > 1.72:
        key = spec('e36body:nose-panel', 'Kidney grille and nose panel', 'front_panel')
    elif abs(center.y) < .52 and center.x > .55:
        key = spec('e36body:cowl', 'Cowl and windshield base', 'front_body_parts')
    elif abs(center.y) < .52 and center.x < -1.62:
        key = spec('e36body:tail-panel', 'Rear body panel', 'side_panel_tail_trim')
    else:
        side = side_of(poly)
        key = spec('e36body:rear-quarter-' + side, side.title() + ' rear quarter and side frame',
                   'single_components_for_body_side_frame')
    specs[key]['cabinVisible'] = True
    emit(key, poly, material)
    if center.z > .90 and abs(center.y) > .35 and -1.70 < center.x < .90:
        side = side_of(poly)
        inside = [(p - n * .016, uv, -n) for p, uv, n in reversed(poly)]
        for post, label, planes in [
            ('a', 'A-pillar', [((1, 0, 0), .10, False)]),
            ('c', 'C-pillar', [((1, 0, 0), -1.02, True)]),
            ('rail', 'roof-side', [((1, 0, 0), .10, True), ((1, 0, 0), -1.02, False)]),
        ]:
            lining, _ = partition(inside, planes)
            if lining:
                emit(spec('e36cabin:pillar-lining-' + post + '-' + side,
                          side.title() + ' ' + label + ' trim', 'covering_column_center',
                          'e36assembly:cabin', ['interior'], exterior=False, cabinVisible=True), lining, headliner)


def route(o, poly, material):
    name = o.name
    side = side_of(poly)
    sign = 1 if side == 'left' else -1
    center = sum((v[0] for v in poly), Vector()) / len(poly)
    if name.startswith('body_Carpaint'):
        pieces = [poly]
        for s, label in [(1, 'left'), (-1, 'right')]:
            remaining = []
            for piece in pieces:
                inside, outside = partition(piece, door_planes(s))
                if inside:
                    emit(spec('e36body:door-' + label, label.title() + ' door',
                              'front_door_hinge_door_brake', cabinVisible=True), inside, material)
                remaining.extend(outside)
            pieces = remaining
        for piece in pieces:
            inside, outside = partition(piece, rect_planes(-1.872, -1.692, .720, .875, -.70))
            if inside:
                emit(spec('e36body:fuel-door', 'Fuel filler flap', 'fuel_tank_filler_pipe'), inside, material)
            for remainder in outside:
                body_remainder(remainder, material)
        return
    if name.startswith('body_Glass'):
        n = (poly[1][0] - poly[0][0]).cross(poly[2][0] - poly[0][0]).normalized()
        side_glass = abs(n.y) > max(abs(n.x) * 1.05, abs(n.z) * 1.05)
        if not side_glass and center.x > .10:
            key = spec('e36body:windshield', 'Windshield', 'glazing', cabinGlazing=True)
        elif not side_glass:
            key = spec('e36body:rear-window', 'Rear window', 'glazing', cabinGlazing=True)
        else:
            moving, fixed = partition(poly, [((1, 0, -DOOR['rearSlope']), DOOR['rearIntercept'], False)])
            if moving:
                emit(spec('e36body:door-' + side + ':window', side.title() + ' frameless door glass',
                          'glazing', 'e36body:door-' + side, cabinGlazing=True), moving, material)
            for remainder in fixed:
                emit(spec('e36body:quarter-window-' + side, side.title() + ' quarter glass',
                          'glazing', cabinGlazing=True), remainder, material)
            return
        emit(key, poly, material)
        return
    if name.startswith('body_PVC'):
        if center.x > 1.72:
            emit(spec('e36body:nose-panel', 'Kidney grille and nose panel', 'front_panel'), poly, material)
            return
        inside, outside = partition(poly, door_planes(sign))
        if inside:
            emit(spec('e36body:door-' + side + ':trim', side.title() + ' door handle and protective moulding',
                      'front_door_control_door_lock', 'e36body:door-' + side), inside, material)
        for remainder in outside:
            emit(spec('e36body:seals-' + side, side.title() + ' window seals and body moulding', 'trim_panel', cabinVisible=True), remainder, material)
        return
    if name.startswith('hood_'):
        emit(spec('e36body:hood', 'Hood', 'hood'), poly, material)
    elif name.startswith('trunk_'):
        emit(spec('e36body:trunk', 'Trunk lid', 'trunk_lid'), poly, material)
    elif name.startswith('stock_roof_'):
        inside, outside = partition(poly, [((1, 0, 0), -.22, True), ((1, 0, 0), -.70, False),
                                           ((0, 1, 0), .385, True), ((0, 1, 0), -.385, False)])
        if inside:
            emit(spec('e36body:sunroof', 'Sliding roof panel', 'sliding_roof_mechanism'), inside, material)
            lining = [(p - n * .050, uv, -n) for p, uv, n in reversed(inside)]
            emit(spec('e36body:sunroof:lining', 'Sliding roof interior lining', 'sliding_roof_mechanism',
                      'e36body:sunroof', ['interior'], exterior=False, cabinVisible=True), lining, headliner)
        for remainder in outside:
            emit(spec('e36body:roof', 'Roof skin', 'roof'), remainder, material)
            lining = [(p - n * .050, uv, -n) for p, uv, n in reversed(remainder)]
            emit(spec('e36cabin:headliner', 'Headliner and roof aperture trim', 'roof_trim_panel',
                      'e36assembly:cabin', ['interior'], exterior=False, cabinVisible=True), lining, headliner)
    elif name.startswith(('left_fender_stock_', 'right_fender_stock_')):
        emit(spec('e36body:front-fender-' + side, side.title() + ' front fender', 'side_panel_front'), poly, material)
    elif name.startswith('mirrors_'):
        emit(spec('e36body:door-' + side + ':mirror', side.title() + ' exterior mirror', 'outside_mirror',
                  'e36body:door-' + side), poly, material)
    elif name.startswith(('heads_', 'Object001_', 'Cylinder001_')):
        emit(spec('e36body:headlight-' + side, side.title() + ' headlamp and indicator', 'headlight'), poly, material)
    elif name.startswith('tail_'):
        emit(spec('e36body:tail-light-' + side, side.title() + ' rear lamp assembly', 'rear_light'), poly, material)
    elif name.startswith(('front_bumper_stock_', 'rear_bumper_stock_', 'Object004_')):
        end = 'front' if name.startswith('front_') else 'rear'
        emit(spec('e36body:' + end + '-bumper', end.title() + ' stock bumper', 'bumper_' + end), poly, material)
    elif name.startswith('stock_side_skirts_'):
        emit(spec('e36body:rocker-' + side, side.title() + ' sill trim', 'trim_panel'), poly, material)


for o in original:
    mesh = o.data
    mesh.calc_loop_triangles()
    world = o.matrix_world
    normal_matrix = world.to_3x3().inverted().transposed()
    uv = mesh.uv_layers.active
    for triangle in mesh.loop_triangles:
        poly = []
        for loop_index in triangle.loops:
            loop = mesh.loops[loop_index]
            p = world @ mesh.vertices[loop.vertex_index].co
            n = (normal_matrix @ mesh.corner_normals[loop_index].vector).normalized()
            poly.append((position(p), uv.data[loop_index].uv.copy() if uv else Vector((0, 0)), normal(n, p)))
        material = mesh.materials[triangle.material_index]
        for surface, prefix in [('hood', 'hood_Carpaint'), ('roof', 'stock_roof_Carpaint'), ('trunk', 'trunk_Carpaint'), ('sides', 'body_Carpaint')]:
            if o.name.startswith(prefix) or surface == 'sides' and 'fender_stock_Carpaint' in o.name:
                first = len(surface_vertices[surface])
                surface_vertices[surface].extend(v[0] for v in poly)
                surface_faces[surface].append((first, first + 1, first + 2))
        route(o, poly, material)

for side in ['left', 'right']:
    door = faces['e36body:door-' + side]
    if not door or max(vertex[0].z for triangle, _ in door for vertex in triangle) < DOOR['maxHeight'] - .003:
        raise RuntimeError('Door belt edge was left on the fixed body: ' + side)
    for kind, less in [('quarter-window-', True), ('door-', False)]:
        key = 'e36body:' + kind + side + (':window' if kind == 'door-' else '')
        for triangle, _ in faces[key]:
            for vertex in triangle:
                p = vertex[0]
                distance = p.x - DOOR['rearSlope'] * p.z - DOOR['rearIntercept']
                if (less and distance > 1e-6) or (not less and distance < -1e-6):
                    raise RuntimeError('Door and quarter glass overlap their opening boundary: ' + key)

trees = {name: BVHTree.FromPolygons(surface_vertices[name], surface_faces[name], all_triangles=True)
         for name in surface_faces}


def grid(name, xs, zs, sides=False):
    samples = []
    for x in xs:
        row = []
        for z in zs:
            origin, direction = ((x, 1.3, z), (0, -1, 0)) if sides else ((x, -z, 1.8), (0, 0, -1))
            hit = trees[name].ray_cast(Vector(origin), Vector(direction))[0]
            row.append(None if hit is None else round(hit.y if sides else hit.z, 7))
        samples.append(row)
    return dict(x=xs, z=zs, values=samples)


shape = {
    'hood': grid('hood', [1.0, 1.2, 1.4, 1.6, 1.8, 1.95], [-.50, -.25, 0, .25, .50]),
    'roof': grid('roof', [.10, -.10, -.30, -.50, -.70, -.90, -1.10], [-.55, -.40, -.20, 0, .20, .40, .55]),
    'trunk': grid('trunk', [-1.65, -1.80, -1.95, -2.10, -2.20], [-.60, -.30, 0, .30, .60]),
    'side': grid('sides', [-.65, -.40, 0, .30, .55, .70, 1., 1.35, 1.7], [.26, .35, .48, .62, .78, .90, .916], True),
}
# The curved lower glass edge is also the dashboard's rear fitting boundary.
glass_edge = {}
for triangle, _ in faces['e36body:windshield']:
    for p, _, _ in triangle:
        if p.z < .95:
            z = round(-p.y, 5)
            point = [round(p.x, 7), round(p.z, 7), z]
            if z not in glass_edge or point[0] > glass_edge[z][0]:
                glass_edge[z] = point
shape['windshieldBase'] = [glass_edge[z] for z in sorted(glass_edge)]

for material in materials.values():
    if not material.use_nodes:
        continue
    shader = next((node for node in material.node_tree.nodes if node.type == 'BSDF_PRINCIPLED'), None)
    if not shader:
        continue
    if material.name.startswith('Carpaint_Flakes_Blue'):
        material.name = 'E36_Body_Paint'
        shader.inputs['Base Color'].default_value = (.00518, .00913, .01444, 1)
        shader.inputs['Metallic'].default_value = .18
        shader.inputs['Roughness'].default_value = .22
        shader.inputs['Coat Weight'].default_value = 1
        shader.inputs['Coat Roughness'].default_value = .08
    if material.name.startswith('PVC_Black'):
        shader.inputs['Roughness'].default_value = .50

bpy.ops.object.select_all(action='DESELECT')
export_objects = []
entries = []
for key, triangles in faces.items():
    vertices, polygons, uv_values, normals, material_indices = [], [], [], [], []
    palette = list(dict.fromkeys(material for _, material in triangles))
    for triangle, material in triangles:
        start = len(vertices)
        vertices.extend(tuple(vertex[0]) for vertex in triangle)
        uv_values.extend(tuple(vertex[1]) for vertex in triangle)
        normals.extend(tuple(vertex[2].normalized()) for vertex in triangle)
        polygons.append((start, start + 1, start + 2))
        material_indices.append(palette.index(material))
    mesh = bpy.data.meshes.new(key)
    mesh.from_pydata(vertices, [], polygons)
    mesh.update()
    for name in palette:
        mesh.materials.append(materials[name])
    layer = mesh.uv_layers.new(name='UVMap')
    for loop in mesh.loops:
        layer.data[loop.index].uv = uv_values[loop.vertex_index]
    for face, index in zip(mesh.polygons, material_indices):
        face.material_index = index
        face.use_smooth = True
    mesh.normals_split_custom_set(normals)
    obj = bpy.data.objects.new(key.replace(':', '_'), mesh)
    bpy.context.collection.objects.link(obj)
    export_objects.append(obj)
    meta = specs[key]
    points = [Vector((v[0], v[2], -v[1])) for v in vertices]
    meta.update(meshNames=[obj.name], bounds=dict(min=[min(v[i] for v in points) for i in range(3)],
                                                max=[max(v[i] for v in points) for i in range(3)]))
    entries.append(meta)

for obj in export_objects:
    obj.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(OUTPUT / 'body.glb'), export_format='GLB', use_selection=True,
                          export_yup=True, export_extras=False, export_animations=False,
                          export_cameras=False, export_lights=False)
payload = dict(schema=1, sourceSha256=SOURCE_SHA, parts=entries, shape=shape,
               credit=dict(author='Ricy / ngon_3d', license='CC BY 4.0',
                           url='https://sketchfab.com/3d-models/bmw-e36-coupe-d637326e3fb24c5d910825e714e30f8d',
                           licenseUrl='https://creativecommons.org/licenses/by/4.0/'))
(OUTPUT / 'body-reference.json').write_text(json.dumps(payload, indent=2) + '\n')
print(json.dumps(dict(parts=len(entries), bytes=(OUTPUT / 'body.glb').stat().st_size)))

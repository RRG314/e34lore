"""Author the E36 coupe body structure as editable, part-local FreeCAD bodies.

Run with FreeCAD's Python interpreter. Outputs remain in work/e36/cad.
Section dimensions describe reference geometry, not OEM manufacturing drawings.
"""
import hashlib
import json
import math
import sys
from pathlib import Path

import FreeCAD as App
import MeshPart
import Part
import Sketcher

ROOT = Path(__file__).resolve().parents[2]
DEFINITION = ROOT/'data/digital-twin/e36-325i-structure.json'
sys.path.insert(0, str(ROOT/'tools/digital-twin'))
from freecad_profiles import additive_lofts, constrained_polygon, require_solid, semicircle_sketch, sheet_polygon

# The small offset keeps every sketch ordinate nonzero. It is removed from the
# sketch placement, so the station remains the flange's exterior reference edge.
PROFILE_OFFSET = 10.0
EXPRESSIONS = [
    ('-Width/2', '10mm'), ('-Width/2+Flange', '10mm'),
    ('-Width/2+Flange', '10mm+Depth'), ('Width/2-Flange', '10mm+Depth'),
    ('Width/2-Flange', '10mm'), ('Width/2', '10mm'),
    ('Width/2', '10mm+WallThickness'),
    ('Width/2-Flange+WallThickness', '10mm+WallThickness'),
    ('Width/2-Flange+WallThickness', '10mm+Depth+WallThickness'),
    ('-Width/2+Flange-WallThickness', '10mm+Depth+WallThickness'),
    ('-Width/2+Flange-WallThickness', '10mm+WallThickness'),
    ('-Width/2', '10mm+WallThickness'),
]


def vector(values):
    return App.Vector(*values)


def normalized(value):
    if value.Length < 1e-8:
        raise ValueError('A section direction has zero length')
    return value/value.Length


def profile_points(width, depth, flange, wall):
    if not (width > 2*(flange+wall) and depth > wall > 0 and flange > wall):
        raise ValueError('Invalid formed-sheet section dimensions')
    w, d, f, t, o = width/2, depth, flange, wall, PROFILE_OFFSET
    return [(-w, o), (-w+f, o), (-w+f, o+d), (w-f, o+d),
            (w-f, o), (w, o), (w, o+t), (w-f+t, o+t),
            (w-f+t, o+d+t), (-w+f-t, o+d+t), (-w+f-t, o+t), (-w, o+t)]


def station_frame(part, stations, index, side):
    point = vector(stations[index][:3])
    key = 'startTangent' if index == 0 else 'endTangent' if index == len(stations)-1 else ''
    if part.get('normal'):
        raw = part['normal']
        tangent = vector([raw[0], raw[1], raw[2]*side])
    elif key and part.get(key):
        raw = part[key]
        tangent = vector([raw[0], raw[1], raw[2]*side])
    else:
        before, after = stations[max(0, index-1)], stations[min(len(stations)-1, index+1)]
        tangent = vector(after[:3])-vector(before[:3])
    tangent = normalized(tangent)
    inward = vector(part.get('sectionAxis', [0, 0, -side]))
    inward = normalized(inward-tangent*inward.dot(tangent))
    across = normalized(inward.cross(tangent))
    rotation = App.Rotation(across, inward, tangent, 'ZXY')
    return point, rotation, inward


def section(doc, body, name, station, point, rotation, inward, origin):
    sketch = body.newObject('Sketcher::SketchObject', name)
    sketch.Label = 'Section '+name.rsplit('_', 1)[-1]
    for prop, value in zip(['Width', 'Depth', 'Flange', 'WallThickness'], station[3:]):
        sketch.addProperty('App::PropertyLength', prop, 'Formed section')
        setattr(sketch, prop, value)
    points = profile_points(*station[3:])
    for index, (u, v) in enumerate(points):
        end = points[(index+1) % len(points)]
        sketch.addGeometry(Part.LineSegment(App.Vector(u, v, 0), App.Vector(*end, 0)), False)
    for index in range(len(points)):
        sketch.addConstraint(Sketcher.Constraint('Coincident', index, 2, (index+1) % len(points), 1))
    for index, point_2d in enumerate(points):
        for axis, value in enumerate(point_2d):
            kind = 'DistanceX' if axis == 0 else 'DistanceY'
            constraint = sketch.addConstraint(Sketcher.Constraint(kind, index, 1, value))
            label = ('U' if axis == 0 else 'V')+str(index)
            sketch.renameConstraint(constraint, label)
            sketch.setExpression('Constraints.'+label, EXPRESSIONS[index][axis])
    sketch.Placement = App.Placement(point-origin-inward*PROFILE_OFFSET, rotation)
    return sketch


def source_body(doc, group, part, side_name, evidence):
    side = -1 if side_name == 'left' else 1
    stations = [row.copy() for row in part['stations']]
    if side_name != 'centre':
        for station in stations:
            station[2] *= side
    origin = vector(stations[0][:3])
    body = component_body(doc, group, part, side_name, origin, evidence)
    name = body.Name
    sketches = []
    frames = []
    for index, station in enumerate(stations):
        point, rotation, inward = station_frame(part, stations, index, side)
        sketches.append(section(doc, body, name+'_S'+str(index).zfill(2), station, point, rotation, inward, origin))
        frames.append({'point': list(point), 'rotation': list(rotation.Q)})
    doc.recompute()
    previous = None
    for index, indices in enumerate(part.get('lofts', [list(range(len(sketches)))])):
        if previous:
            body.Tip = previous
        loft = body.newObject('PartDesign::AdditiveLoft', name+'_Form'+str(index+1))
        loft.Label = 'Formed sheet '+str(index+1)
        loft.Profile, loft.Sections = sketches[indices[0]], [sketches[j] for j in indices[1:]]
        loft.Ruled = part.get('ruled', False)
        if previous:
            loft.BaseFeature = previous
        doc.recompute()
        if loft.Shape.isNull() or not loft.Shape.isValid() or len(loft.Shape.Solids) != 1:
            raise ValueError('Invalid source solid: '+body.Name+' '+repr(loft.State))
        if previous:
            previous.Visibility = False
        previous = loft
    for sketch in sketches:
        if not sketch.FullyConstrained:
            raise ValueError('Under-constrained source section: '+sketch.Name)
        sketch.Visibility = False
    if loft.Shape.isNull() or not loft.Shape.isValid() or len(loft.Shape.Solids) != 1:
        raise ValueError('Invalid source solid: '+body.Name+' '+repr(loft.State))
    if App.GuiUp:
        body.ViewObject.ShapeColor = tuple(part['color'])
        body.ViewObject.LineColor = (.20, .23, .25)
        body.ViewObject.DisplayMode = 'Flat Lines'
        loft.ViewObject.ShapeColor = tuple(part['color'])
    return body, sketches, stations, frames


def mirrored_body(doc, group, part, source, evidence):
    """Reuse the native feature tree; do not independently interpolate a second side."""
    mirror = doc.addObject('Part::Mirroring', part['object']+'Right')
    mirror.Source = source['body']
    mirror.Normal = App.Vector(0, 0, 1)
    mirror.Base = App.Vector()
    mirror.Label = part['name']+' · right'
    group.addObject(mirror)
    component_identity(mirror, part, 'right', evidence)
    doc.recompute()
    if not mirror.Shape.isValid() or len(mirror.Shape.Solids) != 1:
        raise ValueError('Invalid mirrored component: '+mirror.Name)
    source['body'].Visibility = True
    mirror.Visibility = True
    if App.GuiUp:
        mirror.ViewObject.ShapeColor = tuple(part['color'])
        mirror.ViewObject.LineColor = (.20, .23, .25)
        mirror.ViewObject.DisplayMode = 'Flat Lines'
    stations = [row.copy() for row in source['stations']]
    for row in stations:
        row[2] *= -1
    frames = []
    for frame in source['frames']:
        point = frame['point'].copy(); point[2] *= -1
        rotation = App.Rotation(*frame['rotation'])
        u, v = (rotation.multVec(axis) for axis in [App.Vector(1, 0, 0), App.Vector(0, 1, 0)])
        u.z *= -1; v.z *= -1
        frames.append({'point': point, 'rotation': list(App.Rotation(u, v, u.cross(v), 'ZXY').Q)})
    return mirror, source['sketches'], stations, frames


def component_identity(body, part, side_name, evidence):
    for prop, category, value in [('ComponentId', 'Identity', part['id']+':'+side_name),
            ('PartNumber', 'Identity', part['catalog'].get(side_name, '')),
            ('CatalogReference', 'Evidence', json.dumps(part['catalog'])),
            ('ShapeBasis', 'Evidence', 'Photo-matched; section dimensions require measurement')]:
        body.addProperty('App::PropertyString', prop, category)
        setattr(body, prop, value)
    body.addProperty('App::PropertyStringList', 'EvidenceSources', 'Evidence').EvidenceSources = evidence['sources']


def component_body(doc, group, part, side_name, origin, evidence):
    body = doc.addObject('PartDesign::Body', part['object']+side_name.title())
    body.Label = part['name']+' · '+side_name
    group.addObject(body)
    body.Placement = App.Placement(origin, App.Rotation())
    component_identity(body, part, side_name, evidence)
    return body


def section_uv(section, z, y):
    point, u, v = (vector(section[k]) for k in ['point', 'u', 'v'])
    determinant = u.z*v.y-v.z*u.y
    return [((z-point.z)*v.y-(y-point.y)*v.z)/determinant,
            ((y-point.y)*u.z-(z-point.z)*u.y)/determinant]


def section_xy(section, x, y):
    point, u, v = (vector(section[k]) for k in ['point', 'u', 'v'])
    determinant = u.x*v.y-v.x*u.y
    return [((x-point.x)*v.y-(y-point.y)*v.x)/determinant,
            ((y-point.y)*u.x-(x-point.x)*u.y)/determinant]


def plain_section(x, path):
    return {'point': [x, 0, 0], 'u': [0, 0, -1], 'v': [0, 1, 0], 'path': path}


def floor_sections(part, built):
    support = built[part['support']+':left']
    result = []
    for x, baseline in zip(part['xs'], part['floorY']):
        index = next(i for i, row in enumerate(support['stations']) if row[0] == x)
        station, frame = support['stations'][index], support['frames'][index]
        rotation = App.Rotation(*frame['rotation'])
        u, v = -rotation.multVec(App.Vector(0, 1, 0)), rotation.multVec(App.Vector(1, 0, 0))
        section = {'point': frame['point'], 'u': list(u), 'v': list(v)}
        # The outside return shares the sill web's reference plane. The wall
        # lies inboard of it, rather than occupying the sill's sheet thickness.
        outer_u = -(station[4]+station[6]+part['wall'])
        outer_y = station[1]+12
        top = section_uv(section, vector(frame['point']).z+u.z*outer_u, outer_y)
        low = section_uv(section, vector(frame['point']).z+u.z*outer_u, baseline+25)
        interior = [section_uv(section, -z, y) for z, y in [
            (695, baseline+8), (650, baseline), (230, baseline),
            (part['innerEdgeZ'], baseline+18), (part['innerEdgeZ'], baseline+68)]]
        section['path'] = [top, low, *interior]
        result.append(section)
    return result


def sheet_sections(part, built):
    kind = part['kind']
    if kind == 'floor':
        return floor_sections(part, built)
    if kind == 'extension':
        initial = built[part['from']+':left']['sectionData'][part['fromSection']]
        return [initial, *[plain_section(row['x'], row['path']) for row in part['sections']]]
    if kind == 'tunnel':
        sections = {}
        for owner in part['floorParts']:
            for section in built[owner+':left']['sectionData']:
                sections[round(section['point'][0], 4)] = section
        result = []
        for x, source in sorted(sections.items()):
            point, u, v = (vector(source[k]) for k in ['point', 'u', 'v'])
            outer = source['path'][-1][0]-2*part['wall']
            base = source['path'][-2][1]
            crown = next(row[1] for row in part['crownY'] if abs(row[0]-x) < .1)
            centre = -point.z/u.z
            centre_v = section_uv(source, 0, crown)[1]
            path = [[outer, source['path'][-1][1]-20], [outer, base],
                    [outer+(centre-outer)*.14, base+(centre_v-base)*.55],
                    [outer+(centre-outer)*.42, centre_v-15], [centre+20, centre_v], [centre, centre_v]]
            result.append({**source, 'path': path})
        return result
    if kind == 'shelf':
        rear = built[part['header']+':centre']
        bulkhead = built[part['bulkhead']+':centre']
        front = vector(bulkhead['rearTop'])
        down = vector(bulkhead['up'])*-part['frontReturn']
        result = []
        for frame, station in zip(rear['frames'], rear['stations']):
            rotation = App.Rotation(*frame['rotation'])
            u, v = -rotation.multVec(App.Vector(1, 0, 0)), -rotation.multVec(App.Vector(0, 1, 0))
            section = {'point': frame['point'], 'u': list(u), 'v': list(v)}
            first, second = section_xy(section, front.x+down.x, front.y+down.y), section_xy(section, front.x, front.y)
            result.append({**section, 'path': [first, second,
                section_xy(section, front.x-25, front.y-3), [-15, -(station[4]+station[6])]]})
        return result
    raise ValueError('Unknown sheet assembly: '+kind)


def sheet_body(doc, group, part, evidence, built):
    sections = sheet_sections(part, built)
    if len({len(section['path']) for section in sections}) != 1:
        raise ValueError('Sheet sections must retain matching bend vertices: '+part['id'])
    origin = vector(sections[0]['point'])
    body = component_body(doc, group, part, 'left' if part['sides'][0] == 'left' else 'centre', origin, evidence)
    sketches, frames = [], []
    for i, item in enumerate(sections):
        point, u, v = (vector(item[k]) for k in ['point', 'u', 'v'])
        rotation = App.Rotation(u, v, u.cross(v), 'ZXY')
        placement = App.Placement(point-origin, rotation)
        contour = sheet_polygon(item['path'], part['wall'])
        sketches.append(constrained_polygon(body, body.Name+'_S'+str(i), contour, placement, item['path'], part['wall']))
        frames.append({'point': list(point), 'rotation': list(rotation.Q)})
    doc.recompute()
    additive_lofts(doc, body, sketches, ruled=True)
    return {'body': body, 'sketches': sketches, 'stations': [s['point'] for s in sections],
            'frames': frames, 'sectionData': sections}


def plate_body(doc, group, part, evidence):
    side = part['sides'][0]
    origin = vector(part['origin'])
    if side == 'left':
        origin.z *= -1
    body = component_body(doc, group, part, side, origin, evidence)
    if part['kind'] == 'wheel-inner':
        rotation = App.Rotation()
        sketch = semicircle_sketch(body, body.Name+'_Outline', part['radius'], App.Placement(App.Vector(), rotation))
    else:
        if part['plane'] == 'front':
            u, v = App.Vector(0, 0, 1), App.Vector(0, 1, 0)
        elif part['plane'] == 'raked':
            u, v = App.Vector(0, 0, 1), normalized(vector(part['heightVector']))
        else:
            u, v = App.Vector(1, 0, 0), App.Vector(0, 1, 0)
        rotation = App.Rotation(u, v, u.cross(v), 'ZXY')
        points = part['outline']
        if part['plane'] == 'raked':
            height = vector(part['heightVector']).Length
            points = [[u, v*height] for u, v in points]
        sketch = constrained_polygon(body, body.Name+'_Outline', points, App.Placement(App.Vector(), rotation))
    doc.recompute()
    pad = body.newObject('PartDesign::Pad', body.Name+'_Sheet')
    pad.Profile, pad.Length = sketch, part['wall']
    doc.recompute(); require_solid(pad)
    if not sketch.FullyConstrained:
        raise ValueError('Under-constrained panel outline: '+sketch.Name)
    sketch.Visibility = False
    sketches = [sketch]
    if part.get('archRadius'):
        n = rotation.multVec(App.Vector(0, 0, 1))
        arch = semicircle_sketch(body, body.Name+'_WheelOpening', part['archRadius'], App.Placement(n*part['wall'], rotation))
        doc.recompute(); body.Tip = pad
        cut = body.newObject('PartDesign::Pocket', body.Name+'_WheelClearance')
        cut.Profile = arch; cut.Type = 1
        doc.recompute(); require_solid(cut)
        if not arch.FullyConstrained:
            raise ValueError('Under-constrained wheel opening')
        pad.Visibility = False; arch.Visibility = False
        sketches.append(arch)
    if part.get('opening'):
        opening = part['opening']
        w, bottom, top = opening['width']/2, opening['bottom'], opening['top']
        n = rotation.multVec(App.Vector(0, 0, 1))
        hole = constrained_polygon(body, body.Name+'_Opening', [[-w, bottom], [w, bottom], [w, top], [-w, top]],
            App.Placement(n*part['wall'], rotation))
        doc.recompute()
        body.Tip = pad
        pocket = body.newObject('PartDesign::Pocket', body.Name+'_LoadThrough')
        pocket.Profile = hole; pocket.Type = 1
        doc.recompute(); require_solid(pocket)
        edge_names = []
        for i, edge in enumerate(pocket.Shape.Edges):
            if abs(edge.Length-part['wall']) < .001:
                local = rotation.inverted().multVec(edge.CenterOfMass)
                if abs(abs(local.x)-w) < .01 and min(abs(local.y-bottom), abs(local.y-top)) < .01:
                    edge_names.append('Edge'+str(i+1))
        if len(edge_names) != 4:
            raise ValueError('Load-through opening corner selection failed')
        fillet = body.newObject('PartDesign::Fillet', body.Name+'_OpeningCorners')
        fillet.Base = (pocket, edge_names); fillet.Radius = opening['radius']
        doc.recompute(); require_solid(fillet)
        pad.Visibility = False; pocket.Visibility = False; hole.Visibility = False
        sketches.append(hole)
    result = {'body': body, 'sketches': sketches, 'stations': [list(origin)],
              'frames': [{'point': list(origin), 'rotation': list(rotation.Q)}]}
    if part.get('heightVector'):
        up = normalized(vector(part['heightVector']))
        result['up'] = list(up)
        result['rearTop'] = list(origin+vector(part['heightVector'])+rotation.multVec(App.Vector(0, 0, part['wall'])))
    return result


def wheel_house_body(doc, group, part, evidence):
    origin = vector(part['origin'])
    body = component_body(doc, group, part, 'left', origin, evidence)
    # Horizontal sketch axis follows the left wheel axis; the half revolution
    # passes over the wheel, from its rear edge to its front edge.
    rotation = App.Rotation(App.Vector(0, 0, -1), App.Vector(-1, 0, 0), App.Vector(0, 1, 0), 'ZXY')
    sketch = constrained_polygon(body, body.Name+'_Section', sheet_polygon(part['path'], part['wall']),
        App.Placement(App.Vector(), rotation), part['path'], part['wall'], offset=0)
    doc.recompute()
    revolve = body.newObject('PartDesign::Revolution', body.Name+'_Arch')
    revolve.Profile = sketch; revolve.ReferenceAxis = (sketch, ['H_Axis']); revolve.Angle = 180
    doc.recompute(); require_solid(revolve)
    if not sketch.FullyConstrained:
        raise ValueError('Under-constrained wheel housing section')
    sketch.Visibility = False
    return {'body': body, 'sketches': [sketch], 'stations': [list(origin)],
            'frames': [{'point': list(origin), 'rotation': list(rotation.Q)}]}


def resolved_part(part, definitions):
    if not part.get('anchors'):
        return part
    part = json.loads(json.dumps(part))
    for anchor in part['anchors']:
        support = definitions[anchor['part']]
        if 'station' in anchor:
            index = anchor['station']
        else:
            matches = [i for i, station in enumerate(support['stations']) if station[0] == anchor.get('x')]
            if len(matches) != 1:
                raise ValueError('Anchor must identify one support station: '+part['id'])
            index = matches[0]
        index %= len(support['stations'])
        p, rotation, inward = station_frame(support, support['stations'], index, 1)
        u, v = profile_points(*support['stations'][index][3:])[anchor['vertex']]
        point = p+rotation.multVec(App.Vector(u, v-PROFILE_OFFSET, 0))+vector(anchor.get('offset', [0, 0, 0]))
        part['stations'][anchor['target']][:3] = list(point)
    return part


def verify_interfaces(built, specs):
    results = []
    for spec in specs:
        first, second = built[spec['first']], built[spec['second']]
        if spec['type'] == 'contact':
            distance = first['body'].Shape.distToShape(second['body'].Shape)[0]
            results.append({'id': spec['id'], 'type': 'contact', 'surfaceGapMm': distance,
                'passed': distance <= spec['toleranceMm']})
            continue
        if spec['type'] == 'shared-sheet-section':
            a, b = first['sectionData'][spec['firstStation']], second['sectionData'][spec['secondStation']]
            def contour(section):
                p, u, v = (vector(section[k]) for k in ['point', 'u', 'v'])
                return [p+u*x+v*y for x, y in sheet_polygon(section['path'], spec['wall'])]
            one, two = contour(a), contour(b)
            error = max((a-b).Length for a, b in zip(one, two)) if len(one) == len(two) else float('inf')
            distance = first['body'].Shape.distToShape(second['body'].Shape)[0]
            results.append({'id': spec['id'], 'type': spec['type'], 'maxSectionErrorMm': error,
                'surfaceGapMm': distance, 'passed': max(error, distance) <= spec['toleranceMm']})
            continue
        i, j = spec['firstStation'], spec['secondStation']
        a, b = first['stations'][i], second['stations'][j]
        if spec['type'] != 'shared-section':
            raise ValueError('Unknown CAD interface type')
        pa, pb = vector(first['frames'][i]['point']), vector(second['frames'][j]['point'])
        qa, qb = App.Rotation(*first['frames'][i]['rotation']), App.Rotation(*second['frames'][j]['rotation'])
        errors = [(pa+qa.multVec(vector([u, v-PROFILE_OFFSET, 0]))
                   -pb-qb.multVec(vector([r, s-PROFILE_OFFSET, 0]))).Length
                  for (u, v), (r, s) in zip(profile_points(*a[3:]), profile_points(*b[3:]))]
        distance = first['body'].Shape.distToShape(second['body'].Shape)[0]
        overlap = first['body'].Shape.common(second['body'].Shape).Volume
        passed = max(errors) <= spec['toleranceMm'] and distance <= spec['toleranceMm'] and overlap < .01
        results.append({'id': spec['id'], 'type': spec['type'], 'maxSectionErrorMm': max(errors),
                        'surfaceGapMm': distance, 'overlapVolumeMm3': overlap, 'passed': passed})
    return results


def verify_seams(built, definition):
    """Probe mating faces along the assembly, not just their nearest points."""
    checks = []

    def record(name, points, first, second, tolerance):
        gaps = []
        for point in points:
            vertex = Part.Vertex(point)
            gaps.append(max(built[component]['body'].Shape.distToShape(vertex)[0] for component in [first, second]))
        checks.append({'id': name, 'samples': len(points), 'maximumGapMm': max(gaps),
                       'toleranceMm': tolerance, 'passed': max(gaps) <= tolerance})

    def along(points):
        return [*points, *[a+(b-a)*t for a, b in zip(points, points[1:]) for t in [.25, .5, .75]]]

    tunnel = built['e36structure:tunnel:left']
    for part in definition['parts']:
        if part.get('kind') == 'floor':
            entry = built[part['id']+':left']
            points = []
            for section in entry['sectionData']:
                p, u, v = (vector(section[k]) for k in ['point', 'u', 'v'])
                path = section['path']
                points.append(p+u*(path[0][0]+part['wall'])+v*((path[0][1]+path[1][1])/2))
            record(part['id']+'-sill-seam', along(points), part['id']+':left', part['support']+':left', .01)
        if part.get('kind') in ['floor', 'extension']:
            points = []
            for section in built[part['id']+':left']['sectionData']:
                p, u, v = (vector(section[k]) for k in ['point', 'u', 'v'])
                path = section['path']
                lap_middle = (path[-2][1]+path[-1][1]-20)/2
                points.append(p+u*(path[-1][0]-part['wall'])+v*lap_middle)
            record(part['id']+'-tunnel-seam', along(points), part['id']+':left', tunnel['body'].ComponentId, .02)
    centre_points = []
    for section in tunnel['sectionData']:
        p, u, v = (vector(section[k]) for k in ['point', 'u', 'v'])
        a, b = sheet_polygon(section['path'], 1.2)[5:7]
        centre_points.append(p+u*((a[0]+b[0])/2)+v*((a[1]+b[1])/2))
    record('tunnel-centre-seam', centre_points, 'e36structure:tunnel:left', 'e36structure:tunnel:right', .001)
    points = [App.Vector(-1350+371.2*math.cos(math.radians(a)),313.5+371.2*math.sin(math.radians(a)),-739)
              for a in [35, 55, 75, 90, 105, 125, 145]]
    record('rear-wheel-arch-seam', points, 'e36structure:rear-quarter-inner:left', 'e36structure:wheel-house:left', .001)
    points = [App.Vector(-1350+350*math.cos(math.radians(a)),313.5+350*math.sin(math.radians(a)),-580)
              for a in [30, 60, 90, 120, 150]]
    record('rear-wheel-inner-seam', points, 'e36structure:wheel-house-inner:left', 'e36structure:wheel-house:left', .001)
    points = []
    for section in built['e36structure:parcel-shelf:centre']['sectionData'][1:-1]:
        p, u, v = (vector(section[k]) for k in ['point', 'u', 'v'])
        first, second = section['path'][:2]
        points.append(p+u*((first[0]+second[0])/2)+v*((first[1]+second[1])/2))
    record('shelf-bulkhead-return', points, 'e36structure:parcel-shelf:centre', 'e36structure:rear-bulkhead:centre', .001)
    return checks


def verify_wheel_clearance(built):
    checks = []
    # Match the current reference's tyre envelope. These are clearance checks
    # against that representation, not suspension travel or OEM tolerances.
    for side in [-1, 1]:
        wheel = Part.makeCylinder(313.5, 205, App.Vector(-1350, 313.5, side*710.5-102.5), App.Vector(0, 0, 1))
        for entry in built.values():
            shape = entry['body'].Shape
            if not shape.BoundBox.intersect(wheel.BoundBox):
                continue
            overlap = shape.common(wheel).Volume
            checks.append({'component': entry['body'].ComponentId, 'wheel': 'left' if side < 0 else 'right',
                           'overlapVolumeMm3': overlap, 'passed': overlap < .01})
    return checks


def build(definition, output_path=None):
    output = Path(output_path) if output_path is not None else ROOT/definition['document']
    if 'work' not in output.relative_to(ROOT).parts or 'public' in output.parts:
        raise ValueError('CAD source must remain in the local work tree')
    output.parent.mkdir(parents=True, exist_ok=True)
    doc = App.newDocument('E36_Body_Structure')
    doc.Label = 'E36 325is coupe · body structure'
    provenance = doc.addObject('App::DocumentObjectGroup', 'SourceDefinition')
    provenance.Label = 'Source definition'
    for prop, path in [('DefinitionSha256', DEFINITION), ('GeneratorSha256', Path(__file__)),
                       ('ProfilesSha256', ROOT/'tools/digital-twin/freecad_profiles.py')]:
        provenance.addProperty('App::PropertyString', prop, 'Provenance')
        setattr(provenance, prop, hashlib.sha256(path.read_bytes()).hexdigest())
    group = doc.addObject('App::DocumentObjectGroup', 'CabinPerimeter')
    group.Label = 'Coupe body structure'
    built = {}
    definitions = {part['id']: part for part in definition['parts']}
    for raw_part in definition['parts']:
        part = resolved_part(raw_part, definitions)
        for side_name in part['sides']:
            if side_name == 'right':
                source = built[part['id']+':left']
                body, sketches, stations, frames = mirrored_body(doc, group, part, source, definition['evidence'])
                entry = {'body': body, 'sketches': sketches, 'stations': stations, 'frames': frames}
                if 'sectionData' in source:
                    entry['sectionData'] = json.loads(json.dumps(source['sectionData']))
                    for section in entry['sectionData']:
                        for key in ['point', 'u', 'v']:
                            section[key][2] *= -1
            elif part.get('kind') in ['floor', 'extension', 'tunnel', 'shelf']:
                entry = sheet_body(doc, group, part, definition['evidence'], built)
            elif part.get('kind') in ['plate', 'wheel-inner']:
                entry = plate_body(doc, group, part, definition['evidence'])
            elif part.get('kind') == 'wheel-house':
                entry = wheel_house_body(doc, group, part, definition['evidence'])
            else:
                body, sketches, stations, frames = source_body(doc, group, part, side_name, definition['evidence'])
                entry = {'body': body, 'sketches': sketches, 'stations': stations, 'frames': frames}
            body = entry['body']
            if body.ComponentId in built:
                raise ValueError('Duplicate physical component identity: '+body.ComponentId)
            built[body.ComponentId] = entry
            if App.GuiUp:
                for obj in [body, body.Tip] if hasattr(body, 'Tip') else [body]:
                    obj.ViewObject.ShapeColor = tuple(part['color'])
                    obj.ViewObject.LineColor = (.20, .23, .25)
            print('Built '+body.Label, flush=True)
    doc.recompute()
    if output_path is not None:
        doc.saveAs(str(output))
    interfaces = verify_interfaces(built, definition['interfaces'])
    seams = verify_seams(built, definition)
    clearance = verify_wheel_clearance(built)
    failed = [row for row in [*interfaces, *seams, *clearance] if not row['passed']]
    if failed:
        output.with_suffix('.fit.json').write_text(json.dumps({'interfaces': interfaces, 'seams': seams, 'wheelClearance': clearance}, indent=2)+'\n')
        raise ValueError('Structural fit checks failed: '+json.dumps(failed))
    neighbors = {key: set() for key in built}
    for spec in definition['interfaces']:
        neighbors[spec['first']].add(spec['second']); neighbors[spec['second']].add(spec['first'])
    reached, pending = set(), [next(iter(built))]
    while pending:
        key = pending.pop()
        if key not in reached:
            reached.add(key); pending.extend(neighbors[key]-reached)
    if reached != set(built):
        raise ValueError('Components outside the structural contact graph: '+repr(sorted(set(built)-reached)))
    mirror_checks = []
    for part in definition['parts']:
        if part['sides'] != ['left', 'right']:
            continue
        left, right = (built[part['id']+':'+side]['body'].Shape for side in part['sides'])
        a, b = left.BoundBox, right.BoundBox
        error = max(abs(a.XMin-b.XMin), abs(a.XMax-b.XMax), abs(a.YMin-b.YMin), abs(a.YMax-b.YMax),
                    abs(a.ZMin+b.ZMax), abs(a.ZMax+b.ZMin))
        passed = error < .001 and abs(left.Volume-right.Volume) < .01
        mirror_checks.append({'id': part['id'], 'boundsErrorMm': error, 'passed': passed})
        if not passed:
            raise ValueError('Mirrored source parts differ: '+part['id']+' '+json.dumps({
                'boundsErrorMm': error, 'volumeDifferenceMm3': abs(left.Volume-right.Volume)}))
    # Change a driving dimension and recompute the real feature tree, then restore.
    sample = next(iter(built.values()))
    sketch = sample['sketches'][1]
    original, original_volume = sketch.Width.Value, sample['body'].Shape.Volume
    sketch.Width = original+1
    doc.recompute()
    changed = sample['body'].Shape.isValid() and abs(sample['body'].Shape.Volume-original_volume) > .01
    sketch.Width = original
    doc.recompute()
    if not changed or abs(sample['body'].Shape.Volume-original_volume) > .01:
        raise ValueError('Native dimension edit did not update and restore the part')
    sheet = built['e36structure:front-floor:left']
    profile = sheet['sketches'][1]
    wall, volume = profile.WallThickness.Value, sheet['body'].Shape.Volume
    profile.WallThickness = wall+.1
    doc.recompute()
    thickness_changed = sheet['body'].Shape.isValid() and abs(sheet['body'].Shape.Volume-volume) > .01
    profile.WallThickness = wall
    doc.recompute()
    if not thickness_changed or abs(sheet['body'].Shape.Volume-volume) > .01:
        raise ValueError('Sheet thickness edit did not update and restore the part')
    group.Visibility = True
    for entry in built.values():
        entry['body'].Visibility = True
        if hasattr(entry['body'], 'Tip'):
            entry['body'].Tip.Visibility = True
    if App.GuiUp:
        import FreeCADGui as Gui
        back = normalized(App.Vector(1, .8, 1.2))
        right = normalized(App.Vector(0, 1, 0).cross(back))
        rotation = App.Rotation(right, back.cross(right), back, 'ZXY')
        position = App.Vector(-450, 800, 0)+back*5000
        view = Gui.activeDocument().activeView()
        view.setCamera('#Inventor V2.1 ascii\nOrthographicCamera { position '+
            ' '.join(str(v) for v in position)+' orientation '+
            ' '.join(str(v) for v in rotation.Axis)+' '+str(rotation.Angle)+
            ' nearDistance 1 farDistance 20000 focalDistance 5000 height 2100 }')
        Gui.updateGui()
    doc.saveAs(str(output))
    rows = []
    # A single tessellated inspection file retains per-part names and placements.
    # It is deliberately separate from the current browser vehicle assets.
    for component_id, entry in built.items():
        shape, body = entry['body'].Shape, entry['body']
        mesh = MeshPart.meshFromShape(Shape=shape, LinearDeflection=.6, AngularDeflection=.18, Relative=False)
        points, faces = mesh.Topology
        bounds = shape.BoundBox
        origin = vector(entry['stations'][0][:3])
        rows.append({'id': component_id, 'object': body.Name, 'name': body.Label,
            'partNumber': body.PartNumber or None, 'nativeFeature': body.Tip.TypeId if hasattr(body, 'Tip') else body.TypeId,
            'sourceObject': body.Source.Name if hasattr(body, 'Source') else body.Name,
            'fullyConstrainedSections': len(entry['sketches']), 'validSingleSolid': True,
            'installedOriginMm': entry['stations'][0][:3], 'volumeMm3': shape.Volume,
            'installedBoundsMm': {'min': [bounds.XMin, bounds.YMin, bounds.ZMin], 'max': [bounds.XMax, bounds.YMax, bounds.ZMax]},
            'inspectionMesh': {'coordinateScope': 'component-local',
                'verticesMm': [list(point-origin) for point in points], 'faces': faces},
            'shapeBasis': body.ShapeBasis, 'runtimeReplacementApproved': False})
    receipt = {'schemaVersion': 1, 'reference': definition['reference'], 'units': 'mm',
        'definitionSha256': hashlib.sha256(DEFINITION.read_bytes()).hexdigest(),
        'generatorSha256': provenance.GeneratorSha256, 'profilesSha256': provenance.ProfilesSha256,
        'documentSha256': hashlib.sha256(output.read_bytes()).hexdigest(), 'document': str(output.relative_to(ROOT)),
        'parts': rows, 'interfaces': interfaces, 'seams': seams, 'wheelClearance': clearance,
        'mirrors': mirror_checks, 'dimensionEditChecked': changed,
        'sheetThicknessEditChecked': thickness_changed,
        'connectedParts': len(reached),
        'evidence': definition['evidence'], 'runtimeReplacementApproved': False}
    receipt_path = output.with_suffix('.json')
    receipt_path.write_text(json.dumps(receipt, separators=(',', ':'))+'\n')
    if output.stat().st_size+receipt_path.stat().st_size > 64*1024*1024:
        raise ValueError('CAD assembly exceeds the per-run output budget')
    print(json.dumps({'document': str(output), 'parts': len(rows), 'fullyConstrainedSections': len({s.Name for entry in built.values() for s in entry['sketches']}),
        'sharedInterfaces': len(interfaces), 'dimensionEditChecked': changed,
        'sourceAndInspectionBytes': output.stat().st_size+receipt_path.stat().st_size}))
    if not App.GuiUp:
        App.closeDocument(doc.Name)
    return doc


definition = json.loads(DEFINITION.read_text())
if definition['units'] != 'mm':
    raise ValueError('CAD section dimensions must use millimetres')
if __name__ == '__main__' or (len(sys.argv) > 1 and Path(sys.argv[1]).resolve() == Path(__file__).resolve()):
    build(definition)

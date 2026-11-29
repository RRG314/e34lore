"""Author the E36 coupe cabin perimeter as editable, part-local FreeCAD bodies.

Run with FreeCAD's Python interpreter. Outputs remain in work/e36/cad.
Section dimensions describe reference geometry, not OEM manufacturing drawings.
"""
import hashlib
import json
import sys
from pathlib import Path

import FreeCAD as App
import MeshPart
import Part
import Sketcher

ROOT = Path(__file__).resolve().parents[2]
DEFINITION = ROOT/'data/digital-twin/e36-325i-structure.json'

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
    if key and part.get(key):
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
    name = part['object']+side_name.title()
    body = doc.addObject('PartDesign::Body', name)
    body.Label = part['name']+' · '+side_name
    group.addObject(body)
    body.Placement = App.Placement(origin, App.Rotation())
    body.addProperty('App::PropertyString', 'ComponentId', 'Identity').ComponentId = part['id']+':'+side_name
    body.addProperty('App::PropertyString', 'PartNumber', 'Identity').PartNumber = part['catalog'].get(side_name, '')
    body.addProperty('App::PropertyString', 'CatalogReference', 'Evidence').CatalogReference = json.dumps(part['catalog'])
    body.addProperty('App::PropertyString', 'ShapeBasis', 'Evidence').ShapeBasis = 'Photo-matched; section dimensions require measurement'
    body.addProperty('App::PropertyStringList', 'EvidenceSources', 'Evidence').EvidenceSources = evidence['sources']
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
        loft.Ruled = False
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
    mirror.addProperty('App::PropertyString', 'ComponentId', 'Identity').ComponentId = part['id']+':right'
    mirror.addProperty('App::PropertyString', 'PartNumber', 'Identity').PartNumber = part['catalog'].get('right', '')
    mirror.addProperty('App::PropertyString', 'CatalogReference', 'Evidence').CatalogReference = json.dumps(part['catalog'])
    mirror.addProperty('App::PropertyString', 'ShapeBasis', 'Evidence').ShapeBasis = source['body'].ShapeBasis
    mirror.addProperty('App::PropertyStringList', 'EvidenceSources', 'Evidence').EvidenceSources = evidence['sources']
    doc.recompute()
    if not mirror.Shape.isValid() or len(mirror.Shape.Solids) != 1:
        raise ValueError('Invalid mirrored component: '+mirror.Name)
    source['body'].Visibility = True
    mirror.Visibility = True
    if App.GuiUp:
        mirror.ViewObject.ShapeColor = tuple(part['color'])
        mirror.ViewObject.LineColor = (.20, .23, .25)
        mirror.ViewObject.DisplayMode = 'Flat Lines'
    stations = [row.copy() for row in part['stations']]
    frames = []
    for index in range(len(stations)):
        point, rotation, _ = station_frame(part, stations, index, 1)
        frames.append({'point': list(point), 'rotation': list(rotation.Q)})
    return mirror, source['sketches'], stations, frames


def verify_interfaces(built, specs):
    results = []
    for spec in specs:
        first, second = built[spec['first']], built[spec['second']]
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
        if not passed:
            raise ValueError('Shared section does not fit: '+json.dumps(results[-1]))
    return results


def build(definition):
    output = ROOT/definition['document']
    if 'work' not in output.relative_to(ROOT).parts or 'public' in output.parts:
        raise ValueError('CAD source must remain in the local work tree')
    output.parent.mkdir(parents=True, exist_ok=True)
    doc = App.newDocument('E36_Cabin_Perimeter')
    group = doc.addObject('App::DocumentObjectGroup', 'CabinPerimeter')
    group.Label = 'Coupe cabin perimeter'
    built = {}
    for part in definition['parts']:
        for side_name in part['sides']:
            if side_name == 'right':
                body, sketches, stations, frames = mirrored_body(doc, group, part, built[part['id']+':left'], definition['evidence'])
            else:
                body, sketches, stations, frames = source_body(doc, group, part, side_name, definition['evidence'])
            if body.ComponentId in built:
                raise ValueError('Duplicate physical component identity: '+body.ComponentId)
            built[body.ComponentId] = {'body': body, 'sketches': sketches, 'stations': stations, 'frames': frames}
            print('Built '+body.Label, flush=True)
    doc.recompute()
    interfaces = verify_interfaces(built, definition['interfaces'])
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
        'documentSha256': hashlib.sha256(output.read_bytes()).hexdigest(), 'document': definition['document'],
        'parts': rows, 'interfaces': interfaces, 'mirrors': mirror_checks, 'dimensionEditChecked': changed,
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

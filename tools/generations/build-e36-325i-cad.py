"""Build the E36 dimension datums and first component master with FreeCADCmd.

Usage: freecadcmd build-e36-325i-cad.py --pass --output work/e36/cad
CAD coordinates use millimetres. Export conversion to runtime metres happens once.
"""
import argparse
import hashlib
import json
import math
import sys
from pathlib import Path

import FreeCAD as App
import MeshPart
import Part

ROOT = Path(__file__).resolve().parents[2]


def annulus(outer, inner, height, at=0):
    origin = App.Vector(0, 0, at)
    return Part.makeCylinder(outer, height, origin).cut(Part.makeCylinder(inner, height, origin))


def front_disc(spec):
    """Two friction plates, open vents and a revolved bell; no visual texture substitute."""
    visual = spec['visual']
    radius, thick = spec['diameter']['value']/2, spec['thickness']['value']
    inner, plate = visual['frictionInnerRadius'], visual['frictionPlateThickness']
    lower = annulus(radius, inner, plate)
    upper = annulus(radius, inner, plate, thick-plate)
    gap = thick-plate*2
    vanes = []
    for i in range(visual['vaneCount']):
        vane = Part.makeBox(radius-inner-1, visual['vaneWidth'], gap,
                            App.Vector(inner, -visual['vaneWidth']/2, plate))
        vane.rotate(App.Vector(), App.Vector(0, 0, 1), i*360/visual['vaneCount'])
        vanes.append(vane)
    profile = [App.Vector(r, 0, z) for r, z in visual['hatWallProfile']]
    wire = Part.makePolygon(profile+[profile[0]])
    bell = Part.Face(wire).revolve(App.Vector(), App.Vector(0, 0, 1))
    disc = lower.multiFuse([upper, bell, *vanes]).removeSplitter()
    holes = []
    for i in range(spec['holeCount']['value']):
        angle = i*2*math.pi/spec['holeCount']['value']
        holes.append(Part.makeCylinder(visual['holeDiameter']/2, spec['height']['value']+2,
            App.Vector(visual['holePitchDiameter']/2*math.cos(angle),
                       visual['holePitchDiameter']/2*math.sin(angle), -1)))
    angle = math.pi/spec['holeCount']['value']
    holes.append(Part.makeCylinder(visual['retainingHoleDiameter']/2, spec['height']['value']+2,
        App.Vector(visual['retainingHoleRadius']*math.cos(angle),
                   visual['retainingHoleRadius']*math.sin(angle), -1)))
    disc = disc.cut(Part.makeCompound(holes)).removeSplitter()
    bounds = disc.BoundBox
    expected = (spec['diameter']['value'], spec['diameter']['value'], spec['height']['value'])
    if not disc.isValid() or len(disc.Solids) != 1 or any(abs(a-b) > .001 for a, b in
            zip((bounds.XLength, bounds.YLength, bounds.ZLength), expected)):
        raise ValueError('Disc solid or published envelope failed validation')
    return disc


def feature(doc, group, name, label, shape):
    obj = doc.addObject('Part::Feature', name)
    obj.Label, obj.Shape = label, shape
    group.addObject(obj)
    return obj


def build(output):
    if 'public' in output.resolve().parts:
        raise ValueError('CAD masters must remain outside deployed assets')
    output.mkdir(parents=True, exist_ok=True)
    source = ROOT/'data/digital-twin/e36-325i-dimensions.json'
    data = json.loads(source.read_text())
    if data['units'] != 'mm':
        raise ValueError('CAD dimensions must use millimetres')
    doc = App.newDocument('E36_325i_Coupe')
    datums = doc.addObject('App::DocumentObjectGroup', 'Dimensions')
    datums.Label = 'Published coupe datums'
    envelope = data['envelope']
    wb, width, height = (envelope[k]['value'] for k in ['wheelbase', 'width', 'height'])
    front_axle, rear_axle = wb/2, -wb/2
    front = front_axle+envelope['frontOverhang']['value']
    rear = rear_axle-envelope['rearOverhang']['value']
    # Wire datums, rather than solid proxy panels: they cannot be mistaken for a completed body.
    corners = [App.Vector(x, y, z) for x in [rear, front] for y in [0, height] for z in [-width/2, width/2]]
    edges = [Part.makeLine(a, b) for i, a in enumerate(corners) for b in corners[i+1:]
             if sum(abs(a[k]-b[k]) > .001 for k in range(3)) == 1]
    feature(doc, datums, 'BodyEnvelope', 'Nominal coupe envelope', Part.makeCompound(edges))
    for name, x, track in [('FrontAxle', front_axle, envelope['frontTrack']['value']),
                            ('RearAxle', rear_axle, envelope['rearTrack']['value'])]:
        obj = feature(doc, datums, name, name.replace('Axle', ' track · ground projection'),
                      Part.makeLine(App.Vector(x, 0, -track/2), App.Vector(x, 0, track/2)))
        obj.addProperty('App::PropertyLength', 'PublishedTrack', 'Dimensions').PublishedTrack = track
        obj.addProperty('App::PropertyString', 'DatumScope', 'Dimensions').DatumScope = 'Axle X plane and track projected onto the ground; no suspension hardpoint height is inferred.'
    assembly = doc.addObject('App::DocumentObjectGroup', 'FrontBrakes')
    assembly.Label = 'Front brakes · component masters'
    spec = data['frontDisc']
    rotor = feature(doc, assembly, 'FrontDisc', 'Ventilated disc · BMW '+spec['partNumber'], front_disc(spec))
    rotor.addProperty('App::PropertyString', 'PartNumber', 'Catalog').PartNumber = spec['partNumber']
    rotor.addProperty('App::PropertyString', 'Evidence', 'Catalog').Evidence = json.dumps(spec, separators=(',', ':'))
    rotor.addProperty('App::PropertyString', 'CoordinateScope', 'Catalog').CoordinateScope = 'Component-local; not installed mounting coordinates'
    for field in ['diameter', 'thickness', 'height', 'centringDiameter']:
        name = field[0].upper()+field[1:]
        rotor.addProperty('App::PropertyLength', name, 'Published dimensions')
        setattr(rotor, name, spec[field]['value'])
    doc.recompute()
    doc.saveAs(str(output/'e36-325i.FCStd'))
    Part.export([rotor], str(output/'front-disc.step'))
    mesh = MeshPart.meshFromShape(Shape=rotor.Shape, LinearDeflection=.12,
                                  AngularDeflection=.12, Relative=False)
    mesh.write(str(output/'front-disc.stl'))
    receipt = {
        'schemaVersion': 1, 'reference': data['id'], 'units': 'mm',
        'definitionSha256': hashlib.sha256(source.read_bytes()).hexdigest(),
        'vehicleDatums': {'origin': data['coordinateSystem']['origin'],
            'frontAxleX': front_axle, 'rearAxleX': rear_axle,
            'bodyMinX': rear, 'bodyMaxX': front},
        'component': {'id': 'e36:front-brake-disc', 'partNumber': spec['partNumber'],
            'file': 'front-disc.stl', 'sha256': hashlib.sha256((output/'front-disc.stl').read_bytes()).hexdigest(),
            'triangles': mesh.CountFacets, 'coordinateScope': 'component-local',
            'publishedBounds': [spec['diameter']['value'], spec['diameter']['value'], spec['height']['value']],
            'publishedDimensions': ['diameter', 'thickness', 'height', 'centringDiameter', 'holeCount'],
            'referenceShaped': list(spec['visual']), 'sourceIds': list(data['sources'])},
        'installedTransforms': None,
    }
    (output/'components.json').write_text(json.dumps(receipt, indent=2)+'\n')
    App.closeDocument(doc.Name)
    print(json.dumps({'output': str(output), 'triangles': mesh.CountFacets, 'solid': 'valid'}))


if __name__ == '__main__' or (len(sys.argv) > 1 and Path(sys.argv[1]).resolve() == Path(__file__).resolve()):
    # FreeCADCmd imports .py entries instead of assigning __name__='__main__'.
    marker = '--pass' if '--pass' in sys.argv else '--'
    arguments = sys.argv[sys.argv.index(marker)+1:] if marker in sys.argv else []
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, required=True)
    build(parser.parse_args(arguments).output)

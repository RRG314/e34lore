"""Inspect native FreeCAD masters without exporting or publishing replacement geometry.

freecadcmd tools/digital-twin/audit_cad_masters.py

With a FreeCAD-compatible Python interpreter, custom inputs can follow --.
"""
import argparse
import hashlib
import json
import sys
from pathlib import Path

import FreeCAD as App

ROOT = Path(__file__).resolve().parents[2]
NATIVE_FEATURES = ('Sketcher::', 'PartDesign::', 'Part::Loft', 'Part::Sweep',
                   'Part::Revolution', 'Part::Extrusion', 'Part::Fillet', 'Part::Mirroring')


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def history(obj):
    pending, seen, features = [obj], set(), []
    while pending:
        current = pending.pop()
        if current.Name in seen:
            continue
        seen.add(current.Name)
        if current.TypeId.startswith(NATIVE_FEATURES) and current.TypeId != 'PartDesign::Body':
            features.append({'name': current.Name, 'type': current.TypeId})
        if current.TypeId == 'PartDesign::Body':
            if current.Tip is not None:
                pending.append(current.Tip)
        else:
            pending.extend(current.OutList)
    return features


def inspect_master(entry):
    path = ROOT/entry['document']
    result = {'id': entry['id'], 'document': entry['document'], 'object': entry['object'],
              'runtimeIds': entry['runtimeIds'], 'sourceExists': path.is_file(),
              'geometryValid': False, 'editableFeatureHistory': False, 'readyForReplacement': False}
    if not path.is_file():
        result['gaps'] = ['CAD master missing']
        return result
    doc = App.openDocument(str(path))
    try:
        result['documentSha256'] = sha(path)
        provenance = doc.getObject('SourceDefinition')
        if entry.get('definition'):
            result['definitionSha256'] = sha(ROOT/entry['definition'])
            result['generatorSha256'] = sha(ROOT/entry['generator'])
        result['sourceCurrent'] = not entry.get('definition') or bool(provenance and
            getattr(provenance, 'DefinitionSha256', '') == result['definitionSha256'] and
            getattr(provenance, 'GeneratorSha256', '') == result['generatorSha256'])
        obj = doc.getObject(entry['object'])
        if obj is None or not hasattr(obj, 'Shape') or obj.Shape.isNull():
            result['gaps'] = ['Named component has no source shape']
            return result
        shape = obj.Shape
        result['type'] = obj.TypeId
        result['geometryValid'] = bool(shape.isValid())
        result['solidCount'] = len(shape.Solids)
        result['boundsMm'] = [shape.BoundBox.XLength, shape.BoundBox.YLength, shape.BoundBox.ZLength]
        result['nativeFeatures'] = history(obj)
        result['editableFeatureHistory'] = bool(result['nativeFeatures'])
        tolerance = entry['dimensionToleranceMm']
        published = 'publishedBoundsMm' in entry
        result['dimensionBasis'] = 'published-envelope' if published else 'photo-matched-authoring-envelope'
        envelope = entry['publishedBoundsMm'] if published else entry['authoredBoundsMm']
        result['envelopeMatches'] = all(abs(a-b) <= tolerance for a, b in zip(result['boundsMm'], envelope))
        if published:
            result['publishedEnvelopeMatches'] = result['envelopeMatches']
        result['gaps'] = []
        if not result['geometryValid'] or result['solidCount'] != 1:
            result['gaps'].append('Invalid or non-single-solid source component')
        if not result['envelopeMatches']:
            result['gaps'].append('Source shape differs from the declared dimensional envelope')
        if not result['sourceCurrent']:
            result['gaps'].append('Native source needs rebuilding from its current definition')
        if not result['editableFeatureHistory']:
            result['gaps'].append('Static B-rep: native editable feature history is missing')
        result['gaps'].append('Shape, installed interfaces and motion require recorded visual review')
        return result
    finally:
        App.closeDocument(doc.Name)


def inspect_datums(path, dimensions):
    if not path.is_file():
        return {'sourceExists': False, 'axles': [], 'envelopeMatches': False}
    doc = App.openDocument(str(path))
    try:
        envelope = dimensions['envelope']
        expected = {'FrontAxle': envelope['wheelbase']['value']/2,
                    'RearAxle': -envelope['wheelbase']['value']/2}
        result = {'sourceExists': True, 'axles': []}
        for name, x in expected.items():
            datum = doc.getObject(name)
            actual = datum.Shape.CenterOfMass.x if datum is not None else None
            result['axles'].append({'id': name, 'expectedXmm': x,
                'actualXmm': actual, 'matches': actual is not None and abs(actual-x) < .001})
        bounds = doc.getObject('BodyEnvelope').Shape.BoundBox
        result['envelopeMm'] = {'min': [bounds.XMin, bounds.YMin, bounds.ZMin],
                               'max': [bounds.XMax, bounds.YMax, bounds.ZMax]}
        expected_min = -envelope['wheelbase']['value']/2-envelope['rearOverhang']['value']
        expected_max = envelope['wheelbase']['value']/2+envelope['frontOverhang']['value']
        result['envelopeMatches'] = all(abs(actual-expected) < .001 for actual, expected in
            [(bounds.XMin, expected_min), (bounds.XMax, expected_max),
             (bounds.YMin, 0), (bounds.YMax, envelope['height']['value']),
             (bounds.ZMin, -envelope['width']['value']/2), (bounds.ZMax, envelope['width']['value']/2)])
        return result
    finally:
        App.closeDocument(doc.Name)


def inspect_assembly(entry):
    definition = json.loads((ROOT/entry['definition']).read_text())
    path = ROOT/entry['document']
    result = {'id': entry['id'], 'document': entry['document'], 'sourceExists': path.is_file(),
              'parts': [], 'runtimeReplacementApproved': False}
    if not path.is_file():
        return result
    doc = App.openDocument(str(path))
    try:
        result['documentSha256'] = sha(path)
        result['definitionSha256'] = sha(ROOT/entry['definition'])
        provenance = doc.getObject('SourceDefinition')
        result['definitionCurrent'] = bool(provenance and
            getattr(provenance, 'DefinitionSha256', '') == result['definitionSha256'] and
            getattr(provenance, 'GeneratorSha256', '') == sha(ROOT/entry['generator']) and
            getattr(provenance, 'ProfilesSha256', '') == sha(ROOT/'tools/digital-twin/freecad_profiles.py'))
        for part in definition['parts']:
            for side in part['sides']:
                obj = doc.getObject(part['object']+side.title())
                row = {'id': part['id']+':'+side, 'object': part['object']+side.title(),
                       'geometryValid': False, 'editableFeatureHistory': False}
                if obj is not None and hasattr(obj, 'Shape') and not obj.Shape.isNull():
                    features = history(obj)
                    driven = any(f['type'].startswith('Sketcher::') for f in features) and any(
                        f['type'].startswith(('PartDesign::', 'Part::Loft', 'Part::Sweep', 'Part::Revolution', 'Part::Extrusion'))
                        for f in features)
                    row.update({'geometryValid': bool(obj.Shape.isValid() and len(obj.Shape.Solids) == 1),
                                'editableFeatureHistory': driven,
                                'nativeFeatures': features, 'partNumber': obj.PartNumber or None,
                                'shapeBasis': obj.ShapeBasis})
                result['parts'].append(row)
        result['evidence'] = definition['evidence']
        return result
    finally:
        App.closeDocument(doc.Name)


def run():
    marker = '--pass' if '--pass' in sys.argv else '--'
    args = sys.argv[sys.argv.index(marker)+1:] if marker in sys.argv else []
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--definition', type=Path, default=ROOT/'data/digital-twin/e36-325i-authoring.json')
    parser.add_argument('--output', type=Path, default=ROOT/'work/e36/authoring/cad-audit.json')
    options = parser.parse_args(args)
    definition = json.loads(options.definition.read_text())
    if definition['coordinateContract']['cadUnits'] != 'mm':
        raise ValueError('Native CAD source dimensions must be recorded in millimetres')
    dimensions = json.loads((ROOT/definition['dimensions']).read_text())
    rows = [inspect_master(entry) for entry in definition['masters']]
    assemblies = [inspect_assembly(entry) for entry in definition.get('sourceAssemblies', [])]
    datums = inspect_datums(ROOT/definition['datumDocument'], dimensions)
    receipt = {'schemaVersion': 1, 'reference': definition['reference'],
        'definitionSha256': sha(options.definition), 'units': 'mm', 'masters': rows,
        'datums': datums, 'sourceAssemblies': assemblies,
        'scope': 'Native source inspection. File, topology and envelope checks do not certify shape or fit.'}
    options.output.parent.mkdir(parents=True, exist_ok=True)
    options.output.write_text(json.dumps(receipt, indent=2)+'\n')
    print(json.dumps({'masters': len(rows), 'validShapes': sum(row['geometryValid'] for row in rows),
        'editableHistories': sum(row['editableFeatureHistory'] for row in rows),
        'sourceAssemblyParts': sum(len(a['parts']) for a in assemblies),
        'editableSourceParts': sum(p['editableFeatureHistory'] for a in assemblies for p in a['parts']),
        'replacementReady': sum(row['readyForReplacement'] for row in rows)}))


if __name__ == '__main__' or (len(sys.argv) > 1 and Path(sys.argv[1]).resolve() == Path(__file__).resolve()):
    run()

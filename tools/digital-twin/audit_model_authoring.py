"""Inventory a complete model and its source catalog against a CAD authoring definition.

Generated reports stay outside the source and deployed asset trees. A selectable mesh,
catalog number, valid solid or passing unit test does not establish visual accuracy.
"""
import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def ancestor_ids(node, nodes):
    result, seen = [], {node['id']}
    parent = node.get('parentId')
    while parent:
        if parent in seen:
            raise ValueError('Cyclic component hierarchy: '+node['id'])
        if parent not in nodes:
            raise ValueError('Missing assembly parent: '+parent)
        seen.add(parent)
        result.append(parent)
        parent = nodes[parent].get('parentId')
    return result


def owner(node, nodes, assemblies):
    parents = ancestor_ids(node, nodes)
    prefix_hits, ancestor_hits = [], []
    for assembly in assemblies:
        match = assembly['match']
        for prefix in match.get('prefixes', []):
            if node['id'].startswith(prefix):
                prefix_hits.append((len(prefix), assembly['id']))
        for parent in match.get('ancestors', []):
            if parent in parents:
                ancestor_hits.append((parents.index(parent), assembly['id']))
    if prefix_hits:
        score = max(hit[0] for hit in prefix_hits)
        found = {name for length, name in prefix_hits if length == score}
    elif ancestor_hits:
        score = min(hit[0] for hit in ancestor_hits)
        found = {name for distance, name in ancestor_hits if distance == score}
    else:
        return None
    if len(found) != 1:
        raise ValueError('Ambiguous assembly ownership: '+node['id'])
    return found.pop()


def native_records(definition, receipt):
    entries, links = {}, {}
    for entry in definition['masters']:
        if entry['id'] in entries:
            raise ValueError('Duplicate CAD master identity: '+entry['id'])
        entries[entry['id']] = entry
        for node_id in entry['runtimeIds']:
            if node_id in links:
                raise ValueError('Multiple CAD masters registered for: '+node_id)
            links[node_id] = entry['id']
    inspected = {row['id']: row for row in receipt.get('masters', [])}
    result = {}
    for key, entry in entries.items():
        checked = inspected.get(key)
        path = ROOT/entry['document']
        current = bool(checked and path.is_file() and checked.get('document') == entry['document']
            and checked.get('object') == entry['object'] and checked.get('documentSha256') == digest(path)
            and checked.get('sourceCurrent', True))
        if current and entry.get('definition'):
            current = all((ROOT/entry[key]).is_file() and checked.get(key+'Sha256') == digest(ROOT/entry[key])
                          for key in ['definition', 'generator'])
        state = 'not-inspected'
        if current:
            state = 'editable-cad' if checked['geometryValid'] and checked['editableFeatureHistory'] else 'static-brep' if checked['geometryValid'] else 'invalid-cad'
        result[key] = {'id': key, 'document': entry['document'], 'object': entry['object'],
            'state': state, 'inspectionCurrent': current, 'replacementReady': bool(current and checked.get('readyForReplacement')),
            'gaps': checked.get('gaps', []) if current else ['Current native CAD inspection missing']}
    return result, links


def inventory(definition, model, facts, cad_receipt):
    if definition['reference'] != model['id']:
        raise ValueError('Authoring definition and model configuration differ')
    nodes = {node['id']: node for node in model['nodes']}
    if len(nodes) != len(model['nodes']):
        raise ValueError('Duplicate model node identity')
    cad, cad_links = native_records(definition, cad_receipt)
    for node_id in cad_links:
        if node_id not in nodes or not nodes[node_id].get('assetId'):
            raise ValueError('CAD master targets an absent model component: '+node_id)
    bindings = model.get('catalog', {}).get('bindings', {})
    parts = []
    for node in model['nodes']:
        if not node.get('assetId'):
            continue
        assigned = owner(node, nodes, definition['assemblies'])
        master = cad.get(cad_links.get(node['id']))
        binding = bindings.get(node['id'], {})
        asset = node['assetId']
        construction = ('native-cad-derived' if master else 'licensed-body-mesh' if asset == 'e36:exterior'
                        else 'shared-engine-mesh' if asset == 'e36:engine' else 'direct-mesh-construction')
        parts.append({'id': node['id'], 'name': node['name'], 'owner': assigned,
            'parentId': node.get('parentId'), 'assetId': asset, 'construction': construction,
            'partNumber': node.get('oem'), 'cadMaster': master['id'] if master else None,
            'cadState': master['state'] if master else 'master-missing',
            'catalogAssemblies': binding.get('assemblyIds', []),
            'catalogPositions': binding.get('positions', []),
            'manualLinks': binding.get('manual', []), 'repairGuides': binding.get('guideIds', []),
            'shapeReview': 'not-recorded', 'installedFitReview': 'not-recorded',
            'decompositionReview': 'required', 'replacementReady': False})
    represented = {part['partNumber'] for part in parts if part['partNumber']}
    catalog = []
    for page in facts:
        for row in page['parts']:
            catalog.append({'source': page['source_url'], 'category': page.get('category'),
                'assembly': page['title'], 'position': row.get('reference'),
                'number': row['number'], 'name': row['name'], 'conditions': row.get('conditions', []),
                'unselectedOptions': page.get('unselected_options'),
                'hasExplicitModelNumber': row['number'] in represented,
                'installedApplicability': 'unresolved'})
    groups = []
    for assembly in sorted(definition['assemblies'], key=lambda row: (row['stage'], row['id'])):
        rows = [part for part in parts if part['owner'] == assembly['id']]
        groups.append({**assembly, 'renderableInstances': len(rows),
            'explicitPartNumbers': len({row['partNumber'] for row in rows if row['partNumber']}),
            'cadMappedInstances': sum(row['cadMaster'] is not None for row in rows),
            'editableCadInstances': sum(row['cadState'] == 'editable-cad' for row in rows),
            'replacementReady': False})
    catalog_numbers = {row['number'] for row in catalog}
    source_assemblies = []
    for entry in definition.get('sourceAssemblies', []):
        checked = next((r for r in cad_receipt.get('sourceAssemblies', []) if r['id'] == entry['id']), None)
        path, source = ROOT/entry['document'], ROOT/entry['definition']
        current = bool(checked and path.is_file() and source.is_file()
            and checked.get('definitionCurrent')
            and checked.get('documentSha256') == digest(path)
            and checked.get('definitionSha256') == digest(source))
        source_assemblies.append({**entry, 'inspectionCurrent': current,
            'parts': checked['parts'] if current else [], 'runtimeReplacementApproved': False})
    summary = {'renderableInstances': len(parts), 'cadMasterDefinitions': len(cad),
        'cadMappedInstances': sum(row['cadMaster'] is not None for row in parts),
        'editableCadMasters': sum(row['state'] == 'editable-cad' for row in cad.values()),
        'replacementReadyMasters': sum(row['replacementReady'] for row in cad.values()),
        'modelInstancesWithExplicitNumbers': sum(bool(row['partNumber']) for row in parts),
        'modelUniqueExplicitNumbers': len(represented), 'catalogAssemblies': len(facts),
        'catalogPositions': len(catalog), 'catalogUniqueNumbers': len(catalog_numbers),
        'catalogNumbersWithExplicitModelNumber': len(catalog_numbers & represented),
        'unassignedModelInstances': sum(row['owner'] is None for row in parts),
        'editableSourceAssemblyParts': sum(p['editableFeatureHistory'] for a in source_assemblies for p in a['parts']),
        'construction': dict(Counter(row['construction'] for row in parts))}
    return {'schemaVersion': 1, 'reference': model['id'], 'revision': model['revision'],
        'summary': summary, 'assemblies': groups, 'masters': list(cad.values()), 'sourceAssemblies': source_assemblies,
        'parts': parts, 'catalog': catalog, 'stages': definition['stages'],
        'electrical': {**definition['electrical'], 'reviewState': 'harness and conductor audit required'},
        'limits': ['Renderable instances are not a count of accurately reconstructed physical parts.',
            'Catalog numbers include alternatives and restrictions; they are not the installed bill of materials.',
            'A matching part number does not prove geometric accuracy or fitment.',
            'Static B-reps do not count as editable CAD feature histories.',
            'Visual and installed-fit acceptance require explicit evidence, independent of numeric checks.']}


def report(data):
    s = data['summary']
    lines = ['# E36 325is whole-vehicle reconstruction plan', '',
        'Configuration: 1995 US coupe, M50TU, manual transmission, left-hand drive.', '',
        '## Current source inventory', '',
        f"The current preview has {s['renderableInstances']:,} selectable rendered instances. "
        f"{s['cadMappedInstances']} instances map to {s['cadMasterDefinitions']} CAD component master; "
        f"{s['editableCadMasters']} masters have an inspected editable feature history. "
        'These counts do not establish shape accuracy or completeness.', '',
        f"{s['editableSourceAssemblyParts']} additional physical parts have inspected editable CAD sources. "
        'They are counted separately from replacements installed in the browser vehicle.', '',
        f"The catalog contains {s['catalogAssemblies']} assemblies, {s['catalogPositions']:,} source positions "
        f"and {s['catalogUniqueNumbers']:,} different BMW numbers. The model has explicit numbers for "
        f"{s['modelUniqueExplicitNumbers']} component types. Catalog alternatives need configuration review before being treated as installed parts.", '',
        '## Assembly ownership', '',
        '| Assembly | Rendered instances | Unique explicit numbers | CAD-mapped instances | Editable CAD instances |',
        '| --- | ---: | ---: | ---: | ---: |']
    lines += [f"| {row['name']} | {row['renderableInstances']} | {row['explicitPartNumbers']} | {row['cadMappedInstances']} | {row['editableCadInstances']} |" for row in data['assemblies']]
    lines += ['', 'Electrical harnesses and individual conductors are a separate work package. A visible bundle is not a complete wire model or pinout.', '',
        '## Build order and finish criteria', '']
    for stage in data['stages']:
        lines += [f"### {stage['id']}. {stage['name']}", '']
        lines += ['- '+criterion for criterion in stage['finish']]
        lines += ['']
    lines += ['## Component acceptance', '',
        'Each physical piece needs a stable identity, source CAD, geometry evidence, mating interfaces, installed placement and its applicable catalog/manual references. Repeated instances may share a master. A service assembly retains its existing identity while its physical parts become separate children.', '',
        'Review each component by itself, fitted to adjacent pieces, in the assembled vehicle and through its intended motion or removal. Record intentional gaps and contacts. Test fastener axes, mounting faces and seal seating as interfaces, rather than checking only bounding boxes.', '',
        'Exterior and interior reviews include both sides, front and rear, roof, floor, footwells, under-dash areas, engine bay, trunk and underside. Review opened panels and removed trim as well as the closed vehicle.', '',
        '## Local work and resource limits', '',
        'The current preview is retained as the comparison baseline. Build and inspect one CAD assembly at a time. Export only reviewed replacements, then check the affected interfaces and a bounded whole-vehicle view set. Keep one preview and one CAD process; do not repeat full production builds for geometry changes.', '',
        'High-detail CAD remains separate from browser geometry. The initial vehicle view has a fixed budget; detailed assembly packs load on inspection or repair. Repeated hardware shares geometry while retaining a distinct selectable instance and placement. Increasing every part to full resolution in one initial GLB is outside this design.', '',
        'No assembly is signed off by this inventory. Native CAD topology, shape, installed fit, motion and information links have separate acceptance records. Publication remains subject to owner testing.', '']
    return '\n'.join(lines)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--definition', type=Path, default=Path('data/digital-twin/e36-325i-authoring.json'))
    parser.add_argument('--receipt', type=Path, default=Path('work/e36/model/review.json'))
    parser.add_argument('--model-root', type=Path, default=Path('work/e36/model'))
    parser.add_argument('--catalog', type=Path, default=Path('work/e36/catalog/facts/assemblies.jsonl'))
    parser.add_argument('--cad-audit', type=Path, default=Path('work/e36/authoring/cad-audit.json'))
    parser.add_argument('--output', type=Path, default=Path('work/e36/authoring'))
    args = parser.parse_args()
    if 'public' in args.output.resolve().parts or 'work' not in args.output.resolve().parts:
        raise ValueError('Generated model inventories must use a work directory')
    definition = json.loads(args.definition.read_text())
    receipt = json.loads(args.receipt.read_text())
    model_file = args.model_root/receipt['release']['manifestUrl'].lstrip('/')
    if digest(model_file) != receipt['release']['sha256']:
        raise ValueError('Model manifest differs from its receipt')
    cad_audit = json.loads(args.cad_audit.read_text()) if args.cad_audit.exists() else {}
    if cad_audit and cad_audit['definitionSha256'] != digest(args.definition):
        raise ValueError('Native CAD inspection uses an older authoring definition')
    data = inventory(definition, json.loads(model_file.read_text()),
        [json.loads(line) for line in args.catalog.read_text().splitlines() if line.strip()], cad_audit)
    data['provenance'] = {'definitionSha256': digest(args.definition),
        'modelManifestSha256': digest(model_file), 'catalogFactsSha256': digest(args.catalog),
        'cadAuditSha256': digest(args.cad_audit) if args.cad_audit.exists() else None}
    args.output.mkdir(parents=True, exist_ok=True)
    (args.output/'inventory.json').write_text(json.dumps(data, indent=2)+'\n')
    (args.output/'rebuild-plan.md').write_text(report(data))
    print(json.dumps(data['summary'], indent=2))
    if data['summary']['unassignedModelInstances']:
        raise ValueError('Rendered components without an assembly owner remain in the inventory')


if __name__ == '__main__':
    main()

import importlib.util
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch


path = Path(__file__).resolve().parents[1]/'tools/digital-twin/audit_model_authoring.py'
spec = importlib.util.spec_from_file_location('model_authoring', path)
audit = importlib.util.module_from_spec(spec)
spec.loader.exec_module(audit)
pipeline_spec = importlib.util.spec_from_file_location('asset_pipeline', path.with_name('asset_pipeline.py'))
pipeline = importlib.util.module_from_spec(pipeline_spec)
pipeline_spec.loader.exec_module(pipeline)


class ModelAuthoringTests(unittest.TestCase):
    def test_nearest_physical_assembly_owns_the_part(self):
        nodes = {n['id']: n for n in [
            {'id': 'vehicle'}, {'id': 'cabin', 'parentId': 'vehicle'},
            {'id': 'seat', 'parentId': 'cabin'}, {'id': 'cushion', 'parentId': 'seat'}]}
        assemblies = [
            {'id': 'cabin', 'match': {'ancestors': ['cabin']}},
            {'id': 'seats', 'match': {'ancestors': ['seat']}}]
        self.assertEqual(audit.owner(nodes['cushion'], nodes, assemblies), 'seats')

    def test_explicit_component_family_overrides_a_broad_parent(self):
        nodes = {'body': {'id': 'body'}, 'door:card': {'id': 'door:card', 'parentId': 'body'}}
        assemblies = [
            {'id': 'body', 'match': {'ancestors': ['body']}},
            {'id': 'trim', 'match': {'prefixes': ['door:card']}}]
        self.assertEqual(audit.owner(nodes['door:card'], nodes, assemblies), 'trim')

    def test_cycles_and_ambiguous_ownership_are_rejected(self):
        nodes = {'a': {'id': 'a', 'parentId': 'b'}, 'b': {'id': 'b', 'parentId': 'a'}}
        with self.assertRaisesRegex(ValueError, 'Cyclic'):
            audit.ancestor_ids(nodes['a'], nodes)
        with self.assertRaisesRegex(ValueError, 'Ambiguous'):
            audit.owner({'id': 'part'}, {'part': {'id': 'part'}}, [
                {'id': 'one', 'match': {'prefixes': ['part']}},
                {'id': 'two', 'match': {'prefixes': ['part']}}])

    def test_numbered_meshes_do_not_count_as_native_cad_or_verified_fitment(self):
        definition = {'reference': 'reference', 'masters': [], 'stages': [],
            'assemblies': [{'id': 'body', 'name': 'Body', 'stage': 1,
                'match': {'ancestors': ['vehicle']}}], 'electrical': {}}
        model = {'id': 'reference', 'revision': 1, 'nodes': [
            {'id': 'vehicle'}, {'id': 'part-left', 'name': 'Part', 'parentId': 'vehicle',
                'assetId': 'mesh', 'oem': '12345678901'},
            {'id': 'part-right', 'name': 'Part', 'parentId': 'vehicle',
                'assetId': 'mesh', 'oem': '12345678901'}]}
        facts = [{'source_url': 'https://example.invalid/catalog', 'title': 'Assembly',
            'unselected_options': 'Transmission', 'parts': [{'number': '12345678901',
                'name': 'Part', 'conditions': [{'name': 'For Vehicles With', 'value': 'Option'}]}]}]
        data = audit.inventory(definition, model, facts, {})
        self.assertEqual(data['summary']['renderableInstances'], 2)
        self.assertEqual(data['summary']['modelUniqueExplicitNumbers'], 1)
        self.assertEqual(data['summary']['cadMappedInstances'], 0)
        self.assertFalse(any(part['replacementReady'] for part in data['parts']))
        self.assertEqual(data['catalog'][0]['installedApplicability'], 'unresolved')
        self.assertEqual(data['catalog'][0]['unselectedOptions'], 'Transmission')

    def test_two_masters_cannot_claim_the_same_runtime_identity(self):
        definition = {'masters': [{'id': 'one', 'runtimeIds': ['part']},
                                  {'id': 'two', 'runtimeIds': ['part']}]}
        with self.assertRaisesRegex(ValueError, 'Multiple CAD masters'):
            audit.native_records(definition, {})

    def test_stale_cad_source_is_not_counted_as_current_vehicle_coverage(self):
        with tempfile.TemporaryDirectory() as directory, patch.object(audit, 'ROOT', Path(directory)):
            root = Path(directory)
            (root/'source.FCStd').write_bytes(b'cad source')
            (root/'definition.json').write_text('{}')
            definition = {'reference': 'reference', 'masters': [], 'stages': [], 'assemblies': [], 'electrical': {},
                'sourceAssemblies': [{'id': 'structure', 'document': 'source.FCStd', 'definition': 'definition.json'}]}
            checked = {'id': 'structure', 'documentSha256': audit.digest(root/'source.FCStd'),
                'definitionSha256': audit.digest(root/'definition.json'), 'definitionCurrent': False,
                'parts': [{'editableFeatureHistory': True}]}
            model = {'id': 'reference', 'revision': 1, 'nodes': []}
            receipt = {'sourceAssemblies': [checked]}
            stale = audit.inventory(definition, model, [], receipt)
            self.assertEqual(stale['summary']['editableSourceAssemblyParts'], 0)
            checked['definitionCurrent'] = True
            current = audit.inventory(definition, model, [], receipt)
            self.assertEqual(current['summary']['editableSourceAssemblyParts'], 1)
            self.assertEqual(current['summary']['renderableInstances'], 0)
            self.assertFalse(current['sourceAssemblies'][0]['runtimeReplacementApproved'])

    def test_freecad_app_bundle_is_discovered_without_a_path_alias(self):
        with patch.object(pipeline.shutil, 'which', return_value=None), patch.object(pipeline.Path, 'is_file', return_value=True):
            self.assertEqual(pipeline.freecad_command(), '/Applications/FreeCAD.app/Contents/Resources/bin/freecadcmd')
        self.assertIn('.fcstd', pipeline.FORMATS)

    def test_edited_definition_invalidates_an_existing_native_master_inspection(self):
        with tempfile.TemporaryDirectory() as directory, patch.object(audit, 'ROOT', Path(directory)):
            path = Path(directory)/'seat.FCStd'
            path.write_bytes(b'native seat')
            definition = {'masters': [{'id': 'seat', 'document': 'seat.FCStd',
                                      'object': 'Cushion', 'runtimeIds': ['cushion']}]}
            row = {'id': 'seat', 'document': 'seat.FCStd', 'object': 'Cushion',
                   'documentSha256': audit.digest(path), 'sourceCurrent': False,
                   'geometryValid': True, 'editableFeatureHistory': True}
            records, _ = audit.native_records(definition, {'masters': [row]})
            self.assertEqual(records['seat']['state'], 'not-inspected')
            self.assertFalse(records['seat']['inspectionCurrent'])
            source, generator = Path(directory)/'seat.json', Path(directory)/'seat.py'
            source.write_text('{"width":480}')
            generator.write_text('native_loft()')
            definition['masters'][0].update({'definition':'seat.json','generator':'seat.py'})
            row.update({'sourceCurrent':True, 'definitionSha256':audit.digest(source),
                        'generatorSha256':audit.digest(generator)})
            records, _ = audit.native_records(definition, {'masters': [row]})
            self.assertTrue(records['seat']['inspectionCurrent'])
            source.write_text('{"width":490}')
            records, _ = audit.native_records(definition, {'masters': [row]})
            self.assertFalse(records['seat']['inspectionCurrent'])


if __name__ == '__main__':
    unittest.main()

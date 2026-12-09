import { assemblyProcedures, assemblyCatalogParts, assemblyGeometryParts, type AssemblyProcedure, type ComponentRole, type ManualLink } from '../digital-twin/public/assembly-service';
export {repairRelationshipQuery} from '../domain/search';

export type RepairRelationRole = ComponentRole | 'service' | 'access' | 'reference';
export type RepairRelationStep = {
  number: number; action: string; description: string; role: RepairRelationRole;
  source: ManualLink; tools?: string;
  requirement?: 'required' | 'optional' | 'conditional'; condition?: string;
};
export type ComponentRepairRelation = {
  procedure: AssemblyProcedure; nodeIds: readonly string[];
  roles: readonly RepairRelationRole[]; steps: readonly RepairRelationStep[];
};
export type RepairRelationshipIndex = ReturnType<typeof createRepairRelationshipIndex>;
const key = (procedure: AssemblyProcedure, id: string) => id.includes(':') ? id : procedure.prefix + id;

/** Index existing installed occurrences, not names, parent meshes or guessed fitment. */
export function createRepairRelationshipIndex(procedures: readonly AssemblyProcedure[]) {
  const models = new Map<string, Map<string, Map<string, ComponentRepairRelation>>>();
  const ids = new Set<string>();
  for (const procedure of procedures) {
    if (ids.has(procedure.id)) throw Error('Duplicate repair identity: ' + procedure.id);
    ids.add(procedure.id);
    const model = models.get(procedure.modelId) ?? new Map<string, Map<string, ComponentRepairRelation>>();
    models.set(procedure.modelId, model);
    const targets = new Set(assemblyCatalogParts(procedure)), geometry = assemblyGeometryParts(procedure);
    const rows = new Map([...new Set([...geometry, ...targets])].map(id => [id,
      {roles: new Set<RepairRelationRole>(targets.has(id) ? ['service'] : []), steps: new Map<string, RepairRelationStep>()}]));
    for (const [index, step] of procedure.steps.entries()) {
      const source = step.manual ?? procedure.manuals[0];
      if (!source?.href) throw Error('Missing repair source: ' + procedure.id + ' / ' + (index + 1));
      const explicit = new Map<string, NonNullable<typeof step.componentRoles>[number][]>();
      for (const relation of step.componentRoles ?? []) for (const part of relation.parts) {
        const id = key(procedure, part);
        if (!geometry.has(id)) throw Error('Repair relationship has no authored component: ' + procedure.id + ' / ' + part);
        if (relation.requirement === 'conditional' && !relation.condition?.trim())
          throw Error('Conditional repair relationship needs its condition: ' + procedure.id);
        explicit.set(id, [...(explicit.get(id) ?? []), relation]);
      }
      const access = new Set(step.access?.map(part => key(procedure, part)));
      const mentioned = assemblyGeometryParts({...procedure, parts: [], attachedParts: undefined, steps: [step]});
      for (const id of new Set([...mentioned, ...explicit.keys()])) {
        const row = rows.get(id)!;
        const relations = explicit.get(id) ?? [{role: access.has(id) ? 'access' as const : 'reference' as const}];
        for (const relation of relations) {
          row.roles.add(relation.role);
          row.steps.set(index + ':' + relation.role, {number: index + 1, action: step.action,
            description: step.description, source, tools: step.tools, role: relation.role,
            ...('requirement' in relation ? {requirement: relation.requirement, condition: relation.condition} : {})});
        }
      }
    }
    for (const [id, row] of rows) {
      const occurrences = model.get(id) ?? new Map<string, ComponentRepairRelation>();
      occurrences.set(procedure.id, {procedure, nodeIds: [id], roles: row.roles.size ? [...row.roles] : ['reference'], steps: [...row.steps.values()]});
      model.set(id, occurrences);
    }
  }
  return {
    find(referenceId: string, revision: number, nodeIds: readonly string[]) {
      const model = models.get(referenceId), found = new Map<string, ComponentRepairRelation>();
      if (!model || !Number.isSafeInteger(revision) || revision < 1) return [];
      for (const id of new Set(nodeIds)) for (const relation of model.get(id)?.values() ?? []) {
        if ((relation.procedure.minimumRevision ?? 0) > revision) continue;
        const prior = found.get(relation.procedure.id);
        if (!prior) found.set(relation.procedure.id, relation);
        else found.set(relation.procedure.id, {...prior, nodeIds: [...prior.nodeIds, id],
          roles: [...new Set([...prior.roles, ...relation.roles])],
          steps: [...new Map([...prior.steps, ...relation.steps].map(step => [step.number + ':' + step.role, step])).values()]
            .sort((a, b) => a.number - b.number)});
      }
      return [...found.values()].sort((a, b) => a.procedure.title.localeCompare(b.procedure.title) || a.procedure.id.localeCompare(b.procedure.id));
    },
    procedureCount: ids.size,
    occurrenceCount: [...models.values()].reduce((sum, model) => sum + model.size, 0),
  };
}

export const repairRelationshipIndex = createRepairRelationshipIndex(Object.values(assemblyProcedures));

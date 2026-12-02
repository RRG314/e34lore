export type AssetAliasGroup = readonly [from: string, to: string, names: readonly string[]];

// Revisions often reuse the same immutable filename. Store their directories
// once, then restore the exact URL lookup when the Worker starts.
export function groupAssetAliases(aliases: Readonly<Record<string, string>>): AssetAliasGroup[] {
  const groups = new Map<string, {from: string; to: string; names: string[]}>();
  for (const [from, to] of Object.entries(aliases)) {
    const fromSlash = from.lastIndexOf('/'), toSlash = to.lastIndexOf('/');
    const name = from.slice(fromSlash + 1);
    if (!from.startsWith('/') || !to.startsWith('/') || !name || name !== to.slice(toSlash + 1)) {
      throw new Error('Immutable aliases must retain their filename.');
    }
    const source = from.slice(0, fromSlash + 1), target = to.slice(0, toSlash + 1);
    const key = JSON.stringify([source, target]);
    const group = groups.get(key) ?? {from: source, to: target, names: []};
    group.names.push(name);
    groups.set(key, group);
  }
  return [...groups.values()].map(({from, to, names}) => [from, to, names]);
}

export function expandAssetAliases(groups: readonly AssetAliasGroup[]): Readonly<Record<string, string>> {
  const aliases: Record<string, string> = Object.create(null);
  for (const [from, to, names] of groups) {
    for (const name of names) aliases[from + name] = to + name;
  }
  return aliases;
}

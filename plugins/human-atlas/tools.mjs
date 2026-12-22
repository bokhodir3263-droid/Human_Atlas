// One entry point for the server, the command line and other programs.
import { run, tools, getRecord } from './atlas.mjs';
export { tools };

const viewerTools = ['view', 'view_state', 'control'];
export async function call(name, args = {}, viewer) {
  const result = run(name, args);
  if (viewerTools.includes(name)) {
    if (!viewer) throw Error('This tool needs a viewer session.');
    return viewer.request(result);
  }
  if (!result.kit) return result;
  // Loaded on first use, so plain lookups start without the mesh code.
  const kit = await import('./kit.mjs');
  if (name === 'assets') return listAssets(kit, args);
  if (name === 'export') return kit.exportAssets(args);
  if (name === 'path') return kit.path3d(args);
  return kit.createProject(args);
}

function listAssets(kit, { query, id, reuse = 'open', limit = 8, offset = 0 }) {
  if (id && query) throw Error('Use an id or a query.');
  if (id) {
    const asset = kit.describeAsset(getRecord(id).id);
    if (!asset) throw Error('No reusable surface for this record. Search with a query.');
    return asset;
  }
  const items = [];
  let total = 0;
  // Search order comes from the same ranking as atlas_models.
  for (let at = 0; at !== null; ) {
    const found = run('models', { ...(query ? { query } : {}), limit: 200, offset: at });
    for (const m of found.items) {
      const asset = kit.describeAsset(m.id);
      if (!asset || (reuse === 'open' && asset.shareAlike)) continue;
      if (total >= offset && items.length < Math.min(limit, 50)) items.push(asset);
      total++;
    }
    at = found.nextOffset;
  }
  return {
    total,
    offset,
    nextOffset: total > offset + items.length ? offset + items.length : null,
    items,
    ...(total ? {} : { noMatch: 'Try one plain word such as bone, rib, kidney or walking. Leave out the query to see everything.', movements: kit.movements() }),
    rule: 'Combine parts only when frame.id is the same. Other frames are other people or scans.',
  };
}

"""Run with Blender disabled autoexec against the pinned reference in .cache/regional."""
import bpy, json
from pathlib import Path

root = Path(__file__).resolve().parents[1]
manifest = json.loads((root/'app/vendor/regional/source/src/data/generated/body-manifest.json').read_text())
graph = bpy.context.evaluated_depsgraph_get()
data = {}
for item in manifest['structures'] + manifest['attachments']['items']:
    name = item['originalName']
    obj = bpy.data.objects[name]
    evaluated = obj.evaluated_get(graph)
    mesh = evaluated.to_mesh()
    coords = [obj.matrix_world @ mesh.vertices[i].co for i in {loop.vertex_index for loop in mesh.loops}]
    evaluated.to_mesh_clear()
    if not coords:
        raise ValueError(name)
    verts = [(v.x,v.z,-v.y) for v in coords]
    data[name] = [min(c) for c in zip(*verts)] + [max(c) for c in zip(*verts)]
assert not set(data).intersection(o.name for o in bpy.data.collections['Internal ear'].all_objects)
(root/'pipeline/.cache/regional/reference-bounds.json').write_text(json.dumps(data))
print('Inspected',len(data),'objects including markers')


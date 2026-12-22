"""Rebuild the filtered regional data from the pinned, unmodified Musi release."""
from pathlib import Path
from hashlib import sha256
import struct, json, tarfile, urllib.request, io, re

root = Path(__file__).resolve().parents[1]
cache = root / 'pipeline/.cache/regional'
cache.mkdir(exist_ok=True, parents=True)
commit = 'a2b1f79ad94269ce78f7b10a36501644f874216e'
digest = '2a9074695b607a63a784a81837d69ec08797d78fbfe1beba05ca299b29aa9ad0'
archive = cache / 'source.tgz'
if not archive.exists():
    urllib.request.urlretrieve('https://codeload.github.com/musi27/live-anatomy-atlas/tar.gz/'+commit, archive)
assert sha256(archive.read_bytes()).hexdigest() == digest
tar = tarfile.open(archive)
def read(path):
    return tar.extractfile('live-anatomy-atlas-' + commit + '/' + path).read()
def write(path, data):
    path.parent.mkdir(exist_ok=True, parents=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n')
src = root / 'app/vendor/regional/source/src/data'
manifest = json.loads(read('src/data/generated/body-manifest.json'))
# Exclude the internal ear collection, kidney, pelvis and ambiguous renal branches.
excluded = {'Vestibule', 'Cochlea', 'Kidney', 'Renal pelvis',
            'Anterior branch of renal artery', 'Posterior branch of renal artery'}
blocked = sorted(x['originalName'] for x in manifest['structures']
                 if x['baseName'] in excluded or 'kidney' in x['baseName'].lower())
assert len(blocked) == 16
quarantined = ['Ciliary body-curve.l','Ciliary body-curve.r']  # isolated bounding box over 3 m in front of body
omit = blocked + quarantined
manifest['structures'] = [s for s in manifest['structures'] if s['originalName'] not in omit]
manifest['excludedNonCommercial'] = blocked
manifest['source']['licence'] = 'CC BY-SA 4.0 · filtered 2026 export'
names = set()

def filter_layer(blob):
    # The pinned export has one indexed Draco primitive and buffer per flat scene node.
    # Compact every referenced array and the binary payload, without re-encoding vertices.
    assert struct.unpack_from('<4sII', blob) == (b'glTF', 2, len(blob))
    size = struct.unpack_from('<I', blob, 12)[0]
    old = json.loads(blob[20:20+size])
    payload = blob[28+size:]
    scene = old['scenes'][0]
    assert len(old['scenes']) == 1 and scene['nodes'] == list(range(len(old['nodes'])))
    new = dict(old, nodes=[], meshes=[], bufferViews=[], accessors=[])
    binary = bytearray()
    triangles = 0
    for node in old['nodes']:
        name = node['extras']['originalName']
        if name in omit: continue
        assert name not in names and 'children' not in node
        names.add(name)
        mesh = old['meshes'][node['mesh']]
        node['mesh'] = len(new['meshes'])
        new['nodes'].append(node)
        new['meshes'].append(mesh)
        p, = mesh['primitives']
        ext = p['extensions']['KHR_draco_mesh_compression']
        v = old['bufferViews'][ext['bufferView']]
        off = v.get('byteOffset', 0)
        assert v['buffer'] == 0
        ext['bufferView'] = len(new['bufferViews'])
        new['bufferViews'].append(dict(v, byteOffset=len(binary)))
        binary.extend(payload[off:off+v['byteLength']])
        binary.extend(bytes(-len(binary) % 4))
        triangles += old['accessors'][p['indices']]['count']//3
        for obj, key in [(p,'indices'), *((p['attributes'], k) for k in p['attributes'])]:
            a = old['accessors'][obj[key]]
            assert 'bufferView' not in a
            obj[key] = len(new['accessors'])
            new['accessors'].append(a)
    count = len(new['nodes'])
    if count == len(old['nodes']): return blob,count,triangles
    new['buffers'] = [{'byteLength':len(binary)}]
    scene['nodes'] = list(range(count))
    header = json.dumps(new, separators=(',',':')).encode()
    header += b' '*(-len(header)%4)
    return (struct.pack('<4sIII4s',b'glTF',2,28+len(header)+len(binary),len(header),b'JSON') +
            header + struct.pack('<I4s',len(binary),b'BIN\0') + binary), count, triangles

files = {}
def build(layer):
    path = layer['file']
    original = read('public'+path)
    blob,count,tris = filter_layer(original)
    output = root / ('data/body/z-anatomy' + path.removeprefix('/models'))
    output.parent.mkdir(parents=True,exist_ok=True)
    output.write_bytes(blob)
    layer.update(count=count, triangles=tris, bytes=len(blob))
    files[str(output.relative_to(root))] = dict(source='public'+path, sourceSHA256=sha256(original).hexdigest(),
        sha256=sha256(blob).hexdigest(), count=count, bytes=len(blob), triangles=tris)

tiers = list(manifest['tiers'].values())
for tier in tiers:
    for layer in tier['layers'].values(): build(layer)
    tier['totals'] = {k: sum(l[k] for l in tier['layers'].values()) for k in ['count','triangles','bytes']}
assert names == {s['originalName'] for s in manifest['structures']}
att = manifest['attachments']
assert not ({a['originalName'] for a in att['items']} & {x['name'] for x in manifest['misparentedAttachments']})
build(att)
assert len(names) == len(manifest['structures']) + len(att['items'])
manifest['totals'] = dict(structures=len(manifest['structures']), attachments=att['count'],
    triangles=sum(t['totals']['triangles'] for t in tiers),bytes=sum(f['bytes'] for f in files.values()))
# Only infer a side when a name pair and the original polygon bounds agree.
paired = {'Intra-articular ligament of head of rib':'left','Ulnopisiform ligament':'right',
  'Iliocostalis colli muscle':'left','Descending branch of lateral circumflex femoral artery':'right',
  'Cochlear nerve':'right','Common plantar digital branches of medial plantar nerve':'right'}
for s in manifest['structures']:
    name=s['originalName']
    if name in paired:
        assert s['side']=='midline'
        mate = '.r' if paired[name]=='left' else '.l'
        assert name+mate in names
        s.update(side=paired[name],sideStatus='paired')
    if s['baseName']=='Lateral temporomandibular ligament':
        s['sideStatus']='disputed'
write(src/'generated/body-manifest.json', manifest)

records = []
for file in sorted(tar.getnames()):
    if not re.search('/src/data/structures/[^/]+.json$',file): continue
    content = tar.extractfile(file).read()
    parts = json.loads(content)
    modified = False
    keep = []
    for r in parts:
        if r['id'] == 'kidney':
            modified = True
            continue
        if r['id'] == 'inner-middle-ear':
            r.update(name='Middle ear ossicles & tympanic membrane',latinName='Ossicula auditus',
                     meshes=r['meshes'][2:],synonyms=r['synonyms'][2:])
            modified = True
        if r['id'] == 'gluteus-maximus':
            # A nearby sciatic nerve is an incorrect substitute for an absent motor branch.
            fact, = r['facts']
            assert fact['target'] == 'sciatic-nerve'
            r['facts'] = []
            r['details'].append(dict(field='branches',text='Motor supply comes from the inferior gluteal nerve. This nerve has no separate mesh here.',
                source='Texas Tech University Health Sciences Center El Paso, Muscles of the Lower Limb (gluteus maximus)',status='draft',reviewed_by=None))
            modified = True
        keep.append(r)
    dest = src/'structures'/Path(file).name
    if modified: write(dest,keep)
    else: dest.write_bytes(content)
    records.extend(keep)
ids = {s['id'] for s in records}
assert all(f['target'] in ids for r in records for f in r['facts'])
summary = dict(records=len(records),relations=sum(len(s['facts']) for s in records),details=sum(len(s['details']) for s in records))
write(root/'data/catalog/regional.json',dict(
    source=dict(project='musi27/live-anatomy-atlas',commit=commit,sha256=digest,license='GPL-3.0-or-later'),
    model=manifest['source'], counts={**manifest['totals'],**summary},excluded=blocked,quarantined=quarantined,files=files,
    method='Upstream applied modifiers, triangulated geometry, decimated heavy meshes (left arm 38%, attachment patches 50%, rest 24% or 35%) and compressed with Draco. Here we drop listed nodes including binary payloads. Retained Draco buffers unchanged.',
    parts=[[s['originalName'],s['baseName'],'disputed' if s.get('sideStatus')=='disputed' else s['side']] for s in manifest['structures']],
    sideNotes=dict(paired=paired,disputed='Lateral temporomandibular ligament.l and .r have a side/position conflict. See research/further-research.md.'),
    status='All study entries are educational drafts. Markers are restricted to the left upper limb.',
    records=[{k:s[k] for k in ('id','name','latinName','synonyms','type','region') if k in s} for s in records]))
print(manifest['totals'], summary)

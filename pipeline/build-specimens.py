"""Rebuild the independent human organ references and simulated valve traces.
Run from the repo root. See pipeline/README.md for dependencies and input pins.
"""
import csv
import gzip
import hashlib
import io
import json
import re
import subprocess
import tarfile
from pathlib import Path
from zipfile import ZipFile

import nibabel as nib
import numpy as np
import openpyxl
from PIL import Image
from scipy.ndimage import find_objects
from skimage.measure import marching_cubes

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / 'pipeline/.cache/sio'
CACHE.mkdir(exist_ok=True, parents=True)
OUT = ROOT / 'data/specimens'
OUT.mkdir(exist_ok=True)
sources = {s['id']: s for s in json.loads((ROOT/'research/sources.json').read_text())['sources']
           if s['id'] in ('kcl-heart', 'sio', 'duke-heart', 'hcm-flow', 'mitral')}
inputs, models = {}, []
sha = lambda data: hashlib.sha256(data).hexdigest()


def original(name, url, digest, span=None):
    dest = CACHE / name
    if not dest.is_file():
        flags = ['--range', span, '--max-filesize', '33554432'] if span else []
        subprocess.run(['curl', '-fsSL', '--retry', '3', *flags, url, '-o', dest], check=True)
    raw = dest.read_bytes()
    if sha(raw) != digest:
        raise ValueError(f'Unexpected input {name}. Verify upstream and the local cache.')
    inputs[name] = dict(url=url, sha256=digest, bytes=len(raw), byteRange=span)
    return dest


def mesh(key, title, vertices, faces, **data):
    # No smoothing, hole filling, scaling to a template or removal of components.
    assert np.isfinite(vertices).all() and len(faces) and faces.min() >= 0 and faces.max() < len(vertices)
    vertices = vertices.astype('<f4') / 1000
    vertices.tofile(CACHE / (key + '.xyz'))
    faces.astype('<u4').tofile(CACHE / (key + '.tri'))
    return dict(key=key, title=title, triangles=len(faces), **data)


def surface(arr, box, ids, affine, key, title, step=1):
    region = np.isin(arr[box], ids)
    start = np.array([s.start for s in box])
    # Align the coarse display grid to the original lattice across phases.
    pad = start % step + step
    mask = np.pad(region, [(int(x), 2 * step) for x in pad])
    v, f, _, _ = marching_cubes(mask, 0.5, step_size=step, gradient_direction='ascent')
    xyz = nib.affines.apply_affine(affine, v + start - pad)
    if np.linalg.det(affine[:3, :3]) < 0:
        f = f[:, ::-1]
    return mesh(key, title, xyz, f, labels=ids, voxels=int(region.sum()),
                touchesEdge=any(s.start == 0 or s.stop == n for s, n in zip(box, arr.shape)))


def cardiac_ct():
    file = original('heart.tgz', 'https://zenodo.org/records/4590294/files/01.tar.gz',
                    'a89f4c667d56e49e368b7bab8ba67e7eb42def0aa076a700ad82487e98a18aaf')
    with tarfile.open(file) as archive:
        vtk = archive.extractfile('01.vtk').read()
    # Pinned legacy ASCII VTK. Check type 10 tetrahedra and the material domain.
    points = np.fromstring(vtk.split(b'float\n', 1)[1].split(b'CELL_TYPES', 1)[0], sep=' ').reshape(-1, 3)
    cell_types = np.fromstring(vtk.split(b'CELL_TYPES', 1)[1].split(b'CELLS', 1)[0], dtype=np.int32, sep=' ')
    assert cell_types[0] == len(cell_types)-1 and np.all(cell_types[1:] == 10)
    cells = np.fromstring(vtk.split(b'CELLS', 1)[1].split(b'CELL_DATA', 1)[0], dtype=np.int32, sep=' ')[2:].reshape(-1, 5)
    tags = np.fromstring(vtk.split(b'LOOKUP_TABLE default', 1)[1].split(b'VECTORS', 1)[0], dtype=np.int32, sep=' ')
    assert np.all(cells[:, 0] == 4) and len(tags) == len(cells) == cell_types[0]
    names = ['Left ventricle myocardium', 'Right ventricle myocardium', 'Left atrium myocardium',
             'Right atrium myocardium', 'Aorta wall', 'Pulmonary artery wall', 'Mitral valve plane',
             'Tricuspid valve plane', 'Aortic valve plane', 'Pulmonary valve plane', 'Left atrium appendage inlet',
             'Left superior pulmonary vein inlet', 'Left inferior pulmonary vein inlet',
             'Right inferior pulmonary vein inlet', 'Right superior pulmonary vein inlet',
             'Superior vena cava inlet', 'Inferior vena cava inlet', 'Left atrial appendage border',
             'Right inferior pulmonary vein border', 'Left inferior pulmonary vein border',
             'Left superior pulmonary vein border', 'Right superior pulmonary vein border',
             'Superior vena cava border', 'Inferior vena cava border']
    assert set(tags) == set(range(1, 25)), np.unique(tags)
    parts = []
    for i, name in enumerate(names, 1):
        t = cells[tags == i, 1:]
        # Each material gets its entire boundary, including interfaces with other materials.
        sides = t[:, [[1, 2, 3], [0, 3, 2], [0, 1, 3], [0, 2, 1]]].reshape(-1, 3)
        a, b, c = np.sort(sides, axis=1).T.astype(np.int64)
        _, index, counts = np.unique((a * len(points) + b) * len(points) + c, return_index=True, return_counts=True)
        assert counts.max() == 2
        face_ids = index[counts == 1]
        faces = sides[face_ids]
        inside = points[t[face_ids // 4, face_ids % 4]]
        a, b, c = points[faces].transpose(1, 0, 2)
        flip = (np.cross(b-a, c-a) * (inside-a)).sum(axis=1) > 0
        faces[flip] = faces[flip, ::-1]
        used, indices = np.unique(faces, return_inverse=True)
        parts.append(mesh(f'ct-{i}', name, points[used], indices.reshape(-1, 3), labels=[i], tetrahedra=len(t)))
    models.append(dict(id='ct-heart', title='Heart', source='kcl-heart', subtitle='Four chambers · CT 01',
                       parts=parts, method='Boundary faces of 24 labelled tetrahedral domains. End-diastolic, smoothed CT model. Valve planes and vessel openings are computational regions. They do not reproduce leaflets.'))
    print('CT heart', len(parts), flush=True)


def gated():
    file = original('duke.zip', 'https://github.com/Project-MONAI/monai-physio/releases/download/2026.07.1/Duke-Heart-4DLabelmaps.zip',
                    '00195910521e80c65187e9603d90da56c78d363307dca0c57b6690dbc7605f4e')
    frames = []
    names = ['Left ventricle', 'Right ventricle', 'Left atrium', 'Right atrium', 'Myocardium']
    with ZipFile(file) as z:
        for phase in range(0, 100, 10):
            fn, = [f for f in z.namelist() if f.startswith('pm0027/') and f'_g{phase:03d}_' in f and f.endswith('labelmap.nii.gz')]
            raw = z.read(fn)
            im = nib.Nifti1Image.from_bytes(gzip.decompress(raw))
            assert im.header.get_xyzt_units()[0] == 'mm'
            arr = np.asarray(im.dataobj)
            boxes = find_objects(arr, max_label=5)
            if phase == 0:
                center = nib.affines.apply_affine(im.affine, np.array(arr.shape) / 2)
            # RAS to display axes (left, superior, anterior). One origin for the sequence.
            transform = np.array([[-1,0,0,center[0]], [0,0,1,-center[2]], [0,1,0,-center[1]], [0,0,0,1]]) @ im.affine
            parts = [surface(arr, boxes[i-1], [i], transform, f'd{phase}-{i}', name, 2) for i, name in enumerate(names, 1)]
            full = [surface(arr, boxes[i-1], [i], transform, f'n{phase}-{i}', name, 1) for i, name in enumerate(names, 1)]
            frames.append(dict(phase=phase, native=dict(parts=full, phase=phase), file=fn, inputSha256=sha(raw), affine=im.affine.tolist(),
                               voxelMm3=abs(np.linalg.det(im.affine[:3, :3])), parts=parts))
            print('Duke', phase, flush=True)
    models.append(dict(id='beat', title='Heart', source='duke-heart', subtitle='Cardiac cycle · 4D CT', frames=frames,
                       method='Duke PROMISE case pm0027. Five segmentation labels across ten gated CT phases. Playback samples every second voxel per axis. Full grid uses every voxel for paused inspection. Volumes always use all label voxels. Vessel and synthetic exterior labels omitted. Playback speed is illustrative.'))


def internal():
    base = 'https://zenodo.org/records/15882019/files/'
    labels = original('labels.xlsx', base+'SIO%20Object%20Labels.xlsx',
                      '964804656a7b4320bf103c96cadd115da05eb187d1ab0f638ca1b81bf73afac8')
    file = original('sio.zip', base+'VOXEL-MAN_segmented-internal-organs.zip',
                    'b45f2f965b7ed6577b3ab78dd74eb0cab3d44a52c6e8c97dd80981747c56120b')
    with ZipFile(file) as z:
        arr = np.stack([np.array(Image.open(io.BytesIO(z.read(f'VOXEL-MAN_segmented-internal-organs/labels/labels{i}.tif'))),
                                 dtype=np.uint16) for i in range(1256, 2030)])
    boxes = find_objects(arr)
    # Column increases towards the labelled left kidney. Rows increase towards sternum.
    transform = np.array([[0,0,1,-286], [-1,0,0,387], [0,1,0,-165], [0,0,0,1]])
    groups = {
        'Heart and pericardium': ['left atrium','right atrium','left ventricle','right ventricle','myocardium','pericardium'],
        'Stomach': ['cardia','fundus of stomach','greater curvature','lesser curvature','body of stomach','stomach'],
        'Left kidney': ['left kidney','left renal medulla'], 'Right kidney': ['right kidney','right renal medulla'],
        'Lungs': ['left lung','right lung'], 'Trachea': ['trachea','trachea lumen'],
        'Colon': ['ascending colon','right colic flexure','transverse colon','left colic flexure','descending colon','sigmoid colon'],
        'Aorta': ['ascending aorta','arch of aorta','descending aorta','abdominal aorta'],
    }
    combined = {}
    for name, *values in openpyxl.load_workbook(labels).active.values:
        if name.startswith(('unclassified', 'marker ')):
            continue
        ids = [int(x) for x in values if x]
        box = tuple(slice(min(s.start for s in d), max(s.stop for s in d)) for d in zip(*(boxes[i-1] for i in ids)))
        part = surface(arr, box, ids, transform, 'sio-'+str(ids[0]), name, 1)
        title = next((k for k,v in groups.items() if name in v),name[0].upper()+name[1:])
        combined.setdefault(title, []).append(part)
    assert all(len(combined[k]) == len(v) for k,v in groups.items())
    for title, parts in combined.items():
        key = 'sio-'+re.sub('[^a-z0-9]+','-',title.lower()).strip('-')
        models.append(dict(id=key, title=title, source='sio', subtitle='Visible Human · 1 mm',
                           parts=parts, method='VOXEL-MAN segmentation of the Visible Human Male. Surfaces trace the 1 mm label grid. Grouping is for browsing. Coverage is limited to labelled voxels within the scan.'))
    print('SIO', len(combined), flush=True)


def valves():
    pins = json.loads((ROOT/'pipeline/valve-pins.json').read_text())
    assert len(pins) == 30
    for name, digest in pins.items():
        f = original(name, 'https://zenodo.org/records/2702813/files/'+name, digest)
        case, observer = re.fullmatch(r'mitralvalve_case(\d+)_user(\d).stl', name).groups()
        vertices = np.array([line.split()[1:] for line in f.read_text().splitlines()
                             if line.strip().startswith('vertex ')], dtype=float)
        points, ids = np.unique(vertices, axis=0, return_inverse=True)
        key = 'mitral-'+case+'-'+observer
        part = mesh(key, 'Mitral valve', points, ids.reshape(-1, 3), labels=[name])
        models.append(dict(id=key, title='Mitral valve', source='mitral',
                           subtitle=f'Open valve · CT {case} · observer {observer}',
                           parts=[part], case=case, observer=observer,
                           method='One CT segmentation of an open mitral valve. Compare observer reconstructions of the same case. STL units are unspecified. Geometry is independent of the other cardiac datasets.'))


def flow():
    path = original('cycle.zst', 'https://zenodo.org/records/23058223/files/HCM2_cycle_light.tar.zst',
                    '0190c8b9b4dd68ece16889fd71926cdaf354f3327f580d4afe932a9d826d5994', '0-33554431')
    read, hashes = {}, {}
    # The first complete sample fits inside the pinned byte range. Never extract archive paths.
    with path.open('rb') as raw, tarfile.open(fileobj=raw,mode='r|zst') as archive:
        for m in archive:
            if not m.name.startswith('HCM2_cycle/cycle_843/') or not re.search(r'/(valve\.(MV|TV|AV|PV)|cav\.(LV|RV|LA|RA))\.csv$',m.name):
                continue
            blob = archive.extractfile(m).read()
            hashes[m.name] = sha(blob)
            header, units, *rows = csv.reader(io.StringIO(blob.decode()),skipinitialspace=True)
            assert units[0].strip('# ') == '[ms]'
            valve = 'valve.' in m.name
            assert units[1].strip() == ('[mL/s]' if valve else '[mmHg]')
            if not valve:
                assert units[2].strip() == '[mL]'
            sel = [r for r in rows if 3936 <= float(r[0]) < 4920]
            assert [float(r[0]) for r in sel] == list(range(3936,4920))
            read[m.name.split('.')[-2]] = [[float(r[1]), r[2].strip() if valve else float(r[2])] for r in sel]
            if len(read) == 8:
                break
    assert len(read) == 8
    blob = json.dumps(read, separators=(',',':'), allow_nan=False).encode()
    (OUT/'flow.json').write_bytes(blob)
    return dict(source='hcm-flow', file='specimens/flow.json', sha256=sha(blob), samples=984, stepMs=1,
                inputSha256=hashes, startMs=3936, bytes=len(blob))


if __name__ == '__main__':
    traces = flow()
    cardiac_ct()
    gated()
    internal()
    valves()
    (CACHE/'models.json').write_text(json.dumps(dict(inputs=inputs, sources=sources, models=models, flow=traces)))
    subprocess.run(['node', ROOT/'pipeline/pack-specimens.mjs'], check=True)

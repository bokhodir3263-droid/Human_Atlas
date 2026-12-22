"""Convert one noncranial TotalSegmentator CT and all nonempty aligned labels.

Use python3 pipeline/build-ct-atlas.py with the NumPy, NiBabel, SciPy,
scikit-image and pipeline Node dependencies. See research/ct-atlas.md.
"""
import gzip
import json
from pathlib import Path
import struct
import subprocess
import zlib

import nibabel as nib
import numpy as np
from scipy.ndimage import find_objects

from volume import compressed, runs, sha, surface

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / 'pipeline/.cache/ct-atlas'
CASE = 's1111'
SOURCE = 'totalsegmentator'
# Complete local ZIP entries, including headers. No meta.csv or other cases.
V2 = dict(url='https://zenodo.org/records/10047292/files/Totalsegmentator_dataset_v201.zip',
          start=17494768478, end=17521462155,
          sha256='f98542be74d553000235131ee42d613b7059e6115e547f0033fb9d2025400ed5')
# Cross-check the CT against the cohort described in the paper. No v1 data is exported.
V1 = dict(url='https://zenodo.org/records/6802614/files/Totalsegmentator_dataset.zip',
          start=20100612962, end=20131687155,
          sha256='b7f7e8e043a05c856bd394ea5286e352fd8ee16f274a933ba788ecf9f9ae639c')
SHAPE = (419, 231, 231)  # slice, row, column in the atlas
PITCH = 1.5
ZERO = np.array([-172.5, -313.5, -172.5])
EMPTY = {'brain', 'skull', 'kidney_cyst_left', 'kidney_cyst_right',
         'vertebrae_C1', 'vertebrae_C2', 'vertebrae_C3', 'vertebrae_C4'}
# Filing groups for the UI, not new anatomical parentage.
GROUPS = {
    'Abdominal and pelvic organs': ('spleen', 'kidney_', 'adrenal_gland_', 'liver',
        'gallbladder', 'stomach', 'pancreas', 'small_bowel', 'duodenum', 'colon',
        'urinary_bladder', 'prostate'),
    'Chest and neck': ('lung_', 'trachea', 'esophagus', 'thyroid_gland'),
    'Heart and vessels': ('heart', 'aorta', 'atrial_', 'pulmonary_', 'brachiocephalic_',
        'subclavian_', 'common_carotid_', 'superior_vena_', 'inferior_vena_', 'portal_', 'iliac_'),
    'Spine and cord': ('vertebrae_', 'sacrum', 'spinal_cord'),
    'Ribs and sternum': ('rib_', 'sternum', 'costal_cartilages'),
    'Limbs and girdles': ('humerus_', 'femur_', 'hip_', 'clavicula_', 'scapula_'),
    'Muscles': ('gluteus_', 'autochthon_', 'iliopsoas_'),
}


def acquire(filename, pin):
    path = CACHE / filename
    if not path.is_file():
        raw = subprocess.check_output([
            'curl', '-fsSL', '--retry', '2', '--max-time', '180',
            '--max-filesize', str(pin['end'] - pin['start'] + 1),
            '--range', f"{pin['start']}-{pin['end']}", pin['url']])
    else:
        raw = path.read_bytes()
    if len(raw) != pin['end'] - pin['start'] + 1 or sha(raw) != pin['sha256']:
        raise ValueError('Unexpected source bytes for ' + filename)
    if not path.is_file():
        path.write_bytes(raw)
    return raw


def entries(blob):
    """Read only the pinned local DEFLATE records, including v1's ZIP descriptor."""
    pos = 0
    while pos < len(blob):
        magic, _, flags, method, _, _, crc, packed, size, n, extra = struct.unpack_from(
            '<4sHHHHHIIIHH', blob, pos)
        assert magic == b'PK\x03\x04' and flags in (0, 8) and method in (0, 8)
        name = blob[pos + 30:pos + 30 + n].decode()
        pos += 30 + n + extra
        if flags == 8:
            assert name == 'Totalsegmentator_dataset/s1111/ct.nii.gz'
            signature, crc, packed, size = struct.unpack_from('<4sIII', blob, len(blob) - 16)
            assert signature == b'PK\x07\x08'
        part = blob[pos:pos + packed]
        pos += packed + (16 if flags == 8 else 0)
        raw = zlib.decompress(part, -15) if method == 8 else part
        assert len(raw) == size and zlib.crc32(raw) == crc
        if not name.endswith('/'):
            yield name, raw
    assert pos == len(blob)


def image(raw):
    obj = nib.Nifti1Image.from_bytes(gzip.decompress(raw))
    assert obj.shape == SHAPE[::-1] and nib.aff2axcodes(obj.affine) == ('R', 'A', 'S')
    assert np.array_equal(obj.affine[:3, :3], np.eye(3) * PITCH)
    assert obj.header.get_xyzt_units()[0] == 'unknown'
    return obj


def display(obj):
    # Native storage increases to right, anterior, superior. Flip R to L and
    # transpose for contiguous leftward runs in slice, row, column order.
    return np.asarray(obj.dataobj)[::-1, :, :].transpose(2, 1, 0)


def title(name):
    if name == 'vertebrae_C5':
        return 'C5 vertebra · 1 voxel'
    if name.startswith('vertebrae_'):
        return name.split('_')[1] + ' vertebra'
    if name.startswith('rib_'):
        _, side, number = name.split('_')
        return side.title() + ' rib ' + number
    words = name.split('_')
    if words[-1] in ('left', 'right'):
        words.insert(0, words.pop())
    if name.startswith('lung_'):
        return f'{words[2].title()} lobe of {words[0]} lung'
    text = ' '.join(words)
    return (text.replace('clavicula', 'clavicle').replace('iliac vena', 'iliac vein')
            .replace('autochthon', 'autochthonous back muscles').capitalize())


def build():
    if not __debug__:
        raise RuntimeError('Python assertions must be enabled to check the grid and source.')
    registered = json.loads((ROOT / 'research/sources.json').read_text())['sources']
    source, = [s for s in registered if s['id'] == SOURCE]
    assert source['license'] == 'CC BY 4.0' and source['license_verified']
    assert source['url'] == 'https://zenodo.org/records/10047292'
    CACHE.mkdir(parents=True, exist_ok=True)
    member = entries(acquire('s1111-v201.zip', V2))
    file, raw = next(member)
    assert file == CASE + '/ct.nii.gz'
    ct = image(raw)
    signal = display(ct)
    (v1file, v1raw), = entries(acquire('v1-ct.zip', V1))
    v1 = image(v1raw)
    assert np.array_equal(v1.affine, ct.affine) and np.array_equal(display(v1), signal)
    # Window only for display, preserving full spatial resolution in all masks.
    lut = np.clip(np.rint((np.arange(-32768, 32768) + 1000) * 255 / 2000), 0, 255).astype(np.uint8)
    assert signal.dtype == np.dtype('<i2')
    grey = lut[signal.astype(np.int32) + 32768]
    upstream = dict(
        record=source['url'], license=source['license'], version='2.0.1', case=CASE,
        citation='Wasserthal, J. (2023). TotalSegmentator v2.0.1. Zenodo. https://doi.org/10.5281/zenodo.10047292',
        paper='https://doi.org/10.1148/ryai.230024', archiveMd5='fe250e5718e0a3b5df4c4ea9d58a62fe',
        archive=V2, file=file, sha256=sha(raw), inputShape=list(ct.shape), affine=ct.affine.tolist(),
        units=ct.header.get_xyzt_units()[0], comparison=dict(
            record='https://doi.org/10.5281/zenodo.6802614', archive=V1,
            file=v1file, sha256=sha(v1raw), exactVoxelAndAffineMatch=True),
        ethics='Published retrospective cohort ethics waiver EKNZ BASEC Req-2022–00495. The records do not establish participant-specific consent for release.')
    occupancy = np.zeros(SHAPE, np.uint8)
    parts, empty, samples, blocks = [], [], [], []
    seen = set()
    for filename, data in member:
        label = Path(filename).name.removesuffix('.nii.gz')
        assert filename == f'{CASE}/segmentations/{label}.nii.gz' and label not in seen
        seen.add(label)
        obj = image(data)
        assert np.array_equal(obj.affine, ct.affine), label
        mask = display(obj)
        assert mask.dtype == np.uint8 and mask.max() <= 1
        lineage = dict(labels=[label], file=filename, inputSha256=sha(data))
        if not mask.any():
            empty.append(lineage)
            continue
        if label in EMPTY:
            raise ValueError('Unexpected labelled region ' + label)
        box, = find_objects(mask, max_label=1)
        start = np.array([d.start for d in box])
        inside = mask[box].astype(bool)
        occupancy[box] += inside
        key = 'ct-atlas-' + label.lower().replace('_', '-')
        group, = [g for g, prefixes in GROUPS.items() if label.startswith(prefixes)]
        section, block = runs(key, start, inside, grey[box], SHAPE, 'ctSha256')
        samples.append(section)
        blocks.append(block)
        voxels = section['voxels']
        edges = []
        directions = [('inferior', 'superior'), ('posterior', 'anterior'), ('right', 'left')]
        for d, n, (first, last) in zip(box, SHAPE, directions):
            if d.start == 0:
                edges.append(first)
            if d.stop == n:
                edges.append(last)
        part = dict(key=key, title=title(label), group=group, **lineage, voxels=voxels,
                    volumeMl=round(voxels * PITCH**3 / 1000, 6), touchesEdge=bool(edges),
                    edgeFaces=edges, **surface(key, start, inside, grey[box], CACHE, PITCH, ZERO))
        if voxels == 1:
            part['caveat'] = 'Only one labelled voxel on the scan boundary. The vertebral shape is unavailable.'
        elif edges:
            part['caveat'] = 'Mask reaches the scan boundary. The structure may be incomplete.'
        parts.append(part)
    assert len(seen) == 117 and {p['labels'][0] for p in empty} == EMPTY
    assert len(parts) == len({p['key'] for p in parts}) == 109
    # Separate context crop, from pelvis through lung apices. The two most
    # superior nonempty lung masks end at slice indices 404 and 405.
    for part, sample in zip(parts, samples):
        if part['labels'][0].startswith('lung_'):
            assert sample['origin'][0] + sample['size'][0] <= 406
    context = grey[:406]
    model = dict(
        id='ct-atlas', title='Torso', subtitle='CT · 109 segmented regions', source=SOURCE,
        method='One clinical CT from TotalSegmentator v2. Gray values come from the same scan. Published segmentations can contain errors, particularly at rib ends and between bowel regions. Some structures continue outside the scan.',
        measurement='Volumes count labelled voxels using the published 1.5 mm isotropic spacing. The NIfTI headers omit units. Masks can overlap and edge volumes cover only the scanned portion.',
        transform='Reverse native rightward index and transpose to slice, row, column. Centre the grid at its midpoint. Viewer axes point left, superior and anterior. Convert to metres for GLB.',
        surface='Marching cubes at 0.5, with a one-voxel empty border. All triangles retained. Scan-edge closures are display boundaries. Draco position quantization uses 18 bits per mesh. C5 has only one labelled voxel.',
        intensity='Clip stored CT values at −1000 and 1000, then map to 8-bit gray. Vertices use a nearest labelled voxel, converted to linear RGB. The crop excludes slices 406–418 from the background.',
        grouping='UI groups organize navigation only. Labels and spatial support come from independent source masks.',
        grid=dict(shape=list(SHAPE), zero=dict(zip('xyz', ZERO.tolist())), step=dict.fromkeys('xyz', PITCH)),
        voxelMm3=PITCH**3, overlappingVoxels=int(np.count_nonzero(occupancy > 1)),
        emptyLabels=empty, parts=parts, sections=dict(parts=samples, **compressed('ct-atlas', CACHE, 'sections.gz', b''.join(blocks))),
        image=dict(shape=list(context.shape), origin=[0, 0, 0], stride=[1, 1, 1],
                   **compressed('ct-atlas', CACHE, 'context.gz', context.tobytes())))
    catalog = dict(sources={SOURCE: source}, upstream=upstream, models=[model])
    (CACHE / 'models.json').write_text(json.dumps(catalog, ensure_ascii=False, indent=1) + '\n')
    print(len(parts), 'regions,', int(occupancy.sum()), 'masked samples.', flush=True)
    subprocess.run(['node', str(ROOT / 'pipeline/build-ct-atlas.mjs')], check=True)


if __name__ == '__main__':
    build()

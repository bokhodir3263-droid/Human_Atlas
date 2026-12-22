"""Package only the intracranial labels and corresponding CHUV MRI samples.

Run python3 pipeline/build-brain-mri.py. See research/brain-mri.md for
provenance, normalized intensity, anatomical nomenclature and alignment.
"""
import gzip
import json
from pathlib import Path
import re
import subprocess
import tarfile

import nibabel as nib
import numpy as np
from scipy import ndimage

from volume import compressed, runs, sha, surface

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / 'pipeline/.cache/brain-study'
MODEL = 'brain-mri'
SOURCE = 'chuv-brain'
SUBJECT = 'sub-01_ses-01'
PREFIX = 'freesurfer/' + SUBJECT + '/'
ARCHIVE = dict(url='https://zenodo.org/records/5790821/files/freesurfer.tar.gz',
               bytes=200458605, md5='92fae82be027845d5da61f4329877cf6',
               sha256='a11f85b26b3737db2492292ec951156d7695a78ef8e7cffddd93a45d70bec02d')
MRI = 'mri/brain.mgz'
PARCELS = 'mri/aparc.a2009s+aseg.mgz'
CTAB = 'label/aparc.annot.a2009s.ctab'
STATS = 'stats/aseg.stats'
STAMP = 'scripts/build-stamp.txt'
SHAPE = (256, 256, 256)
ZERO = np.array([-127.5, -127.5, -127.5])

# Human-readable expansions of this release's aparc.annot.a2009s.ctab.
# CTab adds an unused Medial_wall at 42, so indices 43–75 correspond to
# rows 42–74 of Destrieux et al. 2010, Table 1. Keep composite labels intact.
CORTEX = {
    1: 'frontomarginal gyrus and sulcus',
    2: 'inferior occipital gyrus and sulcus',
    3: 'paracentral lobule and sulcus',
    4: 'subcentral gyrus and sulci',
    5: 'transverse frontopolar gyri and sulci',
    6: 'anterior cingulate gyrus and sulcus',
    7: 'anterior midcingulate gyrus and sulcus',
    8: 'posterior midcingulate gyrus and sulcus',
    9: 'dorsal posterior cingulate gyrus',
    10: 'ventral posterior cingulate gyrus',
    11: 'cuneus',
    12: 'inferior frontal gyrus · opercular part',
    13: 'inferior frontal gyrus · orbital part',
    14: 'inferior frontal gyrus · triangular part',
    15: 'middle frontal gyrus',
    16: 'superior frontal gyrus',
    17: 'insula · long gyrus and central sulcus',
    18: 'short insular gyri',
    19: 'middle occipital gyrus',
    20: 'superior occipital gyrus',
    21: 'fusiform gyrus',
    22: 'lingual gyrus',
    23: 'parahippocampal gyrus',
    24: 'orbital gyri',
    25: 'angular gyrus',
    26: 'supramarginal gyrus',
    27: 'superior parietal lobule',
    28: 'postcentral gyrus',
    29: 'precentral gyrus',
    30: 'precuneus',
    31: 'gyrus rectus',
    32: 'subcallosal gyrus',
    33: 'anterior transverse temporal gyrus (Heschl)',
    34: 'superior temporal gyrus · lateral surface',
    35: 'planum polare',
    36: 'planum temporale',
    37: 'inferior temporal gyrus',
    38: 'middle temporal gyrus',
    39: 'lateral sulcus · anterior horizontal branch',
    40: 'lateral sulcus · anterior vertical branch',
    41: 'lateral sulcus · posterior branch',
    43: 'occipital pole',
    44: 'temporal pole',
    45: 'calcarine sulcus',
    46: 'central sulcus',
    47: 'cingulate sulcus · marginal branch',
    48: 'circular sulcus of insula · anterior part',
    49: 'circular sulcus of insula · inferior part',
    50: 'circular sulcus of insula · superior part',
    51: 'anterior transverse collateral sulcus',
    52: 'posterior transverse collateral sulcus',
    53: 'inferior frontal sulcus',
    54: 'middle frontal sulcus',
    55: 'superior frontal sulcus',
    56: 'primary intermediate sulcus (Jensen)',
    57: 'intraparietal and transverse parietal sulci',
    58: 'middle occipital and lunate sulci',
    59: 'superior and transverse occipital sulci',
    60: 'anterior occipital sulcus and preoccipital notch',
    61: 'lateral occipitotemporal sulcus',
    62: 'collateral and lingual sulci',
    63: 'lateral orbital sulcus',
    64: 'medial orbital sulcus (olfactory sulcus)',
    65: 'H-shaped orbital sulci',
    66: 'parieto-occipital sulcus',
    67: 'pericallosal sulcus',
    68: 'postcentral sulcus',
    69: 'precentral sulcus · inferior part',
    70: 'precentral sulcus · superior part',
    71: 'suborbital sulcus',
    72: 'subparietal sulcus',
    73: 'inferior temporal sulcus',
    74: 'superior temporal sulcus',
    75: 'transverse temporal sulcus',
}

# Rows use the source's left/right IDs. A single ID is a combined label.
DEEP = 'Deep structures'
WHITE = 'White matter'
HIND = 'Cerebellum and brainstem'
FLUID = 'Ventricles and fluid'
OTHER = 'Other labels'
GROUPS = ('Left cortex', 'Right cortex', DEEP, WHITE, HIND, FLUID, OTHER)
SUBCORTICAL = {
    (2, 41): (WHITE, 'cerebral white matter'),
    (3, 42): (OTHER, 'unparcellated cortex'),
    (4, 43): (FLUID, 'lateral ventricle'),
    (5, 44): (FLUID, 'inferior lateral ventricle'),
    (7, 46): (HIND, 'cerebellar white matter'),
    (8, 47): (HIND, 'cerebellar cortex'),
    (10, 49): (DEEP, 'thalamus proper'),
    (11, 50): (DEEP, 'caudate'),
    (12, 51): (DEEP, 'putamen'),
    (13, 52): (DEEP, 'pallidum'),
    (14,): (FLUID, 'Third ventricle'),
    (15,): (FLUID, 'Fourth ventricle'),
    (16,): (HIND, 'Brainstem'),
    (17, 53): (DEEP, 'hippocampus'),
    (18, 54): (DEEP, 'amygdala'),
    (24,): (FLUID, 'Cerebrospinal fluid label'),
    (26, 58): (DEEP, 'accumbens area'),
    (28, 60): (DEEP, 'ventral diencephalon label'),
    (30, 62): (OTHER, 'vessel label'),
    (31, 63): (FLUID, 'choroid plexus'),
    (77,): (OTHER, 'White matter hypointensities'),
    (85,): (DEEP, 'Optic chiasm'),
    (251,): (WHITE, 'Corpus callosum · posterior'),
    (252,): (WHITE, 'Corpus callosum · mid-posterior'),
    (253,): (WHITE, 'Corpus callosum · central'),
    (254,): (WHITE, 'Corpus callosum · mid-anterior'),
    (255,): (WHITE, 'Corpus callosum · anterior'),
    (1000, 2000): (OTHER, 'unknown cortical label'),
}
# Six IDs omitted from the released stats table. Names use the FreeSurfer
# color-lookup identifiers. No color lookup, atlas or executable is bundled.
OTHER_NAMES = {
    2: 'Left-Cerebral-White-Matter', 41: 'Right-Cerebral-White-Matter',
    3: 'Left-Cerebral-Cortex', 42: 'Right-Cerebral-Cortex',
    1000: 'ctx-lh-unknown', 2000: 'ctx-rh-unknown',
}


def acquire():
    path = CACHE / 'freesurfer.tar.gz'
    if not path.exists():
        temp = path.with_suffix('.partial')
        subprocess.run(['curl', '-fsSL', '--retry', '2', '--max-time', '600',
                        '--max-filesize', str(ARCHIVE['bytes']), ARCHIVE['url'], '-o', str(temp)], check=True)
        if temp.stat().st_size != ARCHIVE['bytes'] or sha(temp.read_bytes()) != ARCHIVE['sha256']:
            raise ValueError('Unexpected CHUV archive')
        temp.replace(path)
    if path.stat().st_size != ARCHIVE['bytes'] or sha(path.read_bytes()) != ARCHIVE['sha256']:
        raise ValueError('Unexpected cached CHUV archive')
    files = {}
    required = {MRI, PARCELS, CTAB, STATS, STAMP}
    with tarfile.open(path, 'r|gz') as archive:
        for member in archive:
            key = member.name.removeprefix(PREFIX)
            if key in required and member.name == PREFIX + key:
                assert member.isfile() and key not in files
                files[key] = archive.extractfile(member).read()
    assert files.keys() == required
    return files


def titles(files):
    stats = files[STATS].decode()
    assert '# VoxelVolume_mm3 1 ' in stats
    names = {int(r[1]): r[4] for r in map(str.split, stats.splitlines()) if r and r[0].isdigit()}
    assert not set(OTHER_NAMES).intersection(names)
    names.update(OTHER_NAMES)
    ctab = {int(r[0]): r[1] for r in map(str.split, files[CTAB].decode().splitlines()) if r}
    assert set(ctab) == set(range(76)) and ctab[0] == 'Unknown' and ctab[42] == 'Medial_wall'
    assert set(CORTEX) == set(ctab) - {0, 42}
    for base, side in [(11100, 'Left'), (12100, 'Right')]:
        for index, text in CORTEX.items():
            yield dict(labelId=base + index, labels=[ctab[index]], side=side.lower(),
                       title=side + ' ' + text, group=side + ' cortex', ctabIndex=index)
    for codes, (group, text) in SUBCORTICAL.items():
        for index, code in enumerate(codes):
            side = ('Left', 'Right')[index] if len(codes) == 2 else ''
            yield dict(labelId=code, labels=[names[code]], side=side.lower() or None,
                       title=(side + ' ' + text).strip(), group=group)


def grid(raw):
    image = nib.MGHImage.from_bytes(gzip.decompress(raw))
    assert tuple(image.header.get_zooms()) == (1., 1., 1.) and image.shape == SHAPE
    assert nib.aff2axcodes(image.affine) == ('L', 'I', 'A')
    axes = np.array([[-1, 0, 0], [0, 0, 1], [0, -1, 0]])
    assert np.max(abs(image.affine[:3, :3] - axes)) < 2e-7
    # The stored indices i, j, k increase toward left, inferior and anterior.
    # Match the atlas index order (superior, anterior, left) without interpolation.
    return image.affine, np.asarray(image.dataobj)[:, ::-1, :].transpose(1, 2, 0)


def caveat(code):
    if code in (3, 42):
        return 'Tiny residual cortex label. A full cortical region cannot be inferred.'
    if code in (30, 62):
        return 'A few voxels carry this generic vessel label. Vessel identity and course are unknown.'
    if code == 77:
        return 'Automated intensity category. Its cause and clinical meaning are unknown.'
    if code in (1000, 2000):
        return 'The cortical classifier left these samples unassigned.'
    if code in (28, 60):
        return 'Combined FreeSurfer region. Individual nuclei are unresolved.'
    if code == 24:
        return 'Only samples assigned the CSF label. Ventricles have separate labels.'
    if code in (5, 44):
        return 'The inferior portion has its own label within this parcellation.'


def build():
    if not __debug__:
        raise RuntimeError('Python assertions must be enabled to check the grid and source.')
    registered = json.loads((ROOT / 'research/sources.json').read_text())['sources']
    source, = [s for s in registered if s['id'] == SOURCE]
    assert source['license'] == 'CC BY 4.0' and source['license_verified']
    assert source['url'] == 'https://doi.org/10.5281/zenodo.5790821'
    CACHE.mkdir(parents=True, exist_ok=True)
    files = acquire()
    affine, signal = grid(files[MRI])
    other, labels = grid(files[PARCELS])
    assert np.array_equal(affine, other)
    assert signal.dtype == np.uint8 and labels.dtype == np.dtype('>i4')
    assert 'v6.0.1' in files[STAMP].decode()
    items = sorted(titles(files), key=lambda p: (GROUPS.index(p['group']), p['title']))
    assert len(items) == 193
    assert set(np.unique(labels)) == {0, *(p['labelId'] for p in items)}
    inside = labels != 0
    assert np.count_nonzero(inside) == 1494006
    # Zero every voxel outside the allowlisted intracranial segmentation.
    # Do not copy the surrounding head, original acquisition or header.
    gray = np.where(inside, signal, np.uint8(0))
    assert gray.max() == 144 and gray[inside].min() == 12
    assert ndimage.find_objects(inside, max_label=1)[0] == (
        slice(91, 234), slice(24, 216), slice(57, 201))
    boxes = ndimage.find_objects(labels.astype(np.int32), max_label=12175)
    sections, blocks = [], []
    for part in items:
        code = part['labelId']
        key = MODEL + '-' + re.sub('[^a-z0-9]+', '-', part['title'].lower()).strip('-')
        box = boxes[code - 1]
        start = np.array([d.start for d in box])
        region = labels[box] == code
        if part['side']:
            center = start[2] + np.nonzero(region)[2].mean()
            assert (center > 127.5) == (part['side'] == 'left'), key
        section, block = runs(key, start, region, gray[box], SHAPE, 'intensitySha256')
        sections.append(section)
        blocks.append(block)
        voxels = section['voxels']
        _, components = ndimage.label(region, structure=np.ones((3, 3, 3), dtype=bool))
        part.update(key=key, file=PREFIX + PARCELS, inputSha256=sha(files[PARCELS]),
                    voxels=voxels, volumeMl=voxels / 1000, components26=components,
                    touchesEdge=False, edgeFaces=[], **surface(key, start, region, gray[box], CACHE, 1, ZERO))
        if msg := caveat(code):
            part['caveat'] = msg
        if voxels < 100:
            part['title'] += ' · ' + str(voxels) + ' voxels'
    assert len({p['key'] for p in items}) == 193
    assert sum(p['voxels'] for p in items) == int(inside.sum())
    upstream = dict(
        record='https://zenodo.org/records/5790821', license=source['license'], version='2.1',
        case=SUBJECT, citation='Tourbier, S. & Hagmann, P. (2021). Sample Multi-Modal BIDS dataset v2.1. CHUV. https://doi.org/10.5281/zenodo.5790821',
        archive=ARCHIVE, file=PREFIX + MRI, sha256=sha(files[MRI]),
        inputs=[dict(file=PREFIX + k, bytes=len(files[k]), sha256=sha(files[k])) for k in sorted(files)],
        software=files[STAMP].decode().strip(), inputShape=list(SHAPE), affine=affine.tolist(),
        units='mm', axes='LIA', labelFile=PREFIX + PARCELS,
        protocol='https://doi.org/10.1016/j.neuroimage.2010.06.010',
        processing='https://surfer.nmr.mgh.harvard.edu/fswiki/recon-all',
        ethics='The public CC BY 4.0 record does not report individual consent details.')
    model = dict(
        id=MODEL, title='Brain', subtitle='MRI · 193 automated labels', source=SOURCE,
        method='One human 3T T1-weighted MRI from Lausanne. FreeSurfer assigned the labels automatically. The cortex has 74 Destrieux regions per side. Small, unassigned and intensity-based labels can reflect segmentation errors.',
        measurement='Label volumes count 1 mm³ voxels. The scan is intensity-normalized. Gray levels are arbitrary MRI units. They have no diagnostic threshold here.',
        transform='Native left, inferior, anterior indices become superior, anterior, left in storage. Viewer axes point left, superior and anterior. The anterior view has anatomical left on screen right. Grid-centered positions are converted to meters for GLB.',
        surface='Marching cubes at 0.5 with an empty border. Original components and triangles retained. Draco uses 18-bit position quantization. Sulcal labels show assigned cortical tissue.',
        intensity='These are the 8-bit brain.mgz values inside nonzero labels, unchanged. Outside is zero. Vertices use a nearest labelled sample converted to linear RGB.',
        grouping='Navigation groups are local. CTab indices are hemisphere-specific. Unknown labels and small residuals are retained under Other labels.',
        grid=dict(shape=list(SHAPE), zero=dict(zip('xyz', ZERO.tolist())), step=dict.fromkeys('xyz', 1)),
        voxelMm3=1, overlappingVoxels=0, emptyLabels=[], parts=items,
        sections=dict(parts=sections, **compressed(MODEL, CACHE, 'sections.gz', b''.join(blocks))),
        image=dict(shape=list(SHAPE), origin=[0, 0, 0], stride=[1, 1, 1], maskedOnly=True,
                   **compressed(MODEL, CACHE, 'context.gz', gray.tobytes())))
    catalog = dict(sources={SOURCE: source}, upstream=upstream, models=[model])
    (CACHE / 'models.json').write_text(json.dumps(catalog, ensure_ascii=False, indent=1) + '\n')
    print(len(items), 'labels,', int(inside.sum()), 'masked samples.', flush=True)
    subprocess.run(['node', str(ROOT / 'pipeline/build-ct-atlas.mjs'), MODEL], check=True)


if __name__ == '__main__':
    build()

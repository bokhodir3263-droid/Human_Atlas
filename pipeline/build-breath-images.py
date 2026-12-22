"""Build respiratory CT surfaces and matching masked volumes from TCIA 4D-Lung.

Run from the repository root. Dependencies and source decisions are in
research/breath-images.md. No interpolation between respiratory phases.
"""
import gzip
import hashlib
import io
import json
import subprocess
from pathlib import Path
from zipfile import ZipFile

import numpy as np
import pydicom
from scipy.ndimage import find_objects
from skimage.draw import polygon
from skimage.measure import marching_cubes

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / 'pipeline/.cache/breath-images'
PINS = ROOT / 'pipeline/build-breath-images.json'
SOURCE = 'tcia-4d-lung'
URL = 'https://services.cancerimagingarchive.net/nbia-api/services/v1/getImage?SeriesInstanceUID='
REGIONS = (
    ('LLung', 'left', 'Left lung'), ('RLung', 'right', 'Right lung'),
    ('Heart', 'heart', 'Heart'), ('Trachea', 'trachea', 'Trachea'),
    ('Esophagus', 'esophagus', 'Esophagus'), ('Tumor', 'tumor', 'Tumor'),
)
# Voxel centres, not corners. Sort CT by increasing DICOM patient Z, then
# reverse row order so that the browser's section grid points anteriorly.
SHAPE = (142, 512, 512)
LPS_ZERO = (-269.7, -267.118, -262.5)
PITCH = 0.9766
DZ = 3
VOXEL_MM3 = PITCH * PITCH * DZ
ZERO = np.array([LPS_ZERO[0], LPS_ZERO[2], round(-LPS_ZERO[1] - 511 * PITCH, 6)])
STEP = np.array([PITCH, DZ, PITCH])
GRID = dict(shape=list(SHAPE), zero=dict(zip('xyz', ZERO.tolist())), step=dict(zip('xyz', STEP.tolist())))
CITATION = ('Hugo, G. D., Weiss, E., Sleeman, W. C., Balik, S., Keall, P. J., Lu, J., & Williamson, J. F. '
            '(2016). Data from 4D Lung Imaging of NSCLC Patients (Version 2) [Data set]. '
            'The Cancer Imaging Archive. https://doi.org/10.7937/K9/TCIA.2016.ELN8YGLE')


def sha(data):
    return hashlib.sha256(data).hexdigest()


def series(uid, hashes):
    """Pin unwrapped DICOM files. TCIA constructs the ZIP container on demand."""
    folder = CACHE / 'dicom'
    folder.mkdir(exist_ok=True, parents=True)
    path = folder / (uid + '.zip')
    downloaded = not path.is_file()
    if downloaded:
        path = path.with_suffix('.partial')
        subprocess.run(['curl', '-fsSL', '--retry', '2', '--max-time', '300',
                        '--max-filesize', '50000000', URL + uid, '-o', str(path)], check=True)
    expected = set(hashes)
    assert len(expected) == len(hashes)
    with ZipFile(path) as archive:
        assert b'4D-Lung collection is distributed under the CC BY 3.0' in archive.read('LICENSE')
        for info in archive.infolist():
            if not info.filename.endswith('.dcm'):
                continue
            assert info.file_size < 4_000_000
            raw = archive.read(info)
            digest = sha(raw)
            if digest not in expected:
                raise ValueError('Unexpected or duplicate DICOM object in ' + uid)
            expected.remove(digest)
            ds = pydicom.dcmread(io.BytesIO(raw))
            assert ds.PatientIdentityRemoved == 'YES'
            assert ds.SeriesInstanceUID == uid
            yield ds, digest
    if expected:
        raise ValueError('Incomplete DICOM series ' + uid)
    if downloaded:
        path.replace(path.with_suffix('.zip'))


def study_frame(pins, rec):
    """Check DICOM patient coordinates and each explicit RT-to-CT link."""
    (rt, _), = series(rec['rt'], [rec['rtSha256']])
    frame, = rt.ReferencedFrameOfReferenceSequence
    study, = frame.RTReferencedStudySequence
    ref, = study.RTReferencedSeriesSequence
    assert rt.Modality == 'RTSTRUCT' and rt.StudyInstanceUID == pins['study']
    assert frame.FrameOfReferenceUID == pins['frameOfReference']
    assert ref.SeriesInstanceUID == rec['ct']
    # One empty reference in the series-level list. Every actual contour
    # image reference must still resolve to a unique source SOP and plane.
    linked = {i.ReferencedSOPInstanceUID for i in ref.ContourImageSequence if 'ReferencedSOPInstanceUID' in i}
    assert len(linked) == len(rec['ctSha256']) == SHAPE[0]
    image = np.empty(SHAPE, np.uint8)
    lookup = {}
    for ds, digest in series(rec['ct'], rec['ctSha256']):
        assert ds.Modality == 'CT' and ds.StudyInstanceUID == pins['study']
        assert ds.FrameOfReferenceUID == pins['frameOfReference']
        assert ds.SeriesDescription.endswith(f"Gated, {rec['percent']}.0%A")
        assert list(ds.ImageOrientationPatient) == [1, 0, 0, 0, 1, 0]
        assert (ds.Rows, ds.Columns) == SHAPE[1:]
        assert ds.SliceThickness == DZ and list(ds.PixelSpacing) == [PITCH, PITCH]
        x, y, z = ds.ImagePositionPatient
        assert (x, y) == LPS_ZERO[:2]
        s = round((z - LPS_ZERO[2]) / DZ)
        assert 0 <= s < SHAPE[0] and z == LPS_ZERO[2] + s * DZ
        assert rec['ctSha256'][s] == digest
        assert ds.SOPInstanceUID not in lookup
        lookup[ds.SOPInstanceUID] = s
        assert ds.PhotometricInterpretation == 'MONOCHROME2'
        assert ds.RescaleSlope == 1 and ds.RescaleIntercept == -1000
        # One global display window [-1000, 500] in the source rescaled CT units.
        pixels = ds.pixel_array[::-1].astype(np.float64)
        image[s] = np.clip(np.rint(pixels * (255 / 1500)), 0, 255).astype(np.uint8)
    assert linked == set(lookup)
    return rt, image, lookup


def raster(contours, lookup):
    """Union CLOSED_PLANAR polygons of one label at the original pixel centres."""
    mask = np.zeros(SHAPE, dtype=bool)
    repeated = 0
    for contour in contours:
        assert contour.ContourGeometricType == 'CLOSED_PLANAR'
        ref, = contour.ContourImageSequence
        s = lookup[ref.ReferencedSOPInstanceUID]
        points = np.asarray(contour.ContourData, dtype=np.float64).reshape(-1, 3)
        assert len(points) == contour.NumberOfContourPoints
        assert np.max(np.abs(points[:, 2] - LPS_ZERO[2] - s * DZ)) < 0.001
        x, y = (points[:, :2] - LPS_ZERO[:2]).T / PITCH
        assert x.min() >= 0 and y.min() >= 0 and x.max() < SHAPE[2] and y.max() < SHAPE[1]
        rows, cols = polygon(y, x, shape=SHAPE[1:])
        rows = SHAPE[1] - 1 - rows
        repeated += int(mask[s, rows, cols].sum())
        mask[s, rows, cols] = True
    return mask, repeated


def sections(key, start, inside, grey):
    """Delta-coded run starts, lengths and grayscale voxels in slice-row-column order."""
    edges = np.diff(np.pad(inside.astype(np.int8), ((0, 0), (0, 0), (1, 1))), axis=2)
    s, r, c = np.nonzero(edges == 1)
    lengths = np.nonzero(edges == -1)[2] - c
    starts = np.ravel_multi_index((s + start[0], r + start[1], c + start[2]), SHAPE)
    pixels = grey[inside]
    assert lengths.min() > 0 and lengths.sum() == len(pixels)
    raw = (np.diff(starts, prepend=0).astype('<u4').tobytes() +
           lengths.astype('<u2').tobytes() + pixels.tobytes())
    meta = dict(key=key, origin=start.tolist(), size=list(inside.shape), runs=len(starts),
                voxels=len(pixels), ctSha256=sha(pixels))
    return meta, raw


def compressed(name, raw):
    payload = gzip.compress(raw, compresslevel=7, mtime=0)
    (CACHE / name).write_bytes(payload)
    return dict(file='breath-images/' + name, rawBytes=len(raw), bytes=len(payload),
                rawSha256=sha(raw), sha256=sha(payload))


def context(phase_id, ct, boxes):
    # Keep the thorax and adjacent upper abdomen. Stop just above the highest
    # lung contour, excluding the more superior images. No resampling in Z.
    origin = [6, 99, 75]
    stride = [1, 3, 3]
    shape = [122, 100, 132]
    last = [a + (n - 1) * step for a, n, step in zip(origin, shape, stride)]
    for record in boxes[:2]:
        for i in range(3):
            start = record['origin'][i]
            assert origin[i] <= start and start + record['size'][i] - 1 <= last[i]
    region = tuple(slice(a, b + 1, step) for a, b, step in zip(origin, last, stride))
    voxels = ct[region]
    assert list(voxels.shape) == shape
    return dict(shape=shape, origin=origin, stride=stride,
                **compressed(f'context-{phase_id}.gz', voxels.tobytes()))


def vertex_samples(points, mask, grey):
    """Take the nearest labelled CT voxel at each half-grid surface vertex."""
    base = np.floor(points).astype(np.int32)
    frac = points - base
    assert np.all((frac == 0) | (frac == 0.5))
    # At a centre shared by several active corners all are equidistant.
    # Use first matching corner in slice, row, column order.
    found = np.zeros(len(points), dtype=bool)
    values = np.empty(len(points), np.uint8)
    for offset in np.ndindex(2, 2, 2):
        ids = np.flatnonzero(~found & np.all(frac * 2 >= offset, axis=1))
        if not len(ids):
            continue
        corners = tuple((base[ids] + offset).T)
        take = mask[corners]
        values[ids[take]] = grey[corners][take]
        found[ids[take]] = True
    assert found.all()
    return values


def surface(stem, start, inside, grey):
    mask = np.pad(inside, 1)
    vertices, faces, _, _ = marching_cubes(mask, 0.5, gradient_direction='ascent')
    samples = vertex_samples(vertices, mask, np.pad(grey, 1))
    # Index order (slice, row, column) -> display axes (column, slice, row)
    # is an even permutation. Preserve the winding and every triangle.
    xyz = ((vertices + start - 1)[:, [2, 0, 1]] * STEP + ZERO) / 1000
    xyz.astype('<f4').tofile(CACHE / (stem + '.xyz'))
    faces.astype('<u4').tofile(CACHE / (stem + '.tri'))
    samples.tofile(CACHE / (stem + '.gray'))
    return dict(vertices=len(xyz), triangles=len(faces))


def phase(pins, rec):
    percent = rec['percent']
    phase_id = percent // 10
    rt, ct, lookup = study_frame(pins, rec)
    names = {item.ROIName: item for item in rt.StructureSetROISequence}
    contours = {item.ReferencedROINumber: item.ContourSequence for item in rt.ROIContourSequence}
    coverage = np.zeros(SHAPE, np.uint8)
    parts, records, chunks = [], [], []
    for source_name, suffix, title in REGIONS:
        key = f'ct-breath-{suffix}'
        label = f'{source_name}_c{percent:02}'
        region = names.pop(label)
        assert region.ROIGenerationAlgorithm == 'SEMIAUTOMATIC'
        assert region.ReferencedFrameOfReferenceUID == pins['frameOfReference']
        roi = contours[region.ROINumber]
        mask, repeated = raster(roi, lookup)
        coverage += mask
        box, = find_objects(mask, max_label=1)
        start = np.array([d.start for d in box])
        inside = mask[box]
        grey = ct[box]
        record, raw = sections(key, start, inside, grey)
        records.append(record)
        chunks.append(raw)
        geometry = surface(f'{phase_id}-{key}', start, inside, grey)
        parts.append(dict(key=key, title=title, labels=[label], roiNumber=int(region.ROINumber),
                          generationAlgorithm=region.ROIGenerationAlgorithm, contours=len(roi),
                          voxels=record['voxels'], repeatedPixels=repeated,
                          touchesEdge=any(d.start == 0 or d.stop == n for d, n in zip(box, SHAPE)),
                          volumeMl=round(record['voxels'] * VOXEL_MM3 / 1000, 1), **geometry))
    entry = compressed(f'ct-breath-{phase_id}.gz', b''.join(chunks))
    total = round(sum(p['voxels'] for p in parts[:2]) * VOXEL_MM3 / 1000)
    print(f"{percent}% · {total} mL in lung contours, {entry['bytes']:,} bytes of masked CT", flush=True)
    return dict(phase=phase_id, percent=percent, caption=f'{percent}% respiratory phase',
                volumeMl=total, parts=parts, overlappingVoxels=int((coverage > 1).sum()),
                omittedLabels=sorted(names), ctSeries=rec['ct'], rtSeries=rec['rt'],
                sections=dict(parts=records, **entry), image=context(phase_id, ct, records))


def build():
    if not __debug__:
        raise RuntimeError('Enable Python assertions to verify DICOM geometry and attribution.')
    registered = json.loads((ROOT / 'research/sources.json').read_text())['sources']
    source, = [s for s in registered if s['id'] == SOURCE]
    assert source['license_verified'] and source['license'] == 'CC BY 3.0'
    assert source['url'] == 'https://doi.org/10.7937/K9/TCIA.2016.ELN8YGLE'
    pins = json.loads(PINS.read_text())
    assert [r['percent'] for r in pins['phases']] == list(range(0, 100, 10))
    frames = [phase(pins, rec) for rec in pins['phases']]
    model = dict(
        id='ct-breath', title='Chest', subtitle='Respiratory 4D CT · Lung cancer', source=SOURCE,
        method='One lung cancer case. A radiation oncologist delineated treatment regions. The DICOM contours are marked semiautomatic. Grayscale comes from matching CT slices. The trachea is cropped and labels can overlap.',
        timing='Ten respiratory phase bins. Playback uses an illustrative 400 ms per bin. The phases track breathing. Cardiac timing is unavailable.',
        measurement='Each volume counts CT voxel centres inside the corresponding treatment contours. The total combines the two lung labels. These estimates cannot measure airflow.',
        transform='DICOM patient millimetres (x, y, z) to viewer metres (x, z, −y) / 1000. Rows reversed when rasterizing so increasing row points anteriorly. One fixed origin for every phase.',
        surface='Full-grid marching cubes on the union of CLOSED_PLANAR polygons for each region. Background padding closes scan-edge contours. Every triangle retained. Draco position quantization at 18 bits per mesh.',
        intensity='Rescale slope 1, intercept −1000. Clip to [−1000, 500] and map linearly to 8-bit grayscale. Each vertex uses a nearest labelled voxel, converted from sRGB gray to linear RGB. No optical colors.',
        context='The background shows a thoracic crop with every third row and column from slices 6–127. Some tracheal and esophageal contours extend above this crop.',
        frameMs=400, grid=GRID, voxelMm3=VOXEL_MM3, frames=frames,
    )
    upstream = dict(record=source['url'], version=source['version'], license=source['license'],
                    collection='4D-Lung', citation=CITATION, study=pins['study'], seriesUrl=URL,
                    files='pipeline/build-breath-images.json', inputSha256=sha(PINS.read_bytes()),
                    ctSlicesPerPhase=142, geometry='DICOM LPS mm, columns, source rows and ascending slices',
                    affineMm=[[PITCH, 0, 0, LPS_ZERO[0]], [0, PITCH, 0, LPS_ZERO[1]],
                              [0, 0, DZ, LPS_ZERO[2]], [0, 0, 0, 1]])
    catalog = dict(sources={SOURCE: source}, upstream=upstream, models=[model])
    (CACHE / 'models.json').write_text(json.dumps(catalog, ensure_ascii=False, indent=1) + '\n')
    subprocess.run(['node', str(ROOT / 'pipeline/build-breath-images.mjs')], check=True)


if __name__ == '__main__':
    build()

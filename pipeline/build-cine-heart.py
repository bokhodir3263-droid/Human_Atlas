"""Rebuild the measured left atrial cine MRI example from a pinned ZIP prefix.

Use the same environment as build-specimens.py. The input is the published
crop with reference segmentations, never the prediction or atlas folders.
"""
import gzip
import hashlib
import json
from pathlib import Path
import struct
import subprocess
import zlib

import nibabel as nib
import numpy as np
from scipy.ndimage import label
from skimage.measure import marching_cubes

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "pipeline/.cache/cine-heart"
DATA = ROOT / "data"
OUT = DATA / "cine-heart"
SOURCE = "cine-heart"
PART = "cine-la"
CASE = "HLTH01"
TITLE = "Left atrium"
DOI = "https://doi.org/10.5281/zenodo.13645121"
PAPER = "https://doi.org/10.1109/TMI.2025.3526364"
LOADER = ("https://github.com/cgalaz01/aladdin_cmr_la/blob/"
          "f3fb737c6bb116cb19c128be1952616f8df159e7/src/loader/data_generator.py#L212")
ARCHIVE = "https://zenodo.org/records/13645121/files/aladdin_cmr_la_data.zip"
PREFIX = f"data/train/{CASE}/"
PHASES = range(20)
END = 3720662  # Inclusive. Byte END+1 begins the next subject's directory.
RANGE_SHA = "729f0d76f60b42831d90b9c2cc2b15525d7332b7d88eaa9dd2f510ea7c8ba362"


def sha(blob):
    return hashlib.sha256(blob).hexdigest()


def read_archive():
    CACHE.mkdir(parents=True, exist_ok=True)
    path = CACHE / f"0-{END}.bin"
    if not path.is_file():
        part = path.with_suffix(".part")
        subprocess.run(["curl", "--fail", "--silent", "--show-error", "--location", "--retry", "2",
                        "--max-time", "120", "--range", f"0-{END}", "--max-filesize", str(END + 1),
                        ARCHIVE, "-o", str(part)], check=True)
        if sha(part.read_bytes()) != RANGE_SHA:
            raise ValueError("Upstream ZIP prefix changed. Recheck Zenodo.")
        part.replace(path)
    data = path.read_bytes()
    if len(data) != END + 1 or sha(data) != RANGE_SHA:
        raise ValueError("Unexpected ZIP prefix")
    # Only complete, ordinary local ZIP records occur in this pinned range.
    records = {}
    pos = 0
    while pos < len(data):
        sig, _, flags, method, _, _, crc, stored, size, n, extra = struct.unpack_from("<I5H3I2H", data, pos)
        if sig != 0x04034B50 or flags or method not in (0, 8):
            raise ValueError("Unexpected ZIP record")
        pos += 30
        name = data[pos:pos+n].decode("utf8")
        pos += n + extra
        chunk = data[pos:pos+stored]
        pos += stored
        decoded = zlib.decompress(chunk, -15) if method == 8 else chunk
        if len(decoded) != size or zlib.crc32(decoded) != crc:
            raise ValueError("Invalid compressed member " + name)
        if name.endswith("/"):
            continue
        if name in records:
            raise ValueError("Duplicate member")
        records[name] = decoded
    required = {f"{PREFIX}{subdir}/{i:02}.nii.gz" for i in PHASES for subdir in ("images", "segmentations")}
    if set(records) != required or pos != len(data):
        raise ValueError("Incomplete cine series")
    return records


def read_series(records):
    frames = []
    affine = None
    for i in PHASES:
        arrays, inputs = {}, {}
        for folder in ("images", "segmentations"):
            file = f"{PREFIX}{folder}/{i:02}.nii.gz"
            original = records[file]
            nii = nib.Nifti1Image.from_bytes(gzip.decompress(original))
            if nii.shape != (96, 96, 36) or nii.header.get_xyzt_units()[0] != "mm":
                raise ValueError("Unexpected image dimensions or units")
            if affine is None:
                affine = nii.affine.copy()
                if not np.allclose(affine, [[-1.72, 0, 0, 8], [0, -1.72, 0, 0],
                                           [0, 0, 2, 6], [0, 0, 0, 1]], rtol=0, atol=1e-6):
                    raise ValueError("Recheck orientation and voxel pitch")
            if not (np.array_equal(nii.affine, affine) and np.allclose(nii.get_qform(), affine)
                    and np.array_equal(nii.get_sform(), affine)):
                raise ValueError("Co-registration or orientation changed")
            raw = np.asarray(nii.dataobj)
            record = dict(file=file, bytes=len(original), sha256=sha(original))
            if folder == "images":
                if raw.dtype != np.float64 or not np.isfinite(raw).all() or raw.min() < 0 or raw.max() > 1:
                    raise ValueError("Unexpected MRI intensity format")
                record["float64Sha256"] = sha(raw.astype("<f8").tobytes(order="F"))
            else:
                expected = [0, 1, 2, 3] if i == 0 else [0, 1]
                if np.unique(raw).tolist() != expected:
                    raise ValueError("Recheck segmentation labels")
                # The authors' reference loader uses == 1. The additional
                # values at phase zero have no assigned meaning in the app.
                record["otherLabelVoxels"] = {str(k): int((raw == k).sum()) for k in expected if k > 1}
                raw = raw == 1
                record["binarySha256"] = sha(raw.astype(np.uint8).tobytes(order="F"))
                if label(raw)[1] != 1:
                    raise ValueError("Expected one connected cavity label")
            # Display storage (slice, row, column) = (k, 95-j, i). A reversal
            # and a permutation only, shared by images, masks and geometry.
            arrays[folder] = np.ascontiguousarray(raw.transpose(2, 1, 0)[:, ::-1, :])
            inputs[folder] = record
        frames.append((arrays["images"], arrays["segmentations"], inputs))
    return frames, affine


def glb(positions, colors, triangles, phase):
    # glTF 2.0, one indexed mesh, linear RGB. Normal generation uses the
    # atlas's standard two-pass lighting treatment for voxel surfaces.
    if len(positions) >= 65535 or triangles.min() < 0 or triangles.max() >= len(positions):
        raise ValueError("Unexpected topology")
    buffer = bytearray()
    views = []
    accessors = []
    for a, kind, component, target in [(positions, "VEC3", 5126, 34962), (colors, "VEC3", 5126, 34962),
                                        (triangles.astype("<u2").ravel(), "SCALAR", 5123, 34963)]:
        accessors.append(dict(bufferView=len(views), componentType=component, count=len(a), type=kind))
        views.append(dict(buffer=0, byteOffset=len(buffer), byteLength=a.nbytes, target=target))
        buffer.extend(a.tobytes())
        buffer.extend(bytes(-len(buffer) % 4))
    accessors[0].update(min=positions.min(axis=0).tolist(), max=positions.max(axis=0).tolist())
    asset = dict(version="2.0", generator="Human Atlas · build-cine-heart.py",
                 copyright=f"Galazis et al., Aladdin 3D cine MRI, {DOI}, CC BY 4.0. "
                           "Derived reference-label surface with sampled MR signal.")
    extras = dict(name=PART, phase=phase, subject=CASE, label=1,
                  license="https://creativecommons.org/licenses/by/4.0/")
    description = dict(asset=asset,
                       scene=0, scenes=[dict(nodes=[0])], nodes=[dict(name=PART, mesh=0, extras=extras)],
                       meshes=[dict(name=PART, primitives=[dict(attributes=dict(POSITION=0, COLOR_0=1),
                                                                indices=2, mode=4)])],
                       accessors=accessors, bufferViews=views, buffers=[dict(byteLength=len(buffer))])
    text = json.dumps(description, separators=(",", ":")).encode("utf8")
    text += b" " * (-len(text) % 4)
    return b"".join([struct.pack("<4sII", b"glTF", 2, 28 + len(text) + len(buffer)),
                     struct.pack("<I4s", len(text), b"JSON"), text,
                     struct.pack("<I4s", len(buffer), b"BIN\0"), buffer])


def surface(mask, gray, pitch, zero, phase):
    # No padding needed. The complete mask stays inside this source crop.
    if any(np.take(mask, [0, -1], axis=a).any() for a in range(3)):
        raise ValueError("Source mask touches a crop boundary")
    v, faces, _, _ = marching_cubes(mask, 0.5, gradient_direction="ascent", allow_degenerate=False)
    xyz = (v[:, [2, 0, 1]] * pitch + zero) / 1000
    a, b, c = xyz[faces].transpose(1, 0, 2)
    if np.sum(a * np.cross(b, c)) < 0:
        faces = faces[:, ::-1]
    # Use the nearest labelled corner of the intersected source cell. Never
    # pick a neighbouring unlabelled structure just outside the contour.
    low = np.floor(v).astype(int)
    high = np.ceil(v).astype(int)
    distance = np.full(len(v), np.inf)
    shades = np.zeros(len(v), dtype=np.uint8)
    for corner in np.ndindex(2, 2, 2):
        coords = np.where(corner, high, low)
        idx = tuple(coords.T)
        d2 = np.sum(((v - coords) * pitch[[1, 2, 0]]) ** 2, axis=1)
        take = mask[idx] & (d2 < distance)
        shades[take] = gray[idx][take]
        distance[take] = d2[take]
    if not np.isfinite(distance).all():
        raise ValueError("No same-label MR sample for a surface vertex")
    code = shades.astype(float) / 255
    linear = np.where(code <= 0.04045, code / 12.92, ((code + 0.055) / 1.055) ** 2.4)
    colors = np.repeat(linear[:, None], 3, axis=1).astype("<f4")
    return glb(xyz.astype("<f4"), colors, faces, phase), len(v), len(faces)


def sparse(mask, gray):
    # Starts are linear offsets in the full, reoriented image grid.
    edges = np.diff(np.pad(mask.astype(np.int8), ((0, 0), (0, 0), (1, 1))), axis=2)
    k, r, c = np.nonzero(edges == 1)
    lengths = np.nonzero(edges == -1)[2] - c
    starts = (k * mask.shape[1] + r) * mask.shape[2] + c
    if not (np.all(lengths > 0) and lengths.sum() == mask.sum()):
        raise ValueError("Invalid run count")
    delta = np.diff(starts, prepend=0).astype("<u4")
    pixels = gray[mask]
    payload = delta.tobytes() + lengths.astype("<u2").tobytes() + pixels.tobytes()
    origin = [int(k.min()), int(r.min()), int(c.min())]
    end = [int(k.max() + 1), int(r.max() + 1), int((c + lengths).max())]
    part = dict(key=PART, labels=[1], origin=origin, size=[v - lo for lo, v in zip(origin, end)],
                runs=len(starts), voxels=len(pixels), graySha256=sha(pixels))
    return payload, part


def write(name, blob, compress=False):
    path = OUT / name
    stored = gzip.compress(blob, compresslevel=7, mtime=0) if compress else blob
    path.write_bytes(stored)
    result = dict(file=path.relative_to(DATA).as_posix(), bytes=len(stored), sha256=sha(stored))
    if compress:
        result.update(rawBytes=len(blob), rawSha256=sha(blob))
    return result


def build():
    source, = [s for s in json.loads((ROOT / "research/sources.json").read_text())["sources"]
               if s["id"] == SOURCE]
    if not (source["license_verified"] and source["license"] == "CC BY 4.0" and source["url"] == DOI):
        raise ValueError("Check source, distribution terms and attribution")
    series, affine = read_series(read_archive())
    OUT.mkdir(exist_ok=True)
    upstream = dict(record=DOI, version=source["version"], license=source["license"], paper=PAPER,
                    authorLabelSelection=LOADER, archive=ARCHIVE, archiveBytes=424994369,
                    archiveMd5="4dc201db81dd92d5cafc923a6cc86599",
                    ranges=[dict(start=0, end=END, sha256=RANGE_SHA)], case=CASE,
                    sourceShape=[96, 96, 36], niftiAffineMm=affine.tolist(), label=1)
    pitch = np.array([-affine[0, 0], affine[2, 2], -affine[1, 1]])
    zero = -pitch * np.array([47.5, 17.5, 47.5])
    grid = dict(shape=[36, 96, 96], zero=dict(zip("xyz", zero.tolist())), step=dict(zip("xyz", pitch.tolist())),
                axes=["k", "95-j", "i"], units="mm")
    voxel_volume = abs(np.linalg.det(affine[:3, :3]))
    # Preserve every distinct input value. An index byte is a lossless
    # lookup into imageValues, not a linear quantisation of signal.
    source_values = np.stack([img for img, _, _ in series])
    lut = np.unique(source_values)
    if len(lut) != 252:
        raise ValueError("MR sample palette changed")
    white = float(np.percentile(source_values, 99.5))
    gray_lut = np.floor(np.clip(lut / white, 0, 1) * 255 + 0.5).astype(np.uint8)
    frames = []
    for phase, (image, mask, inputs) in enumerate(series):
        indices = np.searchsorted(lut, image).astype(np.uint8)
        if not np.array_equal(lut[indices], image):
            raise ValueError("Cine image failed lossless reconstruction")
        gray = gray_lut[indices]
        blob, vertices, triangles = surface(mask, gray, pitch, zero, phase)
        raw, section = sparse(mask, gray)
        filename = f"atrial-{phase:02}"
        asset = write(filename + ".glb", blob)
        sections = write(filename + "-section.gz", raw, True)
        sections.update(parts=[section], encoding="delta-runs-u32-lengths-u16-gray-u8")
        image_file = write(filename + "-image.gz", indices.tobytes(), True)
        image_file["encoding"] = "imageValues index · uint8"
        count = section["voxels"]
        ml = round(float(count * voxel_volume / 1000), 3)
        part = dict(key=PART, title=TITLE, labels=[1], vertices=vertices, triangles=triangles,
                    voxels=count, volumeMl=ml, touchesEdge=False)
        frames.append(dict(phase=phase, percent=phase * 5, caption=f"{phase*5}% R–R", volumeMl=ml,
                           parts=[part], asset=asset["file"], bytes=asset["bytes"], sha256=asset["sha256"],
                           sections=sections, image=image_file, inputs=inputs))
    model = dict(
        id=SOURCE, title=TITLE, source=SOURCE, subtitle="3D cine MRI · HLTH01",
        method="One volunteer, 20 ECG-gated 3D MRI phases. Expert reference contours define the left atrial "
               "cavity. The pulmonary veins and appendage are excluded. Grayscale shows normalized MR signal "
               "from the same phase. The contour does not measure wall thickness or flow.",
        timing="Phase 0 starts at the ECG R peak. The acquisition uses view sharing. "
               "Playback at 110 ms per phase is illustrative. No intermediate shapes are generated.",
        measurement="Label volume equals the count of included voxels times the NIfTI voxel volume. "
                    "Values describe this case and contour definition.",
        transform="Use the released NIfTI affine, centre the crop and orient X left, Y superior, Z anterior. "
                  "Display in metres. The original scanner coordinates are unavailable.",
        frameMs=110, voxelMm3=float(voxel_volume), grid=grid, frames=frames,
        displayWindow=dict(black=0, white=white, upperPercentile=99.5,
                           scope="All voxels across all 20 supplied crops"),
        imageValues=lut.tolist(), imageGray=gray_lut.tolist())
    catalog = dict(sources={SOURCE: source}, upstream=upstream, models=[model])
    (DATA / "catalog/cine-heart.json").write_text(json.dumps(catalog, ensure_ascii=False, indent=1) + "\n")
    print(len(frames), "cine MRI phases,", sum(f["bytes"]+f["sections"]["bytes"]+f["image"]["bytes"]
          for f in frames), "bytes")


if __name__ == "__main__":
    build()

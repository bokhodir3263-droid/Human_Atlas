"""Pack the Duke PROMISE pm0027 cardiac labels on their original grid.

Run in the same Python environment as build-specimens.py. No meshes are
modified, no surface interpolation or CT intensities enter these files.
"""
import gzip
import hashlib
import json
from pathlib import Path
import subprocess
from zipfile import ZipFile

import nibabel as nib
import numpy as np
from scipy.ndimage import find_objects

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
CACHE = ROOT / "pipeline/.cache/textures"
OUT = DATA / "cardiac-sections"
PIN = "00195910521e80c65187e9603d90da56c78d363307dca0c57b6690dbc7605f4e"


def sha(data):
    return hashlib.sha256(data).hexdigest()


def source_zip(upstream):
    if upstream["sha256"] != PIN:
        raise ValueError("Duke release has changed")
    path = ROOT / "pipeline/.cache/sio/duke.zip"
    if not path.is_file():
        path = CACHE / "duke.zip"
    if not path.is_file():
        CACHE.mkdir(exist_ok=True, parents=True)
        subprocess.run(["curl", "-fsSL", "--retry", "3", upstream["url"], "-o", path], check=True)
    with path.open("rb") as stream:
        if hashlib.file_digest(stream, "sha256").hexdigest() != PIN:
            raise ValueError("Duke archive checksum mismatch")
    return path


def runs(grid, box, part):
    # KJI storage. Each contiguous run spans a single row in i.
    label, = part["labels"]
    mask = grid[box] == label
    edges = np.diff(np.pad(mask.astype(np.int8), ((0, 0), (0, 0), (1, 1))), axis=2)
    k, j, i = np.nonzero(edges == 1)
    lengths = np.nonzero(edges == -1)[2] - i
    origin = [d.start for d in box]
    starts = ((k + origin[0]) * grid.shape[1] + j + origin[1]) * grid.shape[2] + i + origin[2]
    if not (np.all(lengths > 0) and lengths.sum() == part["voxels"]):
        raise ValueError("Missing voxels for " + part["key"])
    deltas = np.diff(starts, prepend=0).astype("<u4")
    raw = deltas.tobytes() + lengths.astype("<u2").tobytes()
    metadata = dict(key=part["key"], labels=[label], voxels=part["voxels"], runs=len(starts),
                    origin=origin, size=list(mask.shape))
    return metadata, raw


def build():
    catalog = json.loads((DATA / "catalog/specimens.json").read_text())
    source = catalog["sources"]["duke-heart"]
    upstream = catalog["inputs"]["duke.zip"]
    registered = json.loads((ROOT / "research/sources.json").read_text())["sources"]
    if source not in registered or not source["license_verified"] or source["license"] != "CC BY":
        raise ValueError("Recheck Duke release terms")
    beat, = [m for m in catalog["models"] if m["id"] == "beat"]
    if [frame["phase"] for frame in beat["frames"]] != list(range(0, 100, 10)):
        raise ValueError("Unexpected ECG phase sequence")
    meta = dict(source=source, input=upstream, format="duke-label-1",
                model=beat["id"], axes=["k", "j", "i"],
                method="Original full-grid segmentation labels 1–5. Other labels and background omitted. "
                       "NIfTI i, k and j increase along display X, Y and Z. No CT intensity values.",
                frames=[])
    OUT.mkdir(exist_ok=True)
    with ZipFile(source_zip(upstream)) as archive:
        for frame in beat["frames"]:
            path = frame["file"]
            phase = frame["phase"]
            content = archive.read(path)
            if sha(content) != frame["inputSha256"] or not path.startswith("pm0027/"):
                raise ValueError("Unexpected Duke phase or source")
            im = nib.Nifti1Image.from_bytes(gzip.decompress(content))
            if im.header.get_xyzt_units()[0] != "mm" or not np.array_equal(im.affine, frame["affine"]):
                raise ValueError("Unexpected source affine or units")
            if not phase:
                center = nib.affines.apply_affine(im.affine, np.array(im.shape) / 2)
                display = np.array([[-1, 0, 0, center[0]], [0, 0, 1, -center[2]],
                                    [0, 1, 0, -center[1]], [0, 0, 0, 1]]) @ im.affine
                if np.count_nonzero(display[:3, :3]) != 3 or np.any(display[[0, 1, 2], [0, 2, 1]] <= 0):
                    raise ValueError("Only axis-aligned Duke input is supported")
                meta.update(affine=frame["affine"], displayMm=display.tolist(), shape=list(im.shape[::-1]))
            if frame["affine"] != meta["affine"] or list(im.shape[::-1]) != meta["shape"]:
                raise ValueError("Duke phases are no longer on the same grid")
            grid = np.asarray(im.dataobj).T
            boxes = find_objects(grid, max_label=5)
            parts, pieces = [], []
            for label, (part, native) in enumerate(zip(frame["parts"], frame["native"]["parts"], strict=True), 1):
                if part["labels"] != [label] or any(part[k] != native[k] for k in ("labels", "key", "voxels")):
                    raise ValueError("GLB levels disagree about segmentation")
                entry, raw = runs(grid, boxes[label-1], part)
                pieces.append(raw)
                parts.append(entry)
            if len(parts) != 5:
                raise ValueError("Unexpected number of labels")
            # Independent hash of the source masks, including every zero.
            retained = np.where(grid <= 5, grid, 0).astype(np.uint8)
            raw = b"".join(pieces)
            encoded = gzip.compress(raw, compresslevel=7, mtime=0)
            file = OUT / f"pm0027-{phase}.gz"
            file.write_bytes(encoded)
            meta["frames"].append(dict(
                phase=phase, sourceFile=path, inputSha256=frame["inputSha256"],
                geometrySha256=frame["sha256"], nativeGeometrySha256=frame["native"]["sha256"],
                file=file.relative_to(DATA).as_posix(), bytes=len(encoded), rawBytes=len(raw),
                sha256=sha(encoded), gridSha256=sha(retained), parts=parts))
    (DATA / "catalog/cardiac-sections.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1) + "\n")
    print("Packed", len(meta["frames"]), "Duke label maps,", sum(f["bytes"] for f in meta["frames"]), "bytes")


if __name__ == "__main__":
    build()

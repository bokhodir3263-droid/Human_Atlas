"""Build matched RGB volumes and CT volumes from the aligned VOXEL-MAN SIO v1 TIFFs.

Run with the same Python environment as build-specimens.py. The source archive
and SIO catalog must be the pinned originals. No new model geometry is created.
"""
import gzip
import hashlib
import io
import json
from pathlib import Path
import subprocess
from zipfile import ZipFile

import numpy as np
from PIL import Image
from scipy.ndimage import find_objects

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
CACHE = ROOT / "pipeline/.cache/textures"
CACHE.mkdir(exist_ok=True, parents=True)
OUT = DATA / "textures"
OUT.mkdir(exist_ok=True)
SOURCE_SHA = "b45f2f965b7ed6577b3ab78dd74eb0cab3d44a52c6e8c97dd80981747c56120b"
FIRST, SLICES, ROWS, COLS = 1256, 774, 330, 573


def sha(data):
    return hashlib.sha256(data).hexdigest()


def load_source(catalog):
    upstream = catalog["inputs"]["sio.zip"]
    if upstream["sha256"] != SOURCE_SHA:
        raise ValueError("Unexpected VOXEL-MAN archive pin")
    # Reuse the source archive when it is present. No raw images in git.
    path = ROOT / "pipeline/.cache/sio/sio.zip"
    if not path.is_file():
        path = CACHE / "sio.zip"
    if not path.is_file():
        subprocess.run(["curl", "-fsSL", "--retry", "3", upstream["url"], "-o", path], check=True)
    with path.open("rb") as stream:
        if hashlib.file_digest(stream, "sha256").hexdigest() != SOURCE_SHA:
            raise ValueError("VOXEL-MAN download changed")
    labels = np.empty((SLICES, ROWS, COLS), dtype=np.uint16)
    rgb = np.empty((*labels.shape, 3), dtype=np.uint8)
    ct = np.empty(labels.shape, dtype=np.uint8)
    with ZipFile(path) as archive:
        for i in range(SLICES):
            for key, array in [("labels", labels), ("rgb", rgb)]:
                image = archive.read(f"VOXEL-MAN_segmented-internal-organs/{key}/{key}{FIRST+i}.tif")
                with Image.open(io.BytesIO(image)) as frame:
                    if frame.size != (COLS, ROWS) or frame.mode not in (
                        ("RGB",) if key == "rgb" else ("I;16B", "I;16", "I")
                    ):
                        raise ValueError(f"Unexpected {key} image at {i}")
                    array[i] = np.asarray(frame)
            data = archive.read(f"VOXEL-MAN_segmented-internal-organs/CT/frozenCT{FIRST+i}.tif")
            with Image.open(io.BytesIO(data)) as frame:
                if frame.size != (COLS, ROWS) or frame.mode != "L":
                    raise ValueError(f"Unexpected grayscale CT at {i}")
                ct[i] = np.asarray(frame)
    return labels, rgb, ct


def payload(part, boxes, labels, rgb, ct):
    ids = part["labels"]
    bbox = tuple(slice(min(d.start for d in dims), max(d.stop for d in dims))
                 for dims in zip(*(boxes[i - 1] for i in ids)))
    inside = np.isin(labels[bbox], ids)
    # Ordered X-runs. Delta-code starts in the original source grid. Runs
    # never cross a scanline, so the browser can skip non-intersecting rows.
    edges = np.diff(np.pad(inside.astype(np.int8), ((0, 0), (0, 0), (1, 1))), axis=2)
    i, j, k = np.nonzero(edges == 1)
    lengths = np.nonzero(edges == -1)[2] - k
    starts = (i + bbox[0].start) * ROWS * COLS + (j + bbox[1].start) * COLS + k + bbox[2].start
    pixels = rgb[bbox][inside]
    if not (np.all(lengths > 0) and lengths.sum() == len(pixels) == part["voxels"]):
        raise ValueError("Label coverage mismatch in " + part["key"])
    # Byte arithmetic mod 256. Adjacent pixels tend to have similar G, R-G
    # and B-G. All three original channels are recovered exactly.
    r, g, b = pixels.T
    planes = [np.diff(a, prepend=np.uint8(0)) for a in (g, r - g, b - g)]
    deltas = np.diff(starts, prepend=0).astype("<u4")
    raw = b"".join([deltas.tobytes(), lengths.astype("<u2").tobytes(),
                    *[a.tobytes() for a in planes]])
    grey = ct[bbox][inside]
    return dict(key=part["key"], labels=ids, runs=len(starts), voxels=len(pixels),
                origin=[d.start for d in bbox], size=list(inside.shape), rgbSha256=sha(pixels),
                ctSha256=sha(grey)), raw, grey.tobytes()


def build():
    catalog = json.loads((DATA / "catalog/specimens.json").read_text())
    source = catalog["sources"]["sio"]
    registered = json.loads((ROOT / "research/sources.json").read_text())["sources"]
    if source not in registered or not source["license_verified"] or source["license"] != "CC BY 4.0":
        raise ValueError("Check SIO source and redistribution rights")
    labels, rgb, ct = load_source(catalog)
    boxes = find_objects(labels)
    output = dict(
        source=source, input=catalog["inputs"]["sio.zip"], shape=list(labels.shape),
        firstSlice=FIRST, gridMm=1, axes=["slice", "row", "column"],
        displayMm=["column - 286", "387 - slice", "row - 165"],
        images={key: f"VOXEL-MAN_segmented-internal-organs/{key}/{key}{{1256..2029}}.tif"
                for key in ("rgb", "labels")},
        method="Registered 24-bit cryosection RGB retained losslessly for every voxel in each SIO label set. "
               "Excludes markers and unclassified voxels. Boundary colours approximate surface appearance. "
               "These are reduced, frozen tissue sections from one donor.",
        format="sio-rgb-1", models={}
    )
    output["images"]["ct"] = "VOXEL-MAN_segmented-internal-organs/CT/frozenCT{1256..2029}.tif"
    output["ctMethod"] = "8-bit grayscale frozen CT, no HU calibration. Separate on-demand file in the same order as the masked RGB voxels, one unmodified byte per voxel."
    for model in catalog["models"]:
        if model["source"] != "sio":
            continue
        pieces, parts, grayscale = [], [], []
        for part in model["parts"]:
            entry, raw, grey = payload(part, boxes, labels, rgb, ct)
            grayscale.append(grey)
            pieces.append(raw)
            parts.append(entry)
        raw = b"".join(pieces)
        encoded = gzip.compress(raw, compresslevel=7, mtime=0)
        file = OUT / (model["id"] + ".gz")
        file.write_bytes(encoded)
        ct_out = OUT / (model["id"] + "-ct.gz")
        ct_data = gzip.compress(b"".join(grayscale), compresslevel=6, mtime=0)
        ct_out.write_bytes(ct_data)
        output["models"][model["id"]] = dict(
            ct=dict(file=ct_out.relative_to(DATA).as_posix(), bytes=len(ct_data), sha256=sha(ct_data),
                    rawBytes=sum(map(len, grayscale))),
            file=file.relative_to(DATA).as_posix(), bytes=len(encoded), sha256=sha(encoded),
            rawBytes=len(raw), geometrySha256=model["sha256"], parts=parts,
        )
    (DATA / "catalog/textures.json").write_text(json.dumps(output, ensure_ascii=False, indent=1) + "\n")
    print("Packed", len(output["models"]), "RGB volumes,", sum(m["bytes"] for m in output["models"].values()), "bytes")


if __name__ == "__main__":
    build()

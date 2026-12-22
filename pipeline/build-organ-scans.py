# /// script
# requires-python = ">=3.12"
# dependencies = ["numpy==2.5.5", "tensorstore==0.1.87"]
# ///
"""Whole-organ HiP-CT scans from the Human Organ Atlas (ESRF, UCL). CC BY 4.0.

Usage: uv run pipeline/build-organ-scans.py [id ...]

Each scan is one box of voxels from one of the source's own resolution levels. Nothing
is resampled, smoothed or segmented. 16-bit values map linearly to 8 bits over a range
taken from the box itself. Stored bytes are differences along x, then gzip.
Donor and scan fields come from the metadata files the Human Organ Atlas publishes, and
the license from the DataCite record of each DOI. See data/PROVENANCE.md.
"""

import gzip
import hashlib
import json
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
import tensorstore as ts

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data"
BUCKET = "ucl-hip-ct-35a68e99feaae8932b1d44da0358940b"
META_REV = "07096df811f21f973056d978f56e9c29b8e1149b"
META = "https://raw.githubusercontent.com/HumanOrganAtlas/metadata-schemas/" + META_REV + "/metadata/"
# id, organ, Uberon id, metadata record, format, level, box per axis (or None), low and high percentile
SCANS = [
    ("brain", "UBERON:0000955", "LADAF-2021-17_brain_complete-organ_42.4um_bm18", "n5", 3, [(0, 402), (8, 392), (0, 485)], (20, 99.9)),
    ("heart", "UBERON:0000948", "S-20-28_heart_complete-organ_41.84um_bm18", "n5", 3, [(72, 416), (40, 404), (0, 480)], (10, 98.8)),
    ("lung", "UBERON:0002048", "LADAF-2020-27_lung_right_complete-organ_19.61um_bm18", "zarr", 5, None, (5, 95)),
    ("liver", "UBERON:0002107", "LADAF-2020-27_liver_complete-organ_25.25um_bm05", "n5", 4, [(0, 357), (44, 326), (4, 403)], (45, 99.9)),
    ("spleen", "UBERON:0002106", "LADAF-2022-16_spleen_complete-organ_15.75um_bm18", "n5", 4, [(0, 385), (0, 268), (0, 556)], (50, 99.9)),
    ("testis", "UBERON:0000473", "LADAF-2021-17_testis_1_complete-organ_9.595um_bm18", "n5", 4, None, (40, 95)),
    ("uterus", "UBERON:0000995", "AUMC-005_uterus_complete-organ_20.026um_bm18", "n5", 4, None, (60, 99.9)),
    ("placenta", "UBERON:0001987", "MR-1_placenta_overview_19.19um_bm18", "zarr", 5, None, (10, 98.2)),
    ("eye", "UBERON:0000970", "LADAF-2024-39_eye_left_complete-organ_4.234um_bm18", "zarr3", 5, None, (2, 98.8)),
]


def check(ok, message):
    if not ok:
        raise ValueError(message)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def fetch(url):
    request = urllib.request.Request(url, headers={"User-Agent": "open-atlas-builder/1.0"})
    return urllib.request.urlopen(request, timeout=90).read()


def level_between(values):
    """Otsu's threshold: the display level that best separates two gray populations."""
    count, edges = np.histogram(values, 256, (0, 256))
    centers = (edges[1:] + edges[:-1]) / 2
    weight, mass = np.cumsum(count), np.cumsum(count * centers)
    between = (mass[-1] * weight / weight[-1] - mass) ** 2 / np.maximum(weight * (weight[-1] - weight), 1)
    return int(np.argmax(between))


def text(value):
    return None if value in (None, "", "n/a") else str(value)


def level_info(path, kind, level):
    """Voxel size in micrometres at one level, from the store itself."""
    base = f"https://storage.googleapis.com/{BUCKET}/{path}"
    if kind == "n5":
        top = json.loads(fetch(base + "attributes.json"))
        check(top["units"] == ["um"] * 3 and top["axes"] == ["x", "y", "z"], path + " axes")
        return [round(r * f, 4) for r, f in zip(top["resolution"], top["downsamplingFactors"][level])]
    doc = json.loads(fetch(base + (".zattrs" if kind == "zarr" else "zarr.json")))
    scales = (doc if kind == "zarr" else doc["attributes"]["ome"])["multiscales"][0]
    check([(a["name"], a["unit"]) for a in scales["axes"]] == [(k, "micrometer") for k in "xyz"], path + " axes")
    item = next(d for d in scales["datasets"] if d["path"] == str(level))
    return [round(v, 4) for t in item["coordinateTransformations"] if t["type"] == "scale" for v in t["scale"]]


def build(row):
    organ, term, record, kind, level, box, (low, high) = row
    raw_meta = fetch(META + record + ".json")
    meta = json.loads(raw_meta)
    doi = next(v for v in json.dumps(meta).split('"') if "ESRF-DC-" in v)
    doi = "10.15151/" + doi[doi.index("ESRF-DC-") :]
    cite = json.loads(fetch("https://api.datacite.org/dois/" + doi))["data"]["attributes"]
    check("Creative Commons Attribution 4.0 International" in [r["rights"] for r in cite["rightsList"]], doi + " license")
    path = meta["data"]["gcs_url"].split(BUCKET + "/")[1]
    voxel = level_info(path, kind, level)
    store = lambda n: ts.open(
        {"driver": kind, "kvstore": {"driver": "http", "base_url": f"https://storage.googleapis.com/{BUCKET}/", "path": f"{path}{'s' if kind == 'n5' else ''}{n}/"}},
        open=True, read=True,
    ).result()
    data = store(level)
    dims = list(data.shape)
    check(data.dtype.numpy_dtype == np.uint16, record + " type")
    box = box or [(0, n) for n in dims]
    check(all(0 <= a < b <= n for (a, b), n in zip(box, dims)), record + " box")
    voxels = np.asarray(data[tuple(slice(a, b) for a, b in box)].read().result())
    inside = voxels[voxels > 0]
    lo, hi = (int(v) for v in np.percentile(inside, [low, high]))
    # x fastest, then y, then z
    ordered = voxels.transpose(2, 1, 0)
    codes = np.rint(np.clip((ordered.astype(np.float32) - lo) / (hi - lo), 0, 1) * 255).astype(np.uint8)
    # A display level for the 3D view. It is not a tissue segmentation.
    n = [s // 2 * 2 for s in codes.shape]
    halves = codes[: n[0], : n[1], : n[2]].reshape(n[0] // 2, 2, n[1] // 2, 2, n[2] // 2, 2).mean((1, 3, 5))
    surface = level_between(halves)
    delta = np.diff(codes, axis=2, prepend=np.uint8(0)).astype(np.uint8)
    packed = gzip.compress(delta.tobytes(), 9, mtime=0)
    name = f"{organ}-{meta['donor']['id'].lower()}"
    file = f"scan/{name}.u8d.gz"
    (OUT / file).write_bytes(packed)
    donor, sample = meta["donor"], meta["sample"]
    solvent = " ".join(filter(None, [text(sample.get("scan_solvent")), f"{sample['scan_solvent_concentration']:g}%" if sample.get("scan_solvent_concentration") else None]))
    entry = {
        "id": name,
        "title": f"{'Right lung' if organ == 'lung' else 'Left eye' if organ == 'eye' else organ.capitalize()}, donor {donor['id']}, {voxel[0]:.0f} µm voxels",
        "kind": "measured",
        "method": "Hierarchical Phase-Contrast Tomography (HiP-CT), beamline " + meta["scan"]["beamline"] + ", ESRF",
        "organ": organ,
        "organId": term,
        "whole": True,
        "donor": {
            "id": donor["id"],
            "age": f"{donor['age']} years" if isinstance(donor["age"], (int, float)) else text(donor["age"]),
            "sex": {"M": "male", "F": "female"}.get(donor["sex"]),
            "medicalInfo": "; ".join(filter(None, [text(donor.get("cause_of_death")) and "cause of death: " + donor["cause_of_death"], text(donor.get("medical_history"))])) or None,
            "note": "Donor details as recorded in the Human Organ Atlas metadata file. Empty fields are not provided by the source.",
        },
        "preparation": "; ".join(filter(None, [
            text(sample.get("fixation_medium")) and "fixed in " + sample["fixation_medium"],
            text(sample.get("stabilisation_medium")) and "held in " + sample["stabilisation_medium"],
            solvent and "scanned in " + solvent,
        ])) or None,
        "scanDate": meta["scan"]["date"],
        "dataset": cite["titles"][0]["title"],
        "datasetPage": "https://doi.org/" + doi,
        "doi": doi,
        "license": "CC BY 4.0",
        "cite": f"Publications using this data must cite the DOI {doi}. The Human Organ Atlas also encourages citing https://doi.org/10.1126/sciadv.adz2240.",
        "store": f"{kind}://gs://{BUCKET}/{path}",
        "metadata": {"file": META + record + ".json", "sha256": sha(raw_meta)},
        "level": level,
        "levelDimensions": dims,
        "fullDimensions": list(store(0).shape),
        "origin": [a for a, _ in box],
        "size": [b - a for a, b in box],
        "voxelMicrometres": voxel,
        "axes": ["x", "y", "z"],
        "order": "x fastest, then y, then z",
        "file": file,
        "encoding": "delta-x-gzip",
        "bytes": len(packed),
        "sha256": sha(packed),
        "rawBytes": int(codes.size),
        "rawSha256": sha(codes.tobytes()),
        "window": [lo, hi],
        "windowFrom": f"percentiles {low} and {high} of this box, chosen for this atlas",
        "surfaceLevel": surface,
        "sourceRange": [int(voxels.min()), int(voxels.max())],
        "clippedLow": round(float((voxels < lo).mean()), 4),
        "clippedHigh": round(float((voxels > hi).mean()), 4),
        "sourceSha256": sha(ordered.astype("<u2").tobytes()),
    }
    print(name, entry["size"], voxel[0], "µm", round(len(packed) / 1e6, 1), "MB", "window", lo, hi, "surface", surface, flush=True)
    return entry


def main():
    only = set(sys.argv[1:])
    target = OUT / "catalog/organ-scans.json"
    old = {s["organ"]: s for s in json.loads(target.read_text())["scans"]} if only and target.exists() else {}
    rows = [r for r in SCANS if not only or r[0] in only]
    with ThreadPoolExecutor(3) as pool:
        for entry in pool.map(build, rows):
            old[entry["organ"]] = entry
    scans = [old[r[0]] for r in SCANS if r[0] in old]
    target.write_text(json.dumps({
        "source": "Human Organ Atlas (ESRF)",
        "paper": "https://doi.org/10.1126/sciadv.adz2240",
        "metadataRevision": META_REV,
        "note": "Nine organs from seven donors. The scans are not placed in the 3D bodies and are not compared with each other.",
        "scans": scans,
    }, ensure_ascii=False, indent=1) + "\n")


main()

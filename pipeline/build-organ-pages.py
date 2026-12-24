"""Prepare the small files of the organ pages from the cache written by fetch-organ-pages.py.

Usage: python3 pipeline/build-organ-pages.py [spine ear eye muscle cell ecg walking]
Then:  node pipeline/pack-organ-pages.mjs
The eye comes from data/body: run node pipeline/unpack-eye.mjs before its step.

Needs numpy, scipy, scikit-image, nibabel and Pillow. Every volume is stored on its own regular grid, and every
position is in millimetres of one display frame: x to the patient's left, y up, z to the front. Microscope
samples have no direction in the body, so their axes are the axes of the recording.
"""
import ast
import csv
import gzip
import hashlib
import json
import struct
import sys
import zlib
from pathlib import Path

import numpy as np
from scipy import ndimage as nd

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "pipeline/.cache/organ-pages"
OUT = ROOT / "data/organ-pages"
MESH = CACHE / "mesh"
CHOICE = json.loads((ROOT / "pipeline/organ-pages.json").read_text())


def store(name, array, delta=True):
    """Write bytes as gzip. Neighbouring gray values differ little, so columns are stored as steps."""
    a = np.ascontiguousarray(array)
    raw = a.tobytes()
    if delta:
        assert a.dtype == np.uint8 and a.ndim == 3
        d = a.copy()
        d[:, :, 1:] = a[:, :, 1:] - a[:, :, :-1]
        packed = gzip.compress(d.tobytes(), 9, mtime=0)
    else:
        packed = gzip.compress(raw, 9, mtime=0)
    (OUT / name).write_bytes(packed)
    return {
        "file": "organ-pages/" + name,
        "bytes": len(packed),
        "sha256": hashlib.sha256(packed).hexdigest(),
        "rawBytes": len(raw),
        "rawSha256": hashlib.sha256(raw).hexdigest(),
        "encoding": "delta-column-gzip" if delta else "gzip",
    }


def gray(a, low, high):
    return np.clip((a.astype(np.float32) - low) / (high - low) * 255 + 0.5, 0, 255).astype(np.uint8)


def shell(mask, spacing, cell, sigma=0.0):
    """Boundary of a mask as a mesh, in array order and millimetres. Between slices the signed distance to the
    boundary is interpolated, so thick slices do not leave steps. `cell` is the size of the marching cubes."""
    from skimage.measure import marching_cubes

    pad = np.pad(mask, 2)
    spacing = np.array(spacing, float)
    inside = nd.distance_transform_edt(pad, sampling=spacing) - nd.distance_transform_edt(~pad, sampling=spacing)
    zoom = spacing / cell
    fine = nd.zoom(inside.astype(np.float32), zoom, order=1, grid_mode=False)
    real = (np.array(pad.shape) - 1) * spacing / (np.array(fine.shape) - 1)
    if sigma:
        fine = nd.gaussian_filter(fine, sigma / real)
    v, f, _, _ = marching_cubes(fine, 0.0, spacing=tuple(real), gradient_direction="ascent")
    return v - 2 * spacing, f


def outward(v, f):
    """Turn the triangles so that the enclosed volume is positive."""
    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
    volume = np.einsum("ij,ij->i", a, np.cross(b, c)).sum() / 6
    return (f if volume > 0 else f[:, ::-1]), abs(float(volume))


def mesh(name, parts):
    """Hand the meshes to pack-organ-pages.mjs. Positions are metres."""
    MESH.mkdir(exist_ok=True)
    listing = []
    for key, v, f, most in parts:
        f, volume = outward(v, f)
        (MESH / f"{name}.{key}.xyz").write_bytes((v / 1000).astype("<f4").tobytes())
        (MESH / f"{name}.{key}.tri").write_bytes(f.astype("<u4").tobytes())
        listing.append({"key": key, "vertices": len(v), "triangles": len(f), "most": most, "mm3": volume})
    (MESH / f"{name}.json").write_text(json.dumps(listing))
    return "organ-pages/" + name + ".glb"


def save(job, record):
    OUT.mkdir(exist_ok=True)
    (CACHE / f"catalog-{job}.json").write_text(json.dumps(record))
    print(job, "done")


# ------------------------------------------------------------------ spine
def mha(path):
    b = path.read_bytes()
    head, p = {}, 0
    while True:
        e = b.index(b"\n", p)
        k, v = b[p:e].decode("latin1").split("=", 1)
        head[k.strip()] = v.strip()
        p = e + 1
        if k.strip() == "ElementDataFile":
            break
    kind = {"MET_SHORT": "<i2", "MET_USHORT": "<u2", "MET_UCHAR": "u1", "MET_FLOAT": "<f4", "MET_INT": "<i4", "MET_DOUBLE": "<f8"}
    d = b[p:]
    if head.get("CompressedData") == "True":
        d = zlib.decompress(d)
    size = [int(x) for x in head["DimSize"].split()]
    matrix = np.array([float(x) for x in head["TransformMatrix"].split()]).reshape(3, 3)
    assert np.allclose(matrix, np.eye(3), atol=1e-6), path.name
    return (
        np.frombuffer(d, kind[head["ElementType"]]).reshape(size[::-1]),
        np.array([float(x) for x in head["ElementSpacing"].split()]),
        np.array([float(x) for x in head["Offset"].split()]),
    )


GRADES = ["Modic", "UP endplate", "LOW endplate", "Spondylolisthesis", "Disc herniation", "Disc narrowing", "Disc bulging", "Pfirrman"]


def grades():
    """The published table: one row per disc, counted from below like the mask labels."""
    source = CACHE / "spine/radiological_gradings.csv"
    out = {}
    with open(source, encoding="utf-8-sig") as f:
        for r in csv.DictReader(f):
            r = {k.strip(): (v or "").strip() for k, v in r.items()}
            out.setdefault(r["Patient"], {})[int(float(r["IVD label"]))] = r
    return out


def people():
    out = {}
    with open(CACHE / "spine/overview.csv", encoding="utf-8-sig") as f:
        for r in csv.DictReader(f):
            r = {k.strip(): (v or "").strip() for k, v in r.items()}
            out[r["new_file_name"]] = r
    return out


def spine():
    table, who, cases = grades(), people(), []
    for patient in CHOICE["spine"]["patients"]:
        labels, step, zero = mha(CACHE / f"spine/masks/{patient}_t2.mha")
        t2, step2, zero2 = mha(CACHE / f"spine/images/{patient}_t2.mha")
        t1, step1, zero1 = mha(CACHE / f"spine/images/{patient}_t1.mha")
        assert labels.shape == t2.shape and np.allclose(step, step2, atol=1e-4) and np.allclose(zero, zero2, atol=1e-2), patient
        moved = t1.shape != t2.shape or not np.allclose(step1, step, atol=1e-4) or not np.allclose(zero1, zero, atol=0.05)
        if moved:
            # Same patient space, another grid: read the T1 image at the positions of the T2 samples.
            at = [((np.arange(n) * step[2 - i] + zero[2 - i]) - zero1[2 - i]) / step1[2 - i] for i, n in enumerate(t2.shape)]
            t1 = nd.map_coordinates(t1.astype(np.float32), np.meshgrid(*at, indexing="ij"), order=1, mode="constant")
        # Crop to the labelled spine with room for skin, muscle and belly around it.
        found = np.argwhere(labels > 0)
        room = np.array([18, 0, 0]) / step[2], np.array([0, 45, 0]) / step[1]
        low = np.floor(found.min(0) - [room[0][0], room[1][1], 99]).astype(int).clip(0)
        high = np.ceil(found.max(0) + 1 + [room[0][0], room[1][1] * 0.8, 99]).astype(int)
        high = np.minimum(high, labels.shape)
        cut = tuple(slice(a, b) for a, b in zip(low, high))
        labels, t1, t2 = labels[cut], t1[cut], t2[cut]
        zero = zero + low[::-1] * step
        # Scanner frame: x left, y back, z up. Rows of the stored slices run upward, columns to the back.
        middle = np.array([zero[i] + (labels.shape[2 - i] - 1) * step[i] / 2 for i in range(3)])
        order = (2, 0, 1)  # slices left-right, rows up, columns front-back
        size = [labels.shape[1], labels.shape[0], labels.shape[2]]
        case = {
            "id": f"spine-{patient}",
            "patient": patient,
            "axes": ["z", "y", "x"],
            "size": size,
            "step": [round(-step[1], 5), round(step[2], 5), round(step[0], 5)],
            "zero": [round(-(zero[1] - middle[1]), 4), round(zero[2] - middle[2], 4), round(zero[0] - middle[0], 4)],
            "t1Resampled": bool(moved),
            "images": [],
            "parts": [],
        }
        for key, a in (("t2", t2), ("t1", t1)):
            lo, hi = np.percentile(a, [1, 99.6])
            case["images"].append({"key": key, "window": [round(float(lo), 1), round(float(hi), 1)], **store(f"spine-{patient}-{key}.gz", gray(a, lo, hi).transpose(order))})
        code = labels.astype(int)
        code = np.where(code > 200, code - 200 + 20, np.where(code == 100, 40, code)).astype(np.uint8)
        case["labels"] = store(f"spine-{patient}-labels.gz", code.transpose(order), delta=False)
        meshes = []
        voxel = float(np.prod(step))
        rows = table.get(patient, {})
        for value in np.unique(code)[1:]:
            mask = code == value
            kind = "canal" if value == 40 else "disc" if value > 20 else "vertebra"
            level = int(value - 20 if kind == "disc" else value) if kind != "canal" else None
            key = "canal" if kind == "canal" else f"{kind}-{level}"
            box = nd.find_objects(mask.astype(np.uint8))[0]
            v, f = shell(mask[box], step[::-1], 1.1, 0.7)
            v = v + [box[i].start * step[2 - i] for i in range(3)]
            xyz = np.stack([v[:, 2] + zero[0] - middle[0], v[:, 0] + zero[2] - middle[2], -(v[:, 1] + zero[1] - middle[1])], 1)
            meshes.append((key, xyz, f, 9000 if kind == "vertebra" else 14000 if kind == "canal" else 3500))
            part = {"key": key, "label": int(value), "kind": kind, "voxels": int(mask.sum()), "mm3": round(int(mask.sum()) * voxel)}
            if level:
                part["level"] = level
            if kind == "disc" and level in rows:
                r = rows[level]
                part["grades"] = {g.lower().replace(" ", "-"): int(float(r[g])) for g in GRADES if r.get(g, "") != ""}
            case["parts"].append(part)
        case["glb"] = mesh(case["id"], meshes)
        info = who.get(f"{patient}_t2", {})
        case["person"] = {"sex": info.get("sex", ""), "born": info.get("birth_date", ""), "scan": {k: info.get(k, "") for k in ("MagneticFieldStrength", "Manufacturer", "SliceThickness", "EchoTime", "RepetitionTime")}}
        print(patient, size, case["step"], "T1 resampled" if moved else "", [p["key"] for p in case["parts"] if p["kind"] == "disc"], sorted(rows))
        cases.append(case)
    save("spine", {"cases": cases})


# ------------------------------------------------------------------ inner ear
def ply(path):
    """Amira writes the vertices, the triangles and then patch tables as text."""
    lines = path.read_text().split("\n")
    n = next(int(s.split()[2]) for s in lines if s.startswith("element vertex"))
    m = next(int(s.split()[2]) for s in lines if s.startswith("element face"))
    at = lines.index("end_header") + 1
    v = np.array(" ".join(lines[at : at + n]).split(), np.float64).reshape(n, -1)[:, :3]
    f = np.array(" ".join(lines[at + n : at + n + m]).split(), np.int64).reshape(m, -1)
    assert (f[:, 0] == 3).all()
    return v, f[:, 1:4]


def ear():
    import nibabel as nib

    ears, meshes = [], []
    for folder in sorted((CACHE / "ear").glob("[FT]*")):
        # Three of the 23 (F12, T03, T08) were published without a surface.
        if not (folder / f"CT/{folder.name}_CT_SURF.ply").exists():
            continue
        d = json.loads((folder / f"{folder.name}_DESC.json").read_text())
        frame = np.array([d["COORD"][k] for k in ("XAXIS", "YAXIS", "ZAXIS")])
        origin = np.array(d["COORD"]["ORIGIN"])
        v, f = ply(folder / f"CT/{folder.name}_CT_SURF.ply")
        turn = float(np.linalg.det(frame))
        local = (v - origin) @ frame.T
        # The modiolus of the cochlea stands upright and all ears are turned alike.
        shown = np.stack([local[:, 0], local[:, 2], -local[:, 1]], 1)
        meshes.append((folder.name, shown, f, 9000))
        marks = {k: [round(float(t), 2) for t in ((np.array(p) - origin) @ frame.T)[[0, 2, 1]] * [1, 1, -1]] for k, p in d["LANDMARKS"].items()}
        _, volume = outward(v, f)
        ears.append({"id": folder.name, "side": d["SIDE"].lower(), "mm3": round(volume, 1), "size": [round(float(t), 1) for t in np.ptp(local, 0)], "handed": round(turn, 2), "marks": marks})
        print(ears[-1])
    folder = CACHE / "ear/F07"
    d = json.loads((folder / "F07_DESC.json").read_text())
    images, middle, case = [], None, {"id": "ear-F07"}
    for key, sub in (("micro", "uCT"), ("clinical", "CT")):
        n = nib.load(folder / f"{sub}/F07_{sub}_RAW.nii")
        a, m = np.asanyarray(n.dataobj), n.affine
        assert np.allclose(m[:3, :3], np.diag(np.diag(m)[:3]), atol=1e-6)
        step, zero = np.diag(m)[:3], m[:3, 3]
        if middle is None:
            middle = zero + (np.array(a.shape) - 1) * step / 2
        # A metal marker outshines the bone in the micro-CT, so its window ends below the marker.
        lo, hi = np.percentile(a, [0.5, 97.5 if key == "micro" else 99.7])
        # NIfTI: x right, y front, z up. Stored as columns x, rows z, slices y.
        body = {"key": key, "window": [round(float(lo)), round(float(hi))], "axes": ["x", "y", "z"], "size": [a.shape[0], a.shape[2], a.shape[1]],
                "step": [round(float(-step[0]), 6), round(float(step[2]), 6), round(float(step[1]), 6)],
                "zero": [round(float(-(zero[0] - middle[0])), 4), round(float(zero[2] - middle[2]), 4), round(float(zero[1] - middle[1]), 4)]}
        images.append({**body, **store(f"ear-F07-{key}.gz", gray(a, lo, hi).transpose(1, 2, 0))})
        if key == "micro":
            lab = np.asanyarray(nib.load(folder / f"{sub}/F07_{sub}_LABELS.nii").dataobj).astype(np.uint8)
            case["labels"] = {**body, **store("ear-F07-labels.gz", lab.transpose(1, 2, 0), delta=False)}
            case["voxels"] = int(lab.sum())
    parts = []
    for key, sub, most in (("micro", "uCT", 60000), ("clinical", "CT", 40000)):
        v, f = ply(folder / f"{sub}/F07_{sub}_SURF.ply")
        parts.append((key, (v - middle) * [-1, 1, 1] @ np.array([[1, 0, 0], [0, 0, 1], [0, 1, 0]]), f, most))
    case["glb"] = mesh("ear-F07", parts)
    case["images"] = images
    case["marks"] = {k: [round(float(t), 3) for t in ((np.array(p) - middle) * [-1, 1, 1])[[0, 2, 1]]] for k, p in d["LANDMARKS"].items()}
    save("ear", {"case": case, "specimens": 23, "ears": ears, "glb": mesh("ears", meshes)})


# ------------------------------------------------------------------ eye
def solid(v, f, zero, step, size):
    """Which grid points lie inside a closed surface: along each line of sight, between an odd and an even crossing."""
    nz, ny, nx = size
    # A shift far below the size of a triangle keeps the lines off edges and corners.
    p = (v - zero) / step + [1.13e-4, 2.71e-4, 0]
    hits = np.zeros((nz + 1, ny, nx), np.int32)
    t = p[f]
    low = np.ceil(t[:, :, :2].min(1)).astype(int)
    high = np.floor(t[:, :, :2].max(1)).astype(int)
    for (a, b, c), (x0, y0), (x1, y1) in zip(t, np.maximum(low, 0), np.minimum(high, [nx - 1, ny - 1])):
        if x1 < x0 or y1 < y0:
            continue
        x, y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
        whole = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if whole == 0:
            continue
        u = ((x - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (y - a[1])) / whole
        w = ((b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1])) / whole
        inside = (u >= 0) & (w >= 0) & (u + w <= 1)
        if inside.any():
            z = a[2] + u[inside] * (b[2] - a[2]) + w[inside] * (c[2] - a[2])
            np.add.at(hits, (np.clip(np.ceil(z).astype(int), 0, nz), y[inside], x[inside]), 1)
    inside = np.cumsum(hits, 0)[:nz] % 2 == 1
    # A line that enters and never leaves went through a gap in the drawn surface. Its neighbours decide.
    lost = hits.sum(0) % 2 == 1
    if lost.any():
        sure = nd.convolve((inside & ~lost).astype(np.float32), np.ones((1, 3, 3), np.float32), mode="constant")
        of = nd.convolve((~lost).astype(np.float32), np.ones((3, 3), np.float32), mode="constant")
        inside = np.where(lost, sure > of / 2, inside)
    return inside, float(lost.sum() / max(1, hits.any(0).sum()))


def eye():
    """The left eye of the female reference body (HRA v2.6), a drawn model. unpack-eye.mjs reads it from data/body."""
    folder = CACHE / "eye"
    given = json.loads((folder / "parts.json").read_text())

    def part(name):
        v = np.fromfile(folder / f"{name}.xyz", "<f4").reshape(-1, 3).astype(float) * 1000
        points, same = np.unique(np.round(v, 4), axis=0, return_inverse=True)
        f = same.reshape(-1)[np.fromfile(folder / f"{name}.tri", "<u4").reshape(-1, 3)]
        return points, f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 2] != f[:, 0])]

    # The middle of the globe: the sphere that fits the outer face of the white coat best.
    v = part("sclera")[0]
    for _ in range(2):
        x = np.linalg.lstsq(np.c_[2 * v, np.ones(len(v))], (v**2).sum(1), rcond=None)[0]
        middle, radius = x[:3], float(np.sqrt(x[3] + (x[:3] ** 2).sum()))
        away = np.linalg.norm(part("sclera")[0] - middle, axis=1)
        v = part("sclera")[0][away > np.median(away)]
    parts = {k: (p - middle, f) for k, (p, f) in ((k, part(k)) for k in given)}

    # Labels for the flat cut. Small parts are written last, so that a larger one does not cover them.
    order = ["sclera", "vitreous_humor", "retina", "optic_choroid", "lens", "cornea", "aqueous_humor", "ciliary_body", "ciliary_muscle", "iris", "corneo_scleral_junction",
             "optic_nerve", "ciliary_processes", "macula_lutea", "optic_disc", "trabecular_meshwork", "suspensory_ligament_of_lens", "ora_serrata_of_retina", "schlemms_canal", "fovea"]
    # The whole globe, the back wall with the fovea and the blind spot, and the corner where the fluid leaves.
    grids = {"whole": (0.1, [-13.2, -13.2, -14.2], [13.2, 13.2, 14.2]), "back": (0.04, [-7.4, -3.6, -13.4], [3.8, 3.6, -6.2]), "angle": (0.025, [2.6, -1.2, 6.2], [8.2, 1.2, 11.4])}
    record = {"parts": [], "labels": {}}
    for i, k in enumerate(order):
        p, f = parts[k]
        edges = np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), 1)
        _, times = np.unique(edges, axis=0, return_counts=True)
        _, exact = outward(p, f)
        record["parts"].append({"key": k, "label": i + 1, "node": given[k]["node"], "id": given[k]["id"], "mm3": round(exact, 2), "open": round(float((times == 1).mean()), 4)})
        print(record["parts"][-1])
    for name, (step, low, high) in grids.items():
        size = tuple(int(round((high[a] - low[a]) / step)) + 1 for a in (2, 1, 0))
        label = np.zeros(size, np.uint8)
        for i, k in enumerate(order):
            inside, lost = solid(*parts[k], np.array(low), step, size)
            assert lost < 0.02, (k, "has too many gaps", lost)
            label[inside] = i + 1
            if name == "whole" and k != "optic_nerve":
                # The two ways of measuring a part have to agree. The threads of the lens are drawn with small gaps.
                got, exact, gaps = inside.sum() * step**3, record["parts"][i]["mm3"], record["parts"][i]["open"]
                assert abs(got - exact) < (0.15 if gaps > 0.01 else 0.05) * exact + 0.15, (k, got, exact)
        record["labels"][name] = {"axes": ["x", "y", "z"], "size": list(size[::-1]), "step": [step] * 3, "zero": low, "shown": sorted({order[n - 1] for n in np.unique(label) if n}), **store(f"eye-{name}.gz", label, delta=False)}
        print(name, size, record["labels"][name]["bytes"], record["labels"][name]["shown"])

    def short(v, f, end):
        """Shorten a part at z = end and close it there with a flat lid."""
        f = f[(v[f, 2] > end).any(1)]
        v = np.where((v[:, 2] < end)[:, None], v * [1, 1, 0] + [0, 0, end], v)
        edges = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]])
        _, first, times = np.unique(np.sort(edges, 1), axis=0, return_index=True, return_counts=True)
        rim = edges[first[times == 1]]
        lid = np.c_[rim[:, ::-1], np.full(len(rim), len(v))]
        return np.vstack([v, v[np.unique(rim)].mean(0)]), np.vstack([f, lid])

    # The nerve runs far behind the eye. The model of the globe ends it where the cut ends.
    record["glb"] = mesh("eye", [(k, *(short(*parts[k], -14.2) if k == "optic_nerve" else parts[k]), 16000) for k in order])

    # Around the globe: six muscles, the nerve and the vessels
    muscles = ["superior_rectus", "inferior_rectus", "medial_rectus", "lateral_rectus", "superior_oblique", "inferior_oblique"]
    others = ["sclera", "cornea", "iris", "optic_nerve", "superior_ophthalmic_vein", "inferior_ophthalmic_vein", "ophthalmic_vein", "central_retinal_artery", "central_retinal_vein", "long_posterior_ciliary_artery"]
    record["around"] = {"glb": mesh("eye-around", [(k, *parts[k], 14000) for k in muscles + others]), "radius": round(radius, 2), "muscles": []}
    outer = parts["sclera"][0]
    for k in muscles:
        p, f = parts[k]
        oblique = "oblique" in k
        # Where it holds the globe: the straight muscles at their front end, the oblique ones where they lie on it.
        touching = p[np.linalg.norm(p, axis=1) < radius + 0.35]
        if oblique:
            far = p[:, 0] > np.quantile(touching[:, 0], 0.8)
            hold = p[far & (np.linalg.norm(p, axis=1) < radius + 0.35)].mean(0)
            # Both pull from the front of the inner wall: one through its pulley, one from the floor.
            pull = p[p[:, 0] < p[:, 0].min() + 6][:, :]
            pull = pull[pull[:, 2] > pull[:, 2].max() - 3].mean(0)
        else:
            hold = p[p[:, 2] > p[:, 2].max() - 1.5].mean(0)
            pull = p[p[:, 2] < p[:, 2].min() + 1.5].mean(0)
        axis = np.cross(hold, pull)
        axis /= np.linalg.norm(axis)
        record["around"]["muscles"].append({"key": k, "hold": [round(float(t), 2) for t in hold], "pull": [round(float(t), 2) for t in pull], "axis": [round(float(t), 3) for t in axis]})
        # Left eye, x to the left: turning about -x looks up, about +y looks outward, about +z rolls its top inward.
        print(k, "up %.2f out %.2f top inward %.2f" % (-axis[0], axis[1], axis[2]))
    marks = {k: parts[k][0].mean(0) for k in ("fovea", "optic_disc")}
    record["measures"] = {
        "length": round(float(parts["cornea"][0][:, 2].max() - outer[:, 2].min()), 2),
        "axis": round(float(parts["cornea"][0][:, 2].max() - marks["fovea"][2]), 2),
        "width": round(float(np.ptp(outer[:, 0])), 2),
        "discToFovea": round(float(np.linalg.norm(marks["fovea"] - marks["optic_disc"])), 2),
        "macula": round(float(np.ptp(parts["macula_lutea"][0][:, 0])), 2),
        "disc": round(float(np.ptp(parts["optic_disc"][0][:, 1])), 2),
        "fovea": [round(float(t), 2) for t in marks["fovea"]],
        "opticDisc": [round(float(t), 2) for t in marks["optic_disc"]],
    }
    print(record["measures"])
    save("eye", record)


# ------------------------------------------------------------------ muscle fibres
def tiff(path):
    from PIL import Image

    im = Image.open(path)
    out = []
    for i in range(im.n_frames):
        im.seek(i)
        out.append(np.array(im))
    return np.stack(out)


def muscle():
    cases = []
    for sample, raw, mito, disc in (
        ("GT073_A3", "GT073_A3.tif", "GT073_A3_Mito.tif", "GT073_A3_Z-disk.tif"),
        ("GT109_A1", "GT109_A1.tif", "GT109_A1 (Mito).tif", "GT109_A1 (Z-disk).tif"),
    ):
        a, m, z = (tiff(CACHE / "muscle" / n) for n in (raw, mito, disc))
        print(sample, a.shape, m.shape, np.unique(m)[:4], np.unique(z)[:4], (m > 0).mean().round(3), (z > 0).mean().round(3))
        # The picture of one sample is wider than its masks. The right place is where the outlines fit best.
        shift, best = 0, None
        if a.shape != m.shape:
            scores = []
            edge = nd.binary_dilation(m[::20, ::2, ::2] > 0, iterations=2) & ~(m[::20, ::2, ::2] > 0)
            for s in range(0, a.shape[2] - m.shape[2] + 1, 2):
                w = a[::20, ::2, s : s + m.shape[2] : 2].astype(np.float32)
                scores.append((abs(w[m[::20, ::2, ::2] > 0].mean() - w[edge].mean()), s))
            scores.sort(reverse=True)
            best = scores[:3]
            shift = best[0][1]
            print("offset", best, "last", scores[-1])
            a = a[:, :, shift : shift + m.shape[2]]
        wide = min(a.shape[2], 450)
        tall = min(a.shape[1], 390)
        x0, y0 = (a.shape[2] - wide) // 2, (a.shape[1] - tall) // 2
        a, m, z = (t[:154, y0 : y0 + tall, x0 : x0 + wide] for t in (a, m, z))
        code = np.where(m > 0, 1, np.where(z > 0, 2, 0)).astype(np.uint8)
        half = a[: a.shape[0] // 2 * 2, : tall // 2 * 2, : wide // 2 * 2].astype(np.float32)
        half = half.reshape(half.shape[0] // 2, 2, half.shape[1] // 2, 2, half.shape[2] // 2, 2).mean((1, 3, 5))
        small = code[::2, ::2, ::2][: half.shape[0], : half.shape[1], : half.shape[2]]
        lo, hi = np.percentile(half, [0.5, 99.5])
        um = 0.06
        size = [half.shape[2], half.shape[1], half.shape[0]]
        case = {"id": "muscle-" + sample, "sample": sample, "axes": ["x", "y", "z"], "size": size, "step": [um, -um, um],
                "zero": [round(-(size[0] - 1) * um / 2, 3), round((size[1] - 1) * um / 2, 3), round(-(size[2] - 1) * um / 2, 3)],
                "unit": "µm", "images": [{"key": "em", "window": [round(float(lo)), round(float(hi))], **store(f"muscle-{sample}-em.gz", gray(half, lo, hi))}],
                "labels": store(f"muscle-{sample}-labels.gz", small, delta=False), "parts": []}
        meshes = []
        for value, key, most in ((1, "mitochondria", 120000), (2, "z-discs", 60000)):
            mask = small == value
            v, f = shell(mask, (um, um, um), um * 1.25, um * 0.7)
            xyz = np.stack([v[:, 2] + case["zero"][0], -v[:, 1] + case["zero"][1], v[:, 0] + case["zero"][2]], 1)
            meshes.append((key, xyz, f, most))
            case["parts"].append({"key": key, "label": value, "share": round(float((code == value).mean()), 4)})
        case["glb"] = mesh(case["id"], meshes)
        if best:
            case["shift"] = shift
        cases.append(case)
        print(case["size"], case["parts"])
    save("muscle", {"cases": cases})


# ------------------------------------------------------------------ one whole cell
def n5(folder):
    """N5 stores blocks as big-endian data behind a small header, with x running fastest."""
    d = json.loads((folder / "attributes.json").read_text())
    size, block = d["dimensions"], d["blockSize"]
    kind = np.dtype(d["dataType"]).newbyteorder(">")
    out = np.zeros(size[::-1], np.dtype(d["dataType"]))
    for bz in range(-(-size[2] // block[2])):
        for by in range(-(-size[1] // block[1])):
            for bx in range(-(-size[0] // block[0])):
                p = folder / str(bx) / str(by) / str(bz)
                if not p.exists():
                    continue  # An absent block is empty
                b = p.read_bytes()
                mode, dims = struct.unpack(">HH", b[:4])
                shape = struct.unpack(">" + "I" * dims, b[4 : 4 + 4 * dims])
                raw = b[4 + 4 * dims + (4 if mode == 1 else 0) :]
                a = np.frombuffer(gzip.decompress(raw), kind).reshape(shape[::-1])
                room = out[bz * block[2] :, by * block[1] :, bx * block[0] :][: shape[2], : shape[1], : shape[0]]
                room[:] = a[: room.shape[0], : room.shape[1], : room.shape[2]]  # Blocks at the edge reach past it
    return out, d


CELL = [("pm_seg", "membrane", 60000), ("nucleus_seg", "nucleus", 24000), ("mito_seg", "mitochondria", 70000), ("er_seg", "er", 120000),
        ("golgi_seg", "golgi", 40000), ("lyso_seg", "lysosomes", 30000), ("endo_seg", "endosomes", 40000), ("ld_seg", "droplets", 16000)]


def cell():
    from PIL import Image

    meshes, parts = [], []
    um = np.array([0.04192, 0.032, 0.032])  # slice, row, column of scale level s3
    middle = None
    for folder, key, most in CELL:
        a, d = n5(CACHE / f"cell/labels/{folder}/s3")
        px = d.get("pixelResolution", {}).get("dimensions")
        mask = a > 0
        if middle is None:
            middle = (np.array(a.shape) - 1) * um / 2
        count = int(len(np.unique(a)) - 1) if a.dtype == np.uint16 else None
        v, f = shell(mask[::2, ::2, ::2], um * 2, 0.085, 0.05)
        xyz = np.stack([v[:, 2] - middle[2], -(v[:, 1] - middle[1]), v[:, 0] - middle[0]], 1)
        meshes.append((key, xyz, f, most))
        parts.append({"key": key, "um3": round(float(mask.sum() * um.prod()), 2), **({"count": count} if count and key in ("mitochondria", "lysosomes", "droplets") else {})})
        print(key, a.shape, a.dtype, px, "objects", count, "um3", parts[-1]["um3"], "triangles", len(f))
    em, d = n5(next((CACHE / "cell/em/fibsem-uint16").glob("s4")))
    s = em[:, em.shape[1] // 2, :].astype(np.float32)
    lo, hi = np.percentile(s[s > 0], [1, 99])
    Image.fromarray(255 - gray(s, lo, hi)).save(OUT / "cell-section.webp", quality=88)
    save("cell", {"parts": parts, "glb": mesh("cell", meshes), "unit": "µm", "section": {"file": "organ-pages/cell-section.webp", "size": [em.shape[2], em.shape[0]], "um": [0.064, 0.08384]},
                  "size": [round(float(t), 1) for t in (middle * 2)[::-1]]})


# ------------------------------------------------------------------ heart rhythms
def beats(x):
    """Sample numbers of the QRS complexes: where the signal changes fastest over all twelve leads."""
    slope = np.array([-1, -2, 0, 2, 1]) / 8
    energy = np.sqrt(sum(np.convolve(lead - np.median(lead), slope, "same") ** 2 for lead in x))
    energy = np.convolve(energy, np.ones(9) / 9, "same")
    floor, found = 0.35 * np.percentile(energy, 98), []
    for i in np.argsort(-energy):
        if energy[i] < floor:
            break
        if all(abs(i - j) > 25 for j in found):
            found.append(int(i))
    found.sort()
    # A beat whose shape differs from the median beat, such as an extra beat from a ventricle
    whole = [i for i in found if 12 <= i < x.shape[1] - 12]
    shapes = np.stack([(x[:, i - 12 : i + 13] - np.median(x[:, i - 12 : i + 13], 1, keepdims=True)).ravel() for i in whole])
    usual = np.median(shapes, 0)
    return found, [i for i, s in zip(whole, shapes) if np.corrcoef(s, usual)[0, 1] < 0.65]


def ecg():
    folder = CACHE / "ecg"
    with open(folder / "ptbxl_database.csv") as f:
        rows = {r["ecg_id"].split(".")[0]: r for r in csv.DictReader(f)}
    data, records, leads = [], [], None
    for item in CHOICE["ecg"]:
        name = item["file"].split("/")[-1]
        head = (folder / f"{name}.hea").read_text().split("\n")
        _, n, rate, samples = head[0].split()[:4]
        channels = [h.split() for h in head[1 : 1 + int(n)]]
        assert all(c[1] == "16" and c[2].startswith("1000") for c in channels) and rate == "100" and samples == "1000", name
        leads = leads or [c[-1] for c in channels]
        assert leads == [c[-1] for c in channels]
        raw = np.frombuffer((folder / f"{name}.dat").read_bytes(), "<i2").reshape(1000, 12)
        for i, c in enumerate(channels):
            assert (int(raw[:, i].astype(np.int64).sum()) - int(c[6])) % 65536 == 0, (name, c)
        data.append(raw.T)
        r = rows[item["id"]]
        found, odd = beats(raw.T.astype(float))
        records.append({"id": item["id"], "age": int(float(r["age"])), "sex": "male" if r["sex"] == "0" else "female", "codes": ast.literal_eval(r["scp_codes"]), "beats": found, "odd": odd,
                        "report": " ".join(r["report"].split()), "validated": r["validated_by_human"] == "True"})
    save("ecg", {"leads": leads, "rate": 100, "samples": 1000, "microvoltsPerStep": 1, "records": records, **store("ecg-rhythms.gz", np.stack(data).astype("<i2"), delta=False)})


# ------------------------------------------------------------------ muscle signals of 215 people
class R:
    """Reads the few object kinds an .RData file with lists of data frames uses."""

    def __init__(self, stream):
        self.f, self.refs = stream, []

    def take(self, n):
        b = self.f.read(n)
        assert len(b) == n
        return b

    def int(self):
        return struct.unpack(">i", self.take(4))[0]

    def item(self):
        flags = self.int()
        kind, attr, tag = flags & 255, flags >> 9 & 1, flags >> 10 & 1
        if kind == 254:
            return None
        if kind in (253, 242, 251, 252, 250, 247, 248, 249, 241):
            return ("env", kind)
        if kind == 255:
            return self.refs[(flags >> 8) - 1]
        if kind == 1:
            s = self.item()
            self.refs.append(s)
            return s
        if kind in (2, 6):
            out = []
            while True:
                a = self.item() if attr else None
                t = self.item() if tag else None
                out.append((t, self.item()))
                flags = self.int()
                kind, attr, tag = flags & 255, flags >> 9 & 1, flags >> 10 & 1
                if kind == 254:
                    return out
                assert kind in (2, 6), kind
        if kind == 9:
            n = self.int()
            return None if n == -1 else self.take(n).decode("latin1")
        if kind == 238:  # compact forms, such as a run of whole numbers
            info, state = self.item(), self.item()
            self.item()
            name = info[0][1]
            if name == "compact_intseq":
                n, first, by = state["v"]
                return {"v": np.arange(int(n)) * by + first}
            return state[0][1] if isinstance(state, list) else state
        n = self.int()
        if kind in (10, 13):
            v = np.frombuffer(self.take(4 * n), ">i4")
        elif kind == 14:
            v = np.frombuffer(self.take(8 * n), ">f8")
        elif kind == 16:
            v = [self.item() for _ in range(n)]
        elif kind == 19:
            v = [self.item() for _ in range(n)]
        else:
            raise ValueError(f"R kind {kind}")
        out = {"v": v}
        if attr:
            out["a"] = dict(self.item())
        return out


def named(x):
    """Columns by name, of a data frame, a list or a matrix."""
    a = x.get("a", {})
    if "dim" not in a:
        return dict(zip(a["names"]["v"] if "names" in a else map(str, range(len(x["v"]))), x["v"]))
    rows, columns = (int(n) for n in a["dim"]["v"])
    names = a["dimnames"]["v"][1]["v"] if "dimnames" in a and a["dimnames"]["v"][1] else [str(i) for i in range(columns)]
    return {n: {"v": np.asarray(x["v"])[i * rows : (i + 1) * rows]} for i, n in enumerate(names)}


def walking():
    from scipy.signal import butter, sosfiltfilt

    import lzma

    stream = lzma.open(CACHE / "walking/RAW_DATA.RData", "rb")
    head = stream.read(5)
    assert head == b"RDX3\n", head
    r = R(stream)
    assert stream.read(2) == b"X\n"
    r.int(), r.int(), r.int()
    r.take(r.int())
    objects = dict(r.item())
    print({k: (len(v["v"]), list((v.get("a") or {}).keys())) for k, v in objects.items()})
    trials = named(next(iter(objects.values())))
    print(len(trials), list(trials)[:4])
    # The authors' own steps: high-pass 50 Hz, rectify, low-pass 20 Hz, both zero-phase 4th-order Butterworth,
    # then 100 points of stance and 100 of swing for each cycle.
    sos = [butter(4, f / 500, kind, output="sos") for f, kind in ((50, "highpass"), (20, "lowpass"))]
    out = {}
    for name, trial in trials.items():
        t = named(trial)
        frame = named(t["emg"])
        cycles = named(t["cycles"])
        touch, off = (np.asarray(cycles[k]["v"], float) for k in list(cycles)[:2])
        time = np.asarray(frame["time"]["v"], float)
        # The second column holds the length of each stance, not the time of lift-off.
        if off.mean() < 2 < touch[-1]:
            off = touch + off
        assert ((off - touch)[:-1] > 0).all() and (np.diff(touch) > 0).all(), name
        muscles = [k for k in frame if k.lower() != "time"]
        signal = np.stack([np.asarray(frame[k]["v"], float) for k in muscles])
        e = np.abs(sosfiltfilt(sos[0], signal, axis=1))
        e = np.maximum(sosfiltfilt(sos[1], e, axis=1), 0)
        e = (e - e.min(1, keepdims=True)) / np.ptp(e, 1).reshape(-1, 1)
        steps, stance = [], []
        for i in range(len(touch) - 1):
            a, b, c = touch[i], off[i], touch[i + 1]
            if not a < b < c or c > time[-1]:
                continue
            at = np.concatenate([np.linspace(a, b, 101)[:-1], np.linspace(b, c, 101)[:-1]])
            steps.append(np.stack([np.interp(at, time, row) for row in e]))
            stance.append((b - a) / (c - a))
        if steps:
            out[name] = (muscles, np.mean(steps, 0), float(np.mean(stance)), len(steps))
    # One curve per person and condition, then the middle half of the people in each group.
    with open(CACHE / "walking/metadata.dat") as f:
        people = {r["Code"]: r for r in csv.DictReader(f, delimiter="\t")}
    groups = {}
    for name, (muscles, curve, stance, n) in out.items():
        code, condition = name.split("_")[0], name.split("_")[3]
        groups.setdefault((people[code]["Group"], condition), {}).setdefault(code, []).append((curve, stance, n))
    record = {"muscles": muscles, "points": 200, "groups": []}
    curves = []
    for (group, condition), members in sorted(groups.items()):
        each = {c: (np.mean([x[0] for x in v], 0), np.mean([x[1] for x in v]), sum(x[2] for x in v)) for c, v in members.items()}
        a = np.stack([v[0] for v in each.values()])
        quarter = np.stack([np.percentile(a, 25, 0), a.mean(0), np.percentile(a, 75, 0)])
        curves.append(np.clip(quarter * 255 + 0.5, 0, 255).astype(np.uint8))
        ages = [float(people[c]["Age"]) for c in each if people[c]["Age"] not in ("", "NA")]
        record["groups"].append({"group": group, "condition": condition, "people": len(each), "women": sum(people[c]["Sex"] == "F" for c in each), "steps": int(sum(v[2] for v in each.values())),
                                 "age": [round(min(ages)), round(float(np.mean(ages))), round(max(ages))], "stance": round(float(np.mean([v[1] for v in each.values()])), 3),
                                 "speed": sorted({float(people[c]["Speed"]) for c in each if people[c]["Speed"] not in ("", "NA")})})
        print(record["groups"][-1])
    record.update(store("walking-muscles.gz", np.stack(curves), delta=False))
    record["order"] = ["group", "lower quarter, mean, upper quarter", "muscle", "point"]
    save("walking", record)


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    jobs = {f.__name__: f for f in (spine, ear, eye, muscle, cell, ecg, walking)}
    for name in sys.argv[1:] or jobs:
        jobs[name]()

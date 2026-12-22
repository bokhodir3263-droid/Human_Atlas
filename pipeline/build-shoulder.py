# /// script
# requires-python = ">=3.12"
# dependencies = ["numpy==2.5.5", "scipy==1.18.1"]
# ///
"""Shoulder bone motion from biplane fluoroscopy (Aliaj, Henninger, Sulkar and Kolz, CC BY 4.0).

Usage: uv run pipeline/build-shoulder.py [--archive database.zip]

One participant supplies the two CT bone surfaces and five recorded movements. Bone
poses are the source's unsmoothed 100 Hz tracking. Joint angles, distances and the
20-participant comparison are computed here. See research/shoulder.md.
"""

import csv
import hashlib
import io
import json
import re
import struct
import sys
import urllib.request
import zipfile
from pathlib import Path

import numpy as np
from scipy.spatial import cKDTree

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data"
URL = "https://zenodo.org/api/records/7542486/files/database.zip/content"
MD5 = "75788589583bdbab5834faee328db247"
PERSON = "U35_003_M_24_R"
MOVES = [
    ("SA", "shoulder", "Arm raise, scapular plane"),
    ("CA", "shoulder-side", "Arm raise to the side"),
    ("FE", "shoulder-front", "Arm raise to the front"),
    ("ERa90", "shoulder-turn-90", "Rotation with the arm raised to 90°"),
    ("ERaR", "shoulder-turn-low", "Rotation with the arm at the side"),
]
STEP_MM = 0.05  # One code of the stored bone distance
REACH_MM = 27.0  # Scapula vertices within this distance of the glenoid center


def check(ok, message):
    if not ok:
        raise ValueError(message)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def archive():
    if "--archive" in sys.argv:
        path = Path(sys.argv[sys.argv.index("--archive") + 1])
    else:
        path = ROOT / "pipeline/.cache/shoulder/database.zip"
        if not path.exists():
            path.parent.mkdir(parents=True, exist_ok=True)
            request = urllib.request.Request(URL, headers={"User-Agent": "open-atlas-builder/1.0"})
            path.write_bytes(urllib.request.urlopen(request, timeout=300).read())
    data = path.read_bytes()
    check(hashlib.md5(data).hexdigest() == MD5, "The archive differs from the Zenodo record")
    return zipfile.ZipFile(io.BytesIO(data)), sha(data)


Z, ARCHIVE_SHA = archive()


def table(name):
    rows = list(csv.reader(io.StringIO(Z.read("database/" + name).decode("utf-8-sig"))))
    return [h.strip() for h in rows[0]], rows[1:]


def numbers(name):
    head, rows = table(name)
    return head, np.array(rows, float)


def matrices(q):
    w, x, y, z = (q / np.linalg.norm(q, axis=1, keepdims=True)).T
    return np.stack(
        [
            1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y),
            2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x),
            2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y),
        ],
        -1,
    ).reshape(-1, 3, 3)


def quaternions(m):
    """Rotation matrices to x, y, z, w with a continuous sign."""
    out = []
    for r in m:
        k = np.array([r[0, 0] - r[1, 1] - r[2, 2], r[1, 1] - r[0, 0] - r[2, 2], r[2, 2] - r[0, 0] - r[1, 1], np.trace(r)])
        i = int(np.argmax(k))
        s = np.sqrt(1 + k[i]) * 2
        a, b, c = r[2, 1], r[0, 2], r[1, 0]
        d, e, f = r[1, 2], r[2, 0], r[0, 1]
        if i == 3:
            q = [(a - d) / s, (b - e) / s, (c - f) / s, s / 4]
        elif i == 0:
            q = [s / 4, (f + c) / s, (b + e) / s, (a - d) / s]
        elif i == 1:
            q = [(f + c) / s, s / 4, (d + a) / s, (b - e) / s]
        else:
            q = [(b + e) / s, (d + a) / s, s / 4, (c - f) / s]
        q = np.array(q)
        out.append(-q if out and out[-1] @ q < 0 else q)
    return np.array(out)


def trial(person, code):
    found = sorted({n.split("/")[2] for n in Z.namelist() if n.startswith(f"database/{person}/") and f"_{code}_" in n})
    if not found:
        return None
    check(len(found) == 1, "One trial per movement expected")
    base = f"{person}/{found[0]}/{found[0]}_"
    head, humerus = numbers(base + "humerus_biplane.csv")
    check(head == ["frame", "pos_x", "pos_y", "pos_z", "quat_w", "quat_x", "quat_y", "quat_z"], "Column order")
    scapula = numbers(base + "scapula_biplane.csv")[1]
    torso = numbers(base + "torso.csv")[1]
    start, stop = numbers(base + "vicon_endpts.csv")[1][0].astype(int)
    frames = humerus[:, 0].astype(int)
    check(np.array_equal(frames, scapula[:, 0].astype(int)) and (np.diff(frames) == 1).all(), "Frame gap")
    # README: torso[startFrame-1:stopFrame][humerus.frame-1], then Vicon to fluoroscopy.
    torso = torso[start - 1 : stop][frames - 1]
    turn = matrices(numbers(f"{person}/Static/{person}_F_T_V.csv")[1][:, :4])[0]
    check(np.isfinite(torso).all() and np.isfinite(humerus).all() and np.isfinite(scapula).all(), "Missing sample")
    return {
        "name": found[0],
        "frames": frames,
        "Rh": matrices(humerus[:, 4:]),
        "ph": humerus[:, 1:4],
        "Rs": matrices(scapula[:, 4:]),
        "ps": scapula[:, 1:4],
        "Rt": turn @ matrices(torso[:, 3:]),
    }


def angle(a, b):
    return np.degrees(np.arccos(np.clip((a * b).sum(1), -1, 1)))


def scapula_angles(t):
    """ISB order Y, X, Z of the scapula in the torso frame."""
    r = np.transpose(t["Rt"], (0, 2, 1)) @ t["Rs"]
    return (
        np.degrees(np.arctan2(r[:, 0, 2], r[:, 2, 2])),
        np.degrees(np.arcsin(np.clip(r[:, 1, 2], -1, 1))),  # Upward is negative X in ISB
        np.degrees(np.arctan2(r[:, 1, 0], r[:, 1, 1])),
    )


def axial(t):
    """Rotation about the humerus shaft in the scapula, added up between samples."""
    r = np.transpose(t["Rs"], (0, 2, 1)) @ t["Rh"]
    total = [0.0]
    for a, b in zip(r, r[1:]):
        q = quaternions(np.array([b @ a.T]))[0]
        q = q if q[3] >= 0 else -q
        size = 2 * np.arctan2(np.linalg.norm(q[:3]), q[3])
        axis = q[:3] / max(np.linalg.norm(q[:3]), 1e-12)
        shaft = a[:, 1] + b[:, 1]
        total.append(total[-1] - np.degrees(size * axis @ (shaft / np.linalg.norm(shaft))))
    return np.array(total)


def surface(kind):
    data = Z.read(f"database/{PERSON}/Static/{PERSON}_{kind}_smooth_anatomical_cs.stl")
    count = struct.unpack("<I", data[80:84])[0]
    if len(data) == 84 + 50 * count:
        dtype = np.dtype([("n", "<f4", 3), ("v", "<f4", (3, 3)), ("a", "<u2")])
        corners = np.frombuffer(data[84:], dtype=dtype, count=count)["v"].reshape(-1, 3)
    else:
        corners = np.array(re.findall(rb"vertex\s+(\S+)\s+(\S+)\s+(\S+)", data), dtype=float)
    points, index = np.unique(corners.round(5), axis=0, return_inverse=True)
    faces = index.reshape(-1, 3)
    faces = faces[(faces[:, 0] != faces[:, 1]) & (faces[:, 1] != faces[:, 2]) & (faces[:, 0] != faces[:, 2])]
    edges = np.sort(np.concatenate([faces[:, [0, 1]], faces[:, [1, 2]], faces[:, [2, 0]]]), axis=1)
    shared = np.unique(edges, axis=0, return_counts=True)[1]
    # The published scapula has a few non-manifold edges. They are kept as published.
    check((shared == 2).mean() > 0.99, kind + " surface is not closed")
    return points, faces, int((shared != 2).sum()), sha(data)


def nearest_on_triangles(p, tri):
    """Distance from each point to its row of candidate triangles (Ericson, 5.1.5)."""
    a, b, c = tri[..., 0, :], tri[..., 1, :], tri[..., 2, :]
    p = p[:, None]
    ab, ac, ap = b - a, c - a, p - a
    dot = lambda u, v: (u * v).sum(-1)
    d1, d2 = dot(ab, ap), dot(ac, ap)
    d3, d4 = dot(ab, p - b), dot(ac, p - b)
    d5, d6 = dot(ab, p - c), dot(ac, p - c)
    va, vb, vc = d3 * d6 - d5 * d4, d5 * d2 - d1 * d6, d1 * d4 - d3 * d2
    safe = lambda n, d: n / np.where(np.abs(d) < 1e-12, 1e-12, d)
    total = va + vb + vc
    q = a + safe(vb, total)[..., None] * ab + safe(vc, total)[..., None] * ac
    pick = lambda mask, value, q: np.where(mask[..., None], value, q)
    s = safe(d4 - d3, (d4 - d3) + (d5 - d6))
    q = pick((va <= 0) & (d4 >= d3) & (d5 >= d6), b + s[..., None] * (c - b), q)
    q = pick((vb <= 0) & (d2 >= 0) & (d6 <= 0), a + safe(d2, d2 - d6)[..., None] * ac, q)
    q = pick((vc <= 0) & (d1 >= 0) & (d3 <= 0), a + safe(d1, d1 - d3)[..., None] * ab, q)
    q = pick((d6 >= 0) & (d5 <= d6), c, q)
    q = pick((d3 >= 0) & (d4 <= d3), b, q)
    q = pick((d1 <= 0) & (d2 <= 0), a, q)
    return np.linalg.norm(p - q, axis=-1).min(1)


def glb(meshes):
    blob, views, accessors, nodes, entries = b"", [], [], [], []
    for name, points, faces in meshes:
        p, f = points.astype("<f4"), faces.astype("<u2")
        normal = np.zeros_like(points)
        cross = np.cross(points[faces[:, 1]] - points[faces[:, 0]], points[faces[:, 2]] - points[faces[:, 0]])
        for k in range(3):
            np.add.at(normal, faces[:, k], cross)
        normal = (normal / np.linalg.norm(normal, axis=1, keepdims=True)).astype("<f4")
        base = len(accessors)
        for data, kind, comp, target in ((p, "VEC3", 5126, 34962), (normal, "VEC3", 5126, 34962), (f.reshape(-1), "SCALAR", 5123, 34963)):
            raw = data.tobytes()
            views.append({"buffer": 0, "byteOffset": len(blob), "byteLength": len(raw), "target": target})
            entry = {"bufferView": len(views) - 1, "componentType": comp, "count": len(data), "type": kind}
            if data is p:
                entry |= {"min": p.min(0).tolist(), "max": p.max(0).tolist()}
            accessors.append(entry)
            blob += raw + b"\0" * (-len(raw) % 4)
        entries.append({"name": name, "primitives": [{"attributes": {"POSITION": base, "NORMAL": base + 1}, "indices": base + 2}]})
        nodes.append({"name": name, "mesh": len(entries) - 1})
    doc = {
        "asset": {"version": "2.0", "copyright": "Aliaj, Henninger, Sulkar, Kolz. CC BY 4.0"},
        "scene": 0, "scenes": [{"nodes": list(range(len(nodes)))}], "nodes": nodes, "meshes": entries,
        "buffers": [{"byteLength": len(blob)}], "bufferViews": views, "accessors": accessors,
    }
    text = json.dumps(doc, separators=(",", ":")).encode()
    text += b" " * (-len(text) % 4)
    body = struct.pack("<II", len(text), 0x4E4F534A) + text + struct.pack("<II", len(blob), 0x004E4942) + blob
    return struct.pack("<III", 0x46546C67, 2, 12 + len(body)) + body


def main():
    humerus, humerus_faces, humerus_odd, humerus_sha = surface("Humerus")
    scapula, scapula_faces, scapula_odd, scapula_sha = surface("Scapula")
    near = np.flatnonzero(np.linalg.norm(scapula, axis=1) < REACH_MM)
    touching = [[] for _ in humerus]
    for i, f in enumerate(humerus_faces):
        for v in f:
            touching[v].append(i)
    width = max(map(len, touching))
    fan = np.array([t + [t[0]] * (width - len(t)) for t in touching])
    tree = cKDTree(humerus)
    tris = humerus[humerus_faces]
    folder = OUT / "shoulder"
    folder.mkdir(exist_ok=True)

    models, codes, at = [], [], 0
    for code, model_id, title in MOVES:
        t = trial(PERSON, code)
        n = len(t["frames"])
        protraction, upward, tilt = scapula_angles(t)
        elevation = angle(t["Rh"][:, :, 1], t["Rt"][:, :, 1])
        glenohumeral = angle(t["Rh"][:, :, 1], t["Rs"][:, :, 1])
        # Head center in the scapula frame. Its origin is the glenoid center.
        head = np.einsum("nji,nj->ni", t["Rs"], t["ph"] - t["ps"])
        # One constant turn puts the torso axes of the first sample upright.
        turn = t["Rt"][0].T
        shift = t["ps"].mean(0)
        pose = lambda p, r: np.concatenate([(p - shift) @ turn.T / 1000, quaternions(turn @ r)], 1)
        gaps = []
        for i in range(n):
            local = (scapula[near] @ t["Rs"][i].T + t["ps"][i] - t["ph"][i]) @ t["Rh"][i]
            around = tree.query(local, k=4)[1]
            gaps.append(nearest_on_triangles(local, tris[fan[around]].reshape(len(near), -1, 3, 3)))
        gaps = np.array(gaps)
        codes.append(np.minimum(255, np.rint(gaps / STEP_MM)).astype(np.uint8))
        trace = lambda key, name, unit, kind, method, values, digits=2: {
            "id": key, "title": name, "unit": unit, "kind": kind, "method": method,
            "values": [round(float(v), digits) + 0.0 for v in values],
            "min": round(float(min(values)), digits), "max": round(float(max(values)), digits),
        }
        joint = "Derived · tracked bones and torso markers"
        bones = "Derived · tracked bones"
        models.append({
            "id": model_id, "title": title, "trial": t["name"], "fps": 100, "frameCount": n, "start": 0,
            "traces": [
                trace("elevation", "Arm elevation", "°", "angle", joint + ", humerus long axis against torso long axis", elevation),
                trace("upward", "Scapula upward rotation", "°", "angle", joint + ", ISB order Y, X, Z", upward),
                trace("glenohumeral", "Shoulder joint elevation", "°", "angle", bones + ", humerus long axis against scapula vertical axis", glenohumeral),
                trace("protraction", "Scapula protraction", "°", "angle", joint + ", ISB order Y, X, Z", protraction),
                trace("tilt", "Scapula posterior tilt", "°", "angle", joint + ", ISB order Y, X, Z", tilt),
                trace("axial", "Outward turn of the humerus", "°", "angle", bones + ", rotation about the shaft added up from the first sample", axial(t)),
                trace("superior", "Humeral head height", "mm", "translation", bones + ", head center above the glenoid center along the scapula axis", head[:, 1]),
                trace("gap", "Closest bone distance", "mm", "length", bones + ", smallest distance from the glenoid region to the humerus surface", gaps.min(1)),
            ],
            "humerus": pose(t["ph"], t["Rh"]).round(6).tolist(),
            "scapula": pose(t["ps"], t["Rs"]).round(6).tolist(),
            "distanceOffset": at,
        })
        at += n * len(near)

    people = []
    head, rows = table("Subject_Anthropometrics.csv")
    for row in rows:
        r = dict(zip(head, row))
        t = trial(r["Subject"], "SA")
        up = scapula_angles(t)[1]
        up_to = int(np.argmax(e := angle(t["Rh"][:, :, 1], t["Rt"][:, :, 1])))
        keep = list(range(0, up_to + 1, 5))
        people.append({
            "id": r["Subject"][:7], "sex": r["Gender"], "age": int(r["Age"]),
            "elevation": e[keep].round(1).tolist(), "upward": up[keep].round(1).tolist(),
        })
    check(len(people) == 20, "Twenty participants expected")

    mesh = glb([("humerus", humerus / 1000, humerus_faces), ("scapula", scapula / 1000, scapula_faces)])
    distance = np.concatenate([c.reshape(-1) for c in codes]).tobytes()
    (folder / "bones.glb").write_bytes(mesh)
    (folder / "distance.bin").write_bytes(distance)
    marks = {}
    for kind, order in (("humerus", ["HHC", "LE", "ME"]), ("scapula", ["GC", "IA", "TS", "PLA", "AC"])):
        head, rows = table(f"{PERSON}/Static/{PERSON}_{kind}_landmarks.csv")
        check([r[0] for r in rows] == order, "Landmark order")
        marks[kind] = {r[0]: [float(v) for v in r[1:]] for r in rows}
    catalog = {
        "id": "shoulder",
        "source": "shoulder-biplane",
        "input": {"file": "database.zip", "md5": MD5, "sha256": ARCHIVE_SHA, "doi": "10.5281/zenodo.7542486"},
        "person": {"id": PERSON[:7], "sex": "M", "age": 24, "arm": "right"},
        "method": "Biplane fluoroscopy recorded the arm at 100 Hz. The authors aligned CT surfaces of the humerus and scapula with each image pair. Torso pose comes from skin markers.",
        "limits": [
            "One healthy participant, one trial per movement. Bone surfaces are the authors' smoothed CT models without cartilage, muscle or labrum.",
            "Poses are the unsmoothed tracking results. Small sample-to-sample jumps are part of the recording.",
            "Angles use the axes published with the data. The torso axis follows skin markers, which can move over the ribs.",
            "Distances run between bone surfaces. The space includes cartilage and is not a cartilage thickness or a contact pressure.",
            "Loading and playback add no poses between samples.",
        ],
        "geometry": {
            "asset": "shoulder/bones.glb", "bytes": len(mesh), "sha256": sha(mesh),
            "humerus": {"vertices": len(humerus), "triangles": len(humerus_faces), "nonManifoldEdges": humerus_odd, "sourceSha256": humerus_sha},
            "scapula": {"vertices": len(scapula), "triangles": len(scapula_faces), "nonManifoldEdges": scapula_odd, "sourceSha256": scapula_sha},
        },
        "distance": {
            "asset": "shoulder/distance.bin", "bytes": len(distance), "sha256": sha(distance),
            "stepMm": STEP_MM, "reachMm": REACH_MM, "vertices": near.tolist(),
            "layout": "One byte per listed scapula vertex, sample by sample. 255 means 12.75 mm or more.",
        },
        "landmarksCt": marks,
        "models": models,
        "people": {"movement": "Arm raise, scapular plane", "every": 5, "note": "Recorded samples up to the highest arm position. Every fifth sample is listed.", "list": people},
    }
    (OUT / "catalog/shoulder.json").write_text(json.dumps(catalog, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(len(models), "movements,", sum(m["frameCount"] for m in models), "samples,", len(near), "glenoid vertices,", len(distance), "distance bytes")
    for m in models:
        print(m["id"], m["frameCount"], [(t["id"], t["min"], t["max"]) for t in m["traces"]])


main()

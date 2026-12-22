# /// script
# requires-python = ">=3.12,<3.14"
# dependencies = ["numpy==2.5.5", "opensim==4.6"]
# ///
"""Reproduce the single-trial OpenSim walking package with uv run pipeline/build-gait.py.

The trial, model, display geometry and original examples all come from the
same pinned opensim-core checkout. See research/gait.md for evidence limits.
"""

import hashlib
import json
import math
import shutil
import struct
import subprocess
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from pathlib import Path
from xml.etree import ElementTree as ET

import numpy as np
import opensim as osim

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "pipeline/.cache/gait/core"
OUT = ROOT / "data/gait"
REV = "7e60ab548bd77562a78d1fdac1447a7bec64c17f"
SOURCE = "opensim-walk"
RAW = "https://raw.githubusercontent.com/opensim-org/opensim-core/" + REV + "/"
EXAMPLE = "OpenSim/Examples/Moco/example3DWalking/"
GEOMETRY = "Bindings/Java/Matlab/OpenSenseExample/Geometry/"
WORKFLOW = "Bindings/Python/examples/Moco/example3DWalking/exampleMocoInverse.py"
DISPLAY = "OpenSim/Simulation/Model/GeometryPath.cpp"
MODEL = CACHE / EXAMPLE / "subject_walk_scaled.osim"
PINS = {
    "LICENSE.txt": "cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30",
    "NOTICE": "b2c1b5cb94d4cb080aa2e589cb03863f27fa7ed4bc2b6c6dfb42a46f0d38c2cd",
    WORKFLOW: "c86eb4961d894ea5fec67a153491c85908a70cb06a30a746e387ba3f6917de46",
    DISPLAY: "b1bf85d98861ba143664903ae17e11fe92b3ee27422b99f8b178c6fa790503b3",
    EXAMPLE + "README.txt": "aa693b5ec418d87abc446c0338c0a081951601f69fb65278aea0d2ff8046075f",
    EXAMPLE + "coordinates.sto": "981e94b5d7bb6fcae403a381fee8c3011533d8c683b17460096b400d20044cdb",
    EXAMPLE + "electromyography.sto": "0746a08b1107f816ef35183d7639ca46dc863b60e178404d822ddc42fbb58061",
    EXAMPLE + "grf_walk.mot": "372d59855f80d7de81303cb7d3a5c5878ef8e0cb82a53a27cfce44e93357e42c",
    EXAMPLE + "grf_walk.xml": "3c5313d5680c52fd130a0ed86620472fe3c576a5a9599ed08a53652b84dd82e6",
    EXAMPLE + "id_walk.sto": "5eabf736a0f239b24eed4725289b5217b30d7fa0d88ad6f0f994cb33bdfd4515",
    EXAMPLE + "markers_walk.trc": "fb2757ff812c6cc18d942aba7e9f9acfb3d921fd2d4ccafd5fdf47bb90aaa50e",
    EXAMPLE + "subject_walk_scaled.osim": "806ad1b248c6b2bc48ab43b58865915d1664e144b4ff6846457d80adacc23ce5",
}
GEOMETRY_PIN = "731906d76408a692875c8b727e7a7762b2606cb138c6816ed31f7bdbe986aac0"
# The example MocoInverse script uses precisely 0.48 to 1.61 s.
FIRST, LAST, RATE = 48, 161, 100
CREDIT = "Stanford University and the Authors, OpenSim. Rajagopal et al. (2016), Lai et al. (2017), Uhlrich et al. (2022)."
PAPERS = {
    "humanModel": "https://doi.org/10.1109/TBME.2016.2586891",
    "highFlexion": "https://doi.org/10.1007/s10439-017-1920-7",
    "passiveMuscle": "https://doi.org/10.1038/s41598-022-13386-9",
    "openSim": "https://doi.org/10.1371/journal.pcbi.1006223",
    "momentArm": "https://doi.org/10.1115/DETC2013-13633",
    "moco": "https://doi.org/10.1371/journal.pcbi.1008493",
}


def sha(data):
    return hashlib.sha256(data).hexdigest()


def check(condition, message):
    if not condition:
        raise ValueError(message)


def encoded(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":"), allow_nan=False).encode()


def fetch(name):
    path = CACHE / name
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        content = subprocess.check_output(
            [
                "curl",
                "--fail",
                "--silent",
                "--show-error",
                "--location",
                "--max-time",
                "80",
                "--retry",
                "3",
                RAW + name,
            ]
        )
        check(name not in PINS or sha(content) == PINS[name], name)
        path.write_bytes(content)
    content = path.read_bytes()
    entry = {"sha256": sha(content), "bytes": len(content)}
    check(name not in PINS or entry["sha256"] == PINS[name], "Source checksum mismatch " + name)
    return name, entry


def upstream():
    with ThreadPoolExecutor(max_workers=4) as pool:
        inputs = dict(pool.map(fetch, PINS))
        source = ET.parse(MODEL)
        names = [m.text for m in source.findall(".//mesh_file")]
        check(len(set(names)) == len(names) == 81, "Unexpected geometry references")
        meshes = dict(pool.map(fetch, [GEOMETRY + name for name in names]))
        digest = "".join(sorted(v["sha256"] + "  " + Path(k).name + "\n" for k, v in meshes.items()))
        check(sha(digest.encode()) == GEOMETRY_PIN, "Geometry checksum mismatch")
        inputs.update(meshes)
    return source, inputs


def info(file):
    content = file.read_bytes()
    return {"asset": "gait/" + file.name, "bytes": len(content), "sha256": sha(content)}


def items(array):
    for i in range(array.getSize()):
        yield array.get(i)


def xyz(v):
    return [v.get(i) for i in range(3)]


def rounded(values, digits=6):
    return [round(float(v), digits) for v in values]


def table(file, hz):
    # On the marker grid, every desired location is an actual source sample.
    rows = iter((CACHE / EXAMPLE / file).read_text().splitlines())
    for line in rows:
        if line == "endheader":
            break
    labels = next(rows).split()
    data = np.array([line.split() for line in rows if line.strip()], float)
    check(data.shape[1] == len(labels) and len(set(labels)) == len(labels), "Column count in " + file)
    check(np.allclose(np.diff(data[:, 0]), 1 / hz, atol=1e-10, rtol=0), "Irregular time in " + file)
    times = np.arange(FIRST, LAST + 1) / RATE
    selected = data[np.rint((times - data[0, 0]) * hz).astype(int)]
    check(
        np.isfinite(selected).all() and np.max(np.abs(times - selected[:, 0])) < 1e-10, "Alignment in " + file
    )
    return dict(zip(labels, selected.T, strict=True))


def load_markers():
    lines = (CACHE / EXAMPLE / "markers_walk.trc").read_text().splitlines()
    rate, _, count, n, unit, *_ = lines[2].split()
    check(float(rate) == RATE and unit == "mm", "Marker units")
    ids = lines[3].split()[2:]
    values = np.array([line.split() for line in lines[6:] if line.strip()], float)
    check(values.shape == (int(count), 2 + int(n) * 3) and len(ids) == int(n) == 41, "Marker layout")
    check(np.isfinite(values).all() and np.allclose(values[:, 1], np.arange(int(count)) / RATE), "Marker rows")
    return ids, values[FIRST : LAST + 1, 2:].reshape(-1, len(ids), 3) / 1000


def triangulate(vertices, face):
    # Some VTP polygons are non-planar. Minimise the sum of triangle areas
    # across all subdivisions with the same boundary order and original vertices.
    if len(face) == 3:
        return [face]

    @lru_cache(None)
    def split(i, j):
        if j - i < 2:
            return 0, ()
        candidates = []
        for k in range(i + 1, j):
            l_area, l_faces = split(i, k)
            r_area, r_faces = split(k, j)
            a, b, c = face[i], face[k], face[j]
            u, v, w = vertices[[a, b, c]]
            area = np.linalg.norm(np.cross(v - u, w - u))
            if area > 0:
                candidates.append((l_area + r_area + area, l_faces + r_faces + ((a, b, c),)))
        return min(candidates, default=(math.inf, ()))

    area, faces = split(0, len(face) - 1)
    check(math.isfinite(area) and len(faces) == len(face) - 2, "Untriangulable source polygon")
    return faces


def visual(mesh):
    name = mesh.findtext("mesh_file")
    check(mesh.findtext("socket_frame") == "..", "Unexpected mesh frame " + name)
    scale = np.fromstring(mesh.findtext("scale_factors"), sep=" ")
    check(len(scale) == 3 and min(scale) > 0, "Unexpected scale " + name)
    data = ET.parse(CACHE / GEOMETRY / name).find(".//Piece")
    check(all(d.get("format") == "ascii" for d in data.iter("DataArray")), "VTP encoding")
    check(all(int(data.get(n)) == 0 for n in ("NumberOfStrips", "NumberOfVerts", "NumberOfLines")), name)
    vertices = np.fromstring(data.findtext("Points/DataArray"), sep=" ").reshape(-1, 3) * scale
    normals = np.fromstring(data.findtext("PointData/DataArray"), sep=" ").reshape(-1, 3) / scale
    normals /= np.linalg.norm(normals, axis=1)[:, None]
    check(vertices.shape == normals.shape == (int(data.get("NumberOfPoints")), 3), name + " positions")
    check(np.isfinite(normals).all() and np.isfinite(vertices).all(), name + " finite geometry")
    source = {}
    for arr in data.findall("Polys/DataArray"):
        source[arr.get("Name")] = np.fromstring(arr.text, dtype=int, sep=" ")
    ids = source["connectivity"]
    check(min(ids) >= 0 and max(ids) < len(vertices) < 65536, "Index range " + name)
    faces, start = [], 0
    for end in source["offsets"]:
        faces.extend(triangulate(vertices, ids[start:end].tolist()))
        start = end
    tri = np.asarray(faces, dtype="<u2")
    check(start == len(ids) and len(source["offsets"]) == int(data.get("NumberOfPolys")), name + " polygons")
    points = vertices[tri]
    face_normals = np.cross(points[:, 1] - points[:, 0], points[:, 2] - points[:, 0])
    check(np.all(np.linalg.norm(face_normals, axis=1) > 0), name + " zero area")
    disagreement = np.sum((face_normals * normals[tri].sum(axis=1)).sum(axis=-1) < 0)
    meta = {
        "id": mesh.get("name"),
        "file": name,
        "scale": scale.tolist(),
        "vertices": len(vertices),
        "polygons": len(source["offsets"]),
        "triangles": len(tri),
        "normalDisagreements": int(disagreement),
    }
    return meta, vertices.astype("<f4"), normals.astype("<f4"), tri.ravel()


def geometry(source, bodies, *, expected=81, generator="Human Atlas build-gait.py", credit=CREDIT):
    # GLB roots intentionally have no parent transforms. Each pose supplies a
    # complete body-to-ground transform. Scale factors are already in the mesh.
    chunks = bytearray()
    doc = {
        "asset": {
            "version": "2.0",
            "generator": generator,
            "copyright": credit + " Apache-2.0. See LICENSE.txt and NOTICE.",
        },
        "scene": 0,
        "scenes": [{"nodes": list(range(len(bodies)))}],
        "nodes": [{"name": b["id"], "children": []} for b in bodies],
        "materials": [
            {"doubleSided": True, "pbrMetallicRoughness": {"metallicFactor": 0, "roughnessFactor": 0.75}}
        ],
        "meshes": [],
        "bufferViews": [],
        "accessors": [],
    }

    def accessor(values, positions=False):
        chunks.extend(b"\0" * (-len(chunks) % 4))
        index = len(doc["accessors"])
        scalar = values.ndim == 1
        doc["bufferViews"].append(
            {
                "buffer": 0,
                "byteOffset": len(chunks),
                "byteLength": values.nbytes,
                "target": 34963 if scalar else 34962,
            }
        )
        chunks.extend(values.tobytes())
        acc = {
            "bufferView": index,
            "componentType": 5123 if scalar else 5126,
            "count": len(values),
            "type": "SCALAR" if scalar else "VEC3",
        }
        if positions:
            acc.update(min=values.min(axis=0).tolist(), max=values.max(axis=0).tolist())
        doc["accessors"].append(acc)
        return index

    for i, body in enumerate(bodies):
        node = source.find(".//Body[@name='" + body["id"] + "']")
        for mesh in node.findall("attached_geometry/Mesh"):
            meta, pos, norm, ids = visual(mesh)
            prim = {
                "attributes": {"POSITION": accessor(pos, True), "NORMAL": accessor(norm)},
                "indices": accessor(ids),
                "material": 0,
                "mode": 4,
            }
            doc["nodes"][i]["children"].append(len(doc["nodes"]))
            doc["nodes"].append(
                {
                    "name": meta["id"],
                    "mesh": len(doc["meshes"]),
                    "extras": {"body": body["id"], "file": meta["file"]},
                }
            )
            doc["meshes"].append({"name": meta["id"], "primitives": [prim]})
            body["meshes"].append(meta)
        # Empty transform roots can represent a body whose surface is absent.
        if not doc["nodes"][i]["children"]:
            del doc["nodes"][i]["children"]
    check(len(doc["meshes"]) == expected, "Missing visual")
    chunks.extend(b"\0" * (-len(chunks) % 4))
    doc["buffers"] = [{"byteLength": len(chunks)}]
    meta = encoded(doc)
    meta += b" " * (-len(meta) % 4)
    header = struct.pack("<4sIII4s", b"glTF", 2, 28 + len(meta) + len(chunks), len(meta), b"JSON")
    binary = header + meta + struct.pack("<I4s", len(chunks), b"BIN\0") + chunks
    return binary


# The labels expand model identifiers using Rajagopal et al. (2016), Fig. 1
# and Supplemental Table I. The full source identifiers remain available.
MUSCLE = {
    "addbrev": "Adductor brevis",
    "addlong": "Adductor longus",
    "addmagDist": "Adductor magnus, distal",
    "addmagIsch": "Adductor magnus, ischial",
    "addmagMid": "Adductor magnus, middle",
    "addmagProx": "Adductor magnus, proximal",
    "bflh": "Biceps femoris, long head",
    "bfsh": "Biceps femoris, short head",
    "edl": "Extensor digitorum longus",
    "ehl": "Extensor hallucis longus",
    "fdl": "Flexor digitorum longus",
    "fhl": "Flexor hallucis longus",
    "gaslat": "Gastrocnemius, lateral head",
    "gasmed": "Gastrocnemius, medial head",
    "glmax1": "Gluteus maximus, superior",
    "glmax2": "Gluteus maximus, middle",
    "glmax3": "Gluteus maximus, inferior",
    "glmed1": "Gluteus medius, anterior",
    "glmed2": "Gluteus medius, middle",
    "glmed3": "Gluteus medius, posterior",
    "glmin1": "Gluteus minimus, anterior",
    "glmin2": "Gluteus minimus, middle",
    "glmin3": "Gluteus minimus, posterior",
    "grac": "Gracilis",
    "iliacus": "Iliacus",
    "perbrev": "Peroneus brevis",
    "perlong": "Peroneus longus",
    "piri": "Piriformis",
    "psoas": "Psoas",
    "recfem": "Rectus femoris",
    "sart": "Sartorius",
    "semimem": "Semimembranosus",
    "semiten": "Semitendinosus",
    "soleus": "Soleus",
    "tfl": "Tensor fasciae latae",
    "tibant": "Tibialis anterior",
    "tibpost": "Tibialis posterior",
    "vasint": "Vastus intermedius",
    "vaslat": "Vastus lateralis",
    "vasmed": "Vastus medialis",
}
JOINT = {
    "ground_pelvis": "Pelvis in ground",
    "hip": "Hip",
    "walker_knee": "Knee",
    "knee": "Knee",
    "patellofemoral": "Patellofemoral",
    "ankle": "Ankle",
    "back": "Lumbar",
    "acromial": "Shoulder",
    "elbow": "Elbow",
    "radioulnar": "Radioulnar",
    "radius_hand": "Wrist",
    "subtalar": "Subtalar",
    "mtp": "Metatarsophalangeal",
}
BODY = {
    "pelvis": "Pelvis",
    "femur": "Femur",
    "tibia": "Tibia and fibula",
    "patella": "Patella",
    "talus": "Talus",
    "calcn": "Foot",
    "toes": "Toes",
    "torso": "Torso and head",
    "humerus": "Humerus",
    "ulna": "Ulna",
    "radius": "Radius",
    "hand": "Hand",
}
COORD = {
    "pelvis_tilt": "Pelvic tilt",
    "pelvis_list": "Pelvic list",
    "pelvis_rotation": "Pelvic rotation",
    "pelvis_tx": "Pelvis X",
    "pelvis_ty": "Pelvis Y",
    "pelvis_tz": "Pelvis Z",
    "hip_flexion": "Hip flexion",
    "hip_adduction": "Hip adduction",
    "hip_rotation": "Hip rotation",
    "knee_angle": "Knee angle",
    "ankle_angle": "Ankle angle",
    "lumbar_extension": "Lumbar extension",
    "lumbar_bending": "Lumbar bending",
    "lumbar_rotation": "Lumbar rotation",
    "arm_flex": "Arm flexion",
    "arm_add": "Arm adduction",
    "arm_rot": "Arm rotation",
    "elbow_flex": "Elbow flexion",
    "pro_sup": "Forearm pronation and supination",
}
SIDE = {"r": "Right", "l": "Left"}


def side_of(name):
    return name[-1] if name.endswith(("_r", "_l")) else None


def title(name, labels):
    side = side_of(name)
    return labels[name] if not side else SIDE[side] + " " + labels[name[:-2]].lower()


def model_for_trial():
    # Follow the upstream example's treatment of unobserved toe pin joints.
    osim.Logger.removeFileSink()
    osim.Logger.setLevelString("error")
    osim.ModelVisualizer.addDirToGeometrySearchPaths(str(CACHE / GEOMETRY))
    processor = osim.ModelProcessor(str(MODEL))
    welds = osim.StdVectorString()
    for name in ["mtp_r", "mtp_l"]:
        welds.append(name)
    processor.append(osim.ModOpReplaceJointsWithWelds(welds))
    model = processor.process()
    state = model.initSystem()
    model.realizePosition(state)
    return model, state


def body_records(model):
    bodies = []
    for body in items(model.getBodySet()):
        name = body.getName()
        bodies.append(
            {
                "id": name,
                "title": title(name, BODY),
                "side": side_of(name),
                "massKg": round(body.getMass(), 8),
                "meshes": [],
            }
        )
    return bodies


def joint_records(model):
    records = []
    for joint in items(model.getJointSet()):
        name = joint.getName()
        # SimTK Transform.p() borrows memory. Retain the transform until all
        # of its translation components have been copied out of the binding.
        parent = joint.getParentFrame().findTransformInBaseFrame()
        child = joint.getChildFrame().findTransformInBaseFrame()
        records.append(
            {
                "id": name,
                "title": title(name, JOINT),
                "side": side_of(name),
                "parent": joint.getParentFrame().findBaseFrame().getName(),
                "child": joint.getChildFrame().findBaseFrame().getName(),
                "type": joint.getConcreteClassName(),
                "childOffset": rounded(xyz(child.p()), 9),
                "parentOffset": rounded(xyz(parent.p()), 9),
                "coordinates": [
                    c.getName() for c in items(model.getCoordinateSet()) if c.getJoint().getName() == name
                ],
            }
        )
    return records


def marker_records(model, ids):
    records = []
    for name in ids:
        marker = model.getMarkerSet().get(name)
        parent = marker.getParentFrame()
        check(parent.getName() == parent.findBaseFrame().getName(), "Offset marker frame " + name)
        records.append(
            {
                "id": name,
                "title": name,
                "body": parent.getName(),
                "offset": rounded(xyz(marker.get_location()), 9),
            }
        )
    return records


def muscle_records(model, state):
    records = []
    for mus in items(model.getMuscles()):
        name = mus.getName()
        anchors = list(items(mus.getGeometryPath().getPathPointSet()))
        for endpoint in [anchors[0], anchors[-1]]:
            check(endpoint.getConcreteClassName() == "PathPoint", "Mobile muscle endpoint " + name)
            check(
                endpoint.getParentFrame().getName() == endpoint.getParentFrame().findBaseFrame().getName(),
                "Offset muscle frame " + name,
            )
        records.append(
            {
                "id": name,
                "title": title(name, MUSCLE),
                "side": side_of(name),
                "origin": anchors[0].getParentFrame().findBaseFrame().getName(),
                "insertion": anchors[-1].getParentFrame().findBaseFrame().getName(),
                "originOffset": rounded(xyz(anchors[0].getLocation(state)), 9),
                "insertionOffset": rounded(xyz(anchors[-1].getLocation(state)), 9),
                "trace": name + "_length",
            }
        )
    return records


def muscle_path(muscle, state):
    # Use OpenSim's own decorative path convention. In particular, the wrap
    # samples are expressed in the frame of the wrapping body, never ground.
    result = []
    for p in items(muscle.getGeometryPath().getCurrentPath(state)):
        if p.getConcreteClassName() == "PathWrapPoint":
            wrap = osim.PathWrapPoint.safeDownCast(p)
            body = wrap.getParentFrame()
            for point in items(wrap.getWrapPath(state)):
                result.append(rounded(xyz(body.findStationLocationInGround(state, point))))
        else:
            result.append(rounded(xyz(p.getLocationInGround(state))))
    check(len(result) >= 2, "Missing muscle path " + muscle.getName())
    return result


def motion(model, state, positions):
    independent = [c for c in items(model.getCoordinateSet()) if not c.isDependent(state)]
    check(len(positions) == 32 and len(independent) == 29, "Unexpected coordinate set")
    # The two beta columns duplicate the source angles in degrees, despite
    # inDegrees=no. They are dependent in the model. Assemble from its two
    # explicit 1:1 couplers and preserve the independent coordinates.
    by_id = {key.split("/")[-2]: column for key, column in positions.items() if key != "time"}
    for side in SIDE:
        name = "knee_angle_" + side
        check(np.max(np.abs(by_id[name + "_beta"] - np.degrees(by_id[name]))) < 1e-9, name + " coupling")
    return [(coord, positions[coord.getAbsolutePathString() + "/value"]) for coord in independent]


def ground_loads(forces, i):
    result = {}
    for side in SIDE:
        force = rounded(forces[f"ground_force_{side}_v{axis}"][i] for axis in "xyz")
        torque = rounded(forces[f"ground_torque_{side}_{axis}"][i] for axis in "xyz")
        # The source has finite, sometimes very large coordinates even with
        # zero force. No centre of pressure is defined at zero normal load.
        point = None
        if force[1] > 0:
            point = rounded(forces[f"ground_force_{side}_p{axis}"][i] for axis in "xyz")
        else:
            check(not any(force + torque), "Non-zero tangential load without vertical force")
        result[side] = {"force": force, "point": point, "torque": torque}
    return result


def body_pose(body, state):
    origin = body.getPositionInGround(state)
    q = body.getRotationInGround(state).convertRotationToQuaternion()
    return rounded(xyz(origin)) + rounded([q.get(i) for i in [1, 2, 3, 0]], 8)


def solve(model, state, independent, measured, marker_ids, forces):
    frames, errors, path_diff = [], [], []
    max_assembly = 0.0
    for i, tick in enumerate(range(FIRST, LAST + 1)):
        t = tick / RATE
        state.setTime(t)
        for c, values in independent:
            c.setValue(state, values[i], False)
        model.assemble(state)
        model.realizePosition(state)
        max_assembly = max(max_assembly, max(abs(c.getValue(state) - values[i]) for c, values in independent))
        for side in SIDE:
            name = "knee_angle_" + side
            a = model.getCoordinateSet().get(name).getValue(state)
            b = model.getCoordinateSet().get(name + "_beta").getValue(state)
            check(abs(a - b) < 1e-8, name + " coupler failed")
        observed = measured[i]
        fitted = np.array([xyz(model.getMarkerSet().get(k).getLocationInGround(state)) for k in marker_ids])
        errors.extend(np.linalg.norm(fitted - observed, axis=1))
        paths, lengths = [], []
        for m in items(model.getMuscles()):
            path = muscle_path(m, state)
            length = m.getLength(state)
            check(length > 0 and math.isfinite(length), "Missing muscle length")
            polyline = sum(math.dist(a, b) for a, b in zip(path, path[1:]))
            path_diff.append(abs(polyline - length))
            lengths.append(round(length * 1000, 4))
            paths.append(path)
        frames.append(
            {
                "time": t,
                "bodies": [body_pose(b, state) for b in items(model.getBodySet())],
                "joints": [
                    rounded(xyz(j.getChildFrame().getPositionInGround(state)))
                    for j in items(model.getJointSet())
                ],
                "centerOfMass": rounded(xyz(model.calcMassCenterPosition(state))),
                "markers": observed.round(6).tolist(),
                "ground": ground_loads(forces, i),
                "muscles": paths,
                "lengths": lengths,
            }
        )
    check(max_assembly < 1e-7, "Independent coordinates changed during assembly")
    diagnostics = {
        "markerObservations": len(errors),
        "markerRmsMm": round(float(np.mean(np.square(errors)) ** 0.5 * 1000), 4),
        "markerMaxMm": round(float(max(errors) * 1000), 4),
        "maxAssemblyChange": round(float(max_assembly), 12),
        "maxDisplayPathLengthDifferenceMm": round(max(path_diff) * 1000, 4),
    }
    return frames, diagnostics


def traces(frames, independent, forces, muscles):
    # All numerical signals below are samples of the cited data files or
    # values calculated by OpenSim from that sample. No spline resampling.
    dynamics = table("id_walk.sto", 1000)
    emg = table("electromyography.sto", 2000)
    descriptors = []
    columns = []

    def add(key, label, unit, kind, method, samples, file, **details):
        values = rounded(samples)
        check(len(values) == len(frames) and all(map(math.isfinite, values)), "Signal length " + key)
        descriptors.append(
            {
                "id": key,
                "title": label,
                "unit": unit,
                "kind": kind,
                "method": method,
                "file": file,
                "min": min(values),
                "max": max(values),
                **details,
            }
        )
        columns.append(values)

    for coord, data in independent:
        name = coord.getName()
        rotation = coord.getMotionType() == osim.Coordinate.Rotational
        joint = coord.getJoint().getName()
        label = title(name, COORD)
        add(
            name,
            label,
            "°" if rotation else "m",
            "angle" if rotation else "translation",
            "Fitted · inverse kinematics and residual reduction",
            np.degrees(data) if rotation else data,
            "coordinates.sto",
            column=coord.getAbsolutePathString() + "/value",
            side=side_of(name),
            joint=joint,
        )
        key = name + ("_moment" if rotation else "_force")
        residual = name.startswith("pelvis_")
        if name.startswith("knee_angle_"):
            label = label.removesuffix(" angle")
        add(
            key,
            label + (" residual" if residual else " moment"),
            "N·m" if rotation else "N",
            "residual" if residual else "moment",
            "Estimated · inverse dynamics" + (" residual" if residual else ""),
            dynamics[key],
            "id_walk.sto",
            column=key,
            coordinate=name,
            joint=joint,
            side=side_of(name),
        )

    for side, prefix in SIDE.items():
        for axis, direction in zip("xyz", ["X", "vertical", "Z"], strict=True):
            key = "ground_force_" + side + "_v" + axis
            add(
                key,
                prefix + " " + direction + " ground reaction force",
                "N",
                "force",
                "Measured · filtered force plate",
                forces[key],
                "grf_walk.mot",
                column=key,
                side=side,
            )
            key = "ground_torque_" + side + "_" + axis
            add(
                key,
                prefix + " " + direction + " ground torque",
                "N·m",
                "torque",
                "Processed · force plate",
                forces[key],
                "grf_walk.mot",
                column=key,
                side=side,
            )
    for key, data in emg.items():
        if key == "time":
            continue
        # File labels do not state a recording side. Preserve the exact source
        # channels, including the discrepant 'vastus_medius' spelling.
        add(
            key,
            key.replace("_", " ").capitalize() + " EMG",
            "normalized",
            "emg",
            "Measured · filtered and peak-normalized surface EMG",
            data,
            "electromyography.sto",
            column=key,
        )
    for i, muscle in enumerate(muscles):
        add(
            muscle["trace"],
            muscle["title"] + " length",
            "mm",
            "length",
            "Model · musculotendon length",
            [f["lengths"][i] for f in frames],
            "subject_walk_scaled.osim",
            side=muscle["side"],
            muscle=muscle["id"],
        )
    for i, f in enumerate(frames):
        del f["lengths"]
        f["values"] = [col[i] for col in columns]
    check(len(set(t["id"] for t in descriptors)) == len(descriptors) == 160, "Signal IDs")
    return descriptors


# A bilateral screening set for the lower limb. These are model coordinates,
# not physical lever distances calculated from endpoints of drawn lines.
ARM_CANDIDATES = {
    "ankle_angle": "soleus tibant gaslat gasmed tibpost perlong perbrev edl ehl fdl fhl",
    "knee_angle": "gasmed gaslat recfem bflh bfsh vaslat vasmed vasint semiten semimem sart grac",
    "hip_flexion": "recfem bflh glmax2 glmed2 psoas iliacus sart grac addlong semimem semiten tfl",
    "hip_adduction": "glmed2 glmin2 addlong grac addbrev tfl",
}
ARM_STEPS = [1e-4, 5e-5]
ARM_LIMIT = 0.1  # numerical agreement screen in mm, not an accuracy claim


def arm_model(positions):
    model, state = model_for_trial()
    independent = motion(model, state, positions)
    beta = {name: model.getCoordinateSet().get(name + "_beta") for name in ("knee_angle_l", "knee_angle_r")}
    return model, state, [(c, v, c.getName(), beta.get(c.getName())) for c, v in independent]


def set_pose(rig, index, changed=None, amount=0):
    model, state, independent = rig
    state.setTime((FIRST + index) / RATE)
    for c, values, name, beta in independent:
        target = values[index] + (amount if changed == name else 0)
        c.setValue(state, target, False)
        if beta is not None:
            beta.setValue(state, target, False)
    # These are the model's only two couplers and are exactly 1:1. Setting
    # the two dependent values explicitly keeps all independent values
    # fixed throughout the numerical derivative, without assembler drift.
    model.realizePosition(state)
    check(
        len(state.getQErr()) == 2 and all(abs(state.getQErr()[i]) < 1e-12 for i in range(2)),
        "Position constraint",
    )
    for c, values, name, _ in independent:
        target = values[index] + (amount if changed == name else 0)
        check(abs(c.getValue(state) - target) < 1e-10, "Perturbed pose changed " + name)


def add_moment_arms(
    frames, series, positions, *, make_rig=arm_model, pose=set_pose, candidates=ARM_CANDIDATES,
    muscle_labels=MUSCLE, filename="subject_walk_scaled.osim"
):
    # A positive moment arm gives positive generalized torque for unit tensile
    # force. Test against negative partial length derivatives at both step sizes.
    # Separate models keep perturbations out of the distributed motion and
    # isolate wrap history between positive/negative and coarse/fine checks.
    rig = make_rig(positions)
    model, state, *_ = rig
    comparisons = [(step, make_rig(positions), make_rig(positions)) for step in ARM_STEPS]
    # Some bilateral muscles, e.g. the obliques, act about a common axis.
    central = {c.getName() for c in model.getCoordinateSet()} & candidates.keys()
    checks = {}
    for coordinate, names in candidates.items():
        for name in names.split():
            checks[(coordinate, name)] = {}
            for side in SIDE:
                checks[(coordinate, name)][side] = {"samples": [], "errors": []}
    for i in range(len(frames)):
        pose(rig, i)
        for coordinate, names in candidates.items():
            for side in SIDE:
                suffix = "_" + side
                key = coordinate if coordinate in central else coordinate + suffix
                coord = model.getCoordinateSet().get(key)
                for name in names.split():
                    record = checks[(coordinate, name)][side]
                    arm = model.getMuscles().get(name + suffix).computeMomentArm(state, coord)
                    check(math.isfinite(arm), "Nonfinite moment arm")
                    record["samples"].append(arm * 1000)
                for step, minus, plus in comparisons:
                    pose(minus, i, key, -step)
                    pose(plus, i, key, step)
                    for name in names.split():
                        low = minus[0].getMuscles().get(name + suffix).getLength(minus[1]) * 1000
                        high = plus[0].getMuscles().get(name + suffix).getLength(plus[1]) * 1000
                        record = checks[(coordinate, name)][side]
                        delta = abs(record["samples"][-1] - (low - high) / (2 * step))
                        check(math.isfinite(delta), "Nonfinite derivative")
                        record["errors"].append((delta, i, step, low, high))
    omitted = []
    for (coordinate, name), pair in checks.items():
        worst = max(max(item["errors"])[0] for item in pair.values())
        if worst > ARM_LIMIT:
            omitted.append({"coordinate": coordinate, "muscle": name, "maxErrorMm": round(worst, 6)})
            continue
        for side, record in pair.items():
            c = coordinate if coordinate in central else coordinate + "_" + side
            mus = name + "_" + side
            joint = model.getCoordinateSet().get(c).getJoint().getName()
            delta, index, step, low, high = max(record["errors"])
            rms = np.sqrt(np.mean([d[0] ** 2 for d in record["errors"]]))
            values = rounded(record["samples"])
            for f, v in zip(frames, values, strict=True):
                f["values"].append(v)
            series.append(
                {
                    "id": mus + "__" + c + "_arm",
                    "title": title(mus, muscle_labels) + " · " + COORD[coordinate].lower() + " moment arm",
                    "kind": "momentArm",
                    "method": "Model · signed moment arm",
                    "unit": "mm",
                    "coordinate": c,
                    "joint": joint,
                    "muscle": mus,
                    "side": side,
                    "file": filename,
                    "min": min(values),
                    "max": max(values),
                    "validation": {
                        "maxErrorMm": round(delta, 8),
                        "rmsErrorMm": round(float(rms), 8),
                        "worstSample": index,
                        "stepRad": step,
                        "minusLengthMm": round(low, 12),
                        "plusLengthMm": round(high, 12),
                    },
                }
            )
    return {
        "method": "OpenSim computeMomentArm, checked at each sample against the negative central derivative of musculotendon length with respect to the coordinate in radians.",
        "sign": "Positive means tensile force contributes torque in the positive coordinate direction.",
        "stepsRad": ARM_STEPS,
        "maxAllowedDifferenceMm": ARM_LIMIT,
        "bilateralCandidates": len(checks),
        "omittedBilateralPairs": omitted,
        "caveat": "Both sides are omitted when either fails either numerical check. This tests numerical consistency only. Tissue forces are unknown.",
    }


def build():
    reg = json.loads((ROOT / "research/sources.json").read_text())
    authority = next(r for r in reg["sources"] if r["id"] == SOURCE)
    check(
        authority["version"] == REV and authority["license"] == "Apache-2.0" and authority["license_verified"],
        "Source registration",
    )
    check(osim.GetVersion().startswith("4.6-"), "Use OpenSim 4.6")
    source, inputs = upstream()
    model, state = model_for_trial()
    bodies = body_records(model)
    for b in bodies:
        b["massCenterOffset"] = rounded(xyz(model.getBodySet().get(b["id"]).getMassCenter()), 9)
    joints = joint_records(model)
    visuals = geometry(source, bodies)
    markers, measured = load_markers()
    sites = marker_records(model, markers)
    muscles = muscle_records(model, state)
    forces = table("grf_walk.mot", 2000)
    positions = table("coordinates.sto", 1000)
    independent = motion(model, state, positions)
    frames, checks = solve(model, state, independent, measured, markers, forces)
    series = traces(frames, independent, forces, muscles)
    arms = add_moment_arms(frames, series, positions)
    trial = encoded({"frames": frames}) + b"\n"

    OUT.mkdir(exist_ok=True, parents=True)
    for file in ["LICENSE.txt", "NOTICE"]:
        shutil.copyfile(CACHE / file, OUT / file)
    (OUT / "bones.glb").write_bytes(visuals)
    (OUT / "walk.json").write_bytes(trial)
    visuals_meta = [m for b in bodies for m in b["meshes"]]
    catalog = {
        "id": "gait",
        "title": "Walking",
        "source": SOURCE,
        "version": REV,
        "url": authority["url"],
        "license": authority["license"],
        "credit": CREDIT,
        "papers": PAPERS,
        "method": "One overground trial. Optical markers, force plates and surface EMG are measurements. Body motion is fitted. Joint moments and muscle paths are model estimates.",
        "limits": [
            "A 1.13 s excerpt at 100 Hz. The end and start are distinct samples. A replay restarts the excerpt.",
            "Scaled generic visual geometry. Fitted joint frames are not directly observed joint centres. The torso and head move as a unit. Wrists, subtalar and toe joints are fixed.",
            "Moment signs follow the source coordinate axes. Joint contact forces are unavailable. Pelvic residuals are model imbalance terms.",
            "The EMG file has no side labels. Channels are normalized to their own maxima and can undershoot zero. The model provides no measured muscle forces or activations.",
            "Musculotendon lines show model paths in the lower limbs. Lengths use OpenSim's path calculation. Measuring the display polyline gives a different result.",
            "Centre of pressure is undefined at zero load and unreliable near zero. No contact events are inferred.",
        ],
        "fps": RATE,
        "start": FIRST / RATE,
        "end": LAST / RATE,
        "frameCount": len(frames),
        "axes": {"x": "forward", "y": "up", "z": "subject right"},
        "units": {"time": "s", "positions": "m", "force": "N", "torque": "N·m"},
        "pose": "World coordinates. Root nodes use independent [x,y,z,qx,qy,qz,qw] rigid transforms. Child-side joint origins are in ground.",
        "model": MODEL.name,
        "openSim": osim.GetVersion(),
        "modelMassKg": round(model.getTotalMass(state), 8),
        "checks": checks,
        "bodies": bodies,
        "joints": joints,
        "markers": sites,
        "muscles": muscles,
        "traces": series,
        "inputs": inputs,
        "inputBase": RAW,
        "momentArms": arms,
        "geometry": {
            **info(OUT / "bones.glb"),
            "meshes": len(visuals_meta),
            **{
                k: sum(m[k] for m in visuals_meta)
                for k in ["vertices", "polygons", "triangles", "normalDisagreements"]
            },
        },
        "transformations": [
            "Select the exampleMocoInverse.py time window, inclusive. Sample exact matching times on the source TRC grid, without interpolation or time normalization.",
            "Convert markers from mm to m and independent angles from radians to degrees for graphs. Preserve source signs. Sample IK and ID every tenth row, forces and EMG every twentieth row.",
            "Use the 29 independent coordinates. Omit two dependent beta columns and their generalized loads. Use explicit patellofemoral couplers and the example's toe welds.",
            "OpenSim forward kinematics in the trial frame. Preserve model body and mesh IDs in the GLB. Evaluate model display paths including the wrap samples. Keep EMG separate.",
            "Use each model-referenced VTP filename from the same revision's OpenSenseExample geometry. Apply the model scale in each body frame. Preserve vertices and boundary order and triangulate polygons by minimum total 3D area.",
            "Float32 positions and inverse-transpose normalized source normals, unsigned-short indices, double-sided material. No mesh decimation or corrections of disputed face orientation.",
            "Round coordinates and traces to six decimals, rotations to eight decimals and calculated muscle lengths to 0.0001 mm for storage. These storage precisions exceed measurement accuracy.",
        ],
        **info(OUT / "walk.json"),
    }
    (ROOT / "data/catalog/gait.json").write_bytes(encoded(catalog) + b"\n")
    print(f"{len(frames)} matched samples, {len(bodies)} bodies, {len(muscles)} paths, {len(series)} signals")
    print(f"{len(trial)} trial bytes, {len(visuals)} geometry bytes")
    print(checks)


if __name__ == "__main__":
    build()

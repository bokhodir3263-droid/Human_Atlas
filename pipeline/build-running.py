# /// script
# requires-python = ">=3.12,<3.14"
# dependencies = ["numpy==2.5.5", "opensim==4.6"]
# ///
"""Package the OpenSim running inputs. Run uv run pipeline/build-running.py.

The squat builder reuses the table, kinematics and packaging routines here.
Each trial builds a new OpenSim model and a separate GLB. The common helpers
in build-gait.py supply VTP conversion, coordinate conventions and validation.
"""

import json
import math
import shutil
import subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from runpy import run_path
from types import SimpleNamespace
from xml.etree import ElementTree as ET

import numpy as np
import opensim as osim

g = SimpleNamespace(**run_path(str(Path(__file__).with_name("build-gait.py"))))
ROOT, check, sha = g.ROOT, g.check, g.sha
EXAMPLE = "Applications/CMC/tests/resources/"
MODEL = "runningModel_CMC_test.osim"
KIN = "runningModel_Kinematics_q.sto"
GRF = "runningModel_GRF_data.mot"
PINS = {
    MODEL: "e61b16bee59bf585c645e81cb1f62929e35df3879f6d7a772f67db8418d02576",
    KIN: "686c6e0c8c4bc152fdfc81d976b50626b835368d771caf7490acd74833d5d7de",
    GRF: "f195c82673980deb4ab4c951928756b0b0a2881d574cf70d0c498d0621d1a62d",
    "runningModel_GRF.xml": "23fffb7948b25ab13b3b8560924a8cc10d35f20fdfecf52b8fc8981a0682a53d",
    "runningModel_Setup_CMC_test.xml": "d994281a68d176f0a6d52a70015dd7b18572904eff4715c9c7fd502b535110c7",
}
VISUAL_PIN = "96e03cb5e81f57cb7e57c06802d1bdd416df59d900b96eb9dbd168b52d6a5613"
# Match the historical spellings by exact vertex multiset in model-local metres.
# The comparison digests include no mesh data from opensim-models. All actual
# VTP inputs are distributed under Apache-2.0 in opensim-core.
ALIASES = {
    "pelvis.vtp": ("r_pelvis.vtp", "6d6e8fa513dbc726cd2cb0a260e499c89f90f6814b6774e46e3156ee21f7667c"),
    "bofoot.vtp": ("r_bofoot.vtp", "9e063936b46f35518925cc5f476528289e4e4615e8d96a7e368f3039d02b7529"),
    "foot.vtp": ("r_foot.vtp", "030ba990633536b28cc765f11c90d1e33a155c5932b58824deb3c7efacccb5c6"),
    "fibula_r.vtp": ("r_fibula.vtp", "7d3382e82839f60d713504520db31640b51704695623021da7fcf4591f4a302b"),
    "fibula_l.vtp": ("l_fibula.vtp", "2cd6f0812cd9c172dcb18fbaae50cbd5b1360446a72a5e338290839777562e49"),
}
OMIT = {"talus_rv.vtp", "talus_lv.vtp"}
CREDIT = "Stanford University and the Authors, OpenSim. Hamner, Seth and Delp (2010)."
MUSCLES = {
    "semimem": "Semimembranosus",
    "semiten": "Semitendinosus",
    "bifemlh": "Biceps femoris, long head",
    "bifemsh": "Biceps femoris, short head",
    "sar": "Sartorius",
    "add_long": "Adductor longus",
    "add_brev": "Adductor brevis",
    "tfl": "Tensor fasciae latae",
    "pect": "Pectineus",
    "grac": "Gracilis",
    "iliacus": "Iliacus",
    "psoas": "Psoas",
    "quad_fem": "Quadratus femoris",
    "gem": "Gemelli",
    "peri": "Piriformis",
    "rect_fem": "Rectus femoris",
    "vas_med": "Vastus medialis",
    "vas_int": "Vastus intermedius",
    "vas_lat": "Vastus lateralis",
    "med_gas": "Gastrocnemius, medial head",
    "lat_gas": "Gastrocnemius, lateral head",
    "soleus": "Soleus",
    "tib_post": "Tibialis posterior",
    "tib_ant": "Tibialis anterior",
    "flex_dig": "Flexor digitorum longus",
    "flex_hal": "Flexor hallucis longus",
    "per_brev": "Peroneus brevis",
    "per_long": "Peroneus longus",
    "per_tert": "Peroneus tertius",
    "ext_dig": "Extensor digitorum longus",
    "ext_hal": "Extensor hallucis longus",
    "ercspn": "Erector spinae",
    "intobl": "Internal oblique",
    "extobl": "External oblique",
}
for key, label in [
    ("glut_min", "Gluteus minimus"),
    ("glut_max", "Gluteus maximus"),
    ("glut_med", "Gluteus medius"),
    ("add_mag", "Adductor magnus"),
]:
    for n in "123":
        MUSCLES[key + n] = label + ", path " + n
CANDIDATES = {
    "ankle_angle": "soleus tib_ant lat_gas med_gas tib_post per_long per_brev ext_dig ext_hal flex_dig flex_hal",
    "knee_angle": "med_gas lat_gas rect_fem bifemlh bifemsh vas_lat vas_med vas_int semiten semimem sar grac",
    "hip_flexion": "rect_fem bifemlh glut_max2 glut_med2 psoas iliacus sar grac add_long semimem semiten tfl",
    "hip_adduction": "glut_med2 glut_min2 add_long grac add_brev tfl",
    "lumbar_extension": "ercspn intobl extobl",
}


def authority(source, version):
    registry = json.loads((ROOT / "research/sources.json").read_text())
    row = next(r for r in registry["sources"] if r["id"] == source)
    check(row["version"] == version and row["license"] == "Apache-2.0" and row["license_verified"], source)
    check(osim.GetVersion().startswith("4.6-"), "Use OpenSim 4.6")
    return {k: row[k] for k in ("version", "url", "license")} | {"source": source}


def download(cache, base, pins):
    def fetch(name):
        path = cache / name
        if not path.exists():
            path.parent.mkdir(parents=True, exist_ok=True)
            data = subprocess.check_output(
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
                    base + name,
                ]
            )
            check(sha(data) == pins[name], name)
            path.write_bytes(data)
        data = path.read_bytes()
        check(sha(data) == pins[name], name)
        return name, {"sha256": sha(data), "bytes": len(data)}

    with ThreadPoolExecutor(max_workers=4) as pool:
        return dict(pool.map(fetch, pins))


def visual_inputs(source, count, pin):
    names = [m.text for m in source.findall(".//mesh_file")]
    check(len(names) == len(set(names)) == count, "Visual count")
    with ThreadPoolExecutor(max_workers=4) as pool:
        files = dict(pool.map(g.fetch, [g.GEOMETRY + n for n in names]))
        digest = "".join(sorted(v["sha256"] + "  " + Path(k).name + "\n" for k, v in files.items()))
        check(sha(digest.encode()) == pin, "Visual inputs")
        files.update(pool.map(g.fetch, ["LICENSE.txt", "NOTICE", g.DISPLAY]))
    return files


def running_geometry(model, cache):
    # Use OpenSim's migration from 2.x to its native 4.6 format for mesh
    # scaling and frame attachment. Keep the source model unmodified.
    upgraded = cache / "runningModel-v4.osim"
    model.printToXML(str(upgraded))
    source = ET.parse(upgraded)
    missing = []
    for body in source.iter("Body"):
        parent = body.find("attached_geometry")
        for mesh in body.findall("attached_geometry/Mesh"):
            f = mesh.find("mesh_file")
            if f.text in OMIT:
                missing.append(
                    {
                        "body": body.get("name"),
                        "file": f.text,
                        "reason": "No matching talus surface in the licensed geometry set.",
                    }
                )
                parent.remove(mesh)
            elif f.text in ALIASES:
                f.text = ALIASES[f.text][0]
    check({x["file"] for x in missing} == OMIT, "Talus omissions")
    inputs = visual_inputs(source, 77, VISUAL_PIN)
    for alias, expected in ALIASES.values():
        piece = ET.parse(g.CACHE / g.GEOMETRY / alias).find(".//Piece")
        xyz = np.fromstring(piece.findtext("Points/DataArray"), sep=" ").reshape(-1, 3)
        packed = np.array(sorted(map(tuple, xyz)), dtype="<f8")
        check(sha(packed.tobytes()) == expected, "Alias positions " + alias)
    return source, inputs, missing


def samples(path, grid):
    lines = path.read_text().splitlines()
    i = next(i for i, line in enumerate(lines) if line.strip() == "endheader")
    names = lines[i + 1].split()
    rows = np.loadtxt(lines[i + 2 :])
    check(names[0] == "time" and len(set(names)) == len(names) == rows.shape[1], path.name)
    dt = grid[1] - grid[0]
    check(np.max(np.abs(np.diff(rows[:, 0]) - dt)) < 1e-10, path.name)
    idx = np.rint((grid - rows[0, 0]) / dt).astype(int)
    check(min(idx) >= 0 and max(idx) < len(rows), path.name)
    data = rows[idx]
    check(np.isfinite(data).all() and np.max(np.abs(data[:, 0] - grid)) < 1e-10, path.name)
    return dict(zip(names, data.T, strict=True))


def loads(cache, grid):
    xml = ET.parse(cache / "runningModel_GRF.xml")
    check(xml.findtext(".//datafile") == GRF, "GRF file")
    table = samples(cache / GRF, grid)
    result = {}
    for ex in xml.iter("ExternalForce"):
        side = ex.findtext("applied_to_body").removeprefix("calcn_")
        check(
            side in g.SIDE
            and ex.findtext("force_expressed_in_body")
            == ex.findtext("point_expressed_in_body")
            == "ground",
            "External load frame",
        )
        for kind, target in [
            ("force", "ground_force_" + side + "_v"),
            ("point", "ground_force_" + side + "_p"),
            ("torque", "ground_torque_" + side + "_"),
        ]:
            for axis in "xyz":
                column = ex.findtext(kind + "_identifier") + axis
                result[target + axis] = (column, table[column])
    check(len(result) == 18, "Bilateral loads")
    return result


def rig(path, table):
    osim.Logger.removeFileSink()
    osim.Logger.setLevelString("error")
    osim.ModelVisualizer.addDirToGeometrySearchPaths(str(g.CACHE / g.GEOMETRY))
    model = osim.Model(str(path))
    state = model.initSystem()
    model.realizePosition(state)
    coords = {c.getName(): c for c in model.getCoordinateSet()}
    check(set(coords) == table.keys() - {"time"}, "Coordinate names")
    fit = []
    for key, c in coords.items():
        if c.get_locked():
            check(
                np.abs(table[key]).max() < 1e-8 and c.getDefaultValue() == 0,
                "Unexpected locked motion " + key,
            )
            continue
        if c.isDependent(state):
            check(
                key.endswith("_beta") and np.max(np.abs(table[key] - np.deg2rad(table[key[:-5]]))) < 1e-8,
                "Knee coupling " + key,
            )
            continue
        angle = c.getMotionType() == osim.Coordinate.Rotational
        fit.append((c, np.deg2rad(table[key]) if angle else table[key], key, coords.get(key + "_beta")))
    return model, state, fit, table["time"]


def pose(scene, index, changed=None, amount=0):
    model, state, fit, times = scene
    state.setTime(float(times[index]))
    for coord, data, key, beta in fit:
        value = data[index] + (amount if key == changed else 0)
        coord.setValue(state, value, False)
        if beta is not None:
            beta.setValue(state, value, False)
    # The only non-lock constraints in the two models are the 1:1 squat
    # knee couplers. Explicitly set them so perturbations affect only one DOF.
    model.realizePosition(state)
    errors = state.getQErr()
    check(all(abs(errors[i]) < 1e-10 for i in range(len(errors))), "Constraint error")
    for coord, data, key, _ in fit:
        check(abs(coord.getValue(state) - data[index] - (amount if key == changed else 0)) < 1e-10, key)


def running_muscles(model, state):
    records = []
    for muscle in model.getMuscles():
        name = muscle.getName()
        anchors = list(muscle.getGeometryPath().getPathPointSet())
        record = {
            "id": name,
            "title": g.title(name, MUSCLES),
            "side": g.side_of(name),
            "trace": name + "_length",
        }
        for label, p in [("origin", anchors[0]), ("insertion", anchors[-1])]:
            frame = p.getParentFrame()
            check(frame.getName() == frame.findBaseFrame().getName(), name)
            record[label] = frame.getName()
            kind = p.getConcreteClassName()
            check(kind in ("PathPoint", "MovingPathPoint"), kind)
            record[label + "Offset"] = (
                g.rounded(g.xyz(p.getLocation(state)), 9) if kind == "PathPoint" else None
            )
            record[label + "Type"] = kind
        records.append(record)
    check(sum(m["insertionOffset"] is None for m in records) == 8, "Moving tibial insertions")
    return records


def solve(scene, muscles, kin, model_file, forces=None):
    model, state, fit, times = scene
    frames = []
    raw = {k: v for k, (_, v) in (forces or {}).items()}
    max_diff = 0
    for i, t in enumerate(times):
        pose(scene, i)
        paths, lengths = [], []
        for muscle in model.getMuscles():
            path = g.muscle_path(muscle, state)
            length = muscle.getLength(state)
            check(math.isfinite(length) and length > 0, muscle.getName())
            poly = sum(math.dist(a, b) for a, b in zip(path, path[1:]))
            max_diff = max(max_diff, abs(poly - length))
            paths.append(path)
            lengths.append(round(length * 1000, 4))
        frames.append(
            {
                "time": round(float(t), 6),
                "bodies": [g.body_pose(b, state) for b in model.getBodySet()],
                "joints": [
                    g.rounded(g.xyz(j.getChildFrame().getPositionInGround(state)))
                    for j in model.getJointSet()
                ],
                "centerOfMass": g.rounded(g.xyz(model.calcMassCenterPosition(state))),
                "markers": [],
                "ground": g.ground_loads(raw, i) if forces else None,
                "muscles": paths,
                "lengths": lengths,
                "values": [],
            }
        )
    series = []

    def add(key, title, unit, kind, method, file, data, **extra):
        values = g.rounded(data)
        check(all(map(math.isfinite, values)), key)
        series.append(
            {
                "id": key,
                "title": title,
                "unit": unit,
                "kind": kind,
                "method": method,
                "file": file,
                "min": min(values),
                "max": max(values),
                **extra,
            }
        )
        for row, num in zip(frames, values, strict=True):
            row["values"].append(num)

    labels = {**g.COORD, "subtalar_angle": "Subtalar angle", "mtp_angle": "Metatarsophalangeal angle"}
    for coord, data, key, _ in fit:
        angle = coord.getMotionType() == osim.Coordinate.Rotational
        add(
            key,
            g.title(key, labels),
            "°" if angle else "m",
            "angle" if angle else "translation",
            "Fitted · OpenSim kinematics" if forces else "Fitted · OpenCap inverse kinematics",
            kin,
            np.degrees(data) if angle else data,
            column=key,
            side=g.side_of(key),
            joint=coord.getJoint().getName(),
        )
    if forces:
        for side, prefix in g.SIDE.items():
            for axis, direction in zip("xyz", ["X", "vertical", "Z"], strict=True):
                for kind, suffix, unit, label in [
                    ("force", "_v", "N", "reaction force"),
                    ("torque", "_", "N·m", "torque"),
                ]:
                    key = f"ground_{kind}_{side}{suffix}{axis}"
                    col, values = forces[key]
                    add(
                        key,
                        f"{prefix} {direction} ground {label}",
                        unit,
                        kind,
                        "Processed · supplied external load",
                        GRF,
                        values,
                        column=col,
                        side=side,
                    )
    for i, muscle in enumerate(muscles):
        add(
            muscle["trace"],
            muscle["title"] + " length",
            "mm",
            "length",
            "Model · musculotendon length",
            model_file,
            [f["lengths"][i] for f in frames],
            muscle=muscle["id"],
            side=muscle["side"],
        )
    for f in frames:
        del f["lengths"]
    return (
        frames,
        series,
        {"maxDisplayPathLengthDifferenceMm": round(max_diff * 1000, 4), "markerObservations": 0},
    )


def evaluate(
    scene, source, model_path, positions, kin, forces, labels, candidates, credit, nmesh, trial_id
):
    model, state, fit, _ = scene
    bodies = g.body_records(model)
    for b in bodies:
        b["massCenterOffset"] = g.rounded(g.xyz(model.getBodySet().get(b["id"]).getMassCenter()), 9)
    joints = g.joint_records(model)
    muscles = running_muscles(model, state) if forces else g.muscle_records(model, state)
    visuals = g.geometry(
        source, bodies, expected=nmesh, generator="Human Atlas build-" + trial_id + ".py", credit=credit
    )
    frames, series, checks = solve(scene, muscles, kin, model_path.name, forces)
    arms = g.add_moment_arms(
        frames,
        series,
        positions,
        make_rig=lambda data: rig(model_path, data),
        pose=pose,
        candidates=candidates,
        muscle_labels=labels,
        filename=model_path.name,
    )
    check(len(set(t["id"] for t in series)) == len(series), "Repeated ID")
    print(
        f"{len(frames)} poses, {len(bodies)} bodies, {len(fit)} free coordinates, {len(muscles)} paths, {len(series)} traces"
    )
    print(checks)
    print("Omitted pairs", arms["omittedBilateralPairs"])
    return (
        visuals,
        frames,
        {
            "openSim": osim.GetVersion(),
            "model": model_path.name,
            "modelMassKg": round(model.getTotalMass(state), 8),
            "checks": checks,
            "bodies": bodies,
            "joints": joints,
            "muscles": muscles,
            "markers": [],
            "traces": series,
            "momentArms": arms,
            "lockedCoordinates": [c.getName() for c in model.getCoordinateSet() if c.get_locked()],
            "dependentCoordinates": [c.getName() for c in model.getCoordinateSet() if c.isDependent(state)],
            "axes": {"x": "forward", "y": "up", "z": "subject right"},
            "units": {"time": "s", "positions": "m", **({"force": "N", "torque": "N·m"} if forces else {})},
            "pose": "Per-body world transforms [x,y,z,qx,qy,qz,qw] and child-side joint frame origins in ground.",
            "credit": credit,
        },
    )


def publish(meta, visuals, frames, filename, extra_license=None):
    dest = ROOT / "data" / meta["id"]
    dest.mkdir(parents=True, exist_ok=True)
    trial = g.encoded({"frames": frames}) + b"\n"

    def asset(name, content):
        (dest / name).write_bytes(content)
        return {"asset": meta["id"] + "/" + name, "bytes": len(content), "sha256": sha(content)}

    for name in ["LICENSE.txt", "NOTICE"]:
        shutil.copyfile(g.CACHE / name, dest / name)
    if extra_license:
        shutil.copyfile(extra_license, dest / extra_license.name)
    meshes = [mesh for body in meta["bodies"] for mesh in body["meshes"]]
    meta.update(
        {
            "frameCount": len(frames),
            "start": frames[0]["time"],
            "end": frames[-1]["time"],
            "geometry": {
                **asset("bones.glb", visuals),
                "meshes": len(meshes),
                **{
                    k: sum(m[k] for m in meshes)
                    for k in ["vertices", "polygons", "triangles", "normalDisagreements"]
                },
            },
            **asset(filename, trial),
        }
    )
    meta["transformations"].extend(
        [
            "Evaluate body poses, child frame origins, model mass centre and active display paths with OpenSim 4.6. Use OpenSim lengths and check signed moment arms at two finite-difference steps for every pose.",
            "Use Apache-2.0 OpenSenseExample geometry with this trial model's local scale. Preserve VTP vertices, triangulate each polygon by minimum total 3D area and inverse-transpose normalize normals. Float32 positions and normals, unsigned-short indices, double-sided material.",
            "Store values and positions to six decimal places, quaternions to eight and muscle lengths to four decimal places in mm. Storage precision exceeds measurement accuracy.",
        ]
    )
    (ROOT / "data/catalog" / (meta["id"] + ".json")).write_bytes(g.encoded(meta) + b"\n")
    print(f"{len(trial)} data bytes, {len(visuals)} GLB bytes")


def build():
    registered = authority("opensim-run", g.REV)
    cache = ROOT / "pipeline/.cache/running"
    inputs = download(cache, g.RAW + EXAMPLE, PINS)
    setup = ET.parse(cache / "runningModel_Setup_CMC_test.xml")
    for key, file in [
        ("model_file", MODEL),
        ("external_loads_file", "runningModel_GRF.xml"),
        ("desired_kinematics_file", KIN),
    ]:
        check(setup.findtext(".//" + key).strip() == file, key)
    grid = np.arange(862, 1546) / 1000
    positions = samples(cache / KIN, grid)
    forces = loads(cache, grid)
    scene = rig(cache / MODEL, positions)
    check(len(scene[2]) == 29, "Running coordinates")
    source, shared, missing = running_geometry(scene[0], cache)
    visuals, frames, meta = evaluate(
        scene, source, cache / MODEL, positions, KIN, forces, MUSCLES, CANDIDATES, CREDIT, 77, "running"
    )
    aliases = {alias: (key, digest) for key, (alias, digest) in ALIASES.items()}
    for body in meta["bodies"]:
        for mesh in body["meshes"]:
            if mesh["file"] in aliases:
                old, digest = aliases[mesh["file"]]
                mesh.update(modelFile=old, vertexSetSha256=digest)
    meta.update(
        {
            "id": "running",
            "title": "Running",
            **registered,
            "fps": 1000,
            "inputs": {**{EXAMPLE + k: v for k, v in inputs.items()}, **shared},
            "inputBase": g.RAW,
            "omittedMeshes": missing,
            "papers": {
                "runningModel": "https://doi.org/10.1016/j.jbiomech.2010.06.025",
                "openSim": g.PAPERS["openSim"],
                "momentArm": g.PAPERS["momentArm"],
            },
            "method": "OpenSim running example. Fitted motion and supplied ground loads share the same clock. Muscle paths and moment arms come from the model.",
            "limits": [
                "The 0.683 s kinematics table is sampled every millisecond. This is the table rate. The CMC solver test uses only its first 88 ms. No CMC output is shown.",
                "The model mass differs from the participant mass in the cited methods paper. Participant identity, speed and original acquisition rate are unconfirmed for these files.",
                "Knee flexion has negative angles. Wrists, subtalar and toe coordinates are locked. The torso and head share one body.",
                "The model omits patellae. Eight quadriceps paths use moving tibial insertions. Both talus frames move without a surface because matching display geometry was unavailable.",
                "The external loads are processed inputs. Centre of pressure is undefined at zero vertical load and unstable near zero. Joint moments, EMG and muscle forces are unavailable here.",
            ],
            "transformations": [
                "Keep all 684 kinematic samples. Select the exact matching timestamps from the 691 ground-load samples. Map the R_ and L_ column prefixes using the external-load XML. Omit centre of pressure at zero load.",
                "Set 29 fitted coordinates in the running model, converting angles from degrees to radians for OpenSim. Keep the eight locked coordinates at their source defaults. Do not use CMC output.",
                "Read visual scales after OpenSim migration of the supplied legacy model. Match five historical filenames by equal sorted vertex triples, retaining both names. Omit the two unreconciled talus surfaces while retaining both transform roots.",
            ],
        }
    )
    publish(meta, visuals, frames, "run.json")


if __name__ == "__main__":
    build()

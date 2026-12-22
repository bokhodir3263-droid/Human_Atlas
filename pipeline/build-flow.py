"""Package two independent blood velocity examples. Requires numpy, scipy, h5py and curl."""
import gzip
import hashlib
import io
import itertools
import json
from pathlib import Path
import subprocess
import zipfile

import h5py
import numpy as np
from scipy.io import loadmat

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "pipeline/.cache/flow"
OUT = ROOT / "data/flow"
INLET = "inlet-flow"
CMR = "cmr-flow"
PROFILE = "H-25/transient_inlet_profile.csv"
MASK = "data 1-27/20/Segmentation ROI/SEG.mat"
VELOCITY = "data 1-27/20/Data/data.mat"
FIELDS = ["MR_PCA_RL", "MR_PCA_AP", "MR_PCA_FH"]
ARCHIVES = {
    INLET: dict(
        case="H-25", concept="https://doi.org/10.5281/zenodo.14826187",
        paper="https://doi.org/10.1371/journal.pcbi.1012467",
        relatedMethods="https://doi.org/10.1016/j.cmpbup.2025.100194",
        archive="https://zenodo.org/records/14826188/files/H-25.zip",
        archiveBytes=111095119, archiveMd5="edcdbe5f34b7f8067a38b94183e66665",
        ranges=[dict(start=110957987, end=111095118,
                     sha256="e93a4f290f2d32d7aa6d4471bcd05c33ad7bb736db4a1d09fc883920c85cfa87")],
    ),
    CMR: dict(
        case="20", concept="https://doi.org/10.5281/zenodo.23161311",
        fieldReference=("https://github.com/JulioSoteloParraguez/4D-Flow-Matlab-Toolbox/"
                        "blob/fc66923f809e19f06c9be7b4efae907e2376918c/README.md#L18-L29"),
        archive="https://zenodo.org/records/23161312/files/data%201-27.zip",
        archiveBytes=5280785452, archiveMd5="5a5161ed655d0dc8b7aa6b2488975c75",
        ranges=[
            dict(start=44507, end=77794244,
                 sha256="b4550fd0d8f8571aee595120b86b0bc837a47a64912ace42a3f3bc871fc5fcb1"),
            dict(start=5280523308, end=5280785451,
                 sha256="2a624e1080a543844e695ab0f14f15ebe6e8d7907f427cfb1496c5e13ff19a89"),
        ],
    ),
}


def sha(blob):
    return hashlib.sha256(blob).hexdigest()


def read_range(url, start, end, sha256):
    """Cache only the selected ZIP records and directory. Reject full-archive responses."""
    path = CACHE / f"{start}-{end}.bin"
    length = end - start + 1
    download = not path.is_file()
    part = path.with_suffix(".part")
    if download:
        CACHE.mkdir(parents=True, exist_ok=True)
        subprocess.run(["curl", "--fail", "--location", "--silent", "--show-error", "--retry", "2",
                        "--max-time", "240", "--range", f"{start}-{end}", "--max-filesize", str(length),
                        "--output", str(part), url], check=True)
    blob = (part if download else path).read_bytes()
    if len(blob) != length or sha(blob) != sha256:
        raise ValueError(f"Unexpected ZIP range {start}–{end} from {url}")
    if download:
        part.replace(path)
    return blob


class ZipRanges:
    """Seek in the pinned byte ranges without allocating a 5.3 GB file."""
    def __init__(self, meta):
        self.size = meta["archiveBytes"]
        self.pos = 0
        self.blocks = {r["start"]: read_range(meta["archive"], **r) for r in meta["ranges"]}

    def seekable(self):
        return True

    def tell(self):
        return self.pos

    def seek(self, offset, whence=0):
        self.pos = (0, self.pos, self.size)[whence] + offset
        return self.pos

    def read(self, n=-1):
        end = min(self.pos + n, self.size) if n >= 0 else self.size
        for start, block in self.blocks.items():
            if start <= self.pos <= end <= start + len(block):
                offset = self.pos - start
                self.pos = end
                return block[offset:end - start]
        raise ValueError("Read outside the approved ZIP ranges")


def members(meta, *names):
    with zipfile.ZipFile(ZipRanges(meta)) as archive:
        files = {name: archive.read(name) for name in names}  # Includes the ZIP CRC check.
    meta["members"] = [dict(file=name, bytes=len(raw), sha256=sha(raw)) for name, raw in files.items()]
    return files


def store(file, raw, encoding):
    blob = gzip.compress(raw, compresslevel=9, mtime=0) if file.endswith(".gz") else raw
    path = OUT / file
    path.write_bytes(blob)
    return dict(file=path.relative_to(ROOT).as_posix(), format=encoding, bytes=len(blob),
                sha256=sha(blob), rawBytes=len(raw), rawSha256=sha(raw))


def summaries(velocity):
    # Compute on the actual delivered components, with float64 accumulation.
    speed = np.linalg.norm(velocity.astype(np.float64), axis=-1)
    return [dict(phase=i, meanSpeed=float(row.mean()), maxSpeed=float(row.max()))
            for i, row in enumerate(speed)]


def inlet(meta):
    raw = members(meta, PROFILE)[PROFILE]
    if raw.splitlines()[7] != (b"x [mm], y [mm], t [s], Velocity u [mm s^-1], "
                               b"Velocity v [mm s^-1], Velocity w [mm s^-1]"):
        raise ValueError("Recheck the transient inlet field order and units")
    rows = np.loadtxt(io.BytesIO(raw), delimiter=",", skiprows=8)
    if rows.shape != (12191, 6) or not np.isfinite(rows).all():
        raise ValueError("Invalid inlet profiles")
    times, counts = np.unique(rows[:, 2], return_counts=True)
    ticks = np.rint(times * 1e6).astype(int)
    if (counts.tolist() != [253] + [254] * 47 or not np.all(np.diff(ticks) == 44625)
            or not np.array_equal(np.repeat(times, counts), rows[:, 2])):
        raise ValueError("Recheck the profile times and repetition")
    groups = np.split(rows, counts.cumsum()[:-1])
    middle = np.stack(groups[16:32])
    xy = middle[0, :, :2]
    # The first time lacks point 0. Every other coordinate and component
    # repeats exactly. Retain the entire middle interval in source row order.
    for i, group in enumerate(groups):
        reference = middle[i % 16, 1 if i == 0 else 0:]
        if (not np.array_equal(group[:, :2], reference[:, :2]) or
                not np.array_equal(group[:, 3:], reference[:, 3:])):
            raise ValueError("Profiles no longer repeat")
    if (len(np.unique(xy, axis=0)) != 254 or not np.all(middle[:, :, :2] == xy)
            or any(not np.all(np.diff(np.unique(axis)) == 1.5625) for axis in xy.T)):
        raise ValueError("Recheck spatial sampling")
    velocity = middle[:, :, 3:]
    frames = summaries(velocity)
    for frame, profile in zip(frames, middle):
        frame.update(timeS=float(profile[0, 2]), meanW=float(profile[:, 5].mean()))
    meta.update(sourceProfiles=48, sourceRows=len(rows), selectedIndices=[16, 31],
                missing=dict(timeS=float(times[0]), xyMm=xy[0].tolist()),
                selectedRowsSha256=sha(middle.astype("<f8").tobytes()))
    payload = json.dumps(dict(xy=xy.tolist(), frames=velocity.tolist()),
                         separators=(",", ":"), allow_nan=False).encode()
    return dict(
        id=INLET, source=INLET, title="Aortic inlet", subtitle="4D flow MRI · H-25",
        method="Researchers sampled a 4D flow MRI plane just above the aortic valve. "
               "These velocities supplied the inlet for a simulation. Only that plane is shown.",
        timing="The 16 samples are 44.625 ms apart. The source repeats the same profile three times. "
               "This is the complete middle interval.",
        measurement="Speed combines all three components. Mean w is the signed average across samples "
                    "in source coordinates. It does not measure blood volume per second.",
        frameMs=float(ticks[1] - ticks[0]) / 1000, nominalTiming=False,
        points=len(xy), pitchMm=1.5625, positionUnit="mm", axes=["x", "y"], components=["u", "v", "w"],
        speedUnit="mm/s", maxSpeed=max(f["maxSpeed"] for f in frames),
        maxAbsW=float(np.abs(velocity[:, :, 2]).max()), frames=frames,
        payload=store("inlet.json", payload, "json"),
    )


def alignment_sensitivity(seg, mask, box, speed):
    """Check other possible offsets without optimizing the chosen alignment."""
    peaks = []
    for start in itertools.product(range(3), repeat=3):
        region = seg[tuple(slice(i, i + n) for i, n in zip(start, mask.shape))].astype(bool)
        if region.sum() != mask.sum():
            continue
        values = speed[:, region[box]]
        if values.shape[1] != mask.sum():
            raise ValueError("Some shifted ROI samples fell outside the checked region")
        peaks.append(float(values.mean(axis=1).max()))
    return dict(testedOffsets=27, fullMaskOffsets=len(peaks), peakMeanSpeedRangeCmS=[min(peaks), max(peaks)])


def cmr(meta):
    raw = members(meta, MASK, VELOCITY)
    seg = loadmat(io.BytesIO(raw[MASK]), variable_names=["SEG"])["SEG"]
    if seg.shape != (98, 98, 68) or not np.array_equal(np.unique(seg), [0, 1]):
        raise ValueError("Unexpected SEG grid")
    # A centered crop is a declared alignment assumption. Recreate the
    # entire source SEG from this crop before accepting that all faces are zero.
    mask = seg[1:-1, 1:-1, 1:-1].astype(bool)
    if mask.sum() != 10578 or not np.array_equal(seg, np.pad(mask, 1)):
        raise ValueError("Cannot remove one external layer without losing labelled voxels")
    ijk = np.argwhere(mask)
    # Read the union of all possible one-voxel shifts for the alignment audit.
    box = tuple(slice(max(0, lo - 1), min(n, hi + 2))
                for lo, hi, n in zip(ijk.min(axis=0), ijk.max(axis=0), mask.shape))
    square = np.zeros((20, *mask[box].shape))
    velocity = np.empty((20, len(ijk), 3), dtype=np.float64)
    with h5py.File(io.BytesIO(raw[VELOCITY]), "r") as h5:
        data = h5["data"]
        step = data["voxel_MR"][...].ravel()
        bpm = float(data["heart_rate"][0, 0])
        venc = float(data["VENC"][0, 0])
        if bpm != 88 or venc != 135 or not np.allclose(step, [2.08333325, 2.08333325, 2]):
            raise ValueError("Recheck the CMR acquisition metadata")
        for component, name in enumerate(FIELDS):
            field = data[name]
            if field.shape != (20, *mask.shape[::-1]) or field.dtype != np.float64:
                raise ValueError(f"Unexpected velocity grid in {name}")
            # HDF5 presents the MATLAB axes in reverse order. Index in the
            # same (row, column, slice) order as SEG, without anatomical flips.
            values = field[(slice(None), *box[::-1])].transpose(0, 3, 2, 1)
            velocity[:, :, component] = values[:, mask[box]]
            square += values * values
    if not np.isfinite(velocity).all():
        raise ValueError("Invalid velocity component")
    mm = ijk * step
    coords, samples = mm.astype("<f4"), velocity.astype("<f4")
    # No two distinct measured component values collide at float32 precision.
    # A tiny optional dictionary therefore also permits exact float64 recovery.
    unique = np.unique(velocity).astype("<f8")
    if len(np.unique(unique.astype("<f4"))) != len(unique):
        raise ValueError("Float32 cannot identify the original component values")
    meta.update(
        sourceShape=[*mask.shape, 20], maskShape=list(seg.shape), maskField="SEG",
        alignment="Assume one zero voxel of padding at both ends of every SEG axis. "
                  "The six outer faces are empty. The spatial offset remains unverified.",
        trimPerFace=1, maskSha256=sha(seg.astype("u1").tobytes()),
        sensitivity=alignment_sensitivity(seg, mask, box, np.sqrt(square)),
        selectedValuesSha256=sha(velocity.astype("<f8").tobytes()),
        dictionary=store("cmr-values.f64.gz", unique.tobytes(), "gzip-f64le"),
        maxComponentErrorCmS=float(np.abs(velocity - samples).max()),
        maxSpeedErrorCmS=float(np.max(np.abs(np.linalg.norm(velocity, axis=2) -
                                             np.linalg.norm(samples.astype(float), axis=2)))),
        maxCoordinateErrorMm=float(np.abs(mm - coords).max()),
    )
    frames = summaries(samples)
    return dict(
        id=CMR, source=CMR, title="3D blood speed", subtitle="4D flow CMR · Case 20",
        method="One fixed region of interest across 20 cardiac phases. We assume one empty layer on "
               "each face of the supplied mask is padding. The alignment remains unverified.",
        timing="About 34.09 ms per phase if 20 equal phases span one beat at the recorded 88 bpm. "
               "The files give no individual timestamps.",
        measurement="Speed combines three MR velocity components. Positions use the image grid. "
                    "Anatomical orientation and vessel identity are unconfirmed.",
        frameMs=60000 / bpm / len(frames), nominalTiming=True, heartRateBpm=bpm, venc=venc,
        points=len(ijk), positionUnit="mm", components=FIELDS, speedUnit="cm/s",
        grid=dict(shape=list(mask.shape), axes=["row", "column", "slice"], step=step.tolist(), zero=[0, 0, 0]),
        maxSpeed=max(f["maxSpeed"] for f in frames), frames=frames,
        payload=store("cmr.f32.gz", coords.tobytes() + samples.tobytes(), "gzip-f32le"),
    )


def main():
    registry = json.loads((ROOT / "research/sources.json").read_text())["sources"]
    sources = {s["id"]: s for s in registry if s["id"] in ARCHIVES}
    upstream = {}
    for key, config in ARCHIVES.items():
        source = sources[key]
        if not (source["license_verified"] and source["license"] == "CC BY 4.0"
                and source["used_in_atlas"] == "bundled"
                and source["url"] == "https://doi.org/10.5281/zenodo." + config["archive"].split("/")[4]):
            raise ValueError(f"Recheck registration of {key}")
        upstream[key] = dict(**config, record=source["url"], version=source["version"], license=source["license"])
    OUT.mkdir(parents=True, exist_ok=True)
    models = [inlet(upstream[INLET]), cmr(upstream[CMR])]
    catalog = dict(sources=sources, upstream=upstream, models=models)
    path = ROOT / "data/catalog/flow.json"
    path.write_text(json.dumps(catalog, ensure_ascii=False, allow_nan=False, indent=1) + "\n")
    for model in models:
        print(model["id"], model["points"], "points ×", len(model["frames"]), "phases,",
              model["payload"]["bytes"], "bytes")


if __name__ == "__main__":
    main()

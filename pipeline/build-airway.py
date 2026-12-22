"""Package a reviewed, silent clinical bronchoscopy and compare it with Figure 3.

The original images stay intact. Only the comparison to the published figure
uses a crop and a resize. Requires Python, NumPy, curl, FFmpeg and ffprobe.
"""
import hashlib
import itertools
import json
from pathlib import Path
import subprocess
import tempfile

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "pipeline/.cache/airway"
BASE = "https://pmc-oa-opendata.s3.amazonaws.com/PMC7407429.1/"
VIDEO = "13023_2020_1483_MOESM1_ESM.mp4"
IMAGE = "13023_2020_1483_Fig3_HTML.jpg"
VIDEO_SHA = "5fe7ad661f4ab82e28c8028f1b7c127b48d8f2722681fda444b852e4b84b5843"
IMAGE_SHA = "524836392d8d7a36ecf54fbbed85a0cc9a895817fd8f478bc2c77e13b9f24c0f"
DECODED = "ade32e44d8dfddfcb924dd5a4c00f0485e9e14ec235478f8c1ebe4ccddc169e8"
WIDTH, HEIGHT, FPS, COUNT = 1280, 720, 24, 481
DISPLAY = dict(x=406, y=120, width=480, height=480)
ROI = dict(x=630, y=344, width=32, height=32)


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


def original(name, size, digest):
    path = CACHE / name
    if not path.exists():
        data = subprocess.check_output(["curl", "--silent", "--show-error", "--location", "--fail",
                                        "--max-filesize", str(size), "--max-time", "90", BASE + name])
        if sha(data) != digest:
            raise ValueError(f"Upstream file changed. Recheck {name}")
        path.write_bytes(data)
    if path.stat().st_size != size or sha(path.read_bytes()) != digest:
        raise ValueError(f"Unexpected file {name}")
    return path


def ffmpeg(path, *args):
    return ["ffmpeg", "-v", "error", "-xerror", "-nostdin", "-i", path, "-map", "0:v:0", *args]


def verify(path, output=False):
    data = json.loads(subprocess.check_output([
        "ffprobe", "-v", "error", "-show_streams", "-show_chapters", "-show_entries",
        "packet=pts,duration:format_tags", "-of", "json", path,
    ]))
    stream, = data["streams"]
    required = dict(codec_type="video", codec_name="h264", width=WIDTH, height=HEIGHT,
                    pix_fmt="yuv420p", avg_frame_rate="24/1", nb_frames=str(COUNT),
                    start_pts=0, time_base="1/24000", color_range="tv", color_space="bt709",
                    color_primaries="bt709", color_transfer="bt709", chroma_location="left")
    if any(stream.get(k) != v for k, v in required.items()):
        raise ValueError("Unexpected video format or color metadata")
    if output and (data["chapters"] or set(stream["tags"]) - {"language", "handler_name"}
                   or set(data["format"]["tags"]) - {"major_brand", "minor_version", "compatible_brands"}):
        raise ValueError("Unexpected metadata")
    pts = sorted((p["pts"], p["duration"]) for p in data["packets"])
    if pts != [(i * 1000, 1000) for i in range(COUNT)]:
        raise ValueError("Unexpected presentation times")
    result = subprocess.check_output(ffmpeg(path, "-pix_fmt", "yuv420p", "-f", "hash", "-hash", "sha256", "-"))
    if result.decode().strip() != "SHA256=" + DECODED:
        raise ValueError("Decoded pixels differ from the reviewed recording")


def trace(path):
    raw = subprocess.check_output(ffmpeg(
        path, "-vf", "crop=32:32:630:344,extractplanes=y", "-f", "rawvideo", "-"))
    return np.frombuffer(raw, dtype="u1").reshape(COUNT, 32, 32).mean(axis=(1, 2)).tolist()


def centered_unit_rows(array):
    row = array.astype(np.float64)
    row -= row.mean(axis=1, keepdims=True)
    return row / np.linalg.norm(row, axis=1, keepdims=True)


def detail(array):
    # Only interior pixels enter the correlations, so rolled edges are unused.
    return 2 * array.astype(np.int16) - np.roll(array, 4, axis=1) - np.roll(array, 4, axis=2)


def search(frames, targets, mask):
    # Every frame has the same 49 possible integer shifts. Rank distinct
    # frames by their best match rather than ranking two shifts of one frame.
    scores = centered_unit_rows(frames[:, mask]) @ centered_unit_rows(targets[:, mask]).T
    best = scores.max(axis=1)
    i, j = np.argsort(best)[-1:-3:-1]
    return int(i), int(scores[i].argmax()), round(float(best[i]), 8), int(j), round(float(best[j]), 8)


def match(path, image):
    # Normalize the scope field to the published panel dimensions for this
    # audit only. No derivative of Figure 3 is copied to data/.
    raw = subprocess.check_output(ffmpeg(
        path, "-vf", "crop=432:442:430:136,scale=208:190:flags=area,format=yuv420p,extractplanes=y",
        "-f", "rawvideo", "-"))
    frames = np.frombuffer(raw, dtype="u1").reshape(COUNT, 190, 208)
    raw = subprocess.check_output(ffmpeg(image, "-pix_fmt", "gray", "-f", "rawvideo", "-"))
    figure = np.frombuffer(raw, dtype="u1").reshape(231, 709)
    y, x = np.ogrid[-95:95, -104:104]
    ellipse = (x / 104) ** 2 + (y / 95) ** 2
    mask = ellipse < 0.76
    shifts = list(itertools.product(range(-3, 4), repeat=2))
    matches = []
    for center, panel, label in [(178, "3a", "Inspiration"), (535, "3b", "Expiration")]:
        targets = np.stack([figure[20 + dy:210 + dy, center - 104 + dx:center + 104 + dx]
                            for dx, dy in shifts])
        i, index, peak, j, second = search(frames, targets, mask)
        k, _, edges, _, next_edges = search(detail(frames), detail(targets), mask)
        inner, *_ = search(frames, targets, ellipse < 0.6)
        if i != k or inner != i or peak < 0.998 or edges < 0.94 or peak <= second or edges <= next_edges:
            raise ValueError(f"No unambiguous best image match for Figure {panel}")
        # Express the discrepancy in grayscale codes after fitting the
        # brightness offset and gain. The delivered video is never adjusted.
        actual = targets[index, mask].astype(float)
        matrix = np.column_stack([frames[i, mask], np.ones(actual.size)])
        residual = actual - matrix @ np.linalg.lstsq(matrix, actual, rcond=None)[0]
        matches.append(dict(figure=panel, label=label, frame=i, seconds=i / FPS,
                            correlation=peak, runnerUpFrame=j, runnerUpCorrelation=second,
                            detailCorrelation=edges, detailRunnerUpCorrelation=next_edges,
                            offset=list(shifts[index]), pixels=int(mask.sum()),
                            rmseGray=round(float(np.sqrt(np.mean(residual ** 2))), 5)))
    return matches


def build():
    sources = json.loads((ROOT / "research/sources.json").read_text())["sources"]
    source, = [s for s in sources if s["id"] == "airway"]
    if not (source["url"] == "https://doi.org/10.1186/s13023-020-01483-9" and source["license_verified"]
            and source["license"] == "CC BY 4.0" and source["used_in_atlas"] == "bundled"):
        raise ValueError("Check the source registry and open license")
    CACHE.mkdir(parents=True, exist_ok=True)
    path = original(VIDEO, 5004477, VIDEO_SHA)
    reference = original(IMAGE, 25434, IMAGE_SHA)
    verify(path)
    dest = ROOT / "data/airway/bronchus.mp4"
    with tempfile.TemporaryDirectory(dir=CACHE) as work:
        out = Path(work) / dest.name
        subprocess.run(ffmpeg(
            path, "-an", "-sn", "-dn", "-c:v", "copy", "-map_metadata", "-1", "-map_metadata:s:v", "-1",
            "-map_chapters", "-1", "-fflags", "+bitexact", "-movflags", "+faststart+write_colr",
            "-video_track_timescale", "24000", "-bsf:v", "filter_units=remove_types=6", out), check=True)
        verify(out, output=True)
        luma = trace(out)
        observations = match(out, reference)
        dest.parent.mkdir(exist_ok=True)
        out.replace(dest)
    catalog = dict(
        id="airway", title="Right main bronchus", source="airway", record=source["url"],
        version=source["version"], license=source["license"],
        credit="Padidela et al. · Orphanet Journal of Rare Diseases · Additional file 1 (2020)",
        upstream=BASE + VIDEO, upstreamBytes=path.stat().st_size, upstreamSha256=VIDEO_SHA,
        upstreamMd5="3a6dd01e0119b942ed0ec65e2e180539", figure=BASE + IMAGE, figureSha256=IMAGE_SHA,
        sourceFrames=COUNT, sourceFirstFrame=0, sourceLastFrame=COUNT - 1,
        sourceStartSeconds=0, sourceEndSecondsExclusive=COUNT / FPS,
        asset=dest.relative_to(ROOT / "data").as_posix(), bytes=dest.stat().st_size, sha256=sha(dest.read_bytes()),
        sourceDecodedSha256=DECODED, decodedSha256=DECODED, codec="H.264", pixelFormat="yuv420p", audio=False,
        width=WIDTH, height=HEIGHT, fps=FPS, totalFrames=COUNT, firstFrame=0, lastFrame=COUNT - 1,
        frameCount=COUNT, startSeconds=0, endSecondsExclusive=COUNT / FPS, displayRect=DISPLAY,
        disclosure="Clinical bronchoscopy of a five-month-old infant with tracheobronchomalacia and "
                   "hypophosphatasia. The right main bronchus nearly closes during expiration.",
        method="The scope shows an airway in a child requiring respiratory support. This case illustrates "
               "abnormal narrowing. The footage is independent of the 3D lung models.",
        timing="The supplement plays at 24 frames/s. The camera rate is unverified. "
               "Figure links locate the closest visual matches. The authors gave no frame numbers.",
        measurement="Mean luma in a fixed 32 × 32 pixel square. Camera motion, lighting and tissue position "
                    "change the signal. It cannot quantify airway diameter or ventilation.",
        encoding="H.264 stream copy with container metadata and supplemental messages removed. "
                 "All decoded pixels and presentation times are unchanged.",
        observations=observations, roi=ROI, luma=luma,
    )
    (ROOT / "data/catalog/airway.json").write_text(json.dumps(catalog, indent=1, ensure_ascii=False,
                                                             allow_nan=False) + "\n")
    print(f"{COUNT} frames verified, {catalog['bytes']} bytes, best matches {observations}")


if __name__ == "__main__":
    build()

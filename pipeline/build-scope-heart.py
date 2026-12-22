"""Extract a reviewed, silent operative view from Suleiman et al., Video S1.

Build dependencies: Python 3 with NumPy, curl, ffmpeg with libx264 and ffprobe.
Only frames [696, 828) of this pinned source have been reviewed for inclusion.
"""
import hashlib
import json
import math
from pathlib import Path
import subprocess
import tempfile
import zipfile

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "pipeline/.cache/scope-heart"
ARCHIVE = "jcm-12-06325-s001.zip"
URL = "https://pmc-oa-opendata.s3.amazonaws.com/PMC10573272.1/" + ARCHIVE
ARCHIVE_SHA = "245db09b2e4304246160571e0008ca5346b0a8a06debcb6f3962eb208a7bcbb3"
MEMBER = "jcm-2564655-supplementary.mp4"
MEMBER_SHA = "66e7428527f401b92063db072f15eeebde39ea4dfc247b7d31231c15f5b43bb9"
ORIGINAL_YUV_SHA = "1a076287b5f488b483b3a95df889923558ecd94a23ad2f10adcb6caf83ba7d3d"
SOURCE = "scope-heart"
WIDTH, HEIGHT = 1920, 1080
FIRST, STOP, FPS = 696, 828, 30
COUNT = STOP - FIRST
ROI = dict(x=944, y=524, width=32, height=32)
TRIM = f"trim=start_frame={FIRST}:end_frame={STOP},setpts=PTS-STARTPTS"
VIDEO = dict(codec_name="h264", codec_type="video", width=WIDTH, height=HEIGHT, pix_fmt="yuv420p",
             color_range="tv", color_space="bt709", color_transfer="bt709", color_primaries="bt709",
             chroma_location="left", field_order="progressive", avg_frame_rate="30/1",
             time_base="1/600", start_pts=0, has_b_frames=0)


def checksum(path):
    sha = hashlib.sha256()
    with path.open("rb") as f:
        for block in iter(lambda: f.read(1048576), b""):
            sha.update(block)
    return sha.hexdigest()


def original(folder):
    archive = CACHE / ARCHIVE
    if not archive.exists():
        temp = folder / ARCHIVE
        subprocess.run(["curl", "--fail", "--silent", "--show-error", "--location", "--retry", "2",
                        "--max-time", "300", "--max-filesize", "123118659", "--output", temp, URL],
                       check=True)
        if checksum(temp) != ARCHIVE_SHA:
            raise ValueError("The reviewed supplement changed")
        temp.replace(archive)
    if checksum(archive) != ARCHIVE_SHA:
        raise ValueError("Unexpected supplement archive")
    path = folder / MEMBER
    with zipfile.ZipFile(archive) as z:
        if z.namelist() != [MEMBER] or z.getinfo(MEMBER).file_size != 123236822:
            raise ValueError("Unexpected supplementary member")
        path.write_bytes(z.read(MEMBER))
    if checksum(path) != MEMBER_SHA:
        raise ValueError("Unreviewed video")
    return path


def probe(path, length, source=False):
    movie = json.loads(subprocess.check_output([
        "ffprobe", "-v", "error", "-show_streams", "-show_chapters", "-show_entries", "format_tags",
        "-of", "json", path,
    ]))
    expected = ["video", "audio"] if source else ["video"]
    if [s["codec_type"] for s in movie["streams"]] != expected:
        raise ValueError("Unexpected tracks")
    stream = movie["streams"][0]
    if any(stream.get(k) != v for k, v in VIDEO.items()) or int(stream["nb_frames"]) != length:
        raise ValueError("Unexpected video format, color tags or frame count")
    if not source:
        if (movie["chapters"] or set(stream["tags"]) - {"language", "handler_name", "encoder"}
                or set(movie["format"]["tags"]) - {"major_brand", "minor_version", "compatible_brands"}):
            raise ValueError("Unexpected output metadata")
    packets = json.loads(subprocess.check_output([
        "ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "packet=pts,duration",
        "-of", "json", path,
    ]))["packets"]
    if [(p["pts"], p["duration"]) for p in packets] != [(20 * i, 20) for i in range(length)]:
        raise ValueError("The selected frames require constant 30 fps timestamps")


def encode(original, output):
    # The first selected frame is not a keyframe. Stream copy would either
    # include unreviewed frames or omit part of the requested window.
    subprocess.run([
        "ffmpeg", "-v", "error", "-xerror", "-nostdin", "-i", original, "-map", "0:v:0",
        "-an", "-sn", "-dn", "-map_metadata", "-1", "-map_metadata:s:v", "-1", "-map_chapters", "-1",
        "-vf", TRIM, "-fps_mode", "passthrough", "-pix_fmt", "yuv420p",
        "-color_range", "tv", "-colorspace", "bt709", "-color_primaries", "bt709",
        "-color_trc", "bt709", "-chroma_sample_location", "left",
        "-c:v", "libx264", "-profile:v", "high", "-level:v", "4.1", "-preset", "veryfast",
        "-tune", "psnr", "-crf", "13", "-threads:v", "1", "-bf", "0", "-g", "30",
        "-x264-params", "scenecut=0:asm=0", "-flags:v", "+bitexact", "-fflags", "+bitexact",
        "-bsf:v", "filter_units=remove_types=6", "-movflags", "+faststart+write_colr",
        "-video_track_timescale", "600", output,
    ], check=True)


def decode(path, trim=False):
    args = ["ffmpeg", "-v", "error", "-xerror", "-nostdin", "-i", path, "-map", "0:v:0"]
    if trim:
        args.extend(["-vf", TRIM])
    return subprocess.Popen(args + ["-fps_mode", "passthrough", "-pix_fmt", "yuv420p",
                                    "-f", "rawvideo", "pipe:1"], stdout=subprocess.PIPE)


def compare(source, output):
    # Compare all native 8-bit Y', Cb and Cr code values in presentation order.
    area = WIDTH * HEIGHT
    size = area * 3 // 2
    starts = [0, area, area + area // 4]
    counts = np.array([area, area // 4, area // 4]) * COUNT
    absolute, signed, squared, worst = np.zeros((4, 3), dtype=np.int64)
    hashes = [hashlib.sha256(), hashlib.sha256()]
    luma, images = [], set()
    x, y = ROI["x"], ROI["y"]
    with decode(source, True) as src, decode(output) as dst:
        try:
            for number in range(COUNT):
                frames = [src.stdout.read(size), dst.stdout.read(size)]
                for frame, digest in zip(frames, hashes):
                    if len(frame) != size:
                        raise ValueError(f"Incomplete frame {number}")
                    digest.update(frame)
                a, b = (np.frombuffer(frame, dtype="u1") for frame in frames)
                diff = b.astype(np.int16) - a
                error = np.abs(diff)
                signed += np.add.reduceat(diff, starts)
                absolute += np.add.reduceat(error, starts)
                squared += np.add.reduceat(diff.astype(np.int32) ** 2, starts)
                worst[:] = np.maximum(worst, np.maximum.reduceat(error, starts))
                patch = b[:area].reshape(HEIGHT, WIDTH)[y:y + ROI["height"], x:x + ROI["width"]]
                luma.append(float(patch.mean()))
                images.add(hashlib.sha256(frames[1]).digest())
            for decoder in (src, dst):
                if decoder.stdout.read(1) or decoder.wait() != 0:
                    raise ValueError("Unexpected decoded frame count")
        finally:
            for decoder in (src, dst):
                if decoder.poll() is None:
                    decoder.kill()
    if hashes[0].hexdigest() != ORIGINAL_YUV_SHA or len(images) != COUNT:
        raise ValueError("Unexpected source pixels or duplicate output frame")
    quality = {}
    for i, name in enumerate(["Y", "Cb", "Cr"]):
        item = dict(meanAbsoluteError=float(absolute[i] / counts[i]),
                    meanSignedError=float(signed[i] / counts[i]), maxAbsoluteError=int(worst[i]),
                    psnrDb=10 * math.log10(255 ** 2 * int(counts[i]) / int(squared[i])))
        if (item["meanAbsoluteError"] >= 0.5 or abs(item["meanSignedError"]) >= 0.1
                or item["maxAbsoluteError"] > 16 or item["psnrDb"] <= 50):
            raise ValueError(f"Unexpected encoding error in {name}")
        quality[name] = item
    return luma, hashes[1].hexdigest(), quality


def build():
    registry = json.loads((ROOT / "research/sources.json").read_text())["sources"]
    source, = [s for s in registry if s["id"] == SOURCE]
    if not (source["license_verified"] and source["license"] == "CC BY 4.0"
            and source["used_in_atlas"] == "bundled" and source["url"] == "https://doi.org/10.3390/jcm12196325"):
        raise ValueError("Recheck publication and rights")
    CACHE.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=CACHE) as work:
        path = original(Path(work))
        clip = Path(work) / "appendage.mp4"
        probe(path, 5051, source=True)
        encode(path, clip)
        probe(clip, COUNT)
        luma, decoded, quality = compare(path, clip)
        dest = ROOT / "data" / SOURCE / clip.name
        dest.parent.mkdir(exist_ok=True)
        clip.replace(dest)
    catalog = dict(
        id=SOURCE, title="Left atrial appendage", source=SOURCE, record=source["url"],
        version=source["version"], license=source["license"],
        credit="Suleiman et al. · Journal of Clinical Medicine, MDPI · Video S1 (2023)",
        upstream=URL, upstreamBytes=123118659, upstreamSha256=ARCHIVE_SHA,
        upstreamMd5="b8ea293f8f17b7e172538992762cef3f", member=MEMBER, memberSha256=MEMBER_SHA,
        sourceFrames=5051, sourceFirstFrame=FIRST, sourceLastFrame=STOP - 1,
        sourceStartSeconds=FIRST / FPS, sourceEndSecondsExclusive=STOP / FPS,
        asset=dest.relative_to(ROOT / "data").as_posix(), bytes=dest.stat().st_size, sha256=checksum(dest),
        codec="H.264", pixelFormat=VIDEO["pix_fmt"], audio=False, width=WIDTH, height=HEIGHT, fps=FPS,
        totalFrames=COUNT, firstFrame=0, lastFrame=COUNT - 1, frameCount=COUNT,
        startSeconds=0, endSecondsExclusive=COUNT / FPS,
        disclosure="Real surgical footage of a beating human heart. The close-up shows exposed tissue "
                   "and small red spots. Open only if you want to see the operative field.",
        method="A scope shows the left atrial appendage during valve surgery. The heart is beating on "
               "bypass, with the aorta drawn to one side. This is a separate case, without 3D registration.",
        timing="The silent excerpt lasts 4.4 seconds at the published playback rate of 30 frames/s. "
               "Camera timing is unverified. The loop restarts at the first frame.",
        measurement="Mean luma in the central 32 × 32 pixels. Motion, lighting, reflections and "
                    "compression affect this trace. It cannot measure pulse, flow or heart function.",
        encoding="Full frame, re-encoded with libx264 High CRF 13. Limited-range BT.709 YUV 4:2:0 "
                 "retained. Audio, source metadata and all other frames removed.",
        sourceDecodedSha256=ORIGINAL_YUV_SHA, decodedSha256=decoded, quality=quality, roi=ROI, luma=luma,
    )
    output = ROOT / "data/catalog/scope-heart.json"
    output.write_text(json.dumps(catalog, indent=1, ensure_ascii=False, allow_nan=False) + "\n")
    print(f"{COUNT} verified frames, {catalog['bytes']} bytes, Y PSNR {quality['Y']['psnrDb']:.2f} dB")


if __name__ == "__main__":
    build()

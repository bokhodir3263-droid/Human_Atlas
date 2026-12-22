"""Package one numerical MEYELens light-response run, using Python 3.10+.

Read only one ZIP member in memory. No original CSV, wall-clock time, location
of a pupil in the camera frame, or participant image is written to disk.
"""

import csv
import hashlib
import io
import json
import re
import struct
import zlib
from decimal import Decimal
from pathlib import Path
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
SOURCE = "meyelens"
DOI = "https://doi.org/10.5281/zenodo.18429496"
ARCHIVE = "https://zenodo.org/records/18429496/files/data.zip?download=1"
MEMBER = "data/single_plr/05.csv"
ARCHIVE_BYTES = 2_571_461_634
FIRST, LAST = 2_570_975_486, 2_571_025_496
RANGE_SHA = "824d08f5db6feb331476f0749d65a539fb7f6f461fb77fe9e194e9339fffd586"
MEMBER_SHA = "b76cd7bf7466303670d21e23c6a6ca8b67fecd85b4467f5a7bebd9d8b77b2d1d"
MEMBER_BYTES = 214_928
PAPER = "https://doi.org/10.3758/s13428-026-03157-z"
SOFTWARE = (
    "https://github.com/raffaelemazziotti/MEYElens/"
    "blob/cf736f23c72aaa6ad147cfc553912c52e4beb4f5/meyelens/meye.py#L163-L168"
)


def check(ok, reason):
    if not ok:
        raise ValueError(reason)


def sha(data):
    return hashlib.sha256(data).hexdigest()


def read_csv():
    # Pinned ZIP local file header and its deflate stream. The archive uses
    # data descriptors, so the local header itself does not contain the size.
    request = Request(ARCHIVE, headers={"Range": f"bytes={FIRST}-{LAST}", "Accept-Encoding": "identity"})
    with urlopen(request, timeout=45) as response:
        check(response.status == 206, "Zenodo did not return a partial response")
        check(
            response.headers.get("Content-Range") == f"bytes {FIRST}-{LAST}/{ARCHIVE_BYTES}", "Byte range"
        )
        raw = response.read(LAST - FIRST + 2)
    check(len(raw) == LAST - FIRST + 1 and sha(raw) == RANGE_SHA, "ZIP range digest")
    signature, _, flags, method, *_, name_length, extra = struct.unpack_from("<4s5H3I2H", raw)
    check(signature == b"PK\x03\x04" and method == 8 and flags == 8, "ZIP member header")
    check(raw[30 : 30 + name_length].decode() == MEMBER, "ZIP member name")
    stream = zlib.decompressobj(-15)
    data = stream.decompress(raw[30 + name_length + extra :], MEMBER_BYTES + 1)
    check(stream.eof and not stream.unused_data, "ZIP deflate boundaries")
    check(len(data) == MEMBER_BYTES and sha(data) == MEMBER_SHA, "CSV digest")
    return list(csv.DictReader(io.StringIO(data.decode("utf-8"))))


def score(cell):
    # Import the literal scalar only, without evaluating any source expression.
    match = re.fullmatch(r"tf\.Tensor\((\d+\.\d+(?:[eE][-+]?\d+)?), shape=\(\), dtype=float32\)", cell)
    check(match is not None, "Unexpected detector value")
    value = float(match[1])
    check(0 <= value <= 1, "Detector score outside 0–1")
    return value


def series(key, title, kind, unit, column, method, values):
    return {
        "id": key,
        "title": title,
        "kind": kind,
        "unit": unit,
        "file": MEMBER,
        "column": column,
        "method": method,
        "min": min(values),
        "max": max(values),
        "values": values,
    }


def extract(rows):
    check(len(rows) == 1200, "Sample count")
    first = Decimal(rows[0]["timestamp"])
    clock, area, flash, eye, blink = [], [], [], [], []
    for i, row in enumerate(rows):
        check(int(row["frame_index"]) == i and int(row["frameN"]) == i + 1, "Frame sequence")
        # Subtract in decimal to preserve the precision of the CSV. Binary64
        # subtraction of the original large numbers loses fractional digits.
        clock.append(float(Decimal(row["timestamp"]) - first))
        size = Decimal(row["pupilSize"])
        check(size >= 0 and size == int(size), "Pupil pixel count")
        area.append(int(size))
        eye.append(score(row["eyeProb"]))
        blink.append(score(row["blinkProb"]))
        check(row["color"] in {"pretrial", "flash", "posttrial"}, "Unsupported stimulus label")
        flash.append(int(row["color"] == "flash"))

    gaps = [b - a for a, b in zip(clock, clock[1:])]
    check(clock[0] == 0 and min(gaps) > 0, "Nonmonotonic time")
    events = []
    for i, row in enumerate(rows):
        code = int(row["signal"])
        if flash[i] and (i == 0 or not flash[i - 1]):
            # End is exclusive and denotes the first sample after this label.
            stop = flash.index(0, i)
            events.append(
                {
                    "trial": code,
                    "number": len(events) + 1,
                    "first": i,
                    "last": stop - 1,
                    "start": clock[i],
                    "end": clock[stop],
                }
            )
        check(code == len(events) - 1, "Trial signal disagrees with phase")
        check((row["color"] == "pretrial") == (code == -1), "Pretrial phase")
    check(
        len(events) == 10 and all(e["last"] - e["first"] == 9 for e in events), "Expected ten flash labels"
    )
    return {
        "fps": 20,
        "frameCount": len(rows),
        "start": clock[0],
        "end": clock[-1],
        "clock": clock,
        "flashes": events,
        "timing": "Elapsed seconds from the first recorded sample. The nominal rate is 20 Hz. Use the irregular clock for playback. Flash labels run from the first marked sample up to the next post-trial sample.",
        "intervalSeconds": {"min": round(min(gaps), 7), "max": round(max(gaps), 7)},
        "quality": {
            "method": "The CSV gives two detector scores per sample. It supplies no binary blink or quality flags. The two index lists mark zero area and cases where the blink score equals or exceeds the eye score. Neither test diagnoses a blink.",
            "zeroAreaIndices": [i for i, a in enumerate(area) if a == 0],
            "blinkAtLeastEyeIndices": [
                i for i, (e, b) in enumerate(zip(eye, blink, strict=True)) if b >= e
            ],
            "minEyeScore": min(eye),
            "maxBlinkScore": max(blink),
        },
        "traces": [
            series(
                "area",
                "Apparent pupil area",
                "area",
                "px²",
                "pupilSize",
                "MEYE segmentation · count of pixels in the pupil mask",
                area,
            ),
            series(
                "flash",
                "Flash label",
                "stimulus",
                "state",
                "color",
                "Recorded label · 1 during flash, 0 otherwise",
                flash,
            ),
            series(
                "eye",
                "Eye detection",
                "quality",
                "score",
                "eyeProb",
                "MEYE detector score for eye presence, 0 to 1",
                eye,
            ),
            series(
                "blink",
                "Blink detection",
                "quality",
                "score",
                "blinkProb",
                "MEYE detector score for a blink, 0 to 1",
                blink,
            ),
        ],
    }


def build():
    registry = json.loads((ROOT / "research/sources.json").read_text())["sources"]
    entry = next(row for row in registry if row["id"] == SOURCE)
    check(
        entry["license_verified"]
        and entry["license"] == "CC BY 4.0"
        and entry["url"] == DOI
        and entry["version"] == "2026 · 18429496",
        "Source registration",
    )
    measurements = extract(read_csv())
    catalog = {
        "id": "pupil",
        "title": "Pupillary light response",
        "source": SOURCE,
        "version": entry["version"],
        "url": DOI,
        "license": entry["license"],
        "licenseUrl": "https://creativecommons.org/licenses/by/4.0/",
        "credit": "Giacomo Vecchieschi, Raffaele Mazziotti, Alessandro Benedetto and Letizia Ingenito. MEYELens dataset, Zenodo (2026).",
        "paper": PAPER,
        "areaDefinition": SOFTWARE,
        "method": "One human eye tracked during ten light presentations. Each sample reports the apparent pupil area estimated from a camera image. The circle represents that area schematically.",
        "limits": [
            "One run from one person. Apparent area depends on segmentation, viewing angle and camera scale. Physical diameter and iris shape are unknown.",
            "The recording labels indicate when the stimulus was scheduled. Exact optical onset and the luminance of this run are unverified.",
            "The exported samples include detector variability. The paper describes blink interpolation in its analysis. The archive gives no per-sample correction history.",
            "This is a separate study from the optical eye model. The data cannot establish lens accommodation, retinal response, a clinical diagnosis or a normal range.",
        ],
        "consent": "The paper reports informed consent for participation and author consent to publish. This extract includes anonymous numerical observations only. Participant permission to republish eye images is unverified.",
        "input": {
            "archive": ARCHIVE,
            "archiveBytes": ARCHIVE_BYTES,
            "publishedMd5": "db8460572d0971488506247418db408f",
            "range": {"start": FIRST, "end": LAST, "sha256": RANGE_SHA},
            "file": MEMBER,
            "bytes": MEMBER_BYTES,
            "sha256": MEMBER_SHA,
        },
        "transformations": [
            "Select one full recording from single_plr. Preserve all sample positions, detector pixel counts and both scores. Add no smoothing, interpolation or blink correction.",
            "Subtract the first timestamp in decimal seconds. Drop the original times and camera-plane coordinates. Retain frame_index by array index. The corresponding frameN is index plus one.",
            "Encode the color column as a binary flash label. Before the first flash, other samples are pretrial. Later non-flash samples are posttrial. Preserve the signal codes 0–9 as trial and use number for 1–10. The pretrial signal is −1.",
        ],
        **measurements,
    }
    dest = ROOT / "data/catalog/pupil.json"
    dest.write_text(
        json.dumps(catalog, ensure_ascii=False, allow_nan=False, separators=(",", ":")) + "\n",
        encoding="utf-8",
    )
    print(
        f"{catalog['frameCount']} samples, {len(catalog['flashes'])} flashes, {catalog['end']} s, {dest.stat().st_size} bytes"
    )


if __name__ == "__main__":
    build()

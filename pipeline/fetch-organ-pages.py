# /// script
# requires-python = ">=3.10"
# ///
"""Fetch the open files behind the organ pages: spine, inner ear, muscle, cell, ECG and walking signals.

Usage: python3 pipeline/fetch-organ-pages.py [spine ear muscle cell ecg walking]
No packages. Big archives are never fetched whole: single members are read with HTTP ranges and checked
against the CRC-32 in the archive index. An interrupted file continues where it stopped.
Files go to pipeline/.cache/organ-pages, which is not part of the repository.
"""
import hashlib
import json
import struct
import sys
import time
import urllib.parse
import urllib.request
import zlib
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "pipeline/.cache/organ-pages"
AGENT = {"User-Agent": "open-data-reader/1.0"}
ZENODO = "https://zenodo.org/records/{}/files/{}"

# Patients chosen from the published gradings, see research/organ-pages.md.
SPINE = json.loads((ROOT / "pipeline/organ-pages.json").read_text())["spine"]["patients"]
MUSCLE = [
    "22yo-Male-Cauc-GT_073/Standardised Files/A3/GT073_A3.tif",
    "22yo-Male-Cauc-GT_073/Segmentations/A3/GT073_A3_Mito.tif",
    "22yo-Male-Cauc-GT_073/Segmentations/A3/GT073_A3_Z-disk.tif",
    "72yo-Male-Cauc-GT_109/Standardised Files/A1/GT109_A1.tif",
    "72yo-Male-Cauc-GT_109/Segmentations/A1/GT109_A1 (Mito).tif",
    "72yo-Male-Cauc-GT_109/Segmentations/A1/GT109_A1 (Z-disk).tif",
]
EARS = [f"F{i:02d}" for i in range(1, 16)] + [f"T{i:02d}" for i in range(1, 9)]
CELL = "https://janelia-cosem-datasets.s3.amazonaws.com/"
CELL_ROOT = "jrc_hela-2/jrc_hela-2.n5/"
CELL_PARTS = ["mito", "er", "nucleus", "golgi", "pm", "lyso", "endo", "ld", "mt-out", "ne"]
ECG = "https://physionet-open.s3.amazonaws.com/ptb-xl/1.0.3/"


def read(url, start=None, stop=None, tries=8):
    headers = dict(AGENT)
    if start is not None:
        headers["Range"] = f"bytes={start}-{stop}"
    for attempt in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=60) as r:
                if start is not None and r.status != 206:
                    raise SystemExit(f"{url} does not serve parts of a file")
                data = r.read()
                if start is not None and len(data) != stop - start + 1:
                    raise OSError("short answer")
                return data
        except OSError as error:
            if getattr(error, "code", None) in (403, 404) or attempt == tries - 1:
                raise
            time.sleep(min(45, 2 + 4 * attempt))


def length(url):
    request = urllib.request.Request(url, headers={**AGENT, "Range": "bytes=0-0"})
    with urllib.request.urlopen(request, timeout=60) as r:
        return int(r.headers["Content-Range"].split("/")[-1])


def index(url):
    """The members of a ZIP or ZIP64 archive, read from its last bytes."""
    total = length(url)
    tail = read(url, max(0, total - 65600), total - 1)
    at = tail.rfind(b"PK\5\6")
    count, size, offset = struct.unpack("<HII", tail[at + 10 : at + 20])
    if 0xFFFFFFFF in (size, offset) or count == 0xFFFF:
        at = tail.rfind(b"PK\6\6")
        size, offset = struct.unpack("<QQ", tail[at + 40 : at + 56])
    table, at, members = read(url, offset, offset + size - 1), 0, {}
    while table[at : at + 4] == b"PK\1\2":
        method = struct.unpack("<H", table[at + 10 : at + 12])[0]
        crc, packed, plain, names, extras, notes = struct.unpack("<IIIHHH", table[at + 16 : at + 34])
        start = struct.unpack("<I", table[at + 42 : at + 46])[0]
        name = table[at + 46 : at + 46 + names].decode("utf8", "replace")
        extra, q = table[at + 46 + names : at + 46 + names + extras], 0
        while q + 4 <= len(extra):
            tag, n = struct.unpack("<HH", extra[q : q + 4])
            if tag == 1:
                values = list(struct.unpack(f"<{n // 8}Q", extra[q + 4 : q + 4 + n // 8 * 8]))
                plain = values.pop(0) if plain == 0xFFFFFFFF else plain
                packed = values.pop(0) if packed == 0xFFFFFFFF else packed
                start = values.pop(0) if start == 0xFFFFFFFF else start
            q += 4 + n
        members[name] = (method, crc, packed, plain, start)
        at += 46 + names + extras + notes
    return members


def grow(url, part, start, size):
    """Continue a partly fetched range in steps of 8 MB."""
    part.parent.mkdir(parents=True, exist_ok=True)
    have = part.stat().st_size if part.exists() else 0
    with part.open("ab") as f:
        while have < size:
            stop = min(size, have + (8 << 20))
            f.write(read(url, start + have, start + stop - 1))
            f.flush()
            have = stop


def member(url, members, name, out):
    method, crc, packed, plain, start = members[name]
    if out.exists() and out.stat().st_size == plain:
        return
    head = read(url, start, start + 29)
    names, extras = struct.unpack("<HH", head[26:30])
    part = out.with_name(out.name + ".part")
    grow(url, part, start + 30 + names + extras, packed)
    data = part.read_bytes()
    data = zlib.decompress(data, -15) if method == 8 else data
    if len(data) != plain or zlib.crc32(data) != crc:
        part.unlink()
        raise SystemExit(f"{name}: checksum differs")
    out.write_bytes(data)
    part.unlink()
    print("got", out.relative_to(CACHE), len(data), flush=True)


def whole(url, out, md5=None):
    if not out.exists():
        part = out.with_name(out.name + ".part")
        grow(url, part, 0, length(url))
        if md5 and hashlib.md5(part.read_bytes()).hexdigest() != md5:
            part.unlink()
            raise SystemExit(f"{out.name}: checksum differs")
        part.rename(out)
        print("got", out.relative_to(CACHE), out.stat().st_size, flush=True)


def spine():
    folder = CACHE / "spine"
    for name in ("radiological_gradings.csv", "overview.csv"):
        whole(ZENODO.format(10159224, name), folder / name)
    for archive in ("masks", "images"):
        url = ZENODO.format(8009680, archive + ".zip")
        members = index(url)
        for patient in SPINE:
            for kind in ("t1", "t2"):
                name = f"{archive}/{patient}_{kind}.mha"
                if name in members:
                    member(url, members, name, folder / name)


def ear():
    for case in EARS:
        url = ZENODO.format(3355272, case + ".zip")
        members = index(url)
        for name in members:
            keep = name.endswith(("_SURF.ply", "_DESC.json")) or (case == "F07" and not name.endswith("/"))
            if keep:
                member(url, members, name, CACHE / "ear" / name)


def muscle():
    url = ZENODO.format(5873883, urllib.parse.quote("Human Skeletal Muscle 1 of 6.zip"))
    members = index(url)
    for name in MUSCLE:
        member(url, members, "Human Skeletal Muscle 1 of 5/" + name, CACHE / "muscle" / Path(name).name)


def listing(prefix):
    keys, token = [], ""
    while True:
        query = {"list-type": "2", "prefix": prefix, **({"continuation-token": token} if token else {})}
        text = read(CELL + "?" + urllib.parse.urlencode(query)).decode()
        keys += [p.split("</Key>")[0] for p in text.split("<Key>")[1:]]
        if "<NextContinuationToken>" not in text:
            return keys
        token = text.split("<NextContinuationToken>")[1].split("<")[0]


def cell():
    def one(key):
        out = CACHE / "cell" / key.removeprefix(CELL_ROOT)
        if not out.exists():
            out.parent.mkdir(parents=True, exist_ok=True)
            out.write_bytes(read(CELL + urllib.parse.quote(key)))

    folders = [f"labels/{p}_seg/s3/" for p in CELL_PARTS] + ["em/fibsem-uint16/s4/"]
    keys = [f"labels/{p}_seg/attributes.json" for p in CELL_PARTS] + ["em/fibsem-uint16/attributes.json", "attributes.json"]
    for folder in folders:
        keys += [k.removeprefix(CELL_ROOT) for k in listing(CELL_ROOT + folder)]
    with ThreadPoolExecutor(8) as pool:
        list(pool.map(one, [CELL_ROOT + k for k in keys]))
    print("got cell", len(keys), "files", flush=True)


def ecg():
    folder = CACHE / "ecg"
    for name in ("ptbxl_database.csv", "scp_statements.csv", "SHA256SUMS.txt", "LICENSE.txt"):
        whole(ECG + name, folder / name)
    for record in json.loads((ROOT / "pipeline/organ-pages.json").read_text())["ecg"]:
        for end in (".hea", ".dat"):
            whole(ECG + record["file"] + end, folder / (Path(record["file"]).name + end))


def walking():
    whole(ZENODO.format(6655815, "metadata.dat"), CACHE / "walking/metadata.dat", "a43fd0cd3da46d7606d575ab96e6a891")
    whole(ZENODO.format(6655815, "RAW_DATA.RData"), CACHE / "walking/RAW_DATA.RData", "6b2b78b76db0505c83caeac7f73e1530")


if __name__ == "__main__":
    jobs = {f.__name__: f for f in (spine, ear, muscle, cell, ecg, walking)}
    for name in sys.argv[1:] or jobs:
        (CACHE / name).mkdir(parents=True, exist_ok=True)
        jobs[name]()

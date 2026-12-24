"""Fetch the heart MRI set of Schilling and colleagues (9.06 GB) and unpack its outlines.

Usage: python3 pipeline/fetch-heart-films.py
Source: https://doi.org/10.5281/zenodo.10639392, CC BY 4.0. Needs curl and about 10 GB of free space.
A stopped download goes on where it was. Every file is checked against the MD5 that Zenodo publishes.
"""
import hashlib
import subprocess
import sys
import tarfile
import time
from pathlib import Path

CACHE = Path(__file__).resolve().parents[1] / "pipeline/.cache/heart-exercise"
FILES = {
    "end_expiration_indexes.tgz": (5775, "3c6fe89be4235e482eb315c70a478f43"),
    "contour_files.tgz": (464808170, "9c5c5277548072ee90b3db2b60c4af21"),
    "nnUNet_inference.tgz": (998604723, "dc4849349ed97002c03a4b8e3f0808d3"),
    "images.tgz": (7598380326, "8300d7f2454855e2542d374b5ed27e27"),
}


def fetch(name, size, md5):
    out = CACHE / "download" / name
    done = out.with_name(name + ".ok")
    if done.exists():
        return print(name, "is there and checked")
    out.parent.mkdir(parents=True, exist_ok=True)
    while (have := out.stat().st_size if out.exists() else 0) < size:
        subprocess.run([
            "curl", "-fsSL", "-A", "open-data-reader/1.0", "-C", "-", "--connect-timeout", "20", "--speed-limit", "1000",
            "--speed-time", "60", "-o", str(out), f"https://zenodo.org/records/10639392/files/{name}?download=1",
        ])
        now = out.stat().st_size if out.exists() else 0
        print(name, round(now / 1e6), "of", round(size / 1e6), "MB", flush=True)
        if now < size:
            time.sleep(5 if now > have else 30)
    digest = hashlib.md5()
    with out.open("rb") as s:
        while block := s.read(1 << 22):
            digest.update(block)
    if digest.hexdigest() != md5:
        sys.exit(f"{out} does not match the published checksum. Look at it before you delete it.")
    done.write_text(md5 + "\n")


def unpack(name, folder):
    """Only the text files, by their plain names."""
    out = CACHE / folder
    out.mkdir(exist_ok=True)
    with tarfile.open(CACHE / "download" / name) as archive:
        for m in archive:
            if m.isfile() and m.name.endswith(".txt") and not Path(m.name).name.startswith("."):
                (out / Path(m.name).name).write_bytes(archive.extractfile(m).read())


for name, (size, md5) in FILES.items():
    fetch(name, size, md5)
unpack("contour_files.tgz", "contours")
unpack("end_expiration_indexes.tgz", "end_expiration_indexes")

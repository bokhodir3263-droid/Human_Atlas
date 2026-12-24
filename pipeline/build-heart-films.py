"""Prepare the beating hearts of 15 volunteers: MRI films, outlines as rings, and films at rest and during exercise.

Usage: python3 pipeline/build-heart-films.py shapes | masks | films | list
Needs numpy, scikit-image and Pillow. Input: the files of https://doi.org/10.5281/zenodo.10639392 (CC BY 4.0), fetched by fetch-heart-films.py
into pipeline/.cache/heart-exercise. The images are read as a stream and never unpacked to disk.
Output: data/heart-films/ and data/catalog/heart-films.json. research/heart-films.md explains every step.
"""
import gzip
import hashlib
import json
import re
import sys
import tarfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image
from skimage.draw import polygon

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "pipeline/.cache/heart-exercise"
CONTOURS = CACHE / "contours"
OUT = ROOT / "data/heart-films"
PEOPLE = range(1, 16)
# The index files of these volunteers count the slices from the other end. See research/heart-films.md.
TURNED = {7, 8, 11, 12, 13}
# The pictures of these volunteers lie on their side. A quarter turn brings the head up, as in the others.
QUARTER = {7, 11, 12}
KINDS = {0: "lv", 1: "wall", 5: "rv"}
POINTS = 48
EMPTY = -32768


def contours(name):
    """One QMass text file: its grid and {(slice, frame, kind): points in pixels}."""
    text = (CONTOURS / (name + ".txt")).read_text(errors="replace")
    head = dict(re.findall(r"^(Field_of_view|Image_resolution|Slicethickness|Slicegap)=(.*)$", text, re.M))
    selection = re.findall(r"^selection\.slice_\d+=([01]+)", text, re.M)
    size = [int(v) for v in head["Image_resolution"].split("x")]
    field = [float(v) for v in head["Field_of_view"].split()[0].split("x")]
    assert abs(field[0] / size[0] - field[1] / size[1]) < 1e-4, name
    grid = {
        "pixel": round(field[0] / size[0], 6),
        "size": size,
        "step": float(head["Slicethickness"].split()[0]) + float(head["Slicegap"].split()[0]),
        "slices": len(selection),
        "frames": len(selection[0]),
    }
    out = {}
    for block in text.split("[XYCONTOUR]")[1:]:
        lines = block.strip().split("\n")
        slice_, frame, kind = (int(v) for v in lines[0].split()[:3])
        n = int(lines[1])
        if kind not in KINDS or n < 3:
            continue
        assert (slice_, frame, kind) not in out
        p = np.array(" ".join(lines[2 : 2 + n]).split(), float).reshape(-1, 2)
        out[slice_, frame, kind] = np.stack([p[:, 1], size[0] - 1 - p[:, 0]], 1) if int(name[3:5]) in QUARTER else p
    if int(name[3:5]) in QUARTER:
        grid["size"] = size[::-1]
    return grid, out


def area(p):
    x, y = p.T
    return abs(np.dot(x, np.roll(y, 1)) - np.dot(y, np.roll(x, 1))) / 2


def volume(found, frames, kind, grid):
    """Sum of the outlined areas times the distance of the slices, in ml. `frames` gives the frame of each slice."""
    ml = grid["pixel"] ** 2 * grid["step"] / 1000
    return round(float(sum(area(found[s, f, kind]) for s, f in frames.items() if (s, f, kind) in found) * ml), 1)


def index(person, name, slices):
    out, part = {}, None
    for line in (CACHE / f"end_expiration_indexes/vol{person:02d}_{name}.txt").read_text().splitlines():
        cells = line.split()
        if len(cells) == 1:
            part = out.setdefault(cells[0], {})
        elif cells:
            s = int(cells[0])
            part[slices - 1 - s if person in TURNED else s] = int(cells[1])
    return out


def ring(p, like=None):
    """POINTS places at equal steps along the outline, all turning the same way, starting where the ring below starts."""
    x, y = p.T
    if np.dot(x, np.roll(y, -1)) - np.dot(y, np.roll(x, -1)) < 0:
        p = p[::-1]
    closed = np.vstack([p, p[:1]])
    way = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(closed, axis=0).T))])
    fine = np.linspace(0, way[-1], POINTS * 8, endpoint=False)
    dense = np.stack([np.interp(fine, way, closed[:, i]) for i in (0, 1)], 1)
    if like is None:
        start = int(np.argmin(dense[:, 1]))
        return np.roll(dense, -start, 0)[::8]
    centre = like - like.mean(0)
    moved = dense - dense.mean(0)
    starts = np.arange(0, len(dense), 2)
    places = (starts[:, None] + np.arange(0, len(dense), 8)) % len(dense)
    cost = ((moved[places] - centre) ** 2).sum((1, 2))
    return dense[places[int(np.argmin(cost))]]


def person_shape(person):
    name = f"vol{person:02d}_cine"
    grid, auto = contours(name + "_automatic")
    _, hand = contours(name + "_manual")
    # The software often went one slice further towards the atria than the people who corrected it. Slices they left
    # out at the fullest moment are left out here as well, for the left and the right side on their own.
    full = {k: max({f for _, f, _ in hand}, key=lambda f: sum(area(p) for (_, t, j), p in hand.items() if t == f and j == k)) for k in (0, 5)}
    kept = {k: [s for s, f, j in hand if f == full[k] and j == k] for k in (0, 5)}
    kept[1] = kept[0]
    auto = {(s, f, k): p for (s, f, k), p in auto.items() if min(kept[k]) <= s <= max(kept[k])}
    used = sorted({s for s, _, _ in auto})
    every = np.vstack(list(auto.values()))
    low, high = every.min(0), every.max(0)
    first, last = used[0], used[-1]
    rings = np.full((grid["frames"], len(KINDS), last - first + 1, POINTS, 2), EMPTY, "<i2")
    # The middle of the picture is the middle of all outlines, so that every volunteer stands in the same place.
    middle = (low + high) / 2
    for k, kind in enumerate(KINDS):
        for frame in range(grid["frames"]):
            like = None
            for s in range(first, last + 1):
                if (s, frame, kind) in auto:
                    like = ring(auto[s, frame, kind], like)
                    rings[frame, k, s - first] = np.round((like - middle) * grid["pixel"] * 100)
    values = [[volume(auto, {s: f for s in used}, kind, grid) for kind in KINDS] for f in range(grid["frames"])]
    corrected = {}
    for kind in (0, 5):
        by_frame = {f: volume(hand, {s: f for s in range(grid["slices"])}, kind, grid) for f in {f for _, f, _ in hand}}
        by_frame = {f: v for f, v in by_frame.items() if v}
        full, empty = max(by_frame, key=by_frame.get), min(by_frame, key=by_frame.get)
        corrected[KINDS[kind]] = {"full": [full, by_frame[full]], "empty": [empty, by_frame[empty]]}
    effort = {"cine": {k: [v["full"][1], v["empty"][1]] for k, v in corrected.items()}}
    for key, file in (("rest", "rt"), ("exercise", "rt_stress")):
        g, found = contours(f"vol{person:02d}_{file}_manual")
        at = index(person, file, g["slices"])
        effort[key] = {KINDS[k]: [volume(found, at[e], k, g) for e in ("ED", "ES")] for k in (0, 5)}
    return {
        "id": f"{person:02d}",
        "grid": grid,
        "slices": [first, last],
        "middle": [round(float(v), 3) for v in middle],
        "reach": [round(float(v), 1) for v in (high - low) * grid["pixel"]],
        "volumes": values,
        "corrected": corrected,
        "effort": effort,
    }, rings


def pack(name, data, **more):
    raw = data.tobytes()
    blob = gzip.compress(raw, 9, mtime=0)
    (OUT / name).write_bytes(blob)
    return {"file": "heart-films/" + name, "encoding": "gzip", "bytes": len(blob), "rawBytes": len(raw), "sha256": hashlib.sha256(blob).hexdigest(), "rawSha256": hashlib.sha256(raw).hexdigest(), **more}


def shapes():
    OUT.mkdir(exist_ok=True)
    with ProcessPoolExecutor(4) as pool:
        done = list(pool.map(person_shape, PEOPLE))
    people = []
    for record, rings in done:
        record["rings"] = pack(f"vol{record['id']}-rings.gz", rings, shape=list(rings.shape))
        people.append(record)
        c = record["corrected"]
        print(record["id"], "slices", record["slices"], "reach", record["reach"], "LV", c["lv"], "RV", c["rv"], record["rings"]["bytes"])
    (CACHE / "shapes.json").write_text(json.dumps(people))



# ---------------------------------------------------------------- films
ROOM = {"cine": 120, "rt": 100}  # pixels: 159 mm and 160 mm
SHOWN = 120  # pictures of each real-time film, four seconds. Every film is at least this long.
LEVELS = {"rest": "rt", "exercise": "rt_stress", "most": "rt_maxstress"}
MASKS = {"rt": "rt_2d_single_cv", "rt_stress": "rt_stress_2d_single_cv", "rt_maxstress": "rt_maxstress_2d_single_cv"}


def middles():
    """The middle outlined slice of each real-time series, as it is counted in the outlines."""
    file = CACHE / "middles.json"
    if file.exists():
        return json.loads(file.read_text())
    out = {}
    for person in PEOPLE:
        for series in LEVELS.values():
            name = f"vol{person:02d}_{series}"
            if not (CONTOURS / (name + "_manual.txt")).exists():
                # The authors drew no outlines for the hardest effort of three volunteers. Take the slice of the step before.
                out[name] = {**out[f"vol{person:02d}_rt_stress"], "outlined": False}
                continue
            grid, found = contours(name + "_manual")
            used = sorted({s for s, _, k in found if k == 0})
            s = used[len(used) // 2]
            box = np.vstack([p for (t, _, _), p in found.items() if t == s])
            out[name] = {"slice": s, "slices": grid["slices"], "middle": [round(float(v), 2) for v in (box.min(0) + box.max(0)) / 2], "outlined": True}
    file.write_text(json.dumps(out))
    return out


def in_film(person, slices, s):
    return slices - 1 - s if person in TURNED else s


def upright(person, picture):
    """From the stored order, column by column, to rows of a picture with the head up."""
    picture = np.swapaxes(picture, -1, -2) if picture.ndim > 1 else picture
    return np.rot90(picture, 1, (-2, -1)) if person in QUARTER else picture


def masks():
    """Keeps the software masks of the middle slices: 1 right ventricle, 2 heart muscle, 3 left ventricle."""
    wanted = {}
    for name, m in middles().items():
        person, series = int(name[3:5]), name[6:]
        wanted[f"{MASKS[series]}/vol_{person:02d}{in_film(person, m['slices'], m['slice']):02d}"] = name
    kept = {}
    with tarfile.open(CACHE / "download/nnUNet_inference.tgz", "r|gz") as archive:
        for m in archive:
            if "_single_cv/vol_" not in m.name or not m.name.endswith(".nii.gz") or "cine" in m.name:
                continue
            path = m.name.split("nnUNet_inference/")[1]
            name = wanted.get(path[: path.index("vol_") + 8])
            if name:
                raw = gzip.decompress(archive.extractfile(m).read())
                shape = np.frombuffer(raw, "<i2", 8, 40)
                kind = int(np.frombuffer(raw, "<i2", 1, 70)[0])
                start = int(np.frombuffer(raw, "<f4", 1, 108)[0])
                data = np.frombuffer(raw, {2: "u1", 4: "<i2", 16: "<f4", 64: "<f8", 512: "<u2"}[kind], 160 * 160, start)
                assert list(shape[1:3]) == [160, 160], m.name
                # A NIfTI file stores the first direction fastest.
                kept.setdefault(name, {})[int(path[-10:-7])] = data.reshape(160, 160).astype("u1")
    np.savez_compressed(CACHE / "masks.npz", **{n: np.stack([f[i] for i in sorted(f)]) for n, f in kept.items()})
    for n, f in sorted(kept.items()):
        print(n, len(f), "frames", "complete" if sorted(f) == list(range(len(f))) else "GAPS")


def crop(picture, middle, room):
    """A square around the heart. Outside the recorded picture it stays black. Returns it and its first column and row."""
    x, y = (int(round(v - (room - 1) / 2)) for v in middle)
    h, w = picture.shape[-2:]
    out = np.zeros((*picture.shape[:-2], room, room), picture.dtype)
    a, b, c, d = max(0, y), min(h, y + room), max(0, x), min(w, x + room)
    out[..., a - y : b - y, c - x : d - x] = picture[..., a:b, c:d]
    return out, [x, y]


def sheet(name, films, columns, quality):
    """One picture holding all moments: `films` is a list of tiles in reading order."""
    high = float(np.percentile(films, 99.7))
    gray = np.uint8(np.round(np.clip(films / high, 0, 1) ** 0.8 * 255))
    n, room = gray.shape[0], gray.shape[-1]
    rows = -(-n // columns)
    page = np.zeros((rows * room, columns * room), "u1")
    for i, tile in enumerate(gray):
        r, c = divmod(i, columns)
        page[r * room : (r + 1) * room, c * room : (c + 1) * room] = tile
    file = OUT / name
    Image.fromarray(page).save(file, quality=quality, method=6)
    blob = file.read_bytes()
    back = np.asarray(Image.open(file).convert("L")).astype(float)
    return {
        "file": "heart-films/" + name, "bytes": len(blob), "sha256": hashlib.sha256(blob).hexdigest(),
        "room": room, "columns": columns, "count": n, "white": round(high, 1), "error": round(float(np.abs(back - page).mean()), 2),
    }


def contrast(pictures, found, frame, flip):
    """How much brighter the blood is than the muscle around it, if the outlines lie on these pictures."""
    out = []
    for (s, f, k), inner in found.items():
        if f != frame or k != 0 or (s, f, 1) not in found:
            continue
        picture = pictures[len(pictures) - 1 - s if flip else s]
        a, b = np.zeros(picture.shape, bool), np.zeros(picture.shape, bool)
        for mask, p in ((a, inner), (b, found[s, f, 1])):
            mask[polygon(p[:, 1], p[:, 0], picture.shape)] = True
        if a.sum() > 20 and (b & ~a).sum() > 20:
            out.append((picture[a].mean() - picture[b & ~a].mean()) / picture[b].std())
    return round(float(np.mean(out)), 3)


def cine_film(person, data):
    grid, hand = contours(f"vol{person:02d}_cine_manual")
    pictures = upright(person, np.abs(data))  # slice, moment, row, column
    assert pictures.shape[-2:] == (grid["size"][1], grid["size"][0]), (person, pictures.shape, grid)
    frame = min(f for _, f, _ in hand)
    turned = person in TURNED
    good, bad = (contrast(pictures[:, frame], hand, frame, w) for w in (turned, not turned))
    mirror = max(contrast(p[:, frame], hand, frame, turned) for p in (pictures[..., ::-1], pictures[:, :, ::-1]))
    if turned:
        pictures = pictures[::-1]
    middle = next(p for p in json.loads((CACHE / "shapes.json").read_text()) if int(p["id"]) == person)["middle"]
    tiles, corner = crop(pictures, middle, ROOM["cine"])
    slices, moments = tiles.shape[:2]
    record = sheet(f"vol{person:02d}-film.webp", tiles.reshape(-1, *tiles.shape[2:]), moments, 82)
    return {**record, "slices": slices, "moments": moments, "corner": corner, "fit": [good, bad, mirror]}


def dice(a, b):
    return 2 * (a & b).sum() / max(1, a.sum() + b.sum())


def effort_film(person, series, frames, found_masks):
    """The middle slice over the whole recording, with the chambers the software found in every picture."""
    name = f"vol{person:02d}_{series}"
    m = middles()[name]
    pictures = upright(person, np.abs(frames[:SHOWN]))
    tiles, corner = crop(pictures, m["middle"], ROOM["rt"])
    level = next(k for k, v in LEVELS.items() if v == series)
    record = {"level": level, **sheet(f"vol{person:02d}-{level}.webp", tiles, 15, 80), "corner": corner, "slice": m["slice"], "outlined": m["outlined"]}
    mask = found_masks.get(name)
    if not m["outlined"]:
        return record
    # The masks keep the order of the stored picture. Only the left ventricle is used: the software lost the
    # right one in several films made during exercise.
    mask = np.stack([np.rot90(k, 1) if person in QUARTER else k for k in mask]) == 3
    assert len(mask) == len(frames), name
    mask = mask[:SHOWN]
    record["areas"] = [round(float(k.sum() * 1.6**2 / 100), 1) for k in mask]
    _, hand = contours(name + "_manual")
    fits = []
    for (s, f, k), p in hand.items():
        if s == m["slice"] and k == 0 and f < len(mask):
            own = np.zeros(mask.shape[1:], bool)
            own[polygon(p[:, 1], p[:, 0], own.shape)] = True
            fits.append(dice(own, mask[f]))
    record["agree"] = [round(float(np.mean(fits)), 3), round(float(np.min(fits)), 3), len(fits)]
    small, _ = crop(mask.astype("u1"), m["middle"], ROOM["rt"])
    record["edges"] = pack(f"vol{person:02d}-{level}-left.gz", small, shape=list(small.shape))
    return record


def films():
    """Reads images.tgz once as a stream. Every finished film is written down, so a stopped run goes on where it was."""
    OUT.mkdir(exist_ok=True)
    only = set(sys.argv[2].split(",")) if len(sys.argv) > 2 else None
    notes = CACHE / "films.json"
    done = json.loads(notes.read_text()) if notes.exists() else {}
    with np.load(CACHE / "masks.npz") as z:
        found_masks = {k: z[k] for k in z.files}
    shape = None
    try:
        with tarfile.open(CACHE / "download/images.tgz", "r|gz") as archive:
            for m in archive:
                match = re.search(r"(vol(\d\d))/(cine|rt|rt_stress|rt_maxstress)\.(hdr|cfl)$", m.name)
                if not match:
                    continue
                name, person, series, kind = match[1] + "_" + match[3], int(match[2]), match[3], match[4]
                if kind == "hdr":
                    print(name, archive.extractfile(m).read().decode().split("\n")[1], flush=True)
                    continue
                if name in done or (only and match[1] not in only):
                    continue
                stream = archive.extractfile(m)
                if series == "cine":
                    grid, _ = contours(f"vol{person:02d}_cine_manual")
                    size = grid["size"] if person in QUARTER else grid["size"][::-1]  # as stored: first direction fastest
                    data = np.frombuffer(stream.read(), "<c8").reshape(grid["slices"], grid["frames"], size[1], size[0])
                    done[name] = cine_film(person, data)
                else:
                    want = middles()[name]
                    slices, one = want["slices"], 160 * 160 * 8
                    each = m.size // slices
                    assert m.size % slices == 0 and each % one == 0, (name, m.size, slices)
                    for _ in range(in_film(person, slices, want["slice"])):
                        stream.read(each)
                    frames = np.frombuffer(stream.read(each), "<c8").reshape(-1, 160, 160)
                    done[name] = effort_film(person, series, frames, found_masks)
                notes.write_text(json.dumps(done))
                r = done[name]
                print("  ->", name, r["count"], "tiles", r["bytes"], "bytes, error", r["error"], r.get("fit") or r.get("agree"), flush=True)
    except (EOFError, tarfile.ReadError):
        print("the archive is not complete yet")


# ---------------------------------------------------------------- the list
# Table 6 of the paper (arXiv 2311.14049v4): beats per minute and standard deviation at rest, during exercise
# and at the hardest effort.
RATES = {
    1: ((66, 2), (113, 4), (150, 8)), 2: ((67, 5), (111, 7), (140, 8)), 3: ((63, 3), (114, 4), (122, 14)),
    4: ((55, 2), (109, 7), (134, 5)), 5: ((53, 2), (117, 6), None), 6: ((68, 1), (109, 6), (140, 8)),
    7: ((73, 3), (119, 7), (147, 8)), 8: ((77, 3), (115, 7), (140, 10)), 9: ((75, 3), (120, 5), (164, 13)),
    10: ((68, 3), (108, 4), (155, 13)), 11: ((65, 4), (116, 6), None), 12: ((76, 3), (114, 6), (162, 11)),
    13: ((74, 3), (108, 10), None), 14: ((64, 3), (111, 6), (121, 6)), 15: ((57, 1), (107, 6), (122, 10)),
}
# Table 7: the left ventricle filled and after pumping, in ml, from the film of one average beat (cine), at rest and during exercise.
PAPER = {
    1: ((128.2, 51.8), (117.6, 48.2), (119.4, 59.5)), 2: ((141.9, 65.6), (138.2, 61.2), (145.3, 63.7)),
    3: ((92.9, 30.2), (90.3, 34.1), (95.8, 36.5)), 4: ((193.3, 72.1), (178.7, 67.2), (176.3, 60.2)),
    5: ((204.7, 72.8), (209.3, 77.7), (189.5, 71.1)), 6: ((135.0, 60.3), (129.0, 65.6), (137.1, 61.3)),
    7: ((140.1, 51.4), (134.0, 53.7), (135.5, 48.2)), 8: ((173.8, 75.3), (152.3, 81.7), (178.0, 85.0)),
    9: ((115.8, 50.7), (95.4, 50.4), (118.8, 53.5)), 10: ((97.4, 34.8), (83.3, 38.4), (108.3, 33.1)),
    11: ((199.3, 93.8), (191.6, 98.8), (194.5, 71.1)), 12: ((108.3, 39.5), (101.2, 40.5), (101.7, 36.7)),
    13: ((183.1, 49.7), (185.0, 68.3), (182.3, 51.6)), 14: ((134.3, 53.5), (129.7, 58.2), (128.6, 45.7)),
    15: ((195.1, 67.7), (173.9, 86.6), (174.6, 63.3)),
}


def beats(areas):
    """Beats per minute from the rhythm of the measured area: the first strong repeat of the curve."""
    v = np.array(areas) - np.mean(areas)
    lags = range(int(60 / 190 / 0.03328), int(60 / 45 / 0.03328) + 1)
    match = np.array([np.corrcoef(v[:-k], v[k:])[0, 1] for k in lags])
    tops = [i for i in range(1, len(match) - 1) if match[i] >= match[i - 1] and match[i] > match[i + 1] and match[i] > 0.75 * match.max()]
    return round(60 / (lags[tops[0] if tops else int(match.argmax())] * 0.03328))


def listing():
    shapes_, done = json.loads((CACHE / "shapes.json").read_text()), json.loads((CACHE / "films.json").read_text())
    people, gaps = [], []
    for p in shapes_:
        n = int(p["id"])
        for key, paper in zip(("cine", "rest", "exercise"), PAPER[n]):
            gaps += [(round(abs(a - b), 1), p["id"], key) for a, b in zip(p["effort"][key]["lv"], paper)]
        film = done[f"vol{n:02d}_cine"]
        levels = []
        for i, (level, series) in enumerate(LEVELS.items()):
            record = done[f"vol{n:02d}_{series}"]
            rate = RATES[n][i]
            if rate:
                record = {**record, "rate": rate[0], "spread": rate[1]}
            if "areas" in record:
                print(p["id"], level, "published", rate[0], "from the curve", beats(record["areas"]), "agree", record["agree"])
            levels.append(record)
        people.append({
            "id": p["id"], "slices": p["slices"], "middle": p["middle"], "volumes": p["volumes"], "corrected": p["corrected"],
            "effort": p["effort"], "rings": p["rings"], "film": film, "levels": levels,
        })
    print("largest differences from the paper, ml:", sorted(gaps, reverse=True)[:6])
    out = {
        "source": "https://doi.org/10.5281/zenodo.10639392", "license": "CC-BY-4.0", "paper": "10.1038/s41598-024-54164-z",
        "points": POINTS, "kinds": list(KINDS.values()), "empty": EMPTY, "unitMm": 0.01, "pixelMm": 1.328125, "stepMm": 6.6,
        "moments": 25, "real": {"pixelMm": 1.6, "frameMs": 33.28, "count": SHOWN},
        "largestGapMl": max(gaps)[0], "people": people,
    }
    (ROOT / "data/catalog/heart-films.json").write_text(json.dumps(out, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    {"shapes": shapes, "masks": masks, "films": films, "list": listing}[sys.argv[1]]()

"""Read how the joints of the lower back share a bend from the published charts of Breen et al. 2021.

Usage: python3 pipeline/read-bend-course.py Presentation1.PPTX
Input: supplement II of https://doi.org/10.3389/fbioe.2021.745837 (CC BY 4.0), 1,063,709 bytes, from
       https://pmc-oa-opendata.s3.amazonaws.com/PMC8503612.1/Presentation1.PPTX
Output: data/catalog/bend-course.json

The file holds twelve charts without numbers: six pairs of joints on the way down and six on the way up. Each
joint is drawn in three of them. The script finds the axes, takes the middle of each line every five percent and
averages the three readings. It stops when they differ by more than 0.5 points or when the joints do not add up
to 100 percent. Needs numpy and Pillow.
"""
import hashlib
import io
import json
import sys
import zipfile
from pathlib import Path

import numpy as np
from PIL import Image

SHA = "99fdb16994f5b5df197cf3bb6cc44ba969be9da419f663d8a53db1720e1779b1"
JOINTS = ["L2/L3", "L3/L4", "L4/L5", "L5/S1"]
# Picture on the slide: the joint drawn in black and the joint drawn in red, as its legend says
CHARTS = {
    "down": {8: (0, 1), 9: (0, 2), 10: (0, 3), 11: (1, 2), 12: (1, 3), 7: (2, 3)},
    "up": {1: (0, 1), 2: (0, 2), 3: (0, 3), 4: (1, 2), 5: (1, 3), 6: (2, 3)},
}
AT = list(range(5, 101, 5))


def frame(a):
    """Left, right, top and bottom axis line of the left chart, in pixels. They stand for 0, 100, 100 and -20."""
    dark = a[:, : a.shape[1] // 2].max(2) < 110
    columns, rows = np.where(dark.sum(0) > 500)[0], np.where(dark.sum(1) > 900)[0]
    return columns.min(), columns.max(), rows.min(), rows.max()


def height(a, box, red, at):
    left, right, top, bottom = box
    column = min(int(round(left + (right - left) * at / 100)), right - 5)
    found = []
    for x in (column - 1, column, column + 1):
        part = a[:, x]
        line = (part[:, 0] > 200) & (part[:, 1:].max(1) < 70) if red else part.max(1) < 70
        # Leave out the axes with their marks, and the legend in the upper right corner.
        line[: top + (int(0.2 * (bottom - top)) if at >= 70 else 16)] = False
        line[bottom - 16 :] = False
        y = np.where(line)[0]
        # The longest unbroken piece is the line, the short ones are marks of the axis. Where another line covers it, it is thinner and not used.
        y = max(np.split(y, np.where(np.diff(y) > 1)[0] + 1), key=len)
        if 7 <= len(y) <= 18:
            found.append(y.mean())
    return 100 - 120 * (np.mean(found) - top) / (bottom - top) if len(found) == 3 else None


def main():
    raw = Path(sys.argv[1]).read_bytes()
    assert hashlib.sha256(raw).hexdigest() == SHA, "another file than the one described here"
    slides = zipfile.ZipFile(io.BytesIO(raw))
    out, worst = {}, 0
    for way, charts in CHARTS.items():
        read = [[[] for _ in AT] for _ in JOINTS]
        for number, pair in charts.items():
            a = np.array(Image.open(io.BytesIO(slides.read(f"ppt/media/image{number}.png"))).convert("RGB")).astype(int)
            box = frame(a)
            for red, joint in enumerate(pair):
                for i, at in enumerate(AT):
                    value = height(a, box, red, at)
                    if value is not None:
                        read[joint][i].append(value)
        for joint in read:
            assert all(joint), "a line could not be read"
            worst = max(worst, *(max(v) - min(v) for v in joint))
        out[way] = [[round(float(np.mean(v)), 1) for v in joint] for joint in read]
        total = [sum(joint[i] for joint in out[way]) for i in range(len(AT))]
        print(way, "sum of the joints", round(min(total), 1), "to", round(max(total), 1), "percent; readings", sorted({len(v) for joint in read for v in joint}))
        assert all(99 < t < 101 for t in total)
    print("largest difference between two readings of one line", round(worst, 2), "points")
    assert worst < 0.5
    record = {
        "about": "Average share of each joint in the turn between L2 and S1, in percent, read from published charts by pipeline/read-bend-course.py. `at` is the part of the turn that is done. Down starts from standing, up starts from the full bend.",
        "source": {"doi": "10.3389/fbioe.2021.745837", "file": "Presentation1.PPTX", "sha256": SHA, "license": "CC BY 4.0", "people": 127},
        "joints": JOINTS,
        "at": AT,
        **out,
    }
    target = Path(__file__).resolve().parents[1] / "data/catalog/bend-course.json"
    target.write_text(json.dumps(record, ensure_ascii=False, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    main()

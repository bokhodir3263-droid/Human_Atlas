"""Read how the joints of the lower back share a bend from the table of Breen et al. 2021.

Usage: python3 pipeline/read-bend-course.py Table1.XLSX [Presentation1.PPTX]
Input: supplements I and II of https://doi.org/10.3389/fbioe.2021.745837 (CC BY 4.0), 98,159 and 1,063,709 bytes, from
       https://pmc-oa-opendata.s3.amazonaws.com/PMC8503612.1/
Output: data/catalog/bend-course.json

The table holds the average share of four joints in the turn between L2 and S1 at every percent of the way, for 127
adults. The four averages add up to 100.6 to 101.4 percent. The paper does not say why. The file keeps the numbers of
the table, and the atlas scales them to 100 when it shows them.

With the second file the script also reads the same curves from the pixels of twelve charts and compares them. Each
joint is drawn in three charts. It stops when three readings differ by more than 0.5 points, or when chart and table
differ by more than one point. Needs numpy and Pillow.
"""
import hashlib
import io
import json
import sys
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

import numpy as np
from PIL import Image

TABLE = "94ee13f323714a2c4b52beb986bfb6aefc3fc690cb3861fd2f2b9fbf1b75f37f"
SLIDES = "99fdb16994f5b5df197cf3bb6cc44ba969be9da419f663d8a53db1720e1779b1"
SHEETS = {"down": ("sheet1", "127 Control Flexion"), "up": ("sheet4", "127 Control Return")}
CELL = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
JOINTS = ["L2/L3", "L3/L4", "L4/L5", "L5/S1"]
# Picture on the slide: the joint drawn in black and the joint drawn in red, as its legend says
CHARTS = {
    "down": {8: (0, 1), 9: (0, 2), 10: (0, 3), 11: (1, 2), 12: (1, 3), 7: (2, 3)},
    "up": {1: (0, 1), 2: (0, 2), 3: (0, 3), 4: (1, 2), 5: (1, 3), 6: (2, 3)},
}
AT = list(range(5, 101))
MARKS = list(range(5, 101, 5))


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


def checked(name, sha):
    raw = Path(name).read_bytes()
    assert hashlib.sha256(raw).hexdigest() == sha, name + " is another file than the one described here"
    return zipfile.ZipFile(io.BytesIO(raw))


def table(name):
    book = checked(name, TABLE)
    words = ["".join(t.text or "" for t in item.iter(CELL + "t")) for item in ET.fromstring(book.read("xl/sharedStrings.xml"))]
    titles = [s.get("name") for s in ET.fromstring(book.read("xl/workbook.xml")).iter(CELL + "sheet")]
    out = {}
    for way, (sheet, title) in SHEETS.items():
        assert titles[int(sheet[-1]) - 1] == title
        cells = {}
        for c in ET.fromstring(book.read(f"xl/worksheets/{sheet}.xml")).iter(CELL + "c"):
            v = c.find(CELL + "v")
            if v is not None:
                cells[c.get("r")] = words[int(v.text)] if c.get("t") == "s" else v.text
        assert [cells[x + "1"] for x in "ACDEF"] == ["% L2-S1 ROM", "L2-L3", "L3-L4", "L4-L5", "L5-S1"]
        assert all(float(cells[f"A{at + 2}"]) == at for at in AT)
        out[way] = [[round(100 * float(cells[f"{x}{at + 2}"]), 2) for at in AT] for x in "CDEF"]
        total = [sum(joint[i] for joint in out[way]) for i in range(len(AT))]
        print(way, "the joints add up to", round(min(total), 1), "to", round(max(total), 1), "percent")
        assert all(100 < t < 101.5 for t in total)
    return out


def compare(name, values):
    slides, worst, off = checked(name, SLIDES), 0, 0
    for way, charts in CHARTS.items():
        read = [[[] for _ in MARKS] for _ in JOINTS]
        for number, pair in charts.items():
            a = np.array(Image.open(io.BytesIO(slides.read(f"ppt/media/image{number}.png"))).convert("RGB")).astype(int)
            box = frame(a)
            for red, joint in enumerate(pair):
                for i, at in enumerate(MARKS):
                    value = height(a, box, red, at)
                    if value is not None:
                        read[joint][i].append(value)
        assert all(all(joint) for joint in read), "a line could not be read"
        for joint, line in enumerate(read):
            worst = max(worst, *(max(v) - min(v) for v in line))
            off = max(off, *(abs(np.mean(v) - values[way][joint][AT.index(at)]) for v, at in zip(line, MARKS)))
    print("charts: two readings of one line differ by", round(worst, 2), "points at most, chart and table by", round(off, 2))
    assert worst < 0.5 and off < 1


def main():
    values = table(sys.argv[1])
    if len(sys.argv) > 2:
        compare(sys.argv[2], values)
    record = {
        "about": "Average share of each joint in the turn between L2 and S1, in percent, from the table of the source, written by pipeline/read-bend-course.py. `at` is the part of the turn that is done. Down starts from standing, up starts from the full bend. The averages of the source add up to about 101 percent.",
        "source": {"doi": "10.3389/fbioe.2021.745837", "file": "Table1.XLSX", "sha256": TABLE, "license": "CC BY 4.0", "people": 127},
        "joints": JOINTS,
        "at": AT,
        **values,
    }
    target = Path(__file__).resolve().parents[1] / "data/catalog/bend-course.json"
    target.write_text(json.dumps(record, ensure_ascii=False, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    main()

"""Produce lossless coronal section plates from the published VOXEL-MAN masks."""
import gzip
import hashlib
import json
from io import BytesIO
from pathlib import Path

import numpy as np
from PIL import Image

data = Path(__file__).resolve().parents[1] / "data"
output = data / "dissection"
output.mkdir(exist_ok=True)
catalog = data / "catalog"
scenes = json.loads((catalog / "assemblies.json").read_text())
manifest = json.loads((catalog / "textures.json").read_text())
slices, rows, cols = manifest["shape"]
plates = {}


def digest(value):
    return hashlib.sha256(value).hexdigest()


def samples(model):
    entry = manifest["models"][model]
    compressed = (data / entry["file"]).read_bytes()
    assert digest(compressed) == entry["sha256"]
    raw = gzip.decompress(compressed)
    packed_ct = (data / entry["ct"]["file"]).read_bytes()
    assert digest(packed_ct) == entry["ct"]["sha256"]
    ct = np.frombuffer(gzip.decompress(packed_ct), dtype=np.uint8)
    offset, cur = 0, 0
    for p in entry["parts"]:
        n, v = p["runs"], p["voxels"]
        start = np.frombuffer(raw, "<u4", n, offset).cumsum()
        length = np.frombuffer(raw, "<u2", n, offset + 4 * n)
        offset += n * 6
        planes = np.frombuffer(raw, "u1", v * 3, offset).reshape(3, v)
        g, dr, db = np.cumsum(planes, axis=1, dtype=np.uint8)
        offset += v * 3
        yield start, length, np.column_stack((g + dr, g, g + db)), ct[cur:cur+v]
        cur += v
    assert cur == len(ct)
    assert offset == len(raw)


for scene in scenes["models"]:
    # Choose the native coronal plane with most retained voxels. Choose
    # the smaller index in a tie. Never project a sample from another plane.
    parts = [p for m in scene["members"] for p in samples(m)]
    count = np.zeros(rows, dtype=np.int64)
    for starts, lengths, pixels, ct in parts:
        np.add.at(count, (starts // cols) % rows, lengths)
    z = int(count.argmax())
    image = np.zeros((slices, cols, 4), dtype=np.uint8)
    frozen = np.zeros((slices, cols, 2), dtype=np.uint8)
    for starts, lengths, pixels, ct in parts:
        selected = np.flatnonzero((starts // cols) % rows == z)
        offsets = lengths.cumsum() - lengths
        for j in selected:
            location, length, offset = int(starts[j]), int(lengths[j]), int(offsets[j])
            y, x = location // (rows * cols), location % cols
            line = image[y, x:x+length]
            assert not np.any(line[:, 3])
            line[:, :3] = pixels[offset:offset+length]
            line[:, 3] = 255
            frozen[y, x:x+length, 0] = ct[offset:offset+length]
            frozen[y, x:x+length, 1] = 255
    yy, xx = np.where(image[:, :, 3])
    assert len(yy) == count[z]
    nearest = ((xx - xx.mean()) ** 2 + (yy - yy.mean()) ** 2).argmin()
    x, y = int(xx[nearest]), int(yy[nearest])
    x0, y0 = int(xx.min()), int(yy.min())
    rgba = image[y0:int(yy.max())+1, x0:int(xx.max())+1]
    plate = Image.fromarray(rgba)
    stream = BytesIO()
    plate.save(stream, "PNG", optimize=True)
    img = stream.getvalue()
    name = scene["id"] + ".png"
    (output / name).write_bytes(img)
    ct_stream = BytesIO()
    Image.fromarray(frozen[y0:int(yy.max())+1, x0:int(xx.max())+1]).save(ct_stream, "PNG", optimize=True)
    ct_bytes = ct_stream.getvalue()
    name_ct = scene["id"] + "-ct.png"
    (output / name_ct).write_bytes(ct_bytes)
    plates[scene["id"]] = dict(ct=dict(file="dissection/" + name_ct, value=int(frozen[y,x,0]),
                                    bytes=len(ct_bytes),sha256=digest(ct_bytes)), file="dissection/" + name, x0=x0, y0=y0, z=z,
                               width=plate.width, height=plate.height,
                               sample=[x,y,z], rgb=image[y,x,:3].tolist(),
                               voxels=len(yy), bytes=len(img), sha256=digest(img))
    print(scene["id"], z, len(yy), name)
(catalog / "dissection.json").write_text(json.dumps(dict(
    source="sio", assembliesSha256=digest((catalog / "assemblies.json").read_bytes()),
    method="One original coronal plane per scene at maximum mask area. Transparent exterior cropped to occupied bounds. Native, unlit RGB and matching 8-bit frozen CT. Sample nearest the mean visible pixel in the plane.",
    plates=plates), indent=2)+"\n")

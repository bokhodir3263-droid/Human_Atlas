"""Shared lossless sparse sections and sampled surfaces for aligned 3D grids."""
import gzip
import hashlib

import numpy as np
from skimage.measure import marching_cubes


def sha(raw):
    return hashlib.sha256(raw).hexdigest()


def compressed(folder, cache, file, data):
    raw = gzip.compress(data, compresslevel=7, mtime=0)
    (cache / file).write_bytes(raw)
    return dict(file=folder + '/' + file, bytes=len(raw), sha256=sha(raw),
                rawBytes=len(data), rawSha256=sha(data))


def runs(key, start, inside, grey, shape, digest_name):
    # Same sparse section layout as breath-images. Each part restarts at zero.
    edges = np.diff(np.pad(inside.astype(np.int8), ((0, 0), (0, 0), (1, 1))), axis=2)
    s, r, c = np.nonzero(edges == 1)
    lengths = np.nonzero(edges == -1)[2] - c
    starts = np.ravel_multi_index((s + start[0], r + start[1], c + start[2]), shape)
    pixels = grey[inside]
    assert lengths.min() > 0 and lengths.sum() == len(pixels)
    block = (np.diff(starts, prepend=0).astype('<u4').tobytes() +
             lengths.astype('<u2').tobytes() + pixels.tobytes())
    return dict(key=key, origin=start.tolist(), size=list(inside.shape), runs=len(starts),
                voxels=len(pixels), **{digest_name: sha(pixels)}, sha256=sha(block)), block


def surface(key, start, inside, grey, cache, pitch, zero):
    mask = np.pad(inside, 1)
    points, triangles, _, _ = marching_cubes(mask, 0.5, gradient_direction='ascent')
    # Use the nearest foreground voxel at a half-grid crossing. For ties,
    # use slice, row, column order. Only sample voxels included in this mask.
    base = np.floor(points).astype(np.int32)
    fraction = points - base
    assert np.all((fraction == 0) | (fraction == 0.5))
    found = np.zeros(len(points), dtype=bool)
    samples = np.empty(len(points), np.uint8)
    padded = np.pad(grey, 1)
    for offset in np.ndindex(2, 2, 2):
        ids = np.flatnonzero(~found & np.all(fraction * 2 >= offset, axis=1))
        if not len(ids):
            continue
        corners = tuple((base[ids] + offset).T)
        take = mask[corners]
        samples[ids[take]] = padded[corners][take]
        found[ids[take]] = True
    assert found.all()
    xyz = ((points + start - 1)[:, [2, 0, 1]] * pitch + zero) / 1000
    xyz.astype('<f4').tofile(cache / (key + '.xyz'))
    triangles.astype('<u4').tofile(cache / (key + '.tri'))
    samples.tofile(cache / (key + '.gray'))
    return dict(vertices=len(xyz), triangles=len(triangles))

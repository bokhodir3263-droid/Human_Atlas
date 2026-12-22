// The exercise without graphics. The same code runs in the page, in tests and on a server.
import { openNrrd, makeVolume, tracePath, partCentre, bodyMask } from './volume.mjs';

async function unzip(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
// read(name) returns the bytes of a file in assets/scan.
export async function loadScan(read) {
  const names = JSON.parse(new TextDecoder().decode(await read('torso-labels.json'))),
    labels = openNrrd(await read('torso-labels.nrrd')),
    image = openNrrd(await read('torso-image.nrrd'));
  return makeVolume({
    grid: labels.grid,
    parts: names.labels,
    labels: await unzip(labels.packed),
    gray: await unzip(image.packed),
    grayShape: image.shape,
    // CT air. Gray 89 is about −300 HU in this export.
    airBelow: 89,
  });
}

export function createExercise(volume, { near = 10 } = {}) {
  const body = bodyMask(volume),
    inBody = (mm) => {
      const p = volume.toVoxel(mm);
      return volume.inside(p) && p.y < body.shape[0] && !!body.mask[volume.index(p.x, p.y, p.z)];
    };
  const centres = new Map();
  const targetPoint = (value) => {
    if (!centres.has(value)) centres.set(value, partCentre(volume, value));
    return centres.get(value)?.mm;
  };
  return {
    parts: volume.parts,
    inBody,
    targetPoint,
    // Walk from the target in one direction until the line leaves the body for the last time.
    skinPoint(value, direction, stepMm = 0.5, reach = 450) {
      const from = targetPoint(value),
        size = Math.hypot(...direction);
      let last = null;
      for (let d = 0; d < reach; d += stepMm) {
        const p = from.map((v, i) => v + (direction[i] / size) * d);
        if (inBody(p)) last = p;
      }
      return last;
    },
    plan(entry, value) {
      const to = targetPoint(value);
      if (!to) return null;
      const path = tracePath(volume, entry, to, { within: near }),
        first = path.crossed.findIndex((c) => c.part?.value === value),
        before = first < 0 ? path.crossed : path.crossed.slice(0, first);
      return {
        entry,
        to,
        ...path,
        target: volume.parts[value - 1],
        reachesAtMm: first < 0 ? null : path.crossed[first].fromMm,
        namedBefore: [...new Set(before.filter((c) => c.part).map((c) => c.part.title))],
      };
    },
    at: (plan, depthMm) => plan.crossed.find((c) => depthMm >= c.fromMm && depthMm < c.toMm) || plan.crossed.at(-1),
  };
}

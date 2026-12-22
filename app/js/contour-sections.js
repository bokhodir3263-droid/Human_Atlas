// Sections for models with surfaces only. Join triangle intersections by shared
// mesh edges. Keep nested holes, reject open/branching paths, never bridge gaps.
import * as T from 'three';

function inside(point, points) {
  let result = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i],
      b = points[j];
    if (a.y > point.y !== b.y > point.y && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x)
      result = !result;
  }
  return result;
}
export function sectionGeometry(g, axis, value) {
  if (!g.index || value <= g.boundingBox.min[axis] || value >= g.boundingBox.max[axis]) return;
  const p = g.attributes.position,
    ids = g.index.array,
    n = p.count;
  const a = 'xyz'.indexOf(axis),
    b = (a + 1) % 3,
    c = (a + 2) % 3;
  const point = (i, d) => p.getComponent(i, d);
  // A minute shift avoids ambiguous exact-vertex intersections.
  const plane = value - 1e-8;
  const graph = new Map();
  function cross(i, j) {
    if (i > j) [i, j] = [j, i];
    const key = i * n + j;
    let node = graph.get(key);
    if (!node) {
      const k = (plane - point(i, a)) / (point(j, a) - point(i, a));
      const lerp = (d) => point(i, d) + (point(j, d) - point(i, d)) * k;
      node = { v: new T.Vector2(lerp(b), lerp(c)), neighbors: [] };
      graph.set(key, node);
    }
    return node;
  }
  for (let k = 0; k < ids.length; k += 3) {
    const i = ids[k],
      j = ids[k + 1],
      l = ids[k + 2];
    const u = point(i, a) > plane,
      v = point(j, a) > plane,
      w = point(l, a) > plane;
    if (u === v && v === w) continue;
    const from = u === v ? cross(i, l) : cross(i, j);
    const to = v === w ? cross(i, l) : cross(j, l);
    from.neighbors.push(to);
    to.neighbors.push(from);
  }
  if (!graph.size) return;
  const rings = [];
  for (const start of graph.values()) {
    if (start.visited) continue;
    let node = start,
      prev;
    const ring = [];
    while (!node.visited) {
      // Refuse this mesh at this plane if the intersection is ambiguous.
      if (node.neighbors.length !== 2) return;
      ring.push(node.v);
      node.visited = true;
      const [x, y] = node.neighbors;
      prev = node;
      node = x.visited ? y : x;
    }
    if (node !== start && !prev.neighbors.includes(start)) return;
    if (ring.length >= 3) rings.push({ ring, area: Math.abs(T.ShapeUtils.area(ring)), holes: [] });
  }
  rings.sort((x, y) => y.area - x.area);
  const data = [],
    indices = [];
  for (let i = 0; i < rings.length; i++) {
    const shell = rings[i];
    shell.depth = 0;
    for (let j = i - 1; j >= 0; j--) {
      const outer = rings[j];
      if (!inside(shell.ring[0], outer.ring)) continue;
      shell.depth = outer.depth + 1;
      if (shell.depth % 2) outer.holes.push(shell.ring);
      break;
    }
  }
  for (const { ring, holes, depth } of rings) {
    if (depth % 2) continue;
    const faces = T.ShapeUtils.triangulateShape(ring, holes);
    const base = data.length / 3;
    for (const loop of [ring, ...holes])
      for (const v of loop) {
        const at = data.length;
        data[at + a] = value - 1e-6;
        data[at + b] = v.x;
        data[at + c] = v.y;
      }
    for (const [i, j, k] of faces) indices.push(base + i, base + j, base + k);
  }
  if (!indices.length) return;
  const result = new T.BufferGeometry();
  result.setAttribute('position', new T.Float32BufferAttribute(data, 3));
  result.setIndex(indices);
  return result;
}

export function contours(meshes, signal) {
  const faces = new Map();
  function remove(m) {
    const cap = faces.get(m);
    if (!cap) return;
    cap.geometry.dispose();
    cap.material.dispose();
    m.remove(cap);
    faces.delete(m);
  }
  signal.addEventListener(
    'abort',
    () => {
      for (const m of faces.keys()) remove(m);
    },
    { once: true },
  );
  return {
    update(axis, value) {
      for (const m of meshes) {
        const at = axis ? value - m.position[axis] : null;
        let cap = faces.get(m);
        if (cap && (!m.visible || cap.userData.axis !== axis || cap.userData.at !== at)) {
          remove(m);
          cap = null;
        }
        if (!axis || !m.visible) continue;
        if (!cap) {
          const g = sectionGeometry(m.geometry, axis, at);
          if (!g) continue;
          cap = new T.Mesh(g, new T.MeshBasicMaterial({ side: T.DoubleSide }));
          cap.userData = { key: m.userData.key, axis, at };
          m.add(cap);
          faces.set(m, cap);
        }
        cap.material.color.copy(m.material.color).multiplyScalar(0.78);
        cap.material.transparent = m.material.transparent;
        cap.material.opacity = m.material.opacity;
        cap.material.depthWrite = m.material.depthWrite;
        cap.renderOrder = m.renderOrder;
      }
    },
    report: () => ({ geometricSections: faces.size }),
  };
}

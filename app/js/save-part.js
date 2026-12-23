// Writes surfaces that are on screen into one GLB file, on this computer. Nothing is sent anywhere.
// Positions stay in the frame of the source, in metres. The author and the license travel inside the file.
const pad = (n) => (4 - (n % 4)) % 4;

export function writeSurfaces(surfaces, { copyright, title, notes }) {
  const json = {
    asset: { version: '2.0', generator: 'Human Atlas', copyright, extras: { title, notes } },
    scene: 0,
    scenes: [{ nodes: surfaces.map((_, i) => i) }],
    nodes: [],
    meshes: [],
    materials: [],
    accessors: [],
    bufferViews: [],
  };
  const chunks = [],
    materials = new Map();
  let size = 0;
  function push(data, componentType, type, count, target, more) {
    json.bufferViews.push({ buffer: 0, byteOffset: size, byteLength: data.byteLength, target });
    chunks.push(data, new Uint8Array(pad(data.byteLength)));
    size += data.byteLength + pad(data.byteLength);
    return json.accessors.push({ bufferView: json.bufferViews.length - 1, componentType, type, count, ...more }) - 1;
  }
  const linear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  for (const { part, color, geometry } of surfaces) {
    const { position, normal, color: painted } = geometry.attributes,
      n = position.count,
      plain = (a) => {
        const out = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) out.set([a.getX(i), a.getY(i), a.getZ(i)], i * 3);
        return out;
      };
    const { min, max } = geometry.boundingBox;
    // The stated range has to hold the numbers exactly as the file stores them.
    const range = { min: min.toArray().map(Math.fround), max: max.toArray().map(Math.fround) };
    const attributes = { POSITION: push(plain(position), 5126, 'VEC3', n, 34962, range) };
    if (normal) attributes.NORMAL = push(plain(normal), 5126, 'VEC3', n, 34962);
    if (painted) attributes.COLOR_0 = push(plain(painted), 5126, 'VEC3', n, 34962);
    const order = geometry.index ? geometry.index.array : Uint32Array.from({ length: n }, (_, i) => i),
      wide = n > 65535,
      indices = push(wide ? Uint32Array.from(order) : Uint16Array.from(order), wide ? 5125 : 5123, 'SCALAR', order.length, 34963);
    const key = painted ? '' : color;
    if (!materials.has(key)) {
      const rgb = painted ? [1, 1, 1] : [1, 3, 5].map((i) => +linear(parseInt(color.slice(i, i + 2), 16) / 255).toFixed(4));
      materials.set(key, json.materials.length);
      json.materials.push({ doubleSided: true, pbrMetallicRoughness: { baseColorFactor: [...rgb, 1], metallicFactor: 0, roughnessFactor: 0.75 } });
    }
    json.meshes.push({ name: part.title, primitives: [{ attributes, indices, material: materials.get(key) }] });
    json.nodes.push({ name: part.title, mesh: json.meshes.length - 1, extras: { id: part.id, ontology: part.ontology } });
  }
  json.buffers = [{ byteLength: size }];
  const raw = new TextEncoder().encode(JSON.stringify(json)),
    text = new Uint8Array(raw.length + pad(raw.length)).fill(0x20);
  text.set(raw);
  const head = new DataView(new ArrayBuffer(20)),
    mid = new DataView(new ArrayBuffer(8));
  [0x46546c67, 2, 28 + text.length + size, text.length, 0x4e4f534a].forEach((v, i) => head.setUint32(i * 4, v, true));
  mid.setUint32(0, size, true);
  mid.setUint32(4, 0x004e4942, true);
  return new Blob([head, text, mid, ...chunks], { type: 'model/gltf-binary' });
}

export function saveFile(blob, name) {
  const url = URL.createObjectURL(blob),
    a = Object.assign(document.createElement('a'), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
export const fileName = (title) => title.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'part';
export const size = (bytes) => (bytes < 1e6 ? Math.max(1, Math.round(bytes / 1e3)) + ' KB' : bytes < 1e7 ? (bytes / 1e6).toFixed(1) + ' MB' : bytes < 1e9 ? Math.round(bytes / 1e6) + ' MB' : (bytes / 1e9).toFixed(2) + ' GB');
